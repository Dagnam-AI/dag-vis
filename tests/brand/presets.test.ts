import { describe, expect, it } from "vitest";

import {
  DAGNAM_BRAND,
  NEUTRAL_BRAND,
  cssFamily,
  face,
  hueOf,
} from "../../src/brand/presets.js";
import { DAGNAM_REDS } from "../helpers/dagnam.js";
import { BRAND } from "../../src/brand/tokens.js";

describe("NEUTRAL_BRAND", () => {
  it("names nobody, has no mark of its own and no red", () => {
    expect(NEUTRAL_BRAND).toMatchObject({
      name: "",
      suffix: "",
      url: "",
      redPalette: false,
      fontFiles: [],
    });
    expect(NEUTRAL_BRAND.logo).toBeUndefined();
    expect(NEUTRAL_BRAND.webFont).toBeUndefined();
    const all = JSON.stringify(NEUTRAL_BRAND, (k, v: unknown) =>
      k === "metrics" ? undefined : v,
    );
    expect(all).not.toMatch(/dagnam|moonhouse/i);
    for (const red of DAGNAM_REDS) expect(all.toLowerCase()).not.toContain(red);
  });

  it("has a cool palette of its own", () => {
    expect(NEUTRAL_BRAND.palette).toHaveLength(6);
    for (const c of NEUTRAL_BRAND.palette ?? []) {
      const hue = hueOf(c);
      expect(hue, c).toBeGreaterThan(120);
      expect(hue, c).toBeLessThan(320);
    }
  });

  it("uses the bundled faces", () => {
    expect(NEUTRAL_BRAND.display.family).toBe("Unbounded");
    expect(NEUTRAL_BRAND.text.family).toBe("Inter");
  });
});

describe("DAGNAM_BRAND", () => {
  it("is Dagnam's name, address, colours and logo, with no font of its own", () => {
    expect(DAGNAM_BRAND).toMatchObject({
      name: "Dagnam",
      suffix: ".AI",
      url: "dagnam.ai/blog",
      mark: BRAND.mark,
      hue: 25.3,
      redPalette: true,
      fontFiles: [],
      webFont: { family: "Moonhouse", url: "/fonts/moonhouse.ttf" },
    });
    expect(DAGNAM_BRAND.logo?.path.startsWith("M615.026245")).toBe(true);
    expect(DAGNAM_BRAND.display.family).toBe("Unbounded");
    expect(Object.isFrozen(DAGNAM_BRAND)).toBe(true);
  });
});

describe("face and hueOf", () => {
  it("spell the CSS family and read a colour's hue", () => {
    expect(face(NEUTRAL_BRAND.text).css).toBe("Inter, sans-serif");
    expect(face({ ...NEUTRAL_BRAND.text, family: "Two Words" }).css).toBe(
      "Two Words, sans-serif",
    );
    expect(cssFamily("Source Sans 3")).toBe("'Source Sans 3'");
    expect(hueOf("#ef4444")).toBeCloseTo(25.3, 0);
  });
});
