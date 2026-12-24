import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { labOf } from "../../src/core/color.js";
import { paintArt } from "../../src/scene/cover-art.js";
import { coverLook } from "../../src/scene/cover-look.js";
import { ART_LOOKS } from "../../src/scene/cover-look-types.js";
import type { CoverLookInput } from "../../src/scene/cover-look-types.js";
import { COVER_PALETTES } from "../../src/scene/cover-palettes.js";
import { coverSvg } from "../../src/scene/cover-svg.js";
import { expectGolden } from "../helpers/golden.js";
import { rasterize } from "../helpers/render.js";
import type { Raster } from "../helpers/render.js";

const THEMES = ["dark", "light"] as const;
const SMALL = { size: { width: 160, height: 90 } };
const input = (o: Partial<CoverLookInput>): CoverLookInput => ({
  item: "a",
  theme: "dark",
  variant: "card",
  ...o,
});
const pixels = (o: Partial<CoverLookInput>): Raster =>
  rasterize(coverSvg(input(o), SMALL));
/** Mean difference per channel, 0..255. */
const apart = (a: Raster, b: Raster): number =>
  a.pixels.reduce((sum, v, i) => sum + Math.abs(v - Number(b.pixels[i])), 0) /
  a.pixels.length;

describe("paintArt", () => {
  it("draws every look in both themes and both shapes, pinned by hash (UPDATE_GOLDENS=1 regenerates them)", () => {
    const hashes = ART_LOOKS.flatMap((look) =>
      THEMES.flatMap((theme) =>
        (["card", "banner"] as const).map((variant) => {
          const svg = coverSvg(input({ look, theme, variant, item: "pinned" }));
          const hash = createHash("sha256").update(svg).digest("hex");
          return `${look} ${theme} ${variant} ${hash}`;
        }),
      ),
    );
    expect(new Set(hashes.map((h) => h.split(" ")[3])).size).toBe(
      ART_LOOKS.length * 4,
    );
    expectGolden("scene/cover-art.sha256", `${hashes.join("\n")}\n`);
  });

  it("covers the whole canvas in resvg, with more than one colour", () => {
    for (const look of ART_LOOKS)
      for (const theme of THEMES) {
        const { pixels: px } = pixels({ look, theme });
        const seen = new Set<number>();
        for (let i = 0; i < px.length; i += 4) {
          expect(px[i + 3]).toBe(255);
          seen.add((Number(px[i]) << 16) | (Number(px[i + 1]) << 8));
        }
        expect(seen.size, `${look} ${theme}`).toBeGreaterThan(40);
      }
  });

  it("no pixel is darker or lighter than the range it reports", () => {
    for (const look of ART_LOOKS)
      for (const theme of THEMES) {
        const l = coverLook(input({ look, theme, variant: "banner" }));
        if (!l.art) throw new Error("a vector look has art");
        const { range } = paintArt({ ...l, art: l.art }, SMALL.size, "t");
        const [lo, hi] = range.map((c) => labOf(c)[0]) as [number, number];
        const { pixels: px } = pixels({ look, theme, variant: "banner" });
        for (let i = 0; i < px.length; i += 4 * 97) {
          const hex = [0, 1, 2]
            .map((k) =>
              Number(px[i + k])
                .toString(16)
                .padStart(2, "0"),
            )
            .join("");
          const light = labOf(`#${hex}`)[0];
          expect(light, look).toBeGreaterThan(lo - 0.08);
          expect(light, look).toBeLessThan(hi + 0.08);
        }
      }
  });
});

describe("light and dark", () => {
  it("a dark cover is a picture of its own: far darker than the light one, for every look and palette", () => {
    const mean = (r: Raster): number =>
      r.pixels.reduce((sum, v, i) => sum + (i % 4 === 3 ? 0 : v), 0) /
      (r.pixels.length * 0.75);
    for (const look of ART_LOOKS) {
      const [dark = 0, light = 0] = THEMES.map((theme) =>
        COVER_PALETTES.reduce(
          (sum, { name: palette }) =>
            sum + mean(pixels({ look, theme, palette })),
          0,
        ),
      );
      expect(dark / light, look).toBeLessThan(0.7);
    }
  });
});

describe("a series", () => {
  it(
    "two items at the same index differ, in every look: lesson 1 of two chapters is not one picture",
    { timeout: 60_000 },
    () => {
      for (const look of ART_LOOKS) {
        const lesson = (chapter: number, variation?: number) =>
          input({
            look,
            item: `course/chapter-${chapter}/lesson-1`,
            family: "course",
            index: 0,
            count: 6,
            ...(variation === undefined ? {} : { variation }),
          });
        const chapters = [1, 2, 3, 4, 5];
        expect(
          new Set(chapters.map((c) => coverSvg(lesson(c, 0)))).size,
          look,
        ).toBe(chapters.length);
        const first = pixels(lesson(1));
        for (const c of chapters.slice(1))
          expect(apart(first, pixels(lesson(c))), look).toBeGreaterThan(4);
        // Still one series: the family's look, palette and layout.
        const [a, b] = [coverLook(lesson(1)), coverLook(lesson(2))];
        expect(b.params.palette).toBe(a.params.palette);
        expect(b.art?.seed).toBe(a.art?.seed);
      }
    },
  );

  const member = (
    look: (typeof ART_LOOKS)[number],
    index: number,
    variation: number,
  ) =>
    pixels({
      look,
      item: `i${index}`,
      family: "series",
      index,
      count: 6,
      variation,
    });

  it(
    "is nearly one picture at variation 0, never the same one, and clearly several by default and at 1",
    { timeout: 60_000 },
    () => {
      for (const look of ART_LOOKS) {
        const spread = [0, 0.35, 1].map((variation) => {
          const first = member(look, 0, variation);
          return (
            [2, 4].reduce(
              (sum, i) => sum + apart(first, member(look, i, variation)),
              0,
            ) / 2
          );
        });
        const [none = 0, some = 0, full = 0] = spread;
        expect(none, look).toBeGreaterThan(0);
        expect(none, look).toBeLessThan(some / 2);
        expect(some, look).toBeGreaterThan(14);
        // Two pictures can only be so far apart: the difference levels off.
        expect(full, look).toBeGreaterThan(some * 0.8);
      }
    },
  );
});
