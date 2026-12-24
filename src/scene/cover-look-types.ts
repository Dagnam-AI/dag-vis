import { VisError } from "../core/errors.js";
import { describeValue } from "../core/describe.js";
import type { GradientSpec } from "../gradient/index.js";
import type { PatternSpec } from "../pattern/index.js";
import type { CoverInput, CoverParams } from "./cover.js";
import type { CoverArt } from "./cover-paint.js";

const LOOKS = [
  { name: "mesh", label: "Colour mesh", group: "soft" },
  { name: "sun", label: "Low sun", group: "soft" },
  { name: "reeded", label: "Reeded glass", group: "soft" },
  { name: "orb", label: "Glowing orbs", group: "soft" },
  { name: "blobs", label: "Wavy shapes", group: "flow" },
  { name: "paper", label: "Paper layers", group: "flow" },
  { name: "ribbons", label: "Turning ribbons", group: "flow" },
  { name: "pills", label: "Two-tone pills", group: "shapes" },
  { name: "capsules", label: "Stepped capsules", group: "shapes" },
  { name: "petals", label: "Nested petals", group: "shapes" },
  { name: "fan", label: "Fan of blades", group: "shapes" },
  { name: "bars", label: "Glowing bars", group: "shapes" },
  { name: "rings", label: "Linked rings", group: "3d" },
  { name: "tubes", label: "S-bend tubes", group: "3d" },
  { name: "ember", label: "Ember", group: "classic" },
  { name: "aurora", label: "Aurora", group: "classic" },
  { name: "contour", label: "Contour lines", group: "classic" },
  { name: "silk", label: "Silk", group: "classic" },
  { name: "halftone", label: "Halftone", group: "classic" },
] as const;

type Listed = (typeof LOOKS)[number];
export type CoverLookName = Listed["name"];
export type CoverLookGroup = Listed["group"];
/** The five glow looks of 0.2.0: drawn as gradients, only when pinned. */
export type ClassicLookName = Extract<Listed, { group: "classic" }>["name"];
/** The looks drawn as vector art; a cover with no pinned look gets one of these. */
export type ArtLookName = Exclude<CoverLookName, ClassicLookName>;

/** One look as an editor lists it. */
export interface CoverLookInfo {
  /** The value of a cover's `look`. */
  name: CoverLookName;
  label: string;
  group: CoverLookGroup;
}

/** Every look with its label and group, in the order an editor lists them. */
export const COVER_LOOK_INFO: readonly CoverLookInfo[] = LOOKS;
/** The names of the looks, in the same order. */
export const COVER_LOOKS: readonly CoverLookName[] = LOOKS.map((l) => l.name);

const CLASSIC = new Set<CoverLookName>(
  LOOKS.filter((l) => l.group === "classic").map((l) => l.name),
);
export const isClassicLook = (name: CoverLookName): name is ClassicLookName =>
  CLASSIC.has(name);
/** What an unpinned cover picks from. */
export const ART_LOOKS = COVER_LOOKS.filter(
  (name): name is ArtLookName => !isClassicLook(name),
);

export interface CoverLookInput extends CoverInput {
  /** Pin a look; `null` or omitted derives it from the family key. */
  look?: CoverLookName | null;
}

export interface Zone {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The colours of a look, as hex, per theme. */
export interface CoverPalette {
  base: string;
  deep: string;
  ink: string;
  accent: string;
  highlight: string;
  cool: string;
  /** The colour of the texture's marks. */
  line: string;
  /** Text colour on this cover. */
  foreground: string;
}

/** A pattern over the picture, faded by a radial mask (percent of the box). */
export interface CoverTexture {
  pattern: PatternSpec;
  opacity: number;
  mask: {
    at: [number, number];
    radius: [number, number];
    floor: number;
  };
}

/** A soft band under the title zone, theme-coloured. */
export interface CoverScrim {
  at: [number, number];
  radius: [number, number];
  color: string;
  alpha: number;
}

export interface CoverLook {
  look: CoverLookName;
  theme: "light" | "dark";
  variant: "card" | "banner";
  /** The derivation of `coverParams`, with the region, hue offset and keys that produced it. */
  params: CoverParams;
  palette: CoverPalette;
  /** A plain gradient spec: `gradient()`, `gradientSvg()` and `<Gradient>` take it unchanged. */
  spec: GradientSpec;
  /**
   * What a vector look is drawn from (`coverSvg` draws it); null for the classic looks,
   * whose picture is `spec` and `texture`. For a vector look `spec` is a plain glow in the
   * same colours: a CSS stand-in, not the picture.
   */
  art: CoverArt | null;
  /** The pattern layer and its radial mask, or null. */
  texture: CoverTexture | null;
  /** Present for `variant: "banner"`: the band under the title zone; null when none is needed. */
  scrim: CoverScrim | null;
  /**
   * Minimum WCAG ratio of the text colour in the title zone, without and with the scrim. On a
   * card the two are one number, measured when first read.
   */
  contrast: { zone: Zone; before: number; after: number };
}

/** `cover.look: expected one of ember, ..., got x`: the message every entry point shares. */
export const LOOK_EXPECTED = `one of ${COVER_LOOKS.join(", ")}`;

export function isLookName(v: unknown): v is CoverLookName {
  return COVER_LOOKS.includes(v as CoverLookName);
}

/** The pinned look of `value` (`null` and `undefined` are "derive"), or a VisError naming `cover.look`. */
export function parseLookName(v: unknown): CoverLookName | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isLookName(v))
    throw new VisError(
      `cover.look: expected ${LOOK_EXPECTED}, got ${describeValue(v)}`,
    );
  return v;
}

/** Whether `v` is a `CoverLook` (what `coverLook` returns) rather than a plain gradient spec. */
export function isCoverLook(v: unknown): v is CoverLook {
  return (
    typeof v === "object" &&
    v !== null &&
    "spec" in v &&
    "palette" in v &&
    isLookName((v as { look?: unknown }).look)
  );
}
