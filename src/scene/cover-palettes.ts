import { cycle } from "../core/geometry.js";
import { labOf } from "../core/color.js";
import type { Lab } from "../core/color.js";
import { describeValue } from "../core/describe.js";
import { VisError } from "../core/errors.js";

import { COVER_PALETTES } from "../brand/cover-colors.js";

export { COVER_PALETTES };
export type { CoverPaletteInfo } from "../brand/cover-colors.js";

const names = COVER_PALETTES.map((p) => p.name);

/** `one of prism, ...`: the message every entry point shares. */
export const PALETTE_EXPECTED = `one of ${names.join(", ")}`;

export const isPaletteName = (v: unknown): v is string =>
  names.includes(v as string);

/** The pinned palette of `value` (`null` and `undefined` are "derive"), or a VisError naming `cover.palette`. */
export function parsePaletteName(v: unknown): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isPaletteName(v))
    throw new VisError(
      `cover.palette: expected ${PALETTE_EXPECTED}, got ${describeValue(v)}`,
    );
  return v;
}

export { cycle };

/** `lab` turned by `turn` degrees of hue, its chroma times `chroma` and its lightness moved by `light`. */
export function shiftLab(
  [l, a, b]: Lab,
  turn: number,
  chroma = 1,
  light = 0,
): Lab {
  const rad = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(rad) * chroma, Math.sin(rad) * chroma];
  return [
    Math.min(1, Math.max(0, l + light)),
    a * cos - b * sin,
    a * sin + b * cos,
  ];
}

/**
 * The six colours of a palette (a validated name, or a brand's own six), rotated by `turn`
 * degrees and with their chroma times `chroma`.
 */
export function paletteLabs(
  palette: string | readonly string[],
  turn: number,
  chroma: number,
): Lab[] {
  const colors =
    typeof palette === "string"
      ? cycle(COVER_PALETTES, names.indexOf(palette)).colors
      : palette;
  return colors.map((c) => shiftLab(labOf(c), turn, chroma));
}
