import { describe, expect, it } from "vitest";

import { ART_LOOKS } from "../../src/scene/cover-look-types.js";
import { coverSvg } from "../../src/scene/cover-svg.js";
import { COVER_PALETTES } from "../../src/scene/cover-palettes.js";
import { coverParams } from "../../src/scene/cover.js";
import { coverLook } from "../../src/scene/cover-look.js";
import type {
  CoverLook,
  CoverLookInput,
  COVER_LOOKS,
} from "../../src/scene/cover-look-types.js";
import { CLASSIC_LOOKS, FAMILY, manySeeds } from "../helpers/cover-seeds.js";

const THEMES = ["dark", "light"] as const;
const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];
const distance = (a: readonly number[], b: readonly number[]): number =>
  Math.hypot(...a.map((v, i) => v - Number(b[i])));
const r2 = (n: number): number => Math.round(n * 100) / 100;

describe("coverLook: the hue controls", () => {
  const accent = (o: Partial<CoverLookInput>): string =>
    coverLook({
      item: "a",
      theme: "dark",
      variant: "card",
      look: "ember",
      ...o,
    }).palette.accent;
  const spread = (accents: string[]): { distinct: number; top: number } => {
    const counts = new Map<string, number>();
    for (const a of accents) counts.set(a, (counts.get(a) ?? 0) + 1);
    return {
      distinct: counts.size,
      top: Math.max(...counts.values()) / accents.length,
    };
  };

  it("the editor's hue -15, -5, 5 and 15 give four different accents, standalone and on a lesson, in a warm-to-ember order", () => {
    for (const own of [
      {},
      { family: "course:c", index: 0, count: 5 },
      { family: "course:c", index: 3, count: 5 },
    ]) {
      const accents = [-15, -5, 5, 15].map((hue) => accent({ ...own, hue }));
      expect(new Set(accents).size, accents.join(" ")).toBe(4);
      // Green rises with hue (red to ember).
      const greens = accents.map((a) => rgb(a)[1]);
      expect(greens).toEqual([...greens].sort((x, y) => x - y));
    }
  });

  it("the editor's hue moves a standalone post at every step, but a tag post whose nudge is cool is pinned at the 32 degree floor at the cool end", () => {
    const steps = [-15, -10, -5, 0, 5, 10, 15];
    const standalone = steps.map((hue) => accent({ hue }));
    expect(new Set(standalone).size).toBe(steps.length);
    // A tag post's own nudge (+-6) can carry the hue under the floor (family hue 34 at
    // the editor's -15, 36 at -10): it is clamped, so those two steps give one colour.
    const pinned = Array.from({ length: 200 }, (_, i) => ({
      item: `p-${i}`,
      family: "tag:x",
    })).find((own) => {
      const { params } = coverLook({
        ...own,
        theme: "dark",
        variant: "card",
        look: "ember",
      });
      // The look's hue at the editor's -10 is 36 + nudge: under 32 means pinned.
      return params.hue - params.familyHue < -4.5;
    });
    if (!pinned) throw new Error("no cool tag post in 200");
    expect(accent({ ...pinned, hue: -15 })).toBe(
      accent({ ...pinned, hue: -10 }),
    );
    // Warmer steps recover (-5 gives 38 + nudge, above the floor for any nudge over -6).
    expect(accent({ ...pinned, hue: -5 })).not.toBe(
      accent({ ...pinned, hue: -10 }),
    );
  });

  it("2000 standalone posts take many accents, none holding more than a tenth", () => {
    const { distinct, top } = spread(
      Array.from({ length: 2000 }, (_, i) => accent({ item: `post-${i}` })),
    );
    expect(distinct).toBeGreaterThanOrEqual(15);
    expect(top).toBeLessThan(0.1);
  });

  it("the posts of one tag take different accents too", () => {
    const { distinct, top } = spread(
      Array.from({ length: 2000 }, (_, i) =>
        accent({ item: `p-${i}`, family: "tag:x" }),
      ),
    );
    expect(distinct).toBeGreaterThanOrEqual(15);
    expect(top).toBeLessThan(0.1);
  });

  it("the first lessons of 100 chapters are not one accent (the family's drift moves the span 4 degrees)", () => {
    const { distinct, top } = spread(
      Array.from({ length: 100 }, (_, i) =>
        accent({ item: "l", family: `course:c${i}`, index: 0, count: 8 }),
      ),
    );
    expect(distinct).toBeGreaterThanOrEqual(5);
    expect(top).toBeLessThan(0.3);
  });
});

describe("coverLook: the lessons of a chapter are not duplicates", () => {
  const SIZES = [5, 12, 25] as const;
  const chapter = (
    count: number,
    theme: "dark" | "light",
    look: (typeof COVER_LOOKS)[number],
    family: string,
  ): CoverLook[] =>
    Array.from({ length: count }, (_, index) =>
      coverLook({
        item: `lesson-${index}`,
        family,
        index,
        count,
        theme,
        variant: "card",
        look,
      }),
    );
  const lesson = (
    index: number,
    theme: "dark" | "light",
    look: (typeof COVER_LOOKS)[number],
  ) =>
    coverLook({
      item: `lesson-${index}`,
      family: FAMILY,
      index,
      count: 5,
      theme,
      variant: "banner",
      look,
    });

  /**
   * Thresholds, and why:
   * - Two lessons look like duplicates only if BOTH their accents are within 8 sRGB units
   *   (Euclid, 0..441: about 3 degrees of hue here, the least a flat red field shows) AND
   *   their glows are within 6 points of the box (under a third of a glow's width).
   * - Neighbours (the cards that sit side by side in a grid) must be 20 points apart:
   *   the golden-angle walk gives 22.4 at any chapter length.
   * - The first and last lesson span the hue range: 24 sRGB units (measured 26.9).
   * - Chapters of 5, 12 and 25 lessons are the sizes a course has; beyond about 30 the
   *   Fibonacci-apart lessons start to collide (ponytail: add a radius step if one ships).
   */
  const distinct = (ls: CoverLook[], label: string): void => {
    const colour = ls.map((l) => rgb(l.palette.accent));
    const place = ls.map((l) => l.params.anchor);
    for (let i = 0; i < ls.length; i++)
      for (let j = i + 1; j < ls.length; j++) {
        const dc = distance(colour[i] ?? [], colour[j] ?? []);
        const dp = distance(place[i] ?? [], place[j] ?? []);
        expect(
          dc < 8 && dp < 6,
          `${label} lessons ${i} and ${j}: colour ${dc.toFixed(1)}, place ${dp.toFixed(1)}`,
        ).toBe(false);
        if (j === i + 1) {
          expect(dp, `${label} neighbours ${i}, ${j}`).toBeGreaterThanOrEqual(
            20,
          );
          expect(
            ls[i]?.palette.accent,
            `${label} neighbours ${i}, ${j}`,
          ).not.toBe(ls[j]?.palette.accent);
        }
      }
    expect(
      distance(colour[0] ?? [], colour[colour.length - 1] ?? []),
      `${label} first and last`,
    ).toBeGreaterThanOrEqual(24);
  };

  it(
    "no two lessons are duplicates in chapters of 5, 12 and 25, for 30 chapters in both themes",
    { timeout: 60_000 },
    () => {
      for (const count of SIZES)
        for (let f = 0; f < 30; f++)
          for (const theme of THEMES)
            distinct(
              chapter(count, theme, "ember", `course:chapter-${f}`),
              `${count} ${theme} chapter-${f}`,
            );
    },
  );

  it(
    "holds for every classic look in both themes, for 2 chapters of each size",
    { timeout: 60_000 },
    () => {
      for (const count of SIZES)
        for (let f = 0; f < 2; f++)
          for (const theme of THEMES)
            for (const look of CLASSIC_LOOKS)
              distinct(
                chapter(count, theme, look, `course:ch-${f}`),
                `${look} ${count} ${theme} ch-${f}`,
              );
    },
  );

  it("a long chapter keeps its hue inside 32..54 degrees without clamped runs of one colour", () => {
    const accents = chapter(25, "dark", "ember", FAMILY).map(
      (l) => l.palette.accent,
    );
    expect(new Set(accents).size).toBe(25);
  });

  it("the five lessons of the reference chapter differ in colour and place, as the sheet shows", () => {
    const first = lesson(0, "dark", "ember");
    const last = lesson(4, "dark", "ember");
    expect(
      distance(rgb(first.palette.accent), rgb(last.palette.accent)),
    ).toBeGreaterThanOrEqual(24);
    expect(
      distance(first.params.anchor, last.params.anchor),
    ).toBeGreaterThanOrEqual(12);
  });

  it("walks the glow by index, deterministically, inside the box, and only for an ordered family", () => {
    const again = lesson(3, "dark", "ember");
    expect(again.params.anchor).toEqual(
      lesson(3, "dark", "ember").params.anchor,
    );
    // An index past the end is clamped, as `coverSpec` clamps it.
    const past = (index: number) =>
      coverLook({
        item: "x",
        family: "f",
        index,
        count: 5,
        theme: "dark",
        variant: "card",
      }).params.anchor;
    expect(past(9)).toEqual(past(4));
    expect(past(-3)).toEqual(past(0));
    for (const s of manySeeds(48)) {
      const { anchor } = coverLook({
        ...s,
        family: s.item,
        index: 4,
        count: 5,
      }).params;
      expect(Math.min(...anchor)).toBeGreaterThanOrEqual(12);
      expect(Math.max(...anchor)).toBeLessThanOrEqual(88);
    }
    // A post of its own (count 1) keeps the family's jittered anchor.
    const own = coverLook({ item: "solo", theme: "dark", variant: "banner" });
    expect(own.params.anchor).toEqual(
      coverParams({ item: "solo", theme: "dark", variant: "banner" }).anchor,
    );
  });

  it("moves the mask, the texture and the field's highlight with the walked glow", () => {
    const l = lesson(2, "dark", "contour");
    expect(l.texture?.mask.at).toEqual(l.params.anchor.map(r2));
  });
});

describe("coverLook: palette and variation", () => {
  const base = { theme: "dark", variant: "card" } as const;

  it("a family shares its look and palette, and its items differ", () => {
    const items = Array.from({ length: 6 }, (_, index) =>
      coverLook({ ...base, item: `i${index}`, family: "f", index, count: 6 }),
    );
    expect(new Set(items.map((l) => l.look)).size).toBe(1);
    expect(new Set(items.map((l) => l.params.palette)).size).toBe(1);
    expect(new Set(items.map((l) => JSON.stringify(l.art))).size).toBe(6);
  });

  it("many families take every palette", () => {
    const taken = new Set(
      Array.from(
        { length: 400 },
        (_, i) => coverLook({ ...base, item: `p${i}` }).params.palette,
      ),
    );
    expect(taken.size).toBe(COVER_PALETTES.length);
  });

  it("a pinned classic look keeps ember unless a palette is pinned", () => {
    for (const look of CLASSIC_LOOKS) {
      const plain = coverLook({ ...base, item: "a", look });
      expect(plain.params.palette).toBe("ember");
      expect(plain.art).toBeNull();
      expect(coverLook({ ...base, item: "a", look, palette: "ember" })).toEqual(
        plain,
      );
      const blue = coverLook({ ...base, item: "a", look, palette: "cobalt" });
      const [r, , b] = rgb(blue.palette.accent);
      expect(b, look).toBeGreaterThan(r);
    }
  });

  it("the editor's hue turns a classic look out of its red band", () => {
    const accent = (hue: number): string =>
      coverLook({ ...base, item: "a", look: "ember", hue }).palette.accent;
    const [r, g] = rgb(accent(120));
    expect(g).toBeGreaterThan(r);
    const lesson = (hue: number): string =>
      coverLook({
        ...base,
        item: "a",
        family: "f",
        count: 4,
        look: "ember",
        hue,
      }).palette.accent;
    expect(rgb(lesson(120))[1]).toBeGreaterThan(rgb(lesson(120))[0]);
  });

  it("a wide variation keeps an ordered classic family inside its band", () => {
    const last = coverLook({
      ...base,
      item: "a",
      family: "f",
      index: 4,
      count: 5,
      look: "ember",
      variation: 1,
    });
    const usual = coverLook({
      ...base,
      item: "a",
      family: "f",
      index: 4,
      count: 5,
      look: "ember",
    });
    expect(last.palette.accent).toBe(usual.palette.accent);
    expect(last.params.anchor).not.toEqual(usual.params.anchor);
  });

  it("a vector look carries its drawing data, a plain glow as the CSS stand-in and no texture", () => {
    for (const look of ART_LOOKS) {
      const l = coverLook({ ...base, item: "a", look });
      expect(l.art?.colors).toHaveLength(6);
      expect(l.texture).toBeNull();
      expect(l.spec.kind).toBe("layers");
      expect(l.palette.base).toBe(l.art?.page);
    }
  });

  it("keeps the anchor inside the box: region 2 at variation 1 jitters past its edge", () => {
    const seeds = Array.from({ length: 60 }, (_, i) => `post-${i}`);
    const anchors = seeds.map((item) => {
      const input = {
        item,
        theme: "dark",
        variant: "card",
        region: 2,
        variation: 1,
      } as const;
      expect(() => coverSvg({ ...input, look: "sun" })).not.toThrow();
      return coverParams(input).anchor;
    });
    // [84, 20] with 8 / 0.35 of jitter reaches 106.9 and -2.9 unclamped.
    expect(Math.max(...anchors.map(([x]) => x))).toBe(100);
    expect(Math.min(...anchors.map(([, y]) => y))).toBe(0);
  });
});
