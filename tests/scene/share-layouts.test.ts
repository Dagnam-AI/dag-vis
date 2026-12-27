import { describe, expect, it } from "vitest";

import { coverLook } from "../../src/scene/cover-look.js";
import { COVER_PALETTES } from "../../src/scene/cover-palettes.js";
import { node, poster, steps } from "../../src/scene/share-layouts.js";
import type { Card } from "../../src/scene/share-layouts.js";

const card = (o: Partial<Card> = {}, palette = "prism"): Card => {
  const theme = o.theme ?? "dark";
  const cover = coverLook({
    item: "a",
    theme,
    variant: "card",
    look: "graph",
    palette,
  });
  if (!cover.art) throw new Error("graph has art");
  return {
    title: "Why warmup helps",
    subtitle: "What the first thousand steps really do.",
    label: "Blog",
    theme,
    cover,
    art: cover.art,
    idPrefix: "t",
    ...o,
  };
};
const LAYOUTS = { steps, node, poster };
const TITLES = [
  "Pricing",
  "Build AI Systems Visually",
  "Fine-tuning small language models on one small GPU",
  "Measuring the effect of extra peak-hour pay for delivery drivers in one city, and what it says about causal inference",
];
const THEMES = ["dark", "light"] as const;
/** The baselines of every line of text. */
const baselines = (body: string): number[] =>
  [...body.matchAll(/<text x="[\d.]+" y="([-\d.]+)"/g)].map((m) =>
    Number(m[1]),
  );
const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe.each(Object.entries(LAYOUTS))("%s", (_name, layout) => {
  it("keeps every line on the card, for short, long and very long titles", () => {
    for (const theme of THEMES)
      for (const title of TITLES)
        for (const subtitle of [undefined, "One. ".repeat(40).trim()]) {
          const { defs, body } = layout(card({ title, subtitle, theme }));
          expect(defs + body).not.toMatch(/NaN|Infinity|undefined/);
          const lines = baselines(body);
          expect(Math.min(...lines), title).toBeGreaterThan(40);
          expect(Math.max(...lines), title).toBeLessThan(615);
        }
  });

  it("writes the label only when there is one", () => {
    expect(layout(card()).body).toContain(">Blog<");
    expect(layout(card({ label: undefined })).body).not.toContain(">Blog<");
  });
});

describe("text on a solid ground", () => {
  it("steps draws a block under every line, wide enough for it", () => {
    const { body } = steps(card({ subtitle: undefined, label: undefined }));
    const blocks = [
      ...body.matchAll(/<rect x="0" y="[\d.]+" width="([\d.]+)"/g),
    ];
    // WHY / WARMUP / HELPS and the brand.
    expect(blocks).toHaveLength(4);
    expect(new Set(blocks.map((m) => m[1])).size).toBe(4);
  });

  it("poster picks ink or white for 4.5:1 on every palette, in both themes", () => {
    for (const { name } of COVER_PALETTES)
      for (const theme of THEMES) {
        const { body } = poster(card({ theme }, name));
        // The first rect is the page, the second the poster's own colour.
        const ground = [...body.matchAll(/<rect [^>]*fill="(#\w{6})"/g)][1];
        const text = /<text [^>]*fill="(#\w{6})"/.exec(body);
        expect(
          ratio(String(ground?.[1]), String(text?.[1])),
          `${name} ${theme}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
  });
});
