import { VisError } from "../core/errors.js";
import { createRng } from "../core/rng.js";

/** Samples a second of every sound here: what films use. */
export const RATE = 48_000;

/** A stereo sound at `RATE`: both sides are equally long. */
export interface Sound {
  readonly left: Float32Array;
  readonly right: Float32Array;
}

/** Decibels to a factor, and back (silence is -200, not minus infinity). */
export const gainOf = (db: number): number => 10 ** (db / 20);
export const dbOf = (gain: number): number =>
  20 * Math.log10(Math.max(gain, 1e-10));

export const samplesIn = (seconds: number): number =>
  Math.round(seconds * RATE);

/** Nothing, for so many samples. */
export const silence = (samples: number): Sound => ({
  left: new Float32Array(samples),
  right: new Float32Array(samples),
});

/** Both sides have to be there and equally long: everything here counts on it. */
export function assertSound(name: string, s: Sound): void {
  if (s.left.length === 0 || s.left.length !== s.right.length)
    throw new VisError(
      `${name} needs two sides of equal length, got ${s.left.length} and ${s.right.length} samples`,
    );
}

/** The same sound with a function applied to each side. */
export const eachSide = (
  s: Sound,
  f: (side: Float32Array, index: number) => Float32Array,
): Sound => ({ left: f(s.left, 0), right: f(s.right, 1) });

/** Adds `part` onto `to` from sample `at`, louder by a factor for each side. What falls outside is left out. */
export function addInto(
  to: Sound,
  part: Sound,
  at: number,
  left = 1,
  right = left,
): void {
  const from = Math.max(0, -at);
  const end = Math.min(part.left.length, to.left.length - at);
  for (let i = from; i < end; i++) {
    to.left[at + i]! += part.left[i]! * left;
    to.right[at + i]! += part.right[i]! * right;
  }
}

/** Both sides from one speaker, as on most phones. */
export const mono = (s: Sound): Sound => {
  const both = s.left.map((v, i) => (v + s.right[i]!) / 2);
  return { left: both, right: both };
};

/** A second-order filter: what `lowCut`, `highCut` and the loudness weighting are made of. */
export type Biquad = readonly [
  b0: number,
  b1: number,
  b2: number,
  a1: number,
  a2: number,
];

export function filter(x: Float32Array, f: Biquad): Float32Array {
  const [b0, b1, b2, a1, a2] = f;
  const out = new Float32Array(x.length);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    const y = b0 * v + s1;
    s1 = b1 * v - a1 * y + s2;
    s2 = b2 * v - a2 * y;
    out[i] = y;
  }
  return out;
}

const assertHz = (hz: number): void => {
  if (!(hz > 0 && hz < RATE / 2))
    throw new VisError(`a filter needs 0..${RATE / 2} Hz, got ${hz}`);
};
const pass = (hz: number, q: number, high: boolean): Biquad => {
  assertHz(hz);
  const w = (2 * Math.PI * hz) / RATE;
  const c = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const side = (high ? 1 + c : 1 - c) / 2 / a0;
  return [
    side,
    high ? -2 * side : 2 * side,
    side,
    (-2 * c) / a0,
    (1 - alpha) / a0,
  ];
};
/** Takes out what is below `hz` (12 dB an octave). */
export const lowCut = (hz: number, q = Math.SQRT1_2): Biquad =>
  pass(hz, q, true);
/** Takes out what is above `hz` (12 dB an octave). */
export const highCut = (hz: number, q = Math.SQRT1_2): Biquad =>
  pass(hz, q, false);
/** Lifts (or, below 0, lowers) what is round `hz` by `db`, and leaves the rest: a small `q` is a wide bell. */
export function bell(hz: number, db: number, q = 0.7): Biquad {
  assertHz(hz);
  const w = (2 * Math.PI * hz) / RATE;
  const alpha = Math.sin(w) / (2 * q);
  const a = 10 ** (db / 40);
  const a0 = 1 + alpha / a;
  const turn = (-2 * Math.cos(w)) / a0;
  return [
    (1 + alpha * a) / a0,
    turn,
    (1 - alpha * a) / a0,
    turn,
    (1 - alpha / a) / a0,
  ];
}

/** Played faster (higher) or slower (lower) by so many semitones, between samples by a cubic. */
export function retune(s: Sound, semitones: number): Sound {
  if (semitones === 0) return s;
  const step = 2 ** (semitones / 12);
  const n = Math.floor((s.left.length - 1) / step) + 1;
  return eachSide(s, (x) => {
    const at = (i: number): number =>
      x[Math.min(x.length - 1, Math.max(0, i))]!;
    return Float32Array.from({ length: n }, (_, k) => {
      const p = k * step;
      const i = Math.floor(p);
      const u = p - i;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      return (
        b +
        0.5 *
          u *
          (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
      );
    });
  });
}

/** A short ramp at both ends, so that neither clicks. */
export function fade(s: Sound, into = 0.002, out = 0.01): Sound {
  const a = Math.max(1, samplesIn(into));
  const b = Math.max(1, samplesIn(out));
  return eachSide(s, (x) =>
    x.map((v, i) => v * Math.min(1, i / a, (x.length - 1 - i) / b)),
  );
}

/** From one sample to another. */
export const cut = (s: Sound, from: number, to: number): Sound =>
  eachSide(s, (x) => x.slice(Math.max(0, from), to));

/**
 * The echo of one small room: noise that dies away by 60 dB in `seconds`,
 * darker as it goes, other noise on each side. Nothing is recorded, so nothing
 * needs a licence. On average, what is sent into it between 220 and
 * 1800 Hz comes back as loud, and what is above or below that quieter.
 */
export function room(seconds = 0.45, seed = 1): Sound {
  const n = samplesIn(seconds);
  const side = (i: number): Float32Array => {
    const rng = createRng(seed + i);
    const raw = Float32Array.from(
      { length: n },
      (_, k) => (rng.next() * 2 - 1) * 10 ** ((-3 * k) / n),
    );
    const power = Math.sqrt(raw.reduce((sum, v) => sum + v * v, 0));
    const air = filter(raw, lowCut(220));
    const bright = filter(air, highCut(5200));
    const dark = filter(air, highCut(1800));
    return bright.map((v, k) => (v + (dark[k]! - v) * (k / n)) / power);
  };
  return { left: side(0), right: side(1) };
}
