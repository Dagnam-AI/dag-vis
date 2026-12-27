import { describe, expect, it } from "vitest";

import { defineBrand } from "../../src/brand/define-brand.js";
import type { BrandData } from "../../src/brand/presets.js";
import { DAGNAM_LOGO } from "../../src/brand/logo.js";
import {
  footer,
  markShape,
  markSize,
  nameplate,
  wordParts,
  wordmark,
} from "../../src/scene/splash-parts.js";
import { FRONT } from "../../src/scene/splash-types.js";
import type { SplashInk } from "../../src/scene/splash-types.js";
import { DAGNAM } from "../helpers/dagnam.js";

const ink: SplashInk = {
  bg: "#fff",
  fg: "#000",
  line: "#ddd",
  accent: "#f00",
  signal: ["#1", "#2", "#3", "#4"],
  font: "Testface",
  brand: DAGNAM,
  loaded: true,
};
const inkOf = (spec: object): SplashInk => ({
  ...ink,
  loaded: false,
  brand: defineBrand(spec) as BrandData,
});
const box = { x: 0, y: 0, width: 200, height: 100 };
const attr = (svg: string, name: string): string =>
  new RegExp(` ${name}="([^"]*)"`).exec(svg)![1]!;
const numbers = (s: string): number[] =>
  (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

describe("splash parts", () => {
  const drawn = markShape(DAGNAM, box, { fill: "#123" });

  it("the preset mark has every point of the logo, within a twentieth of a unit, in half the bytes", () => {
    const short = attr(drawn, "d");
    const full = numbers(DAGNAM_LOGO.path);
    expect(numbers(short)).toHaveLength(full.length);
    numbers(short).forEach((n, i) => {
      expect(Math.abs(n - full[i]!)).toBeLessThanOrEqual(0.0501);
    });
    expect(short.length).toBeLessThan(DAGNAM_LOGO.path.length * 0.7);
  });

  it("fits the ink of the preset mark into its box", () => {
    expect(markSize(DAGNAM, { x: 0, y: 0, width: 307, height: 999 })).toEqual({
      width: 307,
      height: 198,
    });
    expect(
      attr(
        markShape(DAGNAM, { x: 10, y: 20, width: 307, height: 198 }),
        "transform",
      ),
    ).toBe("translate(10 20) scale(0.5) translate(-206 -308)");
  });

  it("any logo keeps its path and is centred; an outline keeps its width in the box's units", () => {
    const brand = defineBrand({
      logo: {
        path: "M0 0H10V10H0Z",
        viewBox: "0 0 10 10",
        fillRule: "evenodd",
      },
    });
    const svg = markShape(brand, box, { stroke: "#abc", strokeWidth: 20 });
    expect(attr(svg, "d")).toBe("M0 0H10V10H0Z");
    expect(attr(svg, "transform")).toBe(
      "translate(50 0) scale(10) translate(0 0)",
    );
    expect(attr(svg, "stroke-width")).toBe("2");
    expect(attr(svg, "fill-rule")).toBe("evenodd");
    expect(markSize(brand, box)).toEqual({ width: 100, height: 100 });
  });

  it("without a logo draws the initial, and without a name a ring", () => {
    const named = defineBrand({ name: "quill" });
    expect(markShape(named, box, { fill: "#123" })).toContain(">Q</text>");
    expect(markSize(named, box)).toEqual({ width: 200, height: 100 });
    const none = markShape(defineBrand({}), box, { fill: "#123" });
    expect(none).toContain("a46 46 0 1 1");
    expect(markSize(defineBrand({}), box)).toEqual({ width: 100, height: 100 });
  });

  it("writes the name as the brand asks", () => {
    expect(wordParts(DAGNAM)).toEqual(["DAGNAM", ".AI"]);
    expect(wordParts(defineBrand({ name: "Ox" }))).toEqual(["Ox", ""]);
  });

  it("the wordmark is centred, its suffix in the accent, its fill optional", () => {
    const at = (size: number): number =>
      Number(attr(wordmark(ink, { x: 200, y: 9, size, max: 999 }), "x"));
    // Twice the size starts twice as far from the centre.
    expect(200 - at(40)).toBeCloseTo(2 * (200 - at(20)), 2);
    const plain = wordmark(ink, { x: 200, y: 9, size: 40, max: 999 });
    expect(plain).toContain('DAGNAM<tspan fill="#f00">.AI</tspan>');
    expect(plain).toContain('fill="#000"');
    expect(
      wordmark(ink, { x: 200, y: 9, size: 40, max: 999, fill: "#abc" }),
    ).toContain('fill="#abc"');
  });

  it("is made smaller to stay within max, and centred by the page when no font is loaded", () => {
    const long = inkOf({ name: "Quillfeather Widget Works International" });
    const svg = wordmark(long, { x: 200, y: 9, size: 40, max: 300 });
    expect(Number(attr(svg, "font-size"))).toBeLessThan(20);
    expect(attr(svg, "x")).toBe("200");
    expect(attr(svg, "text-anchor")).toBe("middle");
  });

  it("the footer and the nameplate stand still inside the front box, and need a name", () => {
    for (const layer of [...footer(ink), ...nameplate(ink)]) {
      expect(layer.box).toBe("front");
      expect(layer.animation).toBeUndefined();
      expect(
        Number(attr(layer.body.slice(layer.body.indexOf("<text")), "y")),
      ).toBeLessThan(FRONT.height);
    }
    expect(footer(inkOf({}))).toEqual([]);
    expect(nameplate(inkOf({}))).toEqual([]);
  });
});
