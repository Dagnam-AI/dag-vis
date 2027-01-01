import { filter, RATE } from "./sound.js";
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
  /** Highest point between samples, in dBTP. */
  readonly truePeak: number;
}

/** LUFS of every 0.4 s, one value a tenth of a second. */
export const momentary = (s: Sound): number[] =>
  windows(tenths(s), 4).map(level);

const mean = (v: readonly number[]): number =>
  v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);

export function loudness(s: Sound): Loudness {
  const p = tenths(s);
  const blocks = windows(p, 4);
  const heard = blocks.filter((v) => level(v) > -70);
  const gate = level(mean(heard)) - 10;
  return {
    integrated: level(mean(heard.filter((v) => level(v) > gate))),
    momentary: level(Math.max(...blocks)),
    shortTerm: level(Math.max(...windows(p, 30))),
    truePeak: truePeak(s),
  };
}

/** Taps a side of the windowed sinc that looks between samples, and the places it looks at. */
const REACH = 12;
const BETWEEN = [0.25, 0.5, 0.75].map((u) =>
  Array.from({ length: 2 * REACH }, (_, k) => {
    const x = k - REACH + 1 - u;
    const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / REACH);
    return (Math.sin(Math.PI * x) / (Math.PI * x)) * w;
  }),
);

/** The highest point of the curve the samples stand for, in dBTP. */
export function truePeak(s: Sound): number {
  let top = 0;
  for (const x of [s.left, s.right]) {
    let high = 0;
    for (const v of x) high = Math.max(high, Math.abs(v));
    top = Math.max(top, high);
    for (let i = 0; i < x.length; i++) {
      // the curve cannot pass the top far from a high sample: skip the quiet ones
      if (Math.abs(x[i]!) < top * 0.5) continue;
      for (const taps of BETWEEN) {
        let sum = 0;
        for (let k = 0; k < taps.length; k++)
          sum += taps[k]! * (x[i + k - REACH + 1] ?? 0);
        top = Math.max(top, Math.abs(sum));
      }
    }
  }
  return 20 * Math.log10(Math.max(top, 1e-10));
}
