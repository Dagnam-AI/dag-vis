import { dbOf, filter, RATE } from "./sound.js";
import type { Biquad, Sound } from "./sound.js";

/** ITU-R BS.1770 at 48 kHz: the head's shelf, then the low cut. */
const SHELF: Biquad = [
  1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241,
  0.73248077421585,
];
const LOW: Biquad = [1, -2, 1, -1.99004745483398, 0.99007225036621];
/** Nothing is quieter than this. */
const SILENT = -120;
const STEP = RATE / 10;

const level = (power: number): number =>
  Math.max(SILENT, -0.691 + 10 * Math.log10(Math.max(power, 1e-20)));

/** The weighted power of each tenth of a second; the last one may be short. */
function tenths(s: Sound): number[] {
  const sides = [s.left, s.right].map((x) => filter(filter(x, SHELF), LOW));
  return Array.from({ length: Math.ceil(s.left.length / STEP) }, (_, k) =>
    sides.reduce((sum, x) => {
      const part = x.subarray(k * STEP, (k + 1) * STEP);
      return sum + part.reduce((p, v) => p + v * v, 0) / STEP;
    }, 0),
  );
}

/** The mean power of `size` tenths from each tenth on. What comes after the end is silence. */
const windows = (p: readonly number[], size: number): number[] =>
  Array.from({ length: Math.max(1, p.length - size + 1) }, (_, i) => {
    return p.slice(i, i + size).reduce((a, b) => a + b, 0) / size;
  });

export interface Loudness {
  /** LUFS over the whole sound, with both gates. */
  readonly integrated: number;
  /** The loudest 0.4 s and the loudest 3 s, in LUFS. */
  readonly momentary: number;
  readonly shortTerm: number;
}

const mean = (v: readonly number[]): number =>
  v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);

export function loudness(s: Sound): Loudness {
  const p = tenths(s);
  const loudest = (size: number): number =>
    level(windows(p, size).reduce((a, b) => Math.max(a, b), 0));
  // the standard leaves an unfinished tenth at the end out, unless there is nothing else
  const whole = p.slice(0, Math.max(4, Math.floor(s.left.length / STEP)));
  const heard = windows(whole, 4).filter((v) => level(v) > -70);
  const gate = level(mean(heard)) - 10;
  return {
    integrated: level(mean(heard.filter((v) => level(v) > gate))),
    momentary: loudest(4),
    shortTerm: loudest(30),
  };
}

/** Taps a side of the windowed sinc that looks between samples, and the places it looks at. */
const REACH = 12;
const BETWEEN = [0.25, 0.5, 0.75].map((u) =>
  Float64Array.from({ length: 2 * REACH }, (_, k) => {
    const x = k - REACH + 1 - u;
    const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / REACH);
    return (Math.sin(Math.PI * x) / (Math.PI * x)) * w;
  }),
);

/** For each sample the highest point of the curve from there to the next one, on either side. */
export function peaks(s: Sound): Float32Array {
  const high = new Float32Array(s.left.length);
  for (const side of [s.left, s.right]) {
    // silence around it, so that the loop below never looks outside
    const x = new Float32Array(side.length + 2 * REACH);
    x.set(side, REACH);
    for (let i = 0; i < side.length; i++) {
      let top = Math.max(high[i]!, Math.abs(side[i]!));
      for (const taps of BETWEEN) {
        let sum = 0;
        for (let k = 0; k < 2 * REACH; k++) sum += taps[k]! * x[i + k + 1]!;
        top = Math.max(top, Math.abs(sum));
      }
      high[i] = top;
    }
  }
  return high;
}

/** The highest point of the curve the samples stand for, in dBTP. */
export const truePeak = (s: Sound): number =>
  dbOf(peaks(s).reduce((a, b) => Math.max(a, b), 0));
