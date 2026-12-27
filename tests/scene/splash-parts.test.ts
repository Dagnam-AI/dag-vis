import { describe, expect, it } from "vitest";

import { LOGO } from "../../src/brand/logo.js";
import {
  MARK,
  MARK_PATH,
  footer,
  markAt,
  wordmark,
} from "../../src/scene/splash-parts.js";
import { FRONT } from "../../src/scene/splash-types.js";
import type { SplashInk } from "../../src/scene/splash-types.js";

const ink: SplashInk = {
  bg: "#fff",
  fg: "#000",
  line: "#ddd",
  accent: "#f00",
  signal: ["#1", "#2", "#3", "#4"],
  font: "moonhouse",
};
const numbers = (s: string): number[] =>
  (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

describe("splash parts", () => {
  it("the short mark has every point of the logo, within a twentieth of a unit, in half the bytes", () => {
    const full = numbers(LOGO.path);
    const short = numbers(MARK_PATH);
    expect(short).toHaveLength(full.length);
    short.forEach((n, i) => {
      expect(Math.abs(n - full[i]!)).toBeLessThanOrEqual(0.0501);
    });
    expect(MARK_PATH.length).toBeLessThan(LOGO.path.length * 0.7);
  });

  it("MARK is the box of the ink", () => {
    const points = numbers(MARK_PATH);
    const xs = points.filter((_, i) => i % 2 === 0);
    const ys = points.filter((_, i) => i % 2 === 1);
    expect(Math.min(...xs)).toBeCloseTo(MARK.x, -0.5);
    expect(Math.max(...xs)).toBeCloseTo(MARK.x + MARK.width, -0.5);
    expect(Math.min(...ys)).toBeCloseTo(MARK.y, -0.5);
    expect(Math.max(...ys)).toBeCloseTo(MARK.y + MARK.height, -0.5);
  });

  it("markAt scales the ink to a width", () => {
    expect(markAt(10, 20, 307)).toBe(
      "translate(10 20) scale(0.5) translate(-206 -308)",
    );
  });

  it("the wordmark is centred, its suffix in the accent, its fill optional", () => {
    const at = (size: number): number =>
      Number(/ x="([\d.-]+)"/.exec(wordmark(ink, { x: 200, y: 9, size }))![1]);
    // Twice the size starts twice as far from the centre.
    expect(200 - at(40)).toBeCloseTo(2 * (200 - at(20)), 2);
    const plain = wordmark(ink, { x: 200, y: 9, size: 40 });
    expect(plain).toContain('DAGNAM<tspan fill="#f00">.AI</tspan>');
    expect(plain).toContain('fill="#000"');
    expect(wordmark(ink, { x: 200, y: 9, size: 40, fill: "#abc" })).toContain(
      'fill="#abc"',
    );
  });

  it("the footer stands still inside the front box", () => {
    const layer = footer(ink);
    expect(layer.box).toBe("front");
    expect(layer.animation).toBeUndefined();
    expect(Number(/ y="([\d.]+)"/.exec(layer.body)![1])).toBeLessThan(
      FRONT.height,
    );
  });
});
