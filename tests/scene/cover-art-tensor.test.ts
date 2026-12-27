import { describe, expect, it } from "vitest";

import { layers, tensor } from "../../src/scene/cover-art-tensor.js";
import { countTag, drawArt, overSeeds } from "../helpers/cover-art.js";

const LOOKS = { tensor, layers };

describe("the looks drawn from tensors and layers", () => {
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

  it("tensor draws one block of three faces per height and repeats it", () => {
    for (const { defs, body } of overSeeds(tensor, 12)) {
      const heights = countTag(defs, "path") / 3;
      expect(Number.isInteger(heights)).toBe(true);
      expect(heights).toBeGreaterThan(3);
      expect(heights).toBeLessThan(13);
      expect(countTag(body, "use")).toBeGreaterThan(80);
    }
  });

  it("layers stand 17 to 21 sheets in a row, each with a shadow and an edge", () => {
    for (const { body } of overSeeds(layers, 12)) {
      const sheets = countTag(body, "path") / 4;
      expect(sheets).toBeGreaterThanOrEqual(17);
      expect(sheets).toBeLessThanOrEqual(21);
    }
  });
});
