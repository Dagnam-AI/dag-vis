import { VisError } from "../core/errors.js";
import { bounded, finite, positive } from "../core/validate.js";
import { convolve, fft, powerOfTwo } from "./fft.js";
import { loudness, peaks, truePeak } from "./loudness.js";
import {
  addInto,
  assertSound,
  eachSide,
  fade,
  gainOf,
  RATE,
  retune,
  samplesIn,
  silence,
} from "./sound.js";
import type { Sound } from "./sound.js";
import { frameOf } from "./time.js";

/** 5 ms: short enough to place a click, long enough to skip its first crossing. */
const WINDOW = RATE / 200;

/** The level of each 5 ms of both sides together, as a factor. */
function envelope(s: Sound): number[] {
  const n = Math.ceil(s.left.length / WINDOW);
  return Array.from({ length: n }, (_, k) => {
    let sum = 0;
    const end = Math.min(s.left.length, (k + 1) * WINDOW);
    for (let i = k * WINDOW; i < end; i++)
      sum += s.left[i]! ** 2 + s.right[i]! ** 2;
    return Math.sqrt(sum / (2 * WINDOW));
  });
}

/**
 * The sample at which a sound happens. `hit`: where it first comes within 6 dB
 * of its loudest, which is what a tap or a landing is heard as. `peak`: where
 * it is loudest, for what swells and goes by. Files start up to a second
 * before either, so nothing is ever placed by its start.
 */
export function momentOf(s: Sound, at: "hit" | "peak"): number {
  const e = envelope(s);
  const top = e.reduce((a, b) => Math.max(a, b), 0);
  const k = e.findIndex((v) => v > 0 && v >= (at === "peak" ? top : top / 2));
  if (k < 0) throw new VisError("a sound with nothing in it has no moment");
  let best = k * WINDOW;
  let high = 0;
  for (let i = best; i < Math.min(s.left.length, (k + 1) * WINDOW); i++) {
    const v = Math.max(Math.abs(s.left[i]!), Math.abs(s.right[i]!));
    if (v > high) [best, high] = [i, v];
  }
  return best;
}

/** One sound at one event of the picture. */
export interface Cue {
  /** The second it happens in the picture. */
  readonly at: number;
  readonly sound: Sound;
  /** How loud its loudest 0.4 s is, in LUFS, before the room is added. Files of one pack differ by 15 dB, so a gain would mean nothing. */
  readonly level: number;
  /** Default `hit`. */
  readonly moment?: "hit" | "peak";
  /** -1 left to 1 right; default 0. */
  readonly pan?: number;
  /** Semitones up or down; default 0. A little, so that a repeat is not the same again. */
  readonly tune?: number;
  /** How much goes into the room, 0 to 1; default 0. */
  readonly room?: number;
}

export interface Placed {
  readonly at: number;
  /** When it is heard, in seconds: one frame after the first frame that shows the event. */
  readonly heard: number;
}

export interface Effects {
  readonly sound: Sound;
  readonly placed: readonly Placed[];
}

/** Later than this before the end, in seconds, a sound is cut off before it was heard. */
const LAST = 0.05;

export interface EffectsOptions {
  readonly seconds: number;
  readonly fps: number;
  /** The one room every sound stands in, from `room()`. */
  readonly room?: Sound;
}

/**
 * Lays the sounds of a film under its picture. Each is heard one frame after
 * the first frame that shows its event: a sound before its picture is noticed
 * three times sooner than one after it.
 */
export function effects(cues: readonly Cue[], o: EffectsOptions): Effects {
  const n = samplesIn(positive("seconds", o.seconds));
  const fps = positive("fps", o.fps);
  const dry = silence(n);
  const sent = silence(n);
  const placed = cues.map((cue, i) => {
    const name = `cue ${i}`;
    assertSound(name, cue.sound);
    const level = finite(`${name}: level`, cue.level);
    const tune = bounded(`${name}: tune`, cue.tune ?? 0, -48, 48);
    const pan = bounded(`${name}: pan`, cue.pan ?? 0, -1, 1);
    const wet = bounded(`${name}: room`, cue.room ?? 0, 0, 1);
    const moment = Math.round(((frameOf(cue.at, fps) + 1) / fps) * RATE);
    if (!(cue.at >= 0 && moment <= n - samplesIn(LAST)))
      throw new VisError(
        `${name} is at ${cue.at} s: it would be heard outside the film, or in its last ${LAST} s`,
      );
    const s = fade(retune(cue.sound, tune));
    const from = moment - momentOf(s, cue.moment ?? "hit");
    const gain = gainOf(level - loudness(s).momentary);
    const angle = ((pan + 1) * Math.PI) / 4;
    // equal power: as loud on the way across as in the middle
    const sides = [Math.cos(angle), Math.sin(angle)].map(
      (v) => v * Math.SQRT2 * gain,
    ) as [number, number];
    addInto(dry, s, from, ...sides);
    addInto(sent, s, from, sides[0] * wet, sides[1] * wet);
    return { at: cue.at, heard: moment / RATE };
  });
  if (o.room) {
    assertSound("the room", o.room);
    const { left, right } = o.room;
    addInto(
      dry,
      { left: convolve(sent.left, left), right: convolve(sent.right, right) },
      0,
    );
  }
  // what still sounds at the end of the film goes, instead of being cut off with a click
  return { sound: fade(dry), placed };
}

/** The sound with its level following `db`, a function of the second: a fade, a bed that steps back under a word, a silence before the main moment. */
export function automate(s: Sound, db: (t: number) => number): Sound {
  const step = RATE / 100;
  const n = Math.ceil(s.left.length / step) + 1;
  const g = Array.from({ length: n + 1 }, (_, k) => gainOf(db(k / 100)));
  return eachSide(s, (x) =>
    x.map((v, i) => {
      const k = Math.floor(i / step);
      const u = i / step - k;
      return v * (g[k]! * (1 - u) + g[k + 1]! * u);
    }),
  );
}

/** Several sounds on top of each other, as long as the longest. */
export function together(...parts: readonly Sound[]): Sound {
  const all = silence(Math.max(0, ...parts.map((p) => p.left.length)));
  for (const p of parts) addInto(all, p, 0);
  return all;
}

/** Looks ahead and turns down just before a peak, also one between two samples. */
function limit(s: Sound, high: Float32Array, top: number): Sound {
  const reach = samplesIn(0.004);
  const n = s.left.length;
  const need = Float64Array.from(high, (v) => Math.min(1, top / (v + 1e-9)));
  // the lowest gain asked for within reach on either side, then its mean over the same reach
  const low = new Float64Array(n);
  const queue: number[] = [];
  let head = 0;
  for (let i = 0; i < n + reach; i++) {
    if (i < n) {
      while (queue.length > head && need[queue.at(-1)!]! >= need[i]!)
        queue.pop();
      queue.push(i);
    }
    while (queue[head]! < i - 2 * reach) head++;
    if (i >= reach) low[i - reach] = need[queue[head]!]!;
  }
  const gain = new Float64Array(n);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < n + reach; i++) {
    if (i < n) {
      sum += low[i]!;
      count++;
    }
    if (i > 2 * reach) {
      sum -= low[i - 2 * reach - 1]!;
      count--;
    }
    if (i >= reach) gain[i - reach] = sum / count;
  }
  return eachSide(s, (x) => x.map((v, i) => v * gain[i]!));
}

export interface Master {
  /** LUFS over the whole film. */
  readonly loudness: number;
  /** No point between samples is higher, in dBTP. */
  readonly peak: number;
}

/**
 * The finished sound: never above the peak, and as loud as asked as far as the
 * peak allows. A sound that is all peaks cannot be made loud; `checkSound` says so.
 */
export function master(s: Sound, { loudness: aim, peak }: Master): Sound {
  const top = gainOf(peak);
  const louder = (x: Sound, gain: number): Sound =>
    eachSide(x, (side) => side.map((v) => v * gain));
  let out = s;
  // the limiter takes a little loudness away, so look again until it is right
  for (let round = 0; round < 4; round++) {
    const off = aim - loudness(out).integrated;
    if (Math.abs(off) < 0.05 && truePeak(out) <= peak) break;
    out = louder(out, gainOf(off));
    const high = peaks(out);
    if (high.some((v) => v > top)) out = limit(out, high, top * 0.99);
  }
  // turning down bends the curve a little: what is left above the peak takes everything down
  return louder(out, Math.min(1, gainOf(peak - truePeak(out))));
}

/**
 * How many seconds later `heard` is than `meant`: the shift at which the two
 * agree best. An encoder that adds a few milliseconds in front shows up here
 * and nowhere else.
 */
export function offsetOf(heard: Sound, meant: Sound): number {
  const n = powerOfTwo(heard.left.length + meant.left.length);
  const spectrum = (s: Sound): [Float64Array, Float64Array] => {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    s.left.forEach((v, i) => (re[i] = v + s.right[i]!));
    fft(re, im);
    return [re, im];
  };
  const [ar, ai] = spectrum(heard);
  const [br, bi] = spectrum(meant);
  for (let i = 0; i < n; i++) {
    const x = ar[i]! * br[i]! + ai[i]! * bi[i]!;
    ai[i] = ai[i]! * br[i]! - ar[i]! * bi[i]!;
    ar[i] = x;
  }
  fft(ar, ai, true);
  let best = 0;
  ar.forEach((v, i) => {
    if (v > ar[best]!) best = i;
  });
  return (best < heard.left.length ? best : best - n) / RATE;
}
