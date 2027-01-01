import { createHash, randomBytes } from "node:crypto";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";

import { VisError } from "../core/errors.js";
import {
  bounded,
  describeValue,
  integerIn,
  MAX_DIMENSION,
} from "../core/validate.js";
import { MAX_FPS } from "../export/limits.js";
import {
  addInto,
  assertSound,
  framesOf,
  RATE,
  samplesIn,
  silence,
} from "../film/index.js";
import type { Film, Sound } from "../film/index.js";
import {
  BT709_TAGS,
  ffmpegPath,
  rawInput,
  readFfmpeg,
  runFfmpeg,
  TO_BT709,
} from "./ffmpeg.js";
import { checkGlyphs, shown } from "./glyphs.js";
import {
  FONT_FILES,
  frameOptions,
  loadResvg,
  MAX_OUTPUT_PIXELS,
  parseFontFiles,
} from "./render-png.js";
import { checkMarkup } from "./markup-guard.js";
import { messageOf } from "./util.js";

export const FILM_CODECS = ["h264", "av1"] as const;
export type FilmCodec = (typeof FILM_CODECS)[number];

export interface RenderFilmOptions {
  /** The file to write, ending in `.mp4`. Its folder must exist; an old one is replaced once the new one is whole. */
  out: string;
  /** Whole pixels across, even; default twice the film's own width. */
  width?: number;
  /** Frames a second, 1..60; default 60. */
  fps?: number;
  /**
   * `h264` (default) plays everywhere. `av1` has 10 bits a colour: every step of
   * the drawing comes back as it was (h264 merges one in seven), in a smaller file.
   */
  codec?: FilmCodec;
  /** 0..63, lower is better and larger; default 16 for h264 and 24 for av1. */
  crf?: number;
  /** As long as the film, to a frame; default none. */
  sound?: Sound;
  /** .ttf or .otf files that come on top of the bundled fonts. */
  fontFiles?: readonly string[];
  /** Frames drawn at the same time; default the number of processors. */
  ahead?: number;
}

export interface RenderedFilm {
  readonly out: string;
  readonly frames: number;
  readonly width: number;
  readonly height: number;
  /** SHA-256 of the file. */
  readonly sha256: string;
}

const ENCODERS: Readonly<Record<FilmCodec, readonly string[]>> = {
  h264: ["-c:v", "libx264", "-preset", "medium"],
  av1: ["-c:v", "libsvtav1", "-preset", "6", "-svtav1-params", "tune=0"],
};
const PIXELS: Readonly<Record<FilmCodec, string>> = {
  h264: "yuv420p",
  av1: "yuv420p10le",
};
const CRF: Readonly<Record<FilmCodec, number>> = { h264: 16, av1: 24 };

/** Raw frames on stdin, and the sound file if there is one, to an mp4. */
function filmArgs(
  size: { width: number; height: number; fps: number },
  codec: FilmCodec,
  crf: number,
  sound: string | undefined,
  out: string,
): string[] {
  return [
    ...["-v", "error", ...rawInput(size.width, size.height, size.fps)],
    ...(sound === undefined ? [] : ["-i", sound]),
    ...["-vf", `${TO_BT709},format=${PIXELS[codec]}`],
    ...ENCODERS[codec],
    ...["-crf", String(crf), ...BT709_TAGS],
    ...(sound === undefined ? ["-an"] : ["-c:a", "aac", "-b:a", "256k"]),
    ...["-movflags", "+faststart", "-f", "mp4", out],
  ];
}

/**
 * A frame has to say that it is as large as the film. Asked before it is drawn:
 * the height follows from it, and resvg would take all memory for a tall one.
 */
function checkShape(svg: string, film: Film): void {
  const root = /^\s*<svg\b[^>]*/.exec(svg)?.[0] ?? "";
  const read = (name: string): string | undefined =>
    new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)`).exec(root)?.[1];
  const box = read("viewBox")
    ?.trim()
    .split(/[\s,]+/);
  const width = Number(read("width") ?? box?.[2]);
  const height = Number(read("height") ?? box?.[3]);
  if (width !== film.width || height !== film.height)
    throw new VisError(
      `its <svg> is ${width}x${height}, not ${film.width}x${film.height} like the film`,
    );
}

/** The pictures of a film in order, `ahead` of them being drawn at any time. */
async function* pictures(
  film: Film,
  o: {
    times: readonly number[];
    ahead: number;
    fontFiles: readonly string[];
    width: number;
    height: number;
  },
): AsyncGenerator<Uint8Array> {
  const { renderAsync } = await loadResvg();
  const options = frameOptions(o.width, o.fontFiles);
  const seen = new Set<string>();
  const paint = async (svg: string, i: number): Promise<Uint8Array> => {
    try {
      checkMarkup(svg);
      checkShape(svg, film);
      const fresh = [...shown(svg)].filter((ch) => !seen.has(ch));
      if (fresh.length > 0) checkGlyphs(svg, FONT_FILES, o.fontFiles);
      fresh.forEach((ch) => seen.add(ch));
      const image = await renderAsync(svg, options);
      return image.pixels;
    } catch (error) {
      throw new VisError(`${film.id}: frame ${i}: ${messageOf(error)}`);
    }
  };
  let last: { svg: string; picture: Promise<Uint8Array> } | undefined;
  const draw = (t: number, i: number): Promise<Uint8Array> => {
    const svg = film.draw(t);
    if (svg === last?.svg) return last.picture;
    const picture = paint(svg, i);
    // read later, in order: until then a failure must not count as unhandled
    picture.catch(() => undefined);
    last = { svg, picture };
    return picture;
  };
  const waiting: Promise<Uint8Array>[] = [];
  for (const [i, t] of o.times.entries()) {
    waiting.push(draw(t, i));
    if (waiting.length === o.ahead) yield* waiting.splice(0, 1);
  }
  yield* waiting;
}

/**
 * A film as an mp4. No browser: every frame is drawn by resvg on all
 * processors at once and goes straight into ffmpeg, in order, so nothing is
 * written in between. Node starts four drawing threads; start it with
 * `UV_THREADPOOL_SIZE` set to the number of processors for all of them.
 */
export async function renderFilm(
  film: Film,
  o: RenderFilmOptions,
): Promise<RenderedFilm> {
  const out = resolve(o.out);
  if (extname(out) !== ".mp4")
    throw new VisError(`out must end in .mp4, got ${describeValue(o.out)}`);
  const codec = o.codec ?? "h264";
  if (!FILM_CODECS.includes(codec))
    throw new VisError(
      `codec must be ${FILM_CODECS.join("|")}, got ${describeValue(codec)}`,
    );
  const fps = integerIn("fps", o.fps ?? MAX_FPS, 1, MAX_FPS);
  const width = integerIn("width", o.width ?? film.width * 2, 2, MAX_DIMENSION);
  const height = (width * film.height) / film.width;
  if (width % 2 || height % 2)
    throw new VisError(`a film needs even sides, got ${width}x${height}`);
  if (!(width * height <= MAX_OUTPUT_PIXELS))
    throw new VisError(
      `a film may have ${MAX_OUTPUT_PIXELS} pixels a frame, got ${width}x${height}`,
    );
  const crf = bounded("crf", o.crf ?? CRF[codec], 0, 63);
  const ahead = integerIn("ahead", o.ahead ?? availableParallelism(), 1, 64);
  const times = framesOf(film, fps);
  const exact = silence(samplesIn(times.length / fps));
  if (o.sound) {
    assertSound("sound", o.sound);
    const lasts = o.sound.left.length / RATE;
    if (Math.abs(lasts - film.seconds) > 1 / fps)
      throw new VisError(
        `${film.id}: the sound lasts ${lasts.toFixed(3)} s, the film ${film.seconds} s`,
      );
    // the sound ends with the last picture, or a player would show black or lose a frame
    addInto(exact, o.sound, 0);
  }
  const fontFiles = parseFontFiles(o.fontFiles);
  const bin = ffmpegPath();
  const folder = await mkdtemp(join(tmpdir(), "dag-vis-film-"));
  const part = join(
    dirname(out),
    `.dag-vis-${randomBytes(6).toString("hex")}.mp4`,
  );
  try {
    let sound: string | undefined;
    if (o.sound) {
      sound = join(folder, "sound.wav");
      await writeFile(sound, encodeWav(exact));
    }
    await runFfmpeg(
      filmArgs({ width, height, fps }, codec, crf, sound, part),
      pictures(film, { times, ahead, fontFiles, width, height }),
      bin,
    );
    const sha256 = createHash("sha256")
      .update(await readFile(part))
      .digest("hex");
    await rename(part, out);
    return { out, frames: times.length, width, height, sha256 };
  } finally {
    await rm(part, { force: true });
    await rm(folder, { recursive: true, force: true });
  }
}

/** 32-bit float stereo WAV at `RATE`: nothing is rounded before the encoder. */
export function encodeWav(s: Sound): Uint8Array {
  assertSound("a WAV", s);
  const n = s.left.length;
  const out = new Uint8Array(44 + n * 8);
  const v = new DataView(out.buffer);
  const text = (at: number, word: string): void => {
    for (let i = 0; i < 4; i++) v.setUint8(at + i, word.charCodeAt(i));
  };
  text(0, "RIFF");
  v.setUint32(4, 36 + n * 8, true);
  text(8, "WAVE");
  text(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 3, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 8, true);
  v.setUint16(32, 8, true);
  v.setUint16(34, 32, true);
  text(36, "data");
  v.setUint32(40, n * 8, true);
  s.left.forEach((x, i) => {
    v.setFloat32(44 + i * 8, x, true);
  });
  s.right.forEach((x, i) => {
    v.setFloat32(48 + i * 8, x, true);
  });
  return out;
}

/** The sound of any file ffmpeg reads (a WAV, a track, a finished film) as stereo at `RATE`. */
export async function decodeSound(file: string): Promise<Sound> {
  const bytes = await readFfmpeg([
    ...["-v", "error", "-i", resolve(file), "-vn"],
    ...["-f", "f32le", "-ac", "2", "-ar", String(RATE), "-"],
  ]);
  const n = Math.floor(bytes.byteLength / 8);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    left: Float32Array.from({ length: n }, (_, i) => v.getFloat32(i * 8, true)),
    right: Float32Array.from({ length: n }, (_, i) =>
      v.getFloat32(i * 8 + 4, true),
    ),
  };
}
