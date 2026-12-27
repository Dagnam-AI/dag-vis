import { describe, expect, it } from "vitest";

import { defineBrand } from "../../src/brand/define-brand.js";
import { DAGNAM_LOGO } from "../../src/brand/logo.js";
import {
  RING,
  iconWeight,
  logoSvg,
  logoTransform,
  markSvg,
} from "../../src/brand/mark.js";
import { DAGNAM_BRAND, NEUTRAL_BRAND } from "../../src/brand/presets.js";
import { rasterize } from "../helpers/render.js";

const box = { x: 0, y: 0, size: 100 };
const logo = { path: "M0 0H10V10H0Z", viewBox: "0 0 10 10", iconWeight: 1 };

describe("markSvg", () => {
  it("draws the brand's logo, else its initial, else a ring", () => {
    expect(markSvg(DAGNAM_BRAND, box, "#123456")).toContain(DAGNAM_LOGO.path);
    expect(markSvg(defineBrand({ logo }), box, "#123456")).toContain(logo.path);
    const initial = markSvg(defineBrand({ name: "quill" }), box, "#123456");
    expect(initial).toContain(">Q</text>");
    expect(initial).toContain('fill="#123456"');
    expect(markSvg(NEUTRAL_BRAND, box, "#123456")).toContain(RING.path);
  });

  it("thickens only a logo that asks for it", () => {
    expect(iconWeight(DAGNAM_BRAND)).toBe(48);
    expect(iconWeight(defineBrand({ logo }))).toBe(1);
    expect(iconWeight(NEUTRAL_BRAND)).toBe(0);
  });
});

describe("logoTransform", () => {
  it("moves the logo's corner to the point, at the scale", () => {
    expect(logoTransform({ ...RING, x: 5, y: 6 }, 10, 20, 0.5)).toBe(
      "translate(10 20) scale(0.5) translate(-5 -6)",
    );
  });
});

describe("logoSvg", () => {
  it("is neutral by default: a ring in the neutral accent", () => {
    const svg = logoSvg();
    expect(svg).toContain(RING.path);
    expect(svg).toContain(`fill="${NEUTRAL_BRAND.accent.dark}"`);
    const { width, height, pixels } = rasterize(svg);
    expect([width, height]).toEqual([256, 256]);
    // The middle of a ring is empty.
    expect(pixels[(128 * 256 + 128) * 4 + 3]).toBe(0);
  });
});
