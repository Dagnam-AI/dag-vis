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

  it("a fan is a closed rosette: its first three blades lie on its last too", () => {
    for (const { defs, body } of overSeeds(fan, 12)) {
      expect(countTag(defs, "path")).toBe(1);
      expect(countTag(defs, "clipPath")).toBe(2);
      const blades = body.match(/<use [^>]*>/g) ?? [];
      expect(blades.length).toBeGreaterThanOrEqual(29);
      expect(blades.slice(-3)).toEqual(blades.slice(0, 3));
    }
  });

  it("bars stand apart, each a halo, a tube and its sheen, of different heights", () => {
    for (const { body } of overSeeds(bars, 12)) {
      const tubes = [
        ...body.matchAll(
          /x="([\d.-]+)" y="[\d.-]+" width="([\d.]+)" height="([\d.]+)" rx/g,
        ),
      ].map((m) => m.slice(1).map(Number) as [number, number, number]);
      expect(tubes.length).toBe(countTag(body, "circle") * 2);
      expect(new Set(tubes.map((t) => t[2])).size).toBeGreaterThan(5);
      for (let i = 2; i < tubes.length; i += 2) {
        const [x = 0] = tubes[i] ?? [];
        const [before = 0, width = 0] = tubes[i - 2] ?? [];
        expect(x - before).toBeGreaterThan(width * 1.2);
      }
    }
  });
});
