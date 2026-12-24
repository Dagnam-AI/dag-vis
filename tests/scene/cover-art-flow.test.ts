import { describe, expect, it } from "vitest";

import { blobs, paper, ribbons } from "../../src/scene/cover-art-flow.js";
import { countTag, drawArt, overSeeds } from "../helpers/cover-art.js";

const LOOKS = { blobs, paper, ribbons };

describe("the flowing looks", () => {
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

  it("blobs are six wavy shapes", () => {
    expect(countTag(drawArt(blobs).body, "path")).toBe(6);
  });

  it("paper steps through six to eight sheets, each over its own shadow", () => {
    for (const { defs, body } of overSeeds(paper, 12)) {
      const sheets = countTag(defs, "path");
      expect(sheets).toBeGreaterThanOrEqual(6);
      expect(sheets).toBeLessThanOrEqual(8);
      expect(countTag(body, "use")).toBe(sheets * 5);
    }
  });

  it("ribbons draw one band of strands once and repeat it", () => {
    const { defs, body } = drawArt(ribbons);
    expect(countTag(defs, "path")).toBe(23);
    expect(countTag(body, "path")).toBe(0);
    expect(countTag(body, "use") % 7).toBe(0);
  });
});
