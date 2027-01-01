import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { VisError } from "../../src/core/index.js";
import {
  effects,
  loudness,
  offsetOf,
  RATE,
  silence,
} from "../../src/film/index.js";
import {
  decodeSound,
  encodeWav,
  FILM_CODECS,
  FONT_FILES,
  renderFilm,
} from "../../src/node/index.js";
import { click, film, tone } from "../film/helpers.js";
import { bin, hasEncoder, onCi } from "./ffmpeg-helpers.js";

let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "film-test-"));
});
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});
const out = (name = "a.mp4"): string => join(dir, name);

/** One pixel of one frame as a player sees it: converted back by the tags in the file. */
function pixel(file: string, frame: number, x: number, y: number): number[] {
  const raw = execFileSync("ffmpeg", [
    ...["-v", "error", "-i", file, "-vf"],
    `select=eq(n\\,${frame}),crop=2:2:${x}:${y},scale=flags=accurate_rnd+full_chroma_int,format=rgb24`,
    ...["-frames:v", "1", "-f", "rawvideo", "-"],
  ]);
  return [...raw.subarray(0, 3)];
}
const probe = (file: string, entries: string): string =>
  execFileSync("ffprobe", [
    ...["-v", "error", "-select_streams", "v:0", "-count_frames"],
    ...["-show_entries", `stream=${entries}`, "-of", "csv=p=0", file],
  ])
    .toString()
    .trim();

const ENCODER = { h264: "libx264", av1: "libsvtav1" } as const;
const noFfmpeg = bin === undefined && !onCi;

describe.skipIf(noFfmpeg)("renderFilm", () => {
  it.each(FILM_CODECS.filter((c) => hasEncoder(ENCODER[c])))(
    "%s: every frame in order, in the colours it was drawn in, and says which they are",
    async (codec) => {
      const r = await renderFilm(film(), { out: out(), codec, width: 256 });
      expect(r).toEqual({
        out: out(),
        frames: 60,
        width: 256,
        height: 160,
        sha256: createHash("sha256").update(readFileSync(out())).digest("hex"),
      });
      expect(
        probe(
          out(),
          "width,height,color_range,color_space,color_transfer,color_primaries,nb_read_frames",
        ),
      ).toBe("256,160,tv,bt709,bt709,bt709,60");
      // the square is right of the middle at a quarter of its round and left of it at three
      const pink = [0xf0, 0x2f, 0xc2];
      const near = (got: number[], want: number[]): void => {
        got.forEach((v, i) => {
          expect(Math.abs(v - want[i]!)).toBeLessThanOrEqual(2);
        });
      };
      near(pixel(out(), 15, 176, 80), pink);
      near(pixel(out(), 45, 80, 80), pink);
      near(pixel(out(), 15, 80, 80), [0x10, 0x10, 0x10]);
    },
  );

  it("puts the sound under the picture to the sample, as loud as it was", async () => {
    const { sound } = effects(
      [
        { at: 0.2, sound: click(0.1), level: -20 },
        { at: 0.7, sound: click(0), level: -24 },
      ],
      { seconds: 1, fps: 60 },
    );
    await renderFilm(film(), { out: out(), sound });
    const heard = await decodeSound(out());
    expect(Math.abs(offsetOf(heard, sound))).toBeLessThan(0.001);
    expect(loudness(heard).momentary).toBeCloseTo(loudness(sound).momentary, 0);
    expect(heard.left.length / RATE).toBeCloseTo(1, 1);
  });

  it("draws a picture that does not change once", async () => {
    let drawn = 0;
    const still = film({
      draw: () => {
        drawn++;
        return film().draw(0);
      },
    });
    const r = await renderFilm(still, { out: out(), fps: 10, ahead: 2 });
    expect([r.frames, r.width, drawn]).toEqual([10, 128, 10]);
  });

  it("draws words, in a font of your own too", async () => {
    const words = (t: number): string =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><text y="30" font-family="Inter">${t.toFixed(1)}</text></svg>`;
    const r = await renderFilm(film({ draw: words }), {
      out: out(),
      fps: 10,
      fontFiles: [FONT_FILES[0]!],
    });
    expect(r.frames).toBe(10);
  });

  it("reads no file that a picture names", async () => {
    const draw = (): string =>
      `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><image href="secret.png"/></svg>`;
    await expect(renderFilm(film({ draw }), { out: out() })).rejects.toThrow(
      /frame 0: .*href/,
    );
  });

  it("leaves the old file and nothing else when a frame cannot be drawn", async () => {
    writeFileSync(out("keep.mp4"), "old");
    const before = readdirSync(dir).sort();
    const draw = (t: number): string =>
      t > 0.5
        ? `<svg xmlns="http://www.w3.org/2000/svg"><g></svg>`
        : film().draw(t);
    await expect(
      renderFilm(film({ draw }), { out: out("keep.mp4"), fps: 10 }),
    ).rejects.toThrow(/^a-square: frame 6: /);
    expect(readFileSync(out("keep.mp4"), "utf8")).toBe("old");
    expect(readdirSync(dir).sort()).toEqual(before);
  });

  it("refuses a frame of another shape and words no font can draw", async () => {
    const tall = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>`;
    await expect(
      renderFilm(film({ draw: () => tall }), { out: out() }),
    ).rejects.toThrow(/frame 0: it is 128x128, not 128x80/);
    const kanji = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="40"><text>層</text></svg>`;
    await expect(
      renderFilm(film({ draw: () => kanji }), { out: out() }),
    ).rejects.toThrow(/cannot draw "層"/);
  });

  it("refuses what would only go wrong later", async () => {
    const no = async (
      o: object,
      message: RegExp,
      f = film(),
    ): Promise<void> => {
      await expect(renderFilm(f, { out: out(), ...o })).rejects.toThrow(
        message,
      );
    };
    await no({ out: out("a.mov") }, /must end in \.mp4/);
    await no({ codec: "vp9" }, /codec must be h264\|av1/);
    await no({ fps: 61 }, /fps/);
    await no({ crf: 99 }, /crf/);
    await no({ width: 63 }, /even sides, got 63x39/);
    await no({ ahead: 0 }, /ahead/);
    await no(
      { sound: silence(RATE * 2) },
      /sound lasts 2\.000 s, the film 1 s/,
    );
    expect(existsSync(out("a.mov"))).toBe(false);
  });
});

describe.skipIf(noFfmpeg)("sound files", () => {
  it("a WAV comes back as it went in", async () => {
    const s = tone(440, 0.1);
    writeFileSync(out("s.wav"), encodeWav(s));
    const back = await decodeSound(out("s.wav"));
    expect(back.left).toEqual(s.left);
    expect(back.right).toEqual(s.right);
  });

  it("says what is wrong with a file that is not a sound", async () => {
    writeFileSync(out("x.wav"), "not a sound");
    await expect(decodeSound(out("x.wav"))).rejects.toThrow(VisError);
    await expect(decodeSound(out("none.wav"))).rejects.toThrow(/ffmpeg failed/);
  });
});
