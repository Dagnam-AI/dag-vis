import { describe, expect, it } from "vitest";

import { CATEGORIES } from "../../src/component-art/categories.js";
import { blend, inkOf } from "../../src/component-art/palette.js";
import { luminance } from "../../src/core/color.js";

describe("blend", () => {
  it("goes from one colour to the other", () => {
    expect(blend("#000000", "#ffffff", 0)).toBe("#000000");
    expect(blend("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(blend("#000000", "#ffffff", 1)).toBe("#ffffff");
  });

  it("weighs a see-through colour less, as a browser does", () => {
    expect(blend("#ff0000", "#ffffff00", 0.5)).toBe("#ff000080");
    expect(blend("#ffffff00", "#00000000", 0.5)).toBe("#00000000");
  });
});

describe("inkOf", () => {
  it.each(["dark", "light"] as const)(
    "shades away from a %s ground",
    (theme) => {
      const ink = inkOf("layer", theme);
      expect(ink.colour).toBe(CATEGORIES.layer[theme].colour);
      const light = [0, 0.3, 0.6, 1].map((v) => luminance(ink.shade(v)));
      const sorted = [...light].sort((a, b) => a - b);
      expect(light).toEqual(theme === "dark" ? sorted : sorted.reverse());
      expect(ink.value(0)).toBe(ink.off);
      expect(ink.value(7)).toBe(ink.shade(1));
      expect(ink.over(0)).toBe(ink.ground);
      expect(ink.faint(1)).toBe(`${ink.line}ff`);
      expect(ink.of("pooling")).toBe(CATEGORIES.pooling[theme].colour);
      expect(ink.glow(1.5)).toBe(theme === "dark" ? 1.5 : 0.9);
    },
  );

  it("lifts the grey of utilities on dark only", () => {
    expect(inkOf("utility", "dark").colour).not.toBe(
      CATEGORIES.utility.dark.colour,
    );
    expect(inkOf("utility", "light").colour).toBe(
      CATEGORIES.utility.light.colour,
    );
  });
});
