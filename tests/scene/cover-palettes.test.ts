import { describe, expect, it } from "vitest";

import { labOf } from "../../src/core/color.js";
import { VisError } from "../../src/core/errors.js";
import {
  COVER_PALETTES,
  PALETTE_EXPECTED,
  isPaletteName,
  paletteLabs,
  parsePaletteName,
} from "../../src/scene/cover-palettes.js";

describe("COVER_PALETTES", () => {
  it("has at least twelve, uniquely named and labelled, ember among them", () => {
    expect(COVER_PALETTES.length).toBeGreaterThanOrEqual(12);
    const names = COVER_PALETTES.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(COVER_PALETTES.map((p) => p.label)).size).toBe(names.length);
    expect(names).toContain("ember");
    for (const name of names) expect(name).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });

  it("holds six hex colours each, the deepest first, with a light one among them", () => {
    for (const { name, colors } of COVER_PALETTES) {
      expect(colors, name).toHaveLength(6);
      for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
      const light = colors.map((c) => labOf(c)[0]);
      expect(Math.min(...light), name).toBe(light[0]);
      expect(Math.max(...light) - Math.min(...light), name).toBeGreaterThan(
        0.3,
      );
    }
  });
});

describe("parsePaletteName", () => {
  it("reads null and undefined as 'derive', a known name as itself, and names cover.palette otherwise", () => {
    expect(parsePaletteName(undefined)).toBeUndefined();
    expect(parsePaletteName(null)).toBeUndefined();
    expect(parsePaletteName("ember")).toBe("ember");
    expect(isPaletteName("ember")).toBe(true);
    for (const bad of ["nope", "", 1, {}, "Ember"]) {
      expect(isPaletteName(bad)).toBe(false);
      expect(() => parsePaletteName(bad)).toThrow(VisError);
      expect(() => parsePaletteName(bad)).toThrow(
        `cover.palette: expected ${PALETTE_EXPECTED}, got `,
      );
    }
  });
});

describe("paletteLabs", () => {
  const hue = ([, a, b]: readonly number[]): number =>
    (Math.atan2(b ?? 0, a ?? 0) * 180) / Math.PI;

  it("rotates every colour by the turn and scales its chroma, keeping lightness", () => {
    const plain = paletteLabs("prism", 0, 1);
    const turned = paletteLabs("prism", 90, 0.5);
    plain.forEach((lab, i) => {
      const other = turned[i] ?? [0, 0, 0];
      expect(other[0]).toBeCloseTo(lab[0], 9);
      const d = (((hue(other) - hue(lab)) % 360) + 360) % 360;
      expect(d).toBeCloseTo(90, 6);
      expect(Math.hypot(other[1], other[2])).toBeCloseTo(
        Math.hypot(lab[1], lab[2]) / 2,
        9,
      );
    });
  });

  it("is a full circle at 360 degrees", () => {
    const a = paletteLabs("lagoon", -180, 1).flat();
    const b = paletteLabs("lagoon", 180, 1).flat();
    a.forEach((v, i) => {
      expect(v).toBeCloseTo(b[i] ?? NaN, 9);
    });
  });
});
