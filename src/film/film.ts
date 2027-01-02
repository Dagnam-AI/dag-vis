import { VisError } from "../core/errors.js";

/**
 * A film is its picture at every second, and nothing else: no state, no clock
 * and no order, so any frame can be drawn by itself, at any rate, in parallel.
 */
export interface Film {
  /** Lower-case words joined by hyphens: the name of its files. */
  readonly id: string;
  /** Size of the picture in its own units. */
  readonly width: number;
  readonly height: number;
  readonly seconds: number;
  /** The last moment is the first one: it plays round and round without a seam. */
  readonly loops: boolean;
  /** The whole picture at second `t`, as one SVG. */
  draw(t: number): string;
}

/** A stretch in which nothing at all changes. */
export interface Still {
  readonly from: number;
  readonly seconds: number;
}

export interface FilmReport {
  /** What has to be put right, one sentence each. */
  readonly faults: readonly string[];
  readonly frames: number;
  /** The longest stretch in which nothing changes. */
  readonly still: Still;
}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A number that went wrong, inside a tag. Words on screen may say "NaN": those are between tags. */
const BROKEN = /<[^>]*(?:NaN|undefined|Infinity)[^>]*>/;

/**
 * The seconds that the frames of a film show. A film need not last a whole
 * number of frames (23 beats rarely do): the frames are spread evenly over it,
 * so a loop meets itself exactly, and no picture is more than half a frame off.
 */
export function framesOf(film: Film, fps: number): number[] {
  const n = Math.round(film.seconds * fps);
  if (!(n >= 1))
    throw new VisError(`${film.id}: ${film.seconds} s is not one frame long`);
  return Array.from({ length: n }, (_, i) => (i * film.seconds) / n);
}

/**
 * A short name for a picture, 53 bits of it: the pictures of ten minutes are
 * gigabytes, and only whether two are the same is asked.
 */
function nameOf(svg: string): number {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  for (let i = 0; i < svg.length; i++) {
    const code = svg.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a =
    Math.imul(a ^ (a >>> 16), 2246822507) ^
    Math.imul(b ^ (b >>> 13), 3266489909);
  b =
    Math.imul(b ^ (b >>> 16), 2246822507) ^
    Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/**
 * Draws every frame twice, the second time from the end, and says what a
 * render would only show later: a picture that depends on the order it is
 * drawn in, a loop that does not meet itself, a broken number.
 */
export function checkFilm(film: Film, fps = 60): FilmReport {
  const faults: string[] = [];
  if (!ID.test(film.id)) faults.push(`"${film.id}" is not words-with-hyphens`);
  const times = framesOf(film, fps);
  const frames = times.length;
  let broken = -1;
  const shown = times.map((t, i) => {
    const svg = film.draw(t);
    if (broken < 0 && BROKEN.test(svg)) broken = i;
    return nameOf(svg);
  });
  if (broken >= 0) faults.push(`frame ${broken} holds a broken number`);
  // last to first, so that what hangs on the order shows
  const changed = times
    .map((t, i) => ({ t, i }))
    .reverse()
    .filter(({ t, i }) => nameOf(film.draw(t)) !== shown[i])
    .at(-1);
  if (changed)
    faults.push(`frame ${changed.i} is not the same picture when drawn again`);
  if (film.loops && nameOf(film.draw(film.seconds)) !== shown[0])
    faults.push("the last moment is not the first one");

  let [start, from, length] = [0, 0, 1];
  for (let i = 1; i < frames; i++) {
    if (shown[i] !== shown[i - 1]) start = i;
    if (i - start + 1 > length) [from, length] = [start, i - start + 1];
  }
  return {
    faults,
    frames,
    still: { from: from / fps, seconds: (length - 1) / fps },
  };
}
