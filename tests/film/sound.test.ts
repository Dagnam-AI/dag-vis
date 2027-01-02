import { describe, expect, it } from "vitest";

import {
  convolve,
  noise,
  addInto,
  cut,
  dbOf,
  eachSide,
  fade,
  filter,
  gainOf,
  highCut,
  lowCut,
  bell,
  RATE,
  retune,
  room,
  samplesIn,
  silence,
  tone,
  VisError,
} from "./helpers.js";

const rms = (x: Float32Array): number =>
  Math.sqrt(x.reduce((p, v) => p + v * v, 0) / x.length);
/** How often it crosses zero upwards in a second. */
const pitch = (x: Float32Array): number =>
  (x.filter((v, i) => i > 0 && x[i - 1]! < 0 && v >= 0).length * RATE) /
  x.length;

describe("sound", () => {
  it("decibels and factors are two ways to say one thing", () => {
    expect(gainOf(-20)).toBeCloseTo(0.1, 12);
    expect(dbOf(gainOf(-7.5))).toBeCloseTo(-7.5, 9);
    expect(dbOf(0)).toBe(-200);
  });

  it("addInto adds, and leaves out what falls before or after", () => {
    const to = silence(4);
    const part = {
      left: Float32Array.of(1, 2, 3),
      right: Float32Array.of(1, 1, 1),
    };
    addInto(to, part, -1, 1, 0.5);
    addInto(to, part, 2);
    expect([...to.left]).toEqual([2, 3, 1, 2]);
    expect([...to.right]).toEqual([0.5, 0.5, 1, 1]);
  });

  it("lowCut takes out the low and highCut the high, by 12 dB an octave", () => {
    const at = (hz: number, f: Parameters<typeof filter>[1]): number => {
      const x = tone(hz, 0.5).left;
      return dbOf(rms(filter(x, f).subarray(9600)) / rms(x.subarray(9600)));
    };
    expect(at(1000, lowCut(1000))).toBeCloseTo(-3, 1);
    expect(at(250, lowCut(1000))).toBeLessThan(-23);
    expect(at(8000, lowCut(1000))).toBeCloseTo(0, 1);
    expect(at(4000, highCut(1000))).toBeLessThan(-23);
    expect(at(100, highCut(1000))).toBeCloseTo(0, 1);
    for (const hz of [0, RATE / 2, NaN])
      expect(() => lowCut(hz)).toThrow(VisError);
  });

  it("bell lifts or lowers what is round its middle, and leaves the rest", () => {
    const at = (hz: number, db: number): number => {
      const x = tone(hz, 0.5).left;
      const heard = filter(x, bell(2000, db));
      return dbOf(rms(heard.subarray(9600)) / rms(x.subarray(9600)));
    };
    expect(at(2000, -6)).toBeCloseTo(-6, 2);
    expect(at(2000, 4)).toBeCloseTo(4, 2);
    for (const far of [60, 16000])
      expect(Math.abs(at(far, -6))).toBeLessThan(0.3);
    expect(() => bell(0, -6)).toThrow(VisError);
  });

  it("retune changes the pitch by semitones and the length with it", () => {
    const s = tone(440, 0.5);
    expect(retune(s, 0)).toBe(s);
    const up = retune(s, 12);
    expect(up.left.length).toBe(samplesIn(0.25));
    expect(pitch(up.left)).toBeCloseTo(880, -1);
    expect(rms(up.left)).toBeCloseTo(rms(s.left), 2);
    expect(pitch(retune(s, -12).left)).toBeCloseTo(220, -1);
  });

  it("fade starts and ends at nothing and leaves the middle alone", () => {
    const s = eachSide(silence(RATE), (x) => x.fill(1));
    const f = fade(s, 0.1, 0.2).left;
    expect([f[0], f[RATE / 2], f[RATE - 1]]).toEqual([0, 1, 0]);
    expect(f[samplesIn(0.05)]).toBeCloseTo(0.5, 3);
    expect(fade(s, 0, 0).left[1]).toBe(1);
  });

  it("cut keeps what is between two samples", () => {
    const s = {
      left: Float32Array.of(1, 2, 3),
      right: Float32Array.of(4, 5, 6),
    };
    expect([...cut(s, 1, 9).right]).toEqual([5, 6]);
    expect([...cut(s, -5, 1).left]).toEqual([1]);
  });

  it("a room dies away, differs from side to side and is the same every time", () => {
    const r = room(0.4, 7);
    const n = r.left.length;
    expect(rms(r.left.subarray(n - n / 10))).toBeLessThan(
      rms(r.left.subarray(0, n / 10)) / 200,
    );
    expect(r.left).not.toEqual(r.right);
    expect(room(0.4, 7)).toEqual(r);
    expect(room().left.length).toBe(samplesIn(0.45));
  });

  it("a room gives back about what it gets, less of what is high, and ever less as it goes", () => {
    const { left: r } = room();
    const back = (...band: Parameters<typeof filter>[1][]): number => {
      const x = band.reduce(filter, noise(1).left);
      return dbOf(rms(convolve(x, r).subarray(0, x.length)) / rms(x));
    };
    expect(Math.abs(back(lowCut(400), highCut(1200)))).toBeLessThan(2);
    expect(back(lowCut(9000), lowCut(9000))).toBeLessThan(-10);
    const high = (part: number): number => {
      const x = r.subarray((part * r.length) / 5, ((part + 1) * r.length) / 5);
      return rms(filter(x, lowCut(2500))) / rms(x);
    };
    expect(high(4)).toBeLessThan(0.7 * high(0));
  });
});
