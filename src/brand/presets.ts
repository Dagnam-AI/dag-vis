import { labOf, parseColor, toHex } from "../core/color.js";
import type { FontInfo } from "./font-file.js";
import { INTER } from "./inter-metrics.js";
import { DAGNAM_LOGO, DAGNAM_LOGO_ICON_WEIGHT } from "./logo.js";
import type { Logo } from "./logo.js";
import { DAGNAM_TOKENS, deepFreeze } from "./tokens.js";
import { UNBOUNDED_700 } from "./unbounded-700-metrics.js";
import { UNBOUNDED } from "./unbounded-metrics.js";

/** A face as the generators set it: the `font-family` they write, its weight and its metrics. */
export interface Face extends FontInfo {
  /** The `font-family` attribute, with its generic fallback. */
  css: string;
}

/** A family name in CSS: quoted when a word of it is not an identifier ("Source Sans 3"). */
export const cssFamily = (family: string): string =>
  family.split(" ").every((word) => /^[\p{L}_]/u.test(word))
    ? family
    : `'${family}'`;

export const face = (info: FontInfo): Face => ({
  ...info,
  css: `${cssFamily(info.family)}, sans-serif`,
});

/** The bundled OFL faces: what a brand that names no font is set in. */
export const UNBOUNDED_DISPLAY = face({
  family: "Unbounded",
  weight: 700,
  cap: 0.75,
  metrics: UNBOUNDED_700,
});
export const UNBOUNDED_TEXT = face({
  family: "Unbounded",
  weight: 400,
  cap: 0.75,
  metrics: UNBOUNDED,
});
export const INTER_TEXT = face({
  family: "Inter",
  weight: 400,
  cap: 0.7275,
  metrics: {
    unitsPerEm: INTER.unitsPerEm,
    ascent: 1984,
    descent: 494,
    advances: INTER.regular,
    fallback: INTER.fallback.regular,
  },
});

interface Tones {
  dark: string;
  light: string;
}

/** Marks what this package built. Private, so a spread or a hand-made object is not a `Brand`. */
declare class Built {
  private readonly built: true;
}

/**
 * Everything that makes a picture one company's: name, address, colours, mark and faces.
 * Build one with `defineBrand`; every generator takes it as `brand`. It cannot be copied or
 * edited: to change one thing, call `defineBrand` again with that in the description.
 */
export interface Brand extends Built {
  /** "" draws no wordmark. */
  readonly name: string;
  /** The accented end of the wordmark, such as ".io". */
  readonly suffix: string;
  readonly shortName: string;
  /** The site address, on the social card. */
  readonly url: string;
  /** Whether the wordmark and display titles are set in capitals. */
  readonly uppercase: boolean;
  /** The accent that reads on each ground. */
  readonly accent: Tones;
  readonly background: Tones;
  readonly foreground: Tones;
  /** The colour of the icons' mark. */
  readonly mark: string;
  /** A built-in palette's name, or six colours of the brand's own; absent: each family picks one. */
  readonly palette?: readonly string[];
  readonly logo?: Logo;
  readonly display: Face;
  readonly text: Face;
  /** Font files the rasteriser needs besides the bundled ones, absolute paths. */
  readonly fontFiles: readonly string[];
}

/** A `Brand` with what only the generators read. Not part of the package's API. */
export interface BrandData extends Brand {
  /** The colour of the wordmark's suffix on a splash. */
  readonly suffixColor: Tones;
  /** The ground of `brandBackground`. */
  readonly stage: string;
  /** Four colours for a splash's moving parts. */
  readonly signal: readonly [string, string, string, string];
  /** The OKLCH hue the classic covers are derived from, degrees. */
  readonly hue: number;
  /** Splash drawings made for one mark's shape; without them they are drawn from the logo. */
  readonly splashArt?: {
    /** The two crossing strands of `bands`, in the splash's 1000-unit square. */
    readonly strands: readonly [string, string];
    /** The left half and top half of the mark as a bitmap, for `activations`. */
    readonly cells: readonly string[];
  };
}

/** The fields of a `BrandData`, as this package fills them in. */
export type BrandFields = { -readonly [K in keyof BrandData]: BrandData[K] };

export const built = (fields: BrandFields): BrandData =>
  deepFreeze(fields) as BrandData;

/** The OKLCH hue of a colour, degrees 0..360. */
export function hueOf(colour: string): number {
  const [, a, b] = labOf(colour);
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

const NEUTRAL_MARK = "#3b63d8";

/** The default: no name, no address, no logo, a quiet blue and the bundled faces. */
export const NEUTRAL_BRAND: Brand = built({
  name: "",
  suffix: "",
  shortName: "",
  url: "",
  uppercase: false,
  accent: { dark: "#86a8ff", light: "#2f55c4" },
  suffixColor: { dark: "#86a8ff", light: "#2f55c4" },
  background: { dark: "#0a0a0a", light: "#ffffff" },
  foreground: { dark: "#fafafa", light: "#0a0a0a" },
  stage: "#08080a",
  mark: NEUTRAL_MARK,
  signal: ["#5b8def", "#2bb3a3", "#e0a63b", "#9b7ede"],
  hue: Math.round(hueOf(NEUTRAL_MARK) * 100) / 100,
  // Cool, so that nothing drawn without a brand comes out in somebody's red.
  palette: ["#1e2a5a", "#2f55c4", "#3b82c4", "#2bb3a3", "#9b7ede", "#dbe4ff"],
  display: UNBOUNDED_DISPLAY,
  text: INTER_TEXT,
  fontFiles: [],
});

/**
 * Dagnam.AI's own brand, an explicit opt-in. Its display face is not part of this package:
 * supply the file as `fonts.display`, or the bundled Unbounded stands in.
 */
export const DAGNAM_BRAND: Brand = built({
  name: "Dagnam",
  suffix: ".AI",
  shortName: "Dagnam",
  url: "dagnam.ai/blog",
  uppercase: true,
  accent: {
    dark: DAGNAM_TOKENS.red,
    light: toHex(parseColor(DAGNAM_TOKENS.mark)),
  },
  suffixColor: DAGNAM_TOKENS.accent,
  background: DAGNAM_TOKENS.background,
  foreground: DAGNAM_TOKENS.foreground,
  stage: "#08080a",
  mark: DAGNAM_TOKENS.mark,
  signal: DAGNAM_TOKENS.stripes,
  hue: 25.3,
  logo: {
    ...DAGNAM_LOGO,
    iconWeight: DAGNAM_LOGO_ICON_WEIGHT,
    // The mark's ink: its viewBox has empty bands above and below.
    ink: { x: 206, y: 308, width: 614, height: 396 },
  },
  display: UNBOUNDED_DISPLAY,
  text: UNBOUNDED_TEXT,
  fontFiles: [],
  splashArt: {
    strands: [
      "M-60 270C170 270 300 300 420 410L580 590C700 700 830 730 1060 730",
      "M-60 730C170 730 300 700 420 590L580 410C700 300 830 270 1060 270",
    ],
    cells: [
      "1111100000",
      "1111111000",
      "0001111100",
      "0000011110",
      "0000000111",
      "1111111111",
    ],
  },
});
