import { describe, expect, it } from "vitest";

import { parseColor } from "../../src/core/color.js";
import { THEME, tokensJson } from "../../src/brand/theme.js";
import { DAGNAM_TOKENS } from "../../src/brand/tokens.js";

const isColor = (value: string): boolean => {
  try {
    parseColor(value);
    return true;
  } catch {
    return false;
  }
};

const themes = [
  ["light", THEME.light],
  ["dark", THEME.dark],
] as const;

describe("THEME", () => {
  it("light_and_dark_have_the_same_keys", () => {
    expect(Object.keys(THEME.dark)).toEqual(Object.keys(THEME.light));
    // `radius` is its own field, not a second copy inside each theme.
    expect(Object.keys(THEME.light)).not.toContain("radius");
  });

  it("values_are_css_color_or_length_literals", () => {
    // Besides colours and lengths the theme holds aliases, shadows, font
    // stacks and z-index steps; each key family allows only its own shape.
    const length = /^-?\d*\.?\d+(px|rem|em)$/;
    const shadow =
      /^(-?\d+(px)? ){3,4}hsl\([\d% /.]+\)(, (-?\d+(px)? ){3,4}hsl\([\d% /.]+\))*$/;
    const fontStack = /^("[\w -]+"|[a-z-]+)(, ("[\w -]+"|[a-z-]+))*$/;
    expect(THEME.radius).toMatch(length);
    for (const [theme, values] of themes) {
      for (const [key, value] of Object.entries(values)) {
        const where = `${theme} --${key}: ${value}`;
        const alias = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
        if (alias !== undefined) expect(values, where).toHaveProperty([alias]);
        else if (key.startsWith("z-")) expect(value, where).toMatch(/^\d+$/);
        else if (key.startsWith("shadow")) expect(value, where).toMatch(shadow);
        else if (key.startsWith("font-"))
          expect(value, where).toMatch(fontStack);
        else expect(isColor(value) || length.test(value), where).toBe(true);
      }
    }
  });

  it("the_emitted_json_equals_THEME", () => {
    expect(JSON.parse(tokensJson())).toEqual(THEME);
    expect(tokensJson().endsWith("}\n")).toBe(true);
  });

  it("copies the web app's values and shares the brand tokens", () => {
    expect(THEME.radius).toBe("0rem");
    expect(THEME.light.primary).toBe("oklch(0.58 0.225 27)");
    expect(THEME.dark.primary).toBe(DAGNAM_TOKENS.mark);
    expect(THEME.light.background).toBe("oklch(1 0 0)");
    expect(THEME.dark.background).toBe("oklch(0.1448 0 0)");
    expect(THEME.light["brand-pink"]).toBe("#d42762");
    expect(THEME.light["brand-cyan"]).toBe("#10abba");
    // Declared once, so dark inherits it.
    expect(THEME.dark["chart-1"]).toBe(THEME.light["chart-1"]);
  });

  it("is frozen, so a consumer cannot change it for others", () => {
    expect(Object.isFrozen(THEME)).toBe(true);
    expect(Object.isFrozen(THEME.light)).toBe(true);
    expect(Object.isFrozen(THEME.dark)).toBe(true);
  });
});

it("names no font that the package does not ship or the theme's owner must supply", () => {
  expect(tokensJson()).not.toMatch(/moonhouse/i);
});
