import { describe, expect, it } from "vitest";

import {
  DAGNAM_BRAND,
  NEUTRAL_BRAND,
  cssFamily,
  face,
  hueOf,
} from "../../src/brand/presets.js";
import { DAGNAM_REDS } from "../helpers/dagnam.js";
import { DAGNAM_TOKENS } from "../../src/brand/tokens.js";

describe("NEUTRAL_BRAND", () => {
  it("names nobody, has no mark of its own and no red", () => {
    expect(NEUTRAL_BRAND).toMatchObject({
      name: "",
      suffix: "",
      url: "",
      fontFiles: [],
    });
    expect(NEUTRAL_BRAND.logo).toBeUndefined();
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
      mark: DAGNAM_TOKENS.mark,
      hue: 25.3,
      fontFiles: [],
    });
    expect(DAGNAM_BRAND.logo?.path.startsWith("M615.026245")).toBe(true);
    expect(DAGNAM_BRAND.display.family).toBe("Unbounded");
    expect(Object.isFrozen(DAGNAM_BRAND)).toBe(true);
    expect(JSON.stringify(Object.keys(DAGNAM_BRAND))).not.toContain("webFont");
    expect(JSON.stringify(DAGNAM_BRAND)).not.toMatch(/moonhouse/i);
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
