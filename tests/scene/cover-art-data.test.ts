import { describe, expect, it } from "vitest";

import { labOf } from "../../src/core/color.js";
import { coverLook } from "../../src/scene/cover-look.js";
import type { CoverLookInput } from "../../src/scene/cover-look-types.js";
import type { CoverArt } from "../../src/scene/cover-paint.js";

const art = (o: Partial<CoverLookInput> = {}): CoverArt => {
  const { art: a } = coverLook({
    item: "a",
    theme: "dark",
    variant: "card",
    look: "mesh",
    palette: "lagoon",
    ...o,
  });
  if (!a) throw new Error("mesh has art");
  return a;
};
const series = (o: Partial<CoverLookInput>, count = 8): CoverArt[] =>
  Array.from({ length: count }, (_, index) =>
    art({ item: `i${index}`, family: "f", index, count, ...o }),
  );
const gap = (a: CoverArt, b: CoverArt): number =>
  Math.hypot(...a.drift.map((v, i) => v - Number(b.drift[i])));

describe("coverArt", () => {
  it("shares the family's seed and moves the item's", () => {
    const [a, b] = series({});
    expect(a?.seed).toBe(b?.seed);
    expect(a?.itemSeed).not.toBe(b?.itemSeed);
    expect(a?.colors).not.toEqual(b?.colors);
  });

  it("stands on a near-black or near-white page tinted by the palette", () => {
    expect(labOf(art().page)[0]).toBeLessThan(0.2);
    expect(labOf(art({ theme: "light" }).page)[0]).toBeGreaterThan(0.95);
    expect(labOf(art().ink)[0]).toBeLessThan(0.2);
    expect(labOf(art().tint)[0]).toBeGreaterThan(0.95);
  });

  it("drift grows with variation, and is never quite nothing", () => {
    const reach = (variation: number): number =>
      Math.max(
        ...series({ variation }, 30).flatMap((a) => a.drift.map(Math.abs)),
      );
    expect(reach(0)).toBeGreaterThan(0);
    expect(reach(0)).toBeLessThanOrEqual(0.03);
    expect(reach(1)).toBeGreaterThan(0.8);
    expect(reach(1)).toBeLessThanOrEqual(1);
    expect(art({ variation: 1 }).amount).toBe(1);
  });

  it("an ordered family steps its drift by index: neighbours are apart and a long series never repeats", () => {
    const list = series({ variation: 1 }, 40);
    list.forEach((a, i) => {
      for (const [j, b] of list.entries())
        if (j > i) expect(gap(a, b), `${i} ${j}`).toBeGreaterThan(0.1);
    });
    // The place depends on the index, not on the slug; an index out of range is clamped.
    const at = (item: string, index: number) =>
      art({ item, family: "f", index, count: 5 }).drift;
    expect(at("x", 2)).toEqual(at("y", 2));
    expect(at("x", 99)).toEqual(at("x", 4));
    expect(at("x", -1)).toEqual(at("x", 0));
  });

  it("a shuffled item leaves the walk, and a post without an order draws its own place", () => {
    const ordered = { family: "f", index: 2, count: 5 };
    expect(art({ ...ordered, seed: "s1" }).drift).not.toEqual(
      art(ordered).drift,
    );
    expect(art({ family: "f", item: "x" }).drift).not.toEqual(
      art({ family: "f", item: "y" }).drift,
    );
  });

  it("intensity scales the colours' chroma", () => {
    const chroma = (intensity: number): number =>
      art({ intensity })
        .colors.map(labOf)
        .reduce((sum, [, a, b]) => sum + Math.hypot(a, b), 0);
    expect(chroma(0.6)).toBeLessThan(chroma(1) * 0.7);
  });
});
