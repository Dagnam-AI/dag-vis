import type { Brand } from "../brand/presets.js";
import { labHex, parseColor, toCss, toHex, withAlpha } from "../core/color.js";
import type { Lab } from "../core/color.js";
import { round } from "./cover.js";
import type { CoverPalette } from "./cover-look-types.js";

/** `oklch(L C H)` as hex; the hue is written to 2 decimals, as the glows cover writes it. */
const oklch = (l: number, c: number, h: number): string =>
  toHex(parseColor(`oklch(${l} ${c} ${round(((h % 360) + 360) % 360)})`));

/** A hex colour at `alpha`, as an `rgba()` string any spec accepts. */
export function withA(hex: string, alpha: number): string {
  return toCss(withAlpha(parseColor(hex), alpha));
}

/**
 * The colours of a cover, derived from its hue `h` (degrees; Dagnam's red is 25.3): a near
 * black or white page, a deep tint, an ink, the accent red, a warm highlight (towards
 * orange: the ember) and a dim, desaturated teal counter. Dark covers are deep reds on
 * near black; light covers are nested red glows with a ruby core on white, never a pink
 * wash.
 */
export function coverPalette(
  h: number,
  theme: "light" | "dark",
  brand: Brand,
): CoverPalette {
  if (theme === "dark")
    return {
      base: brand.background.dark,
      deep: oklch(0.22, 0.09, h),
      ink: oklch(0.38, 0.17, h),
      accent: oklch(0.55, 0.22, h),
      highlight: oklch(0.74, 0.15, h + 12),
      cool: oklch(0.26, 0.05, h + 170),
      line: oklch(0.74, 0.15, h + 12),
      foreground: brand.foreground.dark,
    };
  // Light: a pale floor, a salmon halo (`highlight`), the accent red, and a deep ruby core
  // (`ink`): nested glows read red, not pink. `cool` is unused on light covers (no teal).
  return {
    base: brand.background.light,
    deep: oklch(0.96, 0.02, h),
    ink: oklch(0.42, 0.17, h),
    accent: oklch(0.55, 0.22, h),
    highlight: oklch(0.76, 0.13, h + 10),
    cool: oklch(0.9, 0.04, h + 170),
    line: toHex(parseColor(brand.mark)),
    foreground: brand.foreground.light,
  };
}

/** `lab` at lightness `l`, its chroma at most `c`. */
const relit = ([, a, b]: Lab, l: number, c: number): string => {
  const chroma = Math.hypot(a, b);
  const k = chroma > c ? c / chroma : 1;
  return labHex([l, a * k, b * k]);
};

/** The same roles taken from a palette's six colours, for any palette but the derived red. */
export function palettePaint(
  labs: readonly Lab[],
  theme: "light" | "dark",
  brand: Brand,
): CoverPalette {
  const [first, second, third, fourth, , last] = labs as [
    Lab,
    Lab,
    Lab,
    Lab,
    Lab,
    Lab,
  ];
  const dark = theme === "dark";
  const highlight = relit(fourth, dark ? 0.8 : 0.78, 0.17);
  return {
    base: brand.background[theme],
    deep: dark ? relit(first, 0.22, 0.09) : relit(third, 0.96, 0.025),
    ink: relit(dark ? second : first, dark ? 0.4 : 0.44, 0.2),
    accent: relit(third, dark ? 0.6 : 0.62, 0.22),
    highlight,
    cool: relit(last, dark ? 0.32 : 0.9, dark ? 0.08 : 0.05),
    line: dark ? highlight : relit(second, 0.5, 0.2),
    foreground: brand.foreground[theme],
  };
}
