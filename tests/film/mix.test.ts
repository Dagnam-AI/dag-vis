import { describe, expect, it } from "vitest";

import {
  addInto,
  automate,
  click,
  cut,
  dbOf,
  eachSide,
  effects,
  gainOf,
  loudness,
  master,
  momentOf,
  noise,
  offsetOf,
  RATE,
  room,
  samplesIn,
  silence,
  together,
  tone,
  truePeak,
  VisError,
} from "./helpers.js";
import type { Cue, Sound } from "./helpers.js";

const top = (x: Float32Array): number =>
  x.reduce((p, v) => Math.max(p, Math.abs(v)), 0);

/** Grows for 0.4 s and falls in 0.1 s: something that goes by. */
const swell = (): Sound =>
  automate(tone(800, 0.5), (t) => (t < 0.4 ? -40 + 100 * t : -200 * (t - 0.4)));

describe("momentOf", () => {
  it("finds the hit, however long the file waits before it", () => {
    for (const before of [0, 0.128, 1.229]) {
      const at = momentOf(click(before), "hit") / RATE;
      expect(at - before).toBeGreaterThanOrEqual(0);
      expect(at - before).toBeLessThan(0.006);
    }
  });

  it("what swells is heard before its peak: the two are not the same", () => {
    const s = swell();
    expect(momentOf(s, "peak") / RATE).toBeCloseTo(0.4, 1);
    expect(momentOf(s, "hit")).toBeLessThan(momentOf(s, "peak") - 1000);
  });

  it("finds it in a sound of any length", () => {
    const long = silence(12 * 60 * RATE);
    addInto(long, click(0), 700 * RATE);
    expect(momentOf(long, "hit") / RATE).toBeCloseTo(700, 1);
  });

  it("refuses silence", () => {
    expect(() => momentOf(silence(RATE), "hit")).toThrow(VisError);
  });
});

describe("effects", () => {
  const o = { seconds: 2, fps: 60 };

  it("lets each sound be heard one frame after the first frame that shows its event", () => {
    const at = 0.64;
    const e = effects([{ at, sound: click(0.3), level: -25 }], o);
    expect(e.placed).toEqual([{ at, heard: 40 / 60 }]);
    expect(momentOf(e.sound, "hit") / RATE).toBeCloseTo(40 / 60, 2);
    expect(e.sound.left).toHaveLength(2 * RATE);
  });

  it("makes sounds equally loud, whatever their files are", () => {
    for (const amp of [0.02, 0.9]) {
      const cue: Cue = { at: 1, sound: click(0.1, 1500, amp), level: -25 };
      expect(loudness(effects([cue], o).sound).momentary).toBeCloseTo(-25, 0);
    }
  });

  it("places what goes by at its loudest", () => {
    const cue: Cue = { at: 1, sound: swell(), level: -25, moment: "peak" };
    const { sound } = effects([cue], o);
    expect(momentOf(sound, "peak") / RATE).toBeCloseTo(61 / 60, 1);
  });

  it("pans at equal power, tunes, and sends into the room", () => {
    const one = (c: Partial<Cue>, r?: Sound): Sound =>
      effects(
        [{ at: 0.5, sound: click(0), level: -25, ...c }],
        r ? { ...o, room: r } : o,
      ).sound;
    const left = one({ pan: -1 });
    expect(top(left.right)).toBeCloseTo(0, 6);
    expect(top(left.left)).toBeCloseTo(top(one({}).left) * Math.SQRT2, 2);
    const late = (s: Sound): number => top(cut(s, RATE, 2 * RATE).left);
    const big = room(1.2);
    expect(late(one({ room: 0.5 }, big))).toBeGreaterThan(
      100 * late(one({}, big)),
    );
    const right = (x: Sound): number => top(cut(x, RATE, 2 * RATE).right);
    expect(right(one({ room: 0.5 }, big))).toBeGreaterThan(1e-5);
    expect(one({ tune: 3 }).left).not.toEqual(one({}).left);
  });

  it("nothing starts or ends with a click, however the file or the film is cut", () => {
    const flat = { left: new Float32Array(RATE).fill(0.5) };
    const sound = { left: flat.left, right: flat.left };
    const e = effects([{ at: 1.5, sound, level: -25 }], o).sound.left;
    const first = e.findIndex((v) => v !== 0);
    expect(Math.abs(e[first]!)).toBeLessThan(0.02 * top(e));
    expect(e.at(-1)).toBe(0);
  });

  it("refuses an event that nobody would hear", () => {
    for (const at of [-1, 1.95, 2, 3, NaN])
      expect(() => effects([{ at, sound: click(0), level: -25 }], o)).toThrow(
        /^cue 0 is at/,
      );
  });

  it("refuses what would only be heard as something wrong", () => {
    const cue = { at: 1, sound: click(0), level: -25 };
    const no = (change: object, message: RegExp, by: object = o): void => {
      expect(() => effects([{ ...cue, ...change }], by as typeof o)).toThrow(
        message,
      );
    };
    no({ level: NaN }, /^cue 0: level/);
    no({ pan: 2 }, /^cue 0: pan/);
    no({ room: 1.5 }, /^cue 0: room/);
    no({ tune: NaN }, /^cue 0: tune/);
    no({ sound: silence(0) }, /^cue 0 needs two sides/);
    no({}, /^seconds/, { seconds: -1, fps: 60 });
    no({}, /^fps/, { seconds: 2, fps: 0 });
    no({}, /^the room needs two sides/, { ...o, room: silence(0) });
  });
});

describe("automate and together", () => {
  it("the level follows the line", () => {
    const s = automate(tone(500, 1), (t) => (t < 0.5 ? 0 : -20));
    expect(top(s.left.subarray(0, samplesIn(0.48)))).toBeCloseTo(0.5, 3);
    expect(top(s.left.subarray(samplesIn(0.52)))).toBeCloseTo(0.05, 3);
  });

  it("lays sounds on top of each other, as long as the longest", () => {
    const all = together(tone(500, 0.1), tone(500, 0.2));
    expect(all.left).toHaveLength(samplesIn(0.2));
    expect(top(all.left)).toBeCloseTo(1, 2);
    expect(together().left).toHaveLength(0);
  });
});

describe("master", () => {
  const want = { loudness: -16, peak: -1 };

  it("is as loud as asked and never above the peak, whatever goes in", () => {
    // clicks 30 dB above a quiet bed: turning it up to -16 would put them at +7
    const spiky = noise(4, 0.02);
    for (const at of [1, 2, 3]) addInto(spiky, click(0, 900, 0.6), at * RATE);
    for (const s of [noise(4, 0.001), tone(300, 4, 0.9), spiky]) {
      const out = master(s, want);
      expect(Math.abs(loudness(out).integrated + 16)).toBeLessThan(0.1);
      expect(truePeak(out)).toBeLessThanOrEqual(-1 + 1e-4);
    }
  });

  it("keeps under the peak also where the curve rises far above its samples", () => {
    const s = eachSide(noise(10, 0.17), (x) => x);
    s.left[2 * RATE] = 1;
    for (let i = 0; i < 96; i++)
      s.left[6 * RATE + i] = 0.9 * (i % 4 < 2 ? 1 : -1);
    expect(truePeak(master(s, want))).toBeLessThanOrEqual(-1 + 1e-4);
  });

  it("turns peaks down also when the loudness is right already", () => {
    const s = noise(8, 0.05);
    for (let at = 1; at < 8; at++) s.left[at * RATE] = 1.2;
    const off = gainOf(-16 - loudness(s).integrated);
    const out = master(
      eachSide(s, (x) => x.map((v) => v * off)),
      want,
    );
    expect(Math.abs(loudness(out).integrated + 16)).toBeLessThan(0.1);
    expect(truePeak(out)).toBeLessThanOrEqual(-1 + 1e-4);
  });

  it("turns the first and the last moment down as it does the rest", () => {
    const x = master(tone(1000, 1, 0.9), { loudness: 0, peak: -6 }).left;
    const middle = top(x.subarray(RATE / 2, RATE / 2 + 240));
    expect(top(x.subarray(0, 240)) / middle).toBeCloseTo(1, 1);
    expect(top(x.subarray(-240)) / middle).toBeCloseTo(1, 1);
  });

  it("turns down smoothly: nothing is cut flat", () => {
    const s = tone(300, 2, 0.9);
    const out = master(s, { loudness: -3, peak: -6 });
    const high = top(out.left);
    const flat = out.left.filter((v) => Math.abs(v) > high * 0.9999).length;
    expect(flat).toBeLessThan(out.left.length / 50);
    expect(dbOf(high)).toBeLessThanOrEqual(-6);
  });
});

describe("offsetOf", () => {
  it("finds how much later a copy is, or how much earlier", () => {
    const s = noise(0.5);
    const late = silence(RATE);
    addInto(late, s, samplesIn(0.021), gainOf(-6));
    expect(offsetOf(late, s)).toBeCloseTo(0.021, 6);
    expect(offsetOf(s, late)).toBeCloseTo(-0.021, 6);
    const long = silence(samplesIn(3.5));
    addInto(long, s, samplesIn(2.8));
    expect(offsetOf(long, s)).toBeCloseTo(2.8, 6);
  });
});
