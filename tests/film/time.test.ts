import { describe, expect, it } from "vitest";

import {
  bezier,
  during,
  EASE,
  frameOf,
  keyframes,
  progress,
  VisError,
} from "./helpers.js";

describe("easing", () => {
  it.each(Object.entries(EASE))(
    "%s goes from 0 to 1, never back, and stays there",
    (_, ease) => {
      expect([ease(-1), ease(0), ease(1), ease(2)]).toEqual([0, 0, 1, 1]);
      let before = 0;
      for (let x = 0; x <= 1; x += 0.01) {
        expect(ease(x)).toBeGreaterThanOrEqual(before - 1e-9);
        before = ease(x);
      }
    },
  );

  it("is never more than 1, not by a rounding either", () => {
    for (const ease of Object.values(EASE))
      for (let left = 1e-7; left < 1e-3; left *= 1.001)
        expect(ease(1 - left)).toBeLessThanOrEqual(1);
  });

  it("solves a cubic-bezier for its x, as CSS does", () => {
    expect(bezier(0, 0, 1, 1)(0.3)).toBeCloseTo(0.3, 9);
    expect(bezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 4);
  });

  it("lets the camera start and stop without a corner in its speed or its acceleration", () => {
    const d = 1e-4;
    const speed = (x: number): number =>
      (EASE.camera(x + d) - EASE.camera(x)) / d;
    expect(speed(0)).toBeLessThan(1e-4);
    expect(speed(1 - d)).toBeLessThan(1e-4);
    expect((speed(d) - speed(0)) / d).toBeLessThan(0.02);
    expect(EASE.camera(0.5)).toBe(0.5);
  });
});

describe("moments", () => {
  it("progress is 0 before, 1 after, and eased between", () => {
    expect(progress(1, 2, 0.5)).toBe(0);
    expect(progress(2.25, 2, 0.5)).toBeCloseTo(0.5, 9);
    expect(progress(2.25, 2, 0.5, EASE.linear)).toBe(0.5);
    expect(progress(3, 2, 0.5)).toBe(1);
  });

  it("a move of no length is a cut", () => {
    for (const ease of Object.values(EASE))
      expect([0.99, 1, 1.01].map((t) => progress(t, 1, 0, ease))).toEqual([
        0, 1, 1,
      ]);
  });

  it("during comes and goes", () => {
    expect([1, 3, 6].map((t) => during(t, 2, 5))).toEqual([0, 1, 0]);
    expect(during(5.5, 2, 5, 0.2, 1)).toBeCloseTo(0.5, 9);
  });

  it("keyframes holds both ends and eases each stretch by its own stop", () => {
    const stops = [
      [1, 10],
      [2, 20, EASE.linear],
      [4, 0],
    ] as const;
    expect([0, 1, 1.25, 2, 3, 4, 9].map((t) => keyframes(t, stops))).toEqual([
      10,
      10,
      12.5,
      20,
      expect.closeTo(10, 9),
      0,
      0,
    ]);
    expect(() => keyframes(1, [])).toThrow(VisError);
  });

  it("frameOf is the first frame that shows a moment", () => {
    expect([0, 0.1, 0.101, 0.64].map((t) => frameOf(t, 60))).toEqual([
      0, 6, 7, 39,
    ]);
  });
});
