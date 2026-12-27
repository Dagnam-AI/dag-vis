import { resolveBrand } from "../brand/define-brand.js";
import type { BrandSpec } from "../brand/define-brand.js";
import type { Brand, BrandData } from "../brand/presets.js";
import { VisError } from "../core/errors.js";
import { createRng } from "../core/rng.js";
import {
  assertOptions,
  describeValue,
  finite,
  orDefault,
} from "../core/validate.js";
import type { GlowsSpec } from "../gradient/index.js";
import { isClassicLook, parseLookName } from "./cover-look-types.js";
import type { CoverLookName } from "./cover-look-types.js";
import {
  COVER_PALETTES,
  cycle,
  paletteLabs,
  parsePaletteName,
} from "./cover-palettes.js";

/**
 * Generated covers for blog posts and course lessons: one deterministic look per FAMILY
 * (a course topic; an independent post is its own family), nudged per ITEM, so a topic's
 * lessons read as siblings and every post is unique. `coverLayers` gives the glows,
 * `coverSpec` the same cover as a gradient spec.
 */
export interface CoverInput {
  /** Topic or course key; `null` or omitted: the item is its own family. */
  family?: string | null;
  /** The post or lesson slug. */
  item: string;
  /** Position in the family, 0-based (clamped to the family). Default 0. */
  index?: number;
  /** Items in the family; above 1 the family is ordered. Default 1. */
  count?: number;
  theme: "light" | "dark";
  variant: "card" | "banner";
  /** The editor's choices: `null` or omitted means derive as usual. */
  /** Replaces the item key (and the family key when there is no family). */
  seed?: string | null;
  /** A `COVER_PALETTES` name. Derived from the family; a pinned classic look defaults to `"ember"`. */
  palette?: string | null;
  /** How far a family's items differ, clamped to 0..1: near-identical to clearly different. Default 0.35. */
  variation?: number | null;
  /** Turns the palette's hues, in degrees, clamped to -180..180; replaces the family drift. */
  hue?: number | null;
  /** An index into the five anchor regions, rounded and clamped to 0..4. */
  region?: number | null;
  /** Scales both glows' alpha, clamped to 0.6..1.4. */
  intensity?: number | null;
}

/** The editor's choices alone: what a stored cover spec carries, before `item`, `theme` and `variant` join it. */
export type CoverChoices = Pick<
  CoverInput,
  "family" | "seed" | "palette" | "variation" | "hue" | "region" | "intensity"
> & {
  /** Pins a look; `null` or omitted derives it. `coverSpec` reads only its default palette. */
  look?: CoverLookName | null;
};

/** The last argument of `coverSpec`, `coverLayers`, `coverLook` and `coverField`. */
export interface CoverBrandOptions {
  /** Whose colours. Default: the neutral brand. */
  brand?: Brand | BrandSpec;
}

/** The brand those options name. */
export function brandFrom(opts: CoverBrandOptions): BrandData {
  assertOptions(opts);
  return resolveBrand(opts.brand);
}

export interface CoverGlow {
  /** The ellipse's radii in percent of the box. */
  size: [number, number];
  /** Centre in percent of the box. */
  at: [number, number];
  /** An `oklch(L C H / A)` colour, hue and alpha rounded to 2 decimals. */
  colour: string;
}

export interface CoverLayers {
  /** The theme's solid colour under the glows. */
  base: string;
  /** The main glow, then its mirrored fainter echo. */
  glows: [CoverGlow, CoverGlow];
}

export interface CoverParams {
  /** The family's hue, before the item's nudge. */
  familyHue: number;
  hue: number;
  /** The family's anchor region and this item's jittered anchor. */
  region: readonly [number, number];
  anchor: [number, number];
  /** The main glow's size in percent: the family's, then this item's. */
  familyRadius: [number, number];
  radius: [number, number];
  /** Where in an animation loop this item starts: index / count. */
  phase: number;
  intensity: number;
  /** The anchor region in use, 0..4: the family's, or the editor's `region`. */
  regionIndex: number;
  /** The palette in use: `palette`, else the family's. */
  palette: string;
  variation: number;
  /** The item's hue in degrees from brand red. */
  hueOffset: number;
  /** What the family's draws are seeded from: `family`, else the item key. */
  familyKey: string;
  /** What the item's draws are seeded from: `seed`, else `item`. */
  itemKey: string;
  /** The brand's hue, when it is not brand red's `BRAND_HUE`. */
  baseHue?: number;
  /** The brand's own six colours, in use instead of a built-in palette (`palette` is "brand"). */
  colors?: readonly string[];
}

/** Dagnam's red `#ef4444` as an OKLCH hue (HSL's hue steps are uneven around red): the zero of `hue`. */
export const BRAND_HUE = 25.3;
/** The ranges `coverSpec` clamps to, and `parseCoverInput` enforces. */
export const HUE_RANGE = [-180, 180] as const;
export const VARIATION_RANGE = [0, 1] as const;
/** The `variation` at which siblings differ by exactly the spreads below. */
export const DEFAULT_VARIATION = 0.35;
export const INTENSITY_RANGE = [0.6, 1.4] as const;
export const FAMILY_HUE_DRIFT = 15;
/** An ordered family's items spread this many degrees either way, by index (at the default variation). */
export const ITEM_HUE_SPREAD = 6;
/** An item's anchor jitter, in percent of the box, either way. */
const ITEM_JITTER = 8;
/** An item's change to its glow's size, as a fraction, either way. */
const ITEM_RADIUS_NUDGE = 0.1;
/** Where a family's main glow sits, in percent of the box: all off-centre. */
type RegionKey = 0 | 1 | 2 | 3 | 4;
const ANCHOR_REGIONS: readonly [
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
  readonly [number, number],
] = [
  [22, 74],
  [78, 50],
  [84, 20],
  [24, 28],
  [72, 80],
];
/** The editor's `region` is an index into the anchors: 0..REGION_COUNT - 1. */
export const REGION_COUNT = ANCHOR_REGIONS.length;
// One lightness/chroma/alpha envelope per theme: siblings stay related.
const GLOW = {
  dark: { lightness: 0.6, chroma: 0.22, alpha: 0.6 },
  light: { lightness: 0.72, chroma: 0.17, alpha: 0.5 },
} as const;

/** 32-bit FNV-1a: stable across runs and platforms. */
export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  return hash >>> 0;
}

export const round = (value: number): number => Math.round(value * 100) / 100;
const clamp = (value: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, value));

/** A string, or `undefined` for undefined/`null` (absent); `nonEmpty` rejects "". */
function text(name: string, v: unknown, nonEmpty: boolean): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string" || (nonEmpty && v === ""))
    throw new VisError(
      `${name} must be ${nonEmpty ? "a non-empty " : "a "}string, got ${describeValue(v)}`,
    );
  return v;
}

/** A finite number, or `undefined` for undefined/`null` (an editor choice left unset). */
function choice(name: string, v: unknown): number | undefined {
  return v === undefined || v === null ? undefined : finite(name, v);
}

function oneOf<T extends string>(
  name: string,
  v: unknown,
  allowed: readonly T[],
): T {
  if (!allowed.includes(v as T))
    throw new VisError(
      `${name} must be ${allowed.map((a) => `"${a}"`).join(" or ")}, got ${describeValue(v)}`,
    );
  return v as T;
}

export interface Parsed {
  family: string | undefined;
  item: string;
  index: number;
  count: number;
  theme: "light" | "dark";
  variant: "card" | "banner";
  seed: string | undefined;
  look: CoverLookName | undefined;
  palette: string | undefined;
  variation: number | undefined;
  hue: number | undefined;
  region: number | undefined;
  intensity: number | undefined;
}

type Input = CoverInput & Pick<CoverChoices, "look">;

export function parse(input: Input): Parsed {
  assertOptions(input);
  const o = input as unknown as Record<string, unknown>;
  const item = text("item", o.item, true);
  if (item === undefined)
    throw new VisError(
      `item must be a non-empty string, got ${describeValue(o.item)}`,
    );
  const seed = text("seed", o.seed, false);
  return {
    family: text("family", o.family, true),
    item,
    index: finite("index", orDefault<unknown>(o.index, 0)),
    count: finite("count", orDefault<unknown>(o.count, 1)),
    theme: oneOf("theme", o.theme, ["light", "dark"]),
    variant: oneOf("variant", o.variant, ["card", "banner"]),
    // An empty seed is "no seed" (the stored form of a cleared editor field).
    seed: seed === "" ? undefined : seed,
    look: parseLookName(o.look),
    palette: parsePaletteName(o.palette),
    variation: choice("variation", o.variation),
    hue: choice("hue", o.hue),
    region: choice("region", o.region),
    intensity: choice("intensity", o.intensity),
  };
}

/**
 * The numbers behind a cover: what the family fixes and what the item moves. Exported
 * from this module for the tests only; the barrels do not carry it.
 */
export function coverParams(
  input: Input,
  opts: CoverBrandOptions = {},
): CoverParams {
  return derive(parse(input), brandFrom(opts));
}

/** The hue the cover is derived from: the brand's. */
export const baseHueOf = (p: CoverParams): number => p.baseHue ?? BRAND_HUE;

export function derive(p: Parsed, brand: BrandData): CoverParams {
  const itemKey = p.seed ?? p.item;
  const familyKey = p.family ?? itemKey;
  const variation =
    p.variation === undefined
      ? DEFAULT_VARIATION
      : clamp(p.variation, ...VARIATION_RANGE);
  // Scales every item-level spread; exactly 1 at the default.
  const k = variation / DEFAULT_VARIATION;
  const fromFamily = createRng(fnv1a32(familyKey));
  const fromItem = createRng(fnv1a32(itemKey));
  const banner = p.variant === "banner";

  // Drawn even when overridden, so a choice moves only what it names.
  const drift = fromFamily.range(-1, 1) * FAMILY_HUE_DRIFT;
  const regionIndex = Math.floor(fromFamily.next() * ANCHOR_REGIONS.length);
  const familyHue =
    brand.hue + (p.hue === undefined ? drift : clamp(p.hue, ...HUE_RANGE));
  // The brand's colours stand in unless the caller pinned a palette.
  const colors = p.palette === undefined ? brand.palette : undefined;
  // In 0..4 by construction (a floor of next() * 5, or clamped), so a valid key.
  const regionKey = (
    p.region === undefined
      ? regionIndex
      : clamp(Math.round(p.region), 0, ANCHOR_REGIONS.length - 1)
  ) as RegionKey;
  const region = ANCHOR_REGIONS[regionKey];
  const familyRadius: [number, number] = banner
    ? [fromFamily.range(50, 70), fromFamily.range(100, 130)]
    : [fromFamily.range(55, 75), fromFamily.range(80, 110)];

  // A course's lessons spread in order; a tag's posts each take a seeded nudge in the
  // same range; a post that is its own family takes none.
  const hue =
    p.count > 1
      ? familyHue +
        ((2 * clamp(p.index, 0, p.count - 1)) / (p.count - 1) - 1) *
          (ITEM_HUE_SPREAD * k)
      : p.family && p.family !== p.item
        ? familyHue + fromItem.range(-ITEM_HUE_SPREAD * k, ITEM_HUE_SPREAD * k)
        : familyHue;
  const anchor: [number, number] = [
    clamp(
      region[0] + fromItem.range(-ITEM_JITTER * k, ITEM_JITTER * k),
      0,
      100,
    ),
    clamp(
      region[1] + fromItem.range(-ITEM_JITTER * k, ITEM_JITTER * k),
      0,
      100,
    ),
  ];
  const scale =
    1 + fromItem.range(-ITEM_RADIUS_NUDGE * k, ITEM_RADIUS_NUDGE * k);
  return {
    familyHue,
    hue,
    region,
    anchor,
    familyRadius,
    radius: [familyRadius[0] * scale, familyRadius[1] * scale],
    phase: p.count > 1 ? clamp(p.index, 0, p.count - 1) / p.count : 0,
    intensity:
      p.intensity === undefined ? 1 : clamp(p.intensity, ...INTENSITY_RANGE),
    regionIndex: regionKey,
    palette:
      p.palette ??
      (colors !== undefined
        ? "brand"
        : p.look !== undefined && isClassicLook(p.look)
          ? "ember"
          : createRng(fnv1a32(`palette:${familyKey}`)).pick(COVER_PALETTES)
              .name),
    variation,
    hueOffset: hue - brand.hue,
    familyKey,
    itemKey,
    ...(brand.hue !== BRAND_HUE && { baseHue: brand.hue }),
    ...(colors !== undefined && { colors }),
  };
}

/**
 * How far this cover turns its palette, in degrees: the family's drift (or the editor's
 * `hue`) plus twice the item's nudge, because a many-coloured picture hides a small one.
 */
export const paletteTurn = (p: CoverParams): number =>
  p.familyHue - baseHueOf(p) + 2 * (p.hue - p.familyHue);

/** The `L C H` hues and chromas of the two glows: the cover's red, or two of the palette's colours. */
function glowTones(p: CoverParams, chroma: number): [Tone, Tone] {
  if (p.palette === "ember")
    return [
      [chroma, p.hue],
      [chroma, p.hue],
    ];
  const labs = paletteLabs(p.colors ?? p.palette, paletteTurn(p), 1);
  const tone = (i: 1 | 2): Tone => {
    const [, a, b] = cycle(labs, i);
    return [
      Math.min(chroma, round(Math.hypot(a, b))),
      ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
    ];
  };
  return [tone(2), tone(1)];
}
type Tone = [chroma: number, hue: number];

/**
 * A cover as layers: the item's main glow, then a fainter echo opposite it (mirrored, so
 * it moves with the family too), on the theme's base. Hue and alpha in the colour strings
 * are rounded to 2 decimals.
 */
export function coverLayers(
  input: Input,
  opts: CoverBrandOptions = {},
): CoverLayers {
  const parsed = parse(input);
  const resolved = brandFrom(opts);
  const params = derive(parsed, resolved);
  const { anchor, radius, intensity } = params;
  const glow = GLOW[parsed.theme];
  const [main, echo] = glowTones(params, glow.chroma);
  const colour = ([chroma, hue]: Tone, alpha: number): string =>
    `oklch(${glow.lightness} ${chroma} ${round(hue)} / ${round(alpha * intensity)})`;
  return {
    base: resolved.background[parsed.theme],
    glows: [
      { size: radius, at: anchor, colour: colour(main, glow.alpha) },
      {
        size: [radius[0] * 0.7, radius[1] * 0.7],
        at: [100 - anchor[0], 100 - anchor[1]],
        colour: colour(echo, glow.alpha * 0.35),
      },
    ],
  };
}

/**
 * The cover as a gradient spec: `gradient(coverSpec(input)).css` is the background. The
 * glows come in paint order (echo first, so the main glow is on top). Pass
 * a `size` on the result's spread (`{ ...coverSpec(i), size }`) to size the SVG output.
 */
export function coverSpec(
  input: Input,
  opts: CoverBrandOptions = {},
): GlowsSpec {
  const { base, glows } = coverLayers(input, opts);
  return {
    kind: "glows",
    base,
    // `glows` paints later entries on top; the layers list the main glow first.
    glows: glows
      .map(({ size, at, colour }) => ({ size, at, color: colour }))
      .reverse(),
  };
}
