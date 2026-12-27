import { describe, expect, it } from "vitest";

import { attention, graph } from "../../src/scene/cover-art-graph.js";
import { countTag, drawArt, overSeeds } from "../helpers/cover-art.js";

const LOOKS = { graph, attention };

describe("the looks drawn from graphs", () => {
  it.each(Object.entries(LOOKS))(
    "%s repeats itself for the same data, and moves with the item's drift and the family's seed",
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

  it("graph sends two bands from every node of a layer of three", () => {
    for (const { body } of overSeeds(graph, 12)) {
      const bands = countTag(body, "path");
      expect(bands % 6).toBe(0);
      expect(bands).toBeGreaterThanOrEqual(12);
      // The ground, the page, and a bar for each node the bands reach.
      expect(countTag(body, "rect")).toBe(2 + bands / 2);
    }
  });

  it("attention draws its arcs on both sides of one line", () => {
    for (const { body } of overSeeds(attention, 12)) {
      expect(body).toMatch(/a[\d.]+ [\d.]+ 0 0 1 /);
      expect(body).toMatch(/a[\d.]+ [\d.]+ 0 0 0 /);
      expect(countTag(body, "path")).toBeGreaterThan(8);
    }
  });
});
