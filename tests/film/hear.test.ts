import { describe, expect, it } from "vitest";

import {
  addInto,
  checkSound,
  click,
  effects,
  master,
  noise,
  RATE,
  silence,
  together,
  tone,
} from "./helpers.js";
import type { Cue, Sound } from "./helpers.js";

const want = { loudness: -16, peak: -1 };
const film = (
  times: readonly number[],
  hz = 1500,
): ReturnType<typeof effects> =>
  effects(
    times.map((at): Cue => ({ at, sound: click(0, hz), level: -22 })),
    { seconds: 6, fps: 60 },
  );
const faults = (s: Sound): readonly string[] =>
  checkSound(s, film([]), want).faults;
/** The same noise on both sides: nothing is lost in mono. */
const bed = (): Sound => {
  const n = noise(6, 0.1).left;
  return { left: n, right: n.slice() };
};

describe("checkSound", () => {
  it("finds nothing wrong with a quiet bed and a few clear sounds", () => {
    const e = film([1, 2, 3.5]);
    const r = checkSound(master(together(bed(), e.sound), want), e, want);
    expect(r.faults).toEqual([]);
    expect(r.busiest).toBe(1);
    expect(r.phone).toHaveLength(3);
  });

  it("names the wrong loudness and a peak that will clip", () => {
    expect(faults(bed())[0]).toMatch(/^it is -\d+\.\d LUFS, not -16\.0$/);
    const s = bed();
    s.left[RATE] = 1.2;
    expect(faults(s).join()).toMatch(/its peak is .* above -1\.0/);
    const near = master(bed(), { loudness: -16, peak: -1 });
    near.left[RATE] = 0.92;
    expect(faults(near).join()).toMatch(/its peak is -0\.\d dBTP/);
  });

  it("names a sound with a hole in it, and refuses one with a side missing", () => {
    const s = master(bed(), want);
    s.right[RATE] = NaN;
    expect(faults(s)[0]).toBe("some of its samples are not numbers");
    const lame = { left: s.left, right: s.right.subarray(1) };
    expect(() => faults(lame)).toThrow(/two sides of equal length/);
  });

  it("names a burst that jumps out of the rest", () => {
    const quiet = silence(60 * RATE);
    const soft = noise(60, 0.02).left;
    quiet.left.set(soft);
    quiet.right.set(soft);
    addInto(quiet, tone(1000, 3, 0.08), 10 * RATE);
    expect(faults(quiet).join()).toMatch(/loudest 3 s are .* above the rest/);
  });

  it("names what disappears when both sides play from one speaker", () => {
    const a = noise(6).left;
    const s = { left: a, right: a.map((v) => -0.9 * v) };
    expect(faults(s).join()).toMatch(/loses .* LU when both sides/);
  });

  it("names too much at once, and two sounds that stumble", () => {
    const e = film([1, 1.1, 1.5, 1.9]);
    const r = checkSound(e.sound, e, want);
    expect(r.busiest).toBe(4);
    expect(r.faults.join()).toMatch(/4 sounds within one second/);
    expect(r.faults.join()).toMatch(/two sounds are 100 ms apart at 1\.12 s/);
  });

  it("two sounds on one event are one thing that happens", () => {
    const e = film([1, 1]);
    const r = checkSound(e.sound, e, want);
    expect(r.busiest).toBe(1);
    expect(r.faults.join()).not.toMatch(/apart/);
  });

  it("names a sound a phone cannot play, also under music that it can", () => {
    const e = film([1], 90);
    const r = checkSound(together(e.sound, bed()), e, want);
    // 90 Hz through a cut at 600 Hz of 12 dB an octave
    expect(r.phone[0]).toBeGreaterThan(20);
    expect(r.faults.join()).toMatch(/the sound at 1\.00 s is .* on a phone/);
  });
});
