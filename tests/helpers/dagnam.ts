/**
 * The Dagnam preset for tests. Its display face is not in this repository, so tests that need
 * one use an invented face with the same vertical geometry (cap 0.548, ascent 750/250) and
 * advances of its own. The cover functions bound to the preset keep the 0.3.0 expectations.
 */
import { defineBrand } from "../../src/brand/define-brand.js";
import type { FontInfo } from "../../src/brand/font-file.js";
import { DAGNAM_BRAND } from "../../src/brand/presets.js";
import type { BrandData } from "../../src/brand/presets.js";
import { DAGNAM_TOKENS } from "../../src/brand/tokens.js";
import { parseColor, toHex } from "../../src/core/color.js";
import * as field from "../../src/scene/cover-field.js";
import * as look from "../../src/scene/cover-look.js";
import * as svg from "../../src/scene/cover-svg.js";
import * as cover from "../../src/scene/cover.js";

/** ASCII and Latin-1 (no curly quotes, dashes or "…"): narrow letters 300, the rest 700. */
export const TEST_FACE: FontInfo = {
  family: "Testface",
  weight: 400,
  cap: 0.548,
  metrics: {
    unitsPerEm: 1000,
    ascent: 750,
    descent: 250,
    advances: new Map(
      [
        ...Array.from({ length: 95 }, (_, i) => 32 + i),
        ...Array.from({ length: 96 }, (_, i) => 160 + i),
      ].map((cp) => [
        cp,
        " .,:;'!|il1I".includes(String.fromCodePoint(cp)) ? 300 : 700,
      ]),
    ),
    fallback: 500,
  },
};

/** The preset with that face for its display. */
export const DAGNAM = defineBrand(
  { preset: "dagnam" },
  { display: TEST_FACE },
) as BrandData;
export { DAGNAM_BRAND };

export const coverSpec = (input: Parameters<typeof cover.coverSpec>[0]) =>
  cover.coverSpec(input, { brand: DAGNAM_BRAND });
export const coverLayers = (input: Parameters<typeof cover.coverLayers>[0]) =>
  cover.coverLayers(input, { brand: DAGNAM_BRAND });
export const coverParams = (input: Parameters<typeof cover.coverParams>[0]) =>
  cover.coverParams(input, { brand: DAGNAM_BRAND });
export const coverLook = (input: Parameters<typeof look.coverLook>[0]) =>
  look.coverLook(input, { brand: DAGNAM_BRAND });
export const coverField = (input: Parameters<typeof field.coverField>[0]) =>
  field.coverField(input, { brand: DAGNAM_BRAND });
export const coverSvg = (
  input: Parameters<typeof svg.coverSvg>[0],
  opts: Parameters<typeof svg.coverSvg>[1] = {},
) => svg.coverSvg(input, { brand: DAGNAM_BRAND, ...opts });

/**
 * `fn` with the Dagnam preset (and the test face) as its default `brand`. What is not an
 * options object passes through, so validation tests still see it.
 */
export const asDagnam =
  <O, R>(fn: (opts: O) => R): ((opts?: O) => R) =>
  (...args) => {
    const opts: unknown = args.length === 0 ? {} : args[0];
    return fn(
      (typeof opts === "object" && opts !== null && !Array.isArray(opts)
        ? { brand: DAGNAM, ...opts }
        : opts) as O,
    );
  };

/** Dagnam's reds, as any output could spell them. */
export const DAGNAM_REDS: readonly string[] = [
  DAGNAM_TOKENS.red,
  toHex(parseColor(DAGNAM_TOKENS.mark)),
  toHex(parseColor(DAGNAM_TOKENS.accent.dark)),
  toHex(parseColor(DAGNAM_TOKENS.accent.light)),
];
