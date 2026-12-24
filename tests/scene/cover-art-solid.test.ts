import { describe, expect, it } from "vitest";

import { rings, tubes } from "../../src/scene/cover-art-solid.js";
import { countTag, drawArt, overSeeds } from "../helpers/cover-art.js";

const LOOKS = { rings, tubes };

describe("the looks with volume", () => {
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

  it("rings draw five colourings once and link them by halves", () => {
    const { defs, body } = drawArt(rings);
    expect(countTag(defs, "clipPath")).toBe(2);
    expect(countTag(body, "circle")).toBe(0);
    // Every ring shows both of its halves.
    expect(countTag(body, "use") % 2).toBe(0);
    expect(countTag(body, "use")).toBeGreaterThan(20);
  });

  it("tubes are five to seven paths of seven layers", () => {
    for (const { defs, body } of overSeeds(tubes, 12)) {
      const count = countTag(defs, "path");
      expect(count).toBeGreaterThanOrEqual(5);
      expect(count).toBeLessThanOrEqual(7);
      expect(countTag(body, "use")).toBe(count * 7);
    }
  });
});
