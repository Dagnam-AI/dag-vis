import { describe, expect, it } from "vitest";

import { defineBrand } from "../../src/brand/define-brand.js";
import type { BrandData } from "../../src/brand/presets.js";
import { coverSpec } from "../../src/scene/cover.js";
import { ogCard } from "../../src/scene/og-card.js";
import { shareCard } from "../../src/scene/share-card.js";
import { widthOf } from "../../src/scene/share-text.js";
import { TEST_FACE } from "../helpers/dagnam.js";

const brand = defineBrand(
  {
    name: "Massachusetts Institute of Technology",
    suffix: ".edu",
    url: "libraries.example.org/research/publications",
    logo: { path: "M0 0H10V10H0Z", viewBox: "0 0 10 10" },
  },
  { display: TEST_FACE },
) as BrandData;

interface Placed {
  words: string;
  left: number;
  right: number;
}
/** Every line of text of `svg`, with the edges its advance widths give it. */
const placed = (svg: string): Placed[] =>
  [...svg.matchAll(/<text ([^>]*)>(.*?)<\/text>/g)].map(([, attrs, inner]) => {
    const at = (name: string): string =>
      new RegExp(`(?:^| )${name}="([^"]*)"`).exec(String(attrs))?.[1] ?? "";
    const words = String(inner).replace(/<[^>]+>/g, "");
    const face = at("font-family").includes("Testface")
      ? brand.display
      : brand.text;
    const width = widthOf(face, words, Number(at("font-size")));
    const x = Number(at("x"));
    const left = at("text-anchor") === "end" ? x - width : x;
    return { words, left, right: left + width };
  });
const find = (svg: string, start: string): Placed => {
  const found = placed(svg).find((p) => p.words.startsWith(start));
  if (!found) throw new Error(`no line starts with ${start}`);
  return found;
};

describe("a long name keeps clear of what shares its line", () => {
  it("the address, on the social card", () => {
    const svg = ogCard({
      title: "A title",
      cover: coverSpec(
        { item: "a", theme: "dark", variant: "banner" },
        { brand },
      ),
      brand,
    });
    const name = find(svg, "Massachusetts");
    const url = find(svg, "libraries");
    expect(name.right + 24).toBeLessThanOrEqual(url.left);
    expect(url.right).toBeLessThanOrEqual(1120);
  });

  it.each(["fade", "node", "poster"] as const)(
    "the label and the card's edge, in %s",
    (layout) => {
      const svg = shareCard({
        title: "Why warmup helps",
        kind: "blog",
        layout,
        brand,
      });
      const name = find(svg, "Massachusetts");
      expect(name.right).toBeLessThanOrEqual(layout === "node" ? 814 : 1136);
      if (layout !== "fade")
        expect(name.right + 24).toBeLessThanOrEqual(find(svg, "Blog").left);
    },
  );
});
