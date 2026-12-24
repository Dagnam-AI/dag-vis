import { describe, expect, it } from "vitest";

import {
  bars,
  capsules,
  fan,
  petals,
  pills,
} from "../../src/scene/cover-art-shapes.js";
import { countTag, drawArt, overSeeds } from "../helpers/cover-art.js";

const LOOKS = { bars, capsules, fan, petals, pills };

describe("the shape looks", () => {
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

  it("places only shapes that can touch the canvas", () => {
    for (const draw of [pills, capsules, petals])
      for (const { body } of overSeeds(draw, 12)) {
        const placed = countTag(body, "use") + countTag(body, "rect") - 1;
        expect(placed).toBeGreaterThan(8);
        expect(placed).toBeLessThan(80);
      }
  });

  it("a fan is two wings of one blade", () => {
    const { defs, body } = drawArt(fan);
    expect(countTag(defs, "path")).toBe(1);
    const blades = countTag(body, "use");
    expect(blades % 2).toBe(0);
    expect(blades).toBeGreaterThanOrEqual(40);
  });

  it("bars stay inside their frame", () => {
    for (const { body } of overSeeds(bars, 12))
      for (const [, y = "", h = ""] of body.matchAll(
        / y="([\d.-]+)" width="[\d.]+" height="([\d.]+)" rx/g,
      )) {
        expect(Number(y)).toBeGreaterThanOrEqual(41.9);
        expect(Number(y) + Number(h)).toBeLessThanOrEqual(558.1);
      }
  });
});
