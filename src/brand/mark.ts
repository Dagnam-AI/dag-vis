import type { BrandSpec } from "./define-brand.js";
import { toHex } from "../core/color.js";
import { VisError } from "../core/errors.js";
import { fmt } from "../core/format.js";
import { el, svgDoc, text } from "../core/svg.js";
import {
  MAX_DIMENSION,
  assertOptions,
  bounded,
  describeValue,
  orDefault,
  parseRgba,
} from "../core/validate.js";
import { resolveBrand } from "./define-brand.js";
import { logoMark } from "./logo.js";
import type { Logo } from "./logo.js";
import type { Brand } from "./presets.js";

/** The mark of a brand with neither logo nor name: a plain ring. */
export const RING: Logo = Object.freeze({
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  path: "M50 4a46 46 0 1 1 0 92a46 46 0 1 1 0-92zM50 28a22 22 0 1 0 0 44a22 22 0 1 0 0-44z",
  iconWeight: 0,
});

/** The extra stroke of the brand's mark on icon surfaces. */
export const iconWeight = (brand: Brand): number => brand.logo?.iconWeight ?? 0;

/**
 * The brand's mark fitted into the square `box` as SVG: its logo, else its initial set in the
 * display face, else `RING`. `weight` thickens a logo's strands (icons).
 */
export function markSvg(
  brand: Brand,
  box: { x: number; y: number; size: number },
  fill: string,
  weight = 0,
): string {
  const initial = Array.from(brand.name)[0];
  if (brand.logo !== undefined || initial === undefined)
    return logoMark(box, fill, weight, brand.logo ?? RING);
  const { display } = brand;
  // The capital stands 70% of the box tall, centred in it.
  const size = (box.size * 0.7) / display.cap;
  return el(
    "text",
    {
      x: box.x + box.size / 2,
      y: box.y + box.size / 2 + (display.cap * size) / 2,
      "font-family": display.css,
      "font-size": size,
      "font-weight": String(display.weight),
      "text-anchor": "middle",
      fill,
    },
    text(initial.toUpperCase()),
  );
}

export interface LogoSvgOptions {
  /** Fill colour. Default: the brand's accent on a dark ground. */
  color?: string;
  /** Square side in px. Default 256. */
  size?: number;
  /** Opaque background; omit for transparent. */
  background?: string;
  /** Inset on every side as a fraction of `size` (0 ≤ p < 0.5). Default 0. */
  padding?: number;
  /**
   * Extra stroke in the logo's units, 0..200, drawn in the fill colour with round joins
   * (use `DAGNAM_LOGO_ICON_WEIGHT` for Dagnam's icons). The fitted box grows by it, so `padding`
   * still bounds the ink. Default 0: the plain mark.
   */
  weight?: number;
  /** Whose mark. Default: the neutral brand, a plain ring. */
  brand?: Brand | BrandSpec;
}

const MAX_WEIGHT = 200;

/** The brand's mark as a standalone square SVG. */
export function logoSvg(opts: LogoSvgOptions = {}): string {
  assertOptions(opts);
  const brand = resolveBrand(opts.brand);
  const size = bounded(
    "logo size",
    orDefault<unknown>(opts.size, 256),
    1,
    MAX_DIMENSION,
  );
  const padding = orDefault<unknown>(opts.padding, 0);
  if (
    typeof padding !== "number" ||
    !Number.isFinite(padding) ||
    padding < 0 ||
    padding >= 0.5
  ) {
    throw new VisError(
      `logo padding must be in [0, 0.5), got ${describeValue(padding)}`,
    );
  }
  const weight = bounded(
    "logo weight",
    orDefault<unknown>(opts.weight, 0),
    0,
    MAX_WEIGHT,
  );
  const fill = toHex(
    parseRgba("color", orDefault<unknown>(opts.color, brand.accent.dark)),
  );
  const inner = size * (1 - 2 * padding);
  const offset = size * padding;
  const children: string[] = [];
  if (opts.background !== undefined) {
    children.push(
      el("rect", {
        width: size,
        height: size,
        fill: toHex(parseRgba("background", opts.background)),
      }),
    );
  }
  children.push(
    markSvg(brand, { x: offset, y: offset, size: inner }, fill, weight),
  );
  return svgDoc({ width: size, height: size }, ...children);
}

/** `translate(x y) scale(k) ...`: puts the logo's box with its corner at `x,y`, `k` times its size. */
export const logoTransform = (
  logo: Logo,
  x: number,
  y: number,
  k: number,
): string =>
  `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(k)}) translate(${fmt(-logo.x)} ${fmt(-logo.y)})`;
