import { VisError } from "../core/errors.js";

/** What a room of two seconds needs. Larger than this, the turns are made again each time: they would stay in memory for good. */
const KEEP = 2 ** 18;
/** The turns of a transform of `n`: made once, because a film needs the same few sizes again and again. */
const turns = new Map<number, { c: Float64Array; s: Float64Array }>();
function turnsOf(n: number): { c: Float64Array; s: Float64Array } {
  const known = turns.get(n);
  if (known) return known;
  const c = new Float64Array(n / 2);
  const s = new Float64Array(n / 2);
  for (let k = 0; k < n / 2; k++) {
    c[k] = Math.cos((2 * Math.PI * k) / n);
    s[k] = Math.sin((2 * Math.PI * k) / n);
  }
  if (n <= KEEP) turns.set(n, { c, s });
  return { c, s };
}

/**
 * The Fourier transform in place, radix 2. `inverse` undoes it, scaling
 * included. Both arrays have the same length, a power of two.
 */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (n !== im.length || n < 2 || (n & (n - 1)) !== 0)
    throw new VisError(`fft needs two arrays of 2^k numbers, got ${n}`);
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const r = re[i]!;
      const m = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = r;
      im[j] = m;
    }
  }
  const { c, s } = turnsOf(n);
  const sign = inverse ? 1 : -1;
  for (let half = 1, step = n / 2; half < n; half *= 2, step /= 2)
    for (let block = 0; block < n; block += 2 * half)
      for (let k = 0; k < half; k++) {
        const a = block + k;
        const b = a + half;
        const cos = c[k * step]!;
        const sin = sign * s[k * step]!;
        const x = re[b]! * cos - im[b]! * sin;
        const y = re[b]! * sin + im[b]! * cos;
        re[b] = re[a]! - x;
        im[b] = im[a]! - y;
        re[a]! += x;
        im[a]! += y;
      }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i]! /= n;
      im[i]! /= n;
    }
}

/** The power of two that holds `n`. */
export const powerOfTwo = (n: number): number =>
  2 ** Math.ceil(Math.log2(Math.max(2, n)));

/**
 * `a` played in the room `b`: the convolution, as long as both together. `a`
 * goes through in pieces that stay in the processor's cache, two at a time: one
 * as the real and one as the imaginary part, which a real room never mixes.
 */
export function convolve(a: Float32Array, b: Float32Array): Float32Array {
  if (a.length === 0 || b.length === 0) return new Float32Array(0);
  const n = powerOfTwo(2 * b.length);
  const piece = n - b.length + 1;
  const br = new Float64Array(n);
  const bi = new Float64Array(n);
  br.set(b);
  fft(br, bi);
  const out = new Float32Array(a.length + b.length - 1);
  for (let at = 0; at < a.length; at += 2 * piece) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    re.set(a.subarray(at, at + piece));
    im.set(a.subarray(at + piece, at + 2 * piece));
    fft(re, im);
    for (let i = 0; i < n; i++) {
      const x = re[i]! * br[i]! - im[i]! * bi[i]!;
      im[i] = re[i]! * bi[i]! + im[i]! * br[i]!;
      re[i] = x;
    }
    fft(re, im, true);
    for (let i = 0; i < n; i++) {
      if (at + i < out.length) out[at + i]! += re[i]!;
      if (at + piece + i < out.length) out[at + piece + i]! += im[i]!;
    }
  }
  return out;
}
