import { describe, expect, it } from "vitest";

import { mesh, orb, reeded, sun } from "../../src/scene/cover-art-soft.js";
import { countTag, drawArt, overSeeds } from "../helpers/cover-art.js";

const LOOKS = { mesh, orb, reeded, sun };

describe("the soft looks", () => {
  it.each(Object.entries(LOOKS))(
    "%s repeats itself for the same data, and moves with the item's drift",
    (_name, draw) => {
      const still = drawArt(draw, "dark", { drift: [0, 0, 0, 0] });
      expect(drawArt(draw, "dark", { drift: [0, 0, 0, 0] })).toEqual(still);
      expect(
        drawArt(draw, "dark", { drift: [0.5, 0.5, 0.5, 0.5] }),
      ).not.toEqual(still);
      expect(drawArt(draw, "dark", { seed: 5 })).not.toEqual(
        drawArt(draw, "dark", { seed: 6 }),
      );
    },
  );

  it.each(Object.entries(LOOKS))(
    "%s writes only finite numbers, over 40 families in both themes",
    (_name, draw) => {
      for (const { defs, body } of [
        ...overSeeds(draw, 20),
        ...overSeeds(draw, 20, "banner"),
      ])
        expect(defs + body).not.toMatch(/NaN|Infinity|undefined/);
    },
  );

  it("mesh is eight pools of colour over a ground; sun is one gradient", () => {
    expect(countTag(drawArt(mesh).defs, "radialGradient")).toBe(8);
    expect(countTag(drawArt(sun).defs, "radialGradient")).toBe(1);
  });

  it("reeded glass fills the canvas with reeds and lays one repeating sheen on them", () => {
    const { defs, body } = drawArt(reeded);
    expect(countTag(defs, "linearGradient")).toBe(countTag(body, "rect") - 1);
    expect(defs.match(/spreadMethod="repeat"/g)).toHaveLength(1);
  });

  it("orbs are four balls drawn once and placed many times, never touching", () => {
    for (const { defs, body } of overSeeds(orb, 12)) {
      expect(countTag(defs, "circle")).toBe(5);
      const balls = [
        ...body.matchAll(/translate\(([\d.-]+) ([\d.-]+)\) scale\(([\d.]+)\)/g),
      ].map((m) => m.slice(1).map(Number) as [number, number, number]);
      expect(balls.length).toBeGreaterThan(6);
      expect(balls.length).toBeLessThan(40);
      balls.forEach(([x, y, r], i) => {
        for (const [u, v, q] of balls.slice(i + 1))
          expect(Math.hypot(x - u, y - v)).toBeGreaterThan((r + q) * 100);
      });
    }
  });
});
