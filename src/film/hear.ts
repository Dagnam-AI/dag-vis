import { loudness, truePeak } from "./loudness.js";
import type { Loudness } from "./loudness.js";
import type { Effects, Master } from "./mix.js";
import {
  assertSound,
  cut,
  dbOf,
  eachSide,
  filter,
  lowCut,
  mono,
  samplesIn,
} from "./sound.js";
import type { Sound } from "./sound.js";

export interface SoundReport extends Loudness {
  /** What has to be put right, one sentence each. */
  readonly faults: readonly string[];
  /** Highest point between samples, in dBTP. */
  readonly truePeak: number;
  /** LUFS lost when both sides play from one speaker. */
  readonly monoLoss: number;
  /** Most sounds that start within one second. */
  readonly busiest: number;
  /** For each event: how much quieter it gets in dB on a speaker that plays nothing below 600 Hz. */
  readonly phone: readonly number[];
}

/** Limits of `checkSound`: what the makers of films and the broadcast rules agree on. */
const LIMITS = {
  /** How far the loudness may be from the one asked for. */
  loudness: 0.5,
  /** The loudest 3 s above the whole. */
  burst: 5,
  /** Two sides that have nothing in common lose 3; a mix has its bass and its hits in the middle. */
  mono: 2,
  aSecond: 3,
  /** Closer than this, two sounds are heard as one that stumbles. */
  apart: 0.16,
  /** A sound that loses more than this on a phone is not there. */
  phone: 12,
} as const;

const power = (s: Sound): number =>
  [s.left, s.right].reduce(
    (sum, x) => x.reduce((p, v) => p + v * v, sum),
    1e-12,
  );

/**
 * Listens to the finished sound `s` with numbers, because whoever makes a film in code cannot hear it.
 * It finds what is measurably wrong (too loud, gone on a phone, gone in mono,
 * too much at once); whether it is any good takes a person with ears.
 */
export function checkSound(
  s: Sound,
  events: Effects,
  want: Master,
): SoundReport {
  assertSound("the sound", s);
  const l = loudness(s);
  const peak = truePeak(s);
  const broken = [s.left, s.right].some((x) => !x.every(Number.isFinite));
  const monoLoss = l.integrated - loudness(mono(s)).integrated;
  // two sounds on one event are one thing that happens
  const times = [...new Set(events.placed.map((p) => p.heard))].sort(
    (a, b) => a - b,
  );
  const busiest = Math.max(
    0,
    ...times.map((t) => times.filter((u) => u >= t && u < t + 1).length),
  );
  const high = lowCut(600);
  // by themselves: under music every event would seem to be there
  const small = eachSide(events.sound, (x) => filter(x, high));
  const phone = events.placed.map(({ heard }) => {
    const from = samplesIn(heard);
    const around = (x: Sound): number =>
      power(cut(x, from, from + samplesIn(0.2)));
    return dbOf(Math.sqrt(around(events.sound) / around(small)));
  });
  const faults: string[] = [];
  const say = (wrong: boolean, text: string): void => {
    if (wrong) faults.push(text);
  };
  const f = (v: number): string => v.toFixed(1);
  say(broken, "some of its samples are not numbers");
  say(
    Math.abs(l.integrated - want.loudness) > LIMITS.loudness,
    `it is ${f(l.integrated)} LUFS, not ${f(want.loudness)}`,
  );
  say(
    peak > want.peak + 0.05,
    `its peak is ${f(peak)} dBTP, above ${f(want.peak)}`,
  );
  say(
    l.shortTerm > l.integrated + LIMITS.burst,
    `its loudest 3 s are ${f(l.shortTerm - l.integrated)} LU above the rest`,
  );
  say(
    monoLoss > LIMITS.mono,
    `it loses ${f(monoLoss)} LU when both sides play from one speaker`,
  );
  say(
    busiest > LIMITS.aSecond,
    `${busiest} sounds within one second; ${LIMITS.aSecond} is the most`,
  );
  times.forEach((t, i) => {
    const before = times[i - 1];
    say(
      before !== undefined && t - before < LIMITS.apart - 1e-6,
      `two sounds are ${((t - (before ?? 0)) * 1000).toFixed(0)} ms apart at ${t.toFixed(2)} s`,
    );
  });
  events.placed.forEach(({ at }, i) => {
    const loss = Number(phone[i]);
    say(
      loss > LIMITS.phone,
      `the sound at ${at.toFixed(2)} s is ${f(loss)} dB quieter on a phone`,
    );
  });
  return { ...l, faults, truePeak: peak, monoLoss, busiest, phone };
}
