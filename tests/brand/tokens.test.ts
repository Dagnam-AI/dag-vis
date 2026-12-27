import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseColor, toHex } from "../../src/core/color.js";
import { VisError } from "../../src/core/errors.js";
import { DAGNAM_LOGO } from "../../src/brand/logo.js";
import { DAGNAM_TOKENS, PALETTES, palette } from "../../src/brand/tokens.js";

describe("DAGNAM_TOKENS", () => {
  it("pins the palette the web app ships", () => {
    expect(DAGNAM_TOKENS.red).toBe("#ef4444");
    expect(DAGNAM_TOKENS.accent.dark).toBe("oklch(52.768% 0.21534 29.097)");
    expect(DAGNAM_TOKENS.accent.light).toBe("oklch(67.517% 0.21256 24.87)");
    // The mark colour of every icon surface is the dark theme's primary, one value.
    expect(DAGNAM_TOKENS.mark).toBe(DAGNAM_TOKENS.accent.dark);
    expect(toHex(parseColor(DAGNAM_TOKENS.mark))).toBe("#ca0303");
    expect(DAGNAM_TOKENS.background).toEqual({
      dark: "#0a0a0a",
      light: "#ffffff",
    });
    expect(DAGNAM_TOKENS.foreground).toEqual({
      dark: "#fafafa",
      light: "#0a0a0a",
    });
    expect(DAGNAM_TOKENS.stripes).toEqual([
      "#d42762",
      "#edc41c",
      "#1bd766",
      "#10abba",
    ]);
  });

  it("keeps ONE copy of the mark colour: no source file but tokens.ts spells it", () => {
    const sources = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory()
          ? sources(join(dir, e.name))
          : /\.tsx?$/.test(e.name)
            ? [join(dir, e.name)]
            : [],
      );
    const src = join(import.meta.dirname, "..", "..", "src");
    const files = sources(src);
    expect(files.length).toBeGreaterThan(50);
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/#ca0303/i); // its hex rendering
      if (!file.endsWith("brand/tokens.ts"))
        expect(text, file).not.toContain("52.768"); // its oklch spelling
    }
    expect(readFileSync(join(src, "brand", "tokens.ts"), "utf8")).toContain(
      "52.768",
    );
  });

  it("every token and palette entry parses", () => {
    const all = [
      DAGNAM_TOKENS.red,
      DAGNAM_TOKENS.accent.dark,
      DAGNAM_TOKENS.accent.light,
      DAGNAM_TOKENS.mark,
      ...DAGNAM_TOKENS.stripes,
      ...Object.values(PALETTES).flat(),
    ];
    for (const c of all) expect(toHex(parseColor(c))).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("palette() resolves names and rejects unknown ones", () => {
    expect(palette("stripes")).toEqual(DAGNAM_TOKENS.stripes);
    expect(palette("red")).toBe(PALETTES.red);
    expect(() => palette("neon")).toThrow(VisError);
    expect(() => palette("neon")).toThrow("neon");
  });

  it.each(["constructor", "__proto__", "toString", "hasOwnProperty", ""])(
    "palette(%j) is unknown, not an inherited member",
    (name) => {
      expect(() => palette(name)).toThrow(VisError);
      expect(() => palette(name)).toThrow(/unknown palette/);
    },
  );

  it.each([null, undefined, 5, {}])("palette(%j) is unknown", (name) => {
    expect(() => palette(name as never)).toThrow(VisError);
  });

  it("freezes every token, so a consumer cannot change global output", () => {
    const deepFrozen = (v: unknown): boolean =>
      typeof v !== "object" ||
      v === null ||
      (Object.isFrozen(v) && Object.values(v).every(deepFrozen));
    expect(deepFrozen(DAGNAM_TOKENS)).toBe(true);
    expect(deepFrozen(PALETTES)).toBe(true);
    expect(deepFrozen(DAGNAM_LOGO)).toBe(true);
    expect(() => {
      (PALETTES.red as string[]).push("#000");
    }).toThrow(TypeError);
    expect(() => {
      (DAGNAM_TOKENS.background as { dark: string }).dark = "#fff";
    }).toThrow(TypeError);
    expect(() => {
      (DAGNAM_TOKENS.stripes as unknown as string[])[0] = "#fff";
    }).toThrow(TypeError);
  });
});
