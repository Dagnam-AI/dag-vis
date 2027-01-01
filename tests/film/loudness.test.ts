import { describe, expect, it } from "vitest";

import {
  addInto,
  gainOf,
  loudness,
  RATE,
  samplesIn,
  silence,
  together,
  tone,
  truePeak,
} from "./helpers.js";

describe("loudness, as ITU-R BS.1770 and EBU Tech 3341 test it", () => {
  it("a 997 Hz tone at -20 dBFS on both sides is -20 LUFS", () => {
    const l = loudness(tone(997, 5, 0.1));
    expect(l.integrated).toBeCloseTo(-20, 1);
    expect(l.momentary).toBeCloseTo(-20, 1);
    expect(l.shortTerm).toBeCloseTo(-20, 1);
  });

  it("hears low notes as quieter than high ones", () => {
    const at = (hz: number): number => loudness(tone(hz, 2, 0.1)).integrated;
    expect(at(40)).toBeLessThan(at(997) - 4);
    expect(at(4000)).toBeGreaterThan(at(997) + 2);
  });

  it("leaves pauses out of the whole, which is what the two gates are for", () => {
    const loud = tone(997, 3, 0.1);
    const s = silence(samplesIn(20));
    s.left.set(loud.left);
    s.right.set(loud.right);
    expect(loudness(s).integrated).toBeCloseTo(-20, 0);
    const quiet = tone(997, 20, 0.1 * gainOf(-30));
    expect(loudness(together(quiet, loud)).integrated).toBeCloseTo(-20, 0);
  });

  it("measures a click shorter than its window, and silence", () => {
    const l = loudness(tone(997, 0.1, 0.1));
    expect(l.momentary).toBeCloseTo(-26, 0);
    const none = loudness(silence(RATE));
    expect(none.integrated).toBe(-120);
    expect(none.momentary).toBe(-120);
    expect(truePeak(silence(RATE))).toBe(-200);
    expect(loudness(silence(0)).momentary).toBe(-120);
  });

  it("leaves silence out before it asks what is quiet next to the rest", () => {
    // with the silence in the first mean, the second of the two would count too
    const s = silence(samplesIn(20));
    const add = (amp: number, at: number): void => {
      addInto(s, tone(997, 1, amp), samplesIn(at));
    };
    add(0.1, 0);
    add(0.1 * gainOf(-15), 2);
    expect(loudness(s).integrated).toBeGreaterThan(-21);
  });

  it("leaves the unfinished tenth at the end out", () => {
    expect(loudness(tone(997, 0.45, 0.1)).integrated).toBeCloseTo(-20, 1);
  });
});

describe("truePeak", () => {
  it("finds the top between samples, which the samples miss", () => {
    // a quarter of the rate, 45 degrees off: every sample is 3 dB below the top
    const side = Float32Array.from(
      { length: 4800 },
      (_, i) => 0.5 * Math.sin((Math.PI / 2) * i + Math.PI / 4),
    );
    const s = { left: side, right: side };
    expect(20 * Math.log10(Math.max(...side))).toBeCloseTo(-9.03, 1);
    expect(Math.abs(truePeak(s) + 6.02)).toBeLessThan(0.15);
  });

  it("looks after a quiet sample too: the top may lie between it and a high one", () => {
    const side = new Float32Array(400);
    side.set(
      [-1, 0.45, 1, -1, 1].map((v) => v * 0.5),
      200,
    );
    // ffmpeg's own meter says -2.8
    expect(Math.abs(truePeak({ left: side, right: side }) + 2.8)).toBeLessThan(
      0.3,
    );
  });
});
