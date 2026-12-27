import { describe, expect, it } from "vitest";

import { defineBrand } from "../../src/brand/define-brand.js";
import { shareCard } from "../../src/scene/share-card.js";
import { DAGNAM } from "../helpers/dagnam.js";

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
/** Every colour a word of `svg` is filled with. */
const inks = (svg: string): string[] =>
  [...svg.matchAll(/<(?:text|tspan) [^>]*?fill="(#\w{6})"/g)].map((m) =>
    String(m[1]),
  );

const GROUNDS = {
  "a navy": defineBrand({ name: "Zorblat", background: { dark: "#1d3557" } }),
  "a slate": defineBrand({ name: "Zorblat", background: { dark: "#334155" } }),
  "two middling greys": defineBrand({
    name: "Zorblat",
    background: { dark: "#6b6b6b", light: "#999999" },
  }),
  "the preset": DAGNAM,
};

describe.each(Object.entries(GROUNDS))("on %s", (_name, brand) => {
  it("every word of a poster reads at 4.5:1, over 400 titles", () => {
    for (let i = 0; i < 400; i++) {
      const svg = shareCard({ title: `Title ${i}`, layout: "poster", brand });
      // The first flat rect is the page, the second the poster's own colour.
      const ground = [...svg.matchAll(/<rect [^>]*?fill="(#\w{6})"/g)][1]?.[1];
      for (const ink of inks(svg))
        expect(
          ratio(ink, String(ground)),
          `${i} ${ink}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("every word of a node card reads at 4.5:1 on its flat ground", () => {
    for (const theme of ["dark", "light"] as const) {
      const svg = shareCard({
        title: "Why warmup helps",
        subtitle: "What the first thousand steps really do.",
        kind: "blog",
        layout: "node",
        theme,
        brand,
      });
      expect(inks(svg).length).toBeGreaterThan(2);
      for (const ink of inks(svg))
        expect(
          ratio(ink, brand.background[theme]),
          `${theme} ${ink}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
