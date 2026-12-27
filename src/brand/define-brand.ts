import { contrast, labHex, labOf, luminance } from "../core/color.js";
import type { Lab } from "../core/color.js";
import { VisError } from "../core/errors.js";
import { cycle } from "../core/geometry.js";
import { describeValue, parsePaint, SPELLING } from "../core/validate.js";
import { COVER_PALETTES } from "./cover-colors.js";
import { checkedFont } from "./font-file.js";
import type { FontInfo } from "./font-file.js";
import type { Logo } from "./logo.js";
import { DAGNAM_BRAND, NEUTRAL_BRAND, built, face, hueOf } from "./presets.js";
import type { Brand, BrandData, BrandFields } from "./presets.js";

/**
 * A brand as data: what a `brand.json` holds. Every key is optional; what is left out comes
 * from the preset (the neutral brand unless `preset` says otherwise).
 */
export interface BrandSpec {
  preset?: "neutral" | "dagnam";
  /** At most 40 characters. */
  name?: string;
  /** The accented end of the wordmark, such as ".io"; at most 12 characters. */
  suffix?: string;
  /** For the web manifest; at most 50 characters. Default: `name`. */
  shortName?: string;
  /** The site address as it is shown, such as "example.org/blog". */
  url?: string;
  uppercase?: boolean;
  /** One colour (made readable on each ground), or one for each theme. */
  accent?: string | { dark: string; light: string };
  background?: { dark?: string; light?: string };
  foreground?: { dark?: string; light?: string };
  /** The colour of the icons' mark. Default: `accent`. */
  mark?: string;
  /** A built-in palette's name, or 2 to 6 colours. Default: derived from `accent`. */
  palette?: string | readonly string[];
  logo?: {
    /** SVG path data. */
    path: string;
    /** "x y width height". */
    viewBox: string;
    fillRule?: "nonzero" | "evenodd";
    /** Extra stroke on icons, in viewBox units. */
    iconWeight?: number;
  };
}

/** The faces a brand is set in, read with `readFont`; `file` is what a rasteriser loads. */
export interface BrandFonts {
  display?: FontInfo & { file?: string };
  text?: FontInfo & { file?: string };
}

const KEYS = [
  "preset",
  "name",
  "suffix",
  "shortName",
  "url",
  "uppercase",
  "accent",
  "background",
  "foreground",
  "mark",
  "palette",
  "logo",
] as const;
const MAX_PATH = 20_000;
/** Path commands, numbers and separators: nothing that could close an attribute or an element. */
const PATH_DATA = /^\s*[Mm][MmZzLlHhVvCcSsQqTtAaEe0-9+\-.,\s]*$/;
/** A host and an optional path: no scheme, query or markup. */
const ADDRESS = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[\w.~/-]*)?$/i;
/** Most a viewBox number may be: keeps every transform far from exponent notation. */
const MAX_BOX = 100_000;

const made = new WeakSet();

function record(
  name: string,
  v: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v))
    throw new VisError(`${name} must be an object, got ${describeValue(v)}`);
  for (const key of Object.keys(v))
    if (!keys.includes(key))
      throw new VisError(
        `${name}: unknown key ${describeValue(key)} (allowed: ${keys.join(", ")})`,
      );
  return v as Record<string, unknown>;
}

function label(name: string, v: unknown, max: number): string {
  if (
    typeof v !== "string" ||
    Array.from(v).length > max ||
    /[\p{Cc}\p{Cf}\p{Cs}\p{Noncharacter_Code_Point}]/u.test(
      v.replace(SPELLING, ""),
    )
  )
    throw new VisError(
      `${name} must be a string of at most ${max} characters with no control characters, got ${describeValue(v)}`,
    );
  return v.trim();
}

/** An opaque colour as #rrggbb. */
function colour(name: string, v: unknown): string {
  const paint = parsePaint(name, v);
  if (paint.alpha !== 1)
    throw new VisError(`${name} must be opaque, got ${describeValue(v)}`);
  return paint.hex;
}

function tones(
  name: string,
  v: unknown,
  fallback: { dark: string; light: string },
): { dark: string; light: string } {
  if (v === undefined) return fallback;
  const o = record(name, v, ["dark", "light"]);
  return {
    dark: o.dark === undefined ? fallback.dark : colour(`${name}.dark`, o.dark),
    light:
      o.light === undefined ? fallback.light : colour(`${name}.light`, o.light),
  };
}

type Tones = Brand["background"];
const THEMES = ["dark", "light"] as const;

/** Each theme's ground must carry that theme's ink: white on dark, black on light. */
function grounds(background: Tones): void {
  for (const theme of THEMES) {
    const ink = theme === "dark" ? "white" : "black";
    if (contrast(ink === "white" ? "#fff" : "#000", background[theme]) < 4.5)
      throw new VisError(
        `background.${theme} must be ${theme} enough for ${ink} text (4.5:1), got ${background[theme]}`,
      );
  }
}

/** `tones`, after checking that those the caller gave read on their ground. */
function legible(
  name: string,
  given: unknown,
  result: Tones,
  background: Tones,
): Tones {
  const own = (given ?? {}) as Partial<Tones>;
  for (const theme of THEMES)
    if (
      own[theme] !== undefined &&
      contrast(result[theme], background[theme]) < 4.5
    )
      throw new VisError(
        `${name}.${theme} must be at 4.5:1 or more on background.${theme} (${background[theme]}), got ${result[theme]}`,
      );
  return result;
}

/** `hex`, lightened or darkened in OKLab until it is at `min`:1 on `ground`. */
export function readable(hex: string, ground: string, min = 4.5): string {
  let [l, a, b]: Lab = labOf(hex);
  const step = luminance(ground) < 0.18 ? 0.02 : -0.02;
  let out = hex;
  const end = step > 0 ? 1 : 0;
  while (contrast(out, ground) < min && l !== end) {
    l = Math.min(1, Math.max(0, l + step));
    out = labHex([l, a, b]);
    [a, b] = [a * 0.98, b * 0.98];
  }
  return out;
}

/** Six cover colours from one: deep to pale, the hue turning a little on the way. */
function derivePalette(accent: string): string[] {
  const [, a, b] = labOf(accent);
  const chroma = Math.min(0.19, Math.hypot(a, b));
  const hue = Math.atan2(b, a);
  const steps: [number, number, number][] = [
    [0.3, -35, 0.8],
    [0.45, -18, 1],
    [0.6, 0, 1.1],
    [0.73, 22, 1],
    [0.83, 48, 0.8],
    [0.93, 70, 0.4],
  ];
  return steps.map(([l, turn, k]) => {
    const h = hue + (turn * Math.PI) / 180;
    return labHex([l, chroma * k * Math.cos(h), chroma * k * Math.sin(h)]);
  });
}

/** 2..6 colours spread over the six a cover runs through. */
function sixColours(list: readonly unknown[]): string[] {
  if (list.length < 2 || list.length > 6)
    throw new VisError(`palette must hold 2 to 6 colours, got ${list.length}`);
  const labs = list.map((c, i) => labOf(colour(`palette[${i}]`, c)));
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const at = (i * (labs.length - 1)) / 5;
    const low = Math.floor(at);
    const t = at - low;
    const from = cycle(labs, low);
    const to = cycle(labs, Math.min(low + 1, labs.length - 1));
    const channel = (n: 0 | 1 | 2): number => from[n] + (to[n] - from[n]) * t;
    return labHex([channel(0), channel(1), channel(2)]);
  });
}

function paletteOf(v: unknown): readonly string[] {
  if (Array.isArray(v)) return sixColours(v);
  const found = COVER_PALETTES.find((p) => p.name === v);
  if (found === undefined)
    throw new VisError(
      `palette must be 2 to 6 colours or one of ${COVER_PALETTES.map((p) => p.name).join(", ")}, got ${describeValue(v)}`,
    );
  return found.colors;
}

function parseLogo(v: unknown): Logo {
  const o = record("logo", v, ["path", "viewBox", "fillRule", "iconWeight"]);
  const { path, viewBox, fillRule, iconWeight = 0 } = o;
  if (
    typeof path !== "string" ||
    path.length > MAX_PATH ||
    !PATH_DATA.test(path)
  )
    throw new VisError(
      `logo.path must be SVG path data starting with M, at most ${MAX_PATH} characters, got ${describeValue(path)}`,
    );
  const box =
    typeof viewBox === "string" && viewBox.length <= 100
      ? viewBox
          .trim()
          .split(/[\s,]+/)
          .map(Number)
      : [];
  const [x = NaN, y = NaN, width = NaN, height = NaN] = box;
  if (
    box.length !== 4 ||
    !box.every((n) => Number.isFinite(n) && Math.abs(n) <= MAX_BOX) ||
    width <= 0 ||
    height <= 0
  )
    throw new VisError(
      `logo.viewBox must be "x y width height" with a positive width and height, got ${describeValue(viewBox)}`,
    );
  if (
    fillRule !== undefined &&
    fillRule !== "nonzero" &&
    fillRule !== "evenodd"
  )
    throw new VisError(
      `logo.fillRule must be "nonzero" or "evenodd", got ${describeValue(fillRule)}`,
    );
  if (
    typeof iconWeight !== "number" ||
    !(iconWeight >= 0 && iconWeight <= width / 5)
  )
    throw new VisError(
      `logo.iconWeight must be 0 to a fifth of the viewBox width, got ${describeValue(iconWeight)}`,
    );
  return {
    x,
    y,
    width,
    height,
    path,
    iconWeight,
    ...(fillRule !== undefined && { fillRule }),
  };
}

/** The preset's colours, moved until they read on any ground the caller gave. */
function fitted(own: Tones, given: unknown, background: Tones): Tones {
  const moved = (given ?? {}) as Partial<Tones>;
  const fit = (theme: "dark" | "light"): string =>
    moved[theme] === undefined
      ? own[theme]
      : readable(own[theme], background[theme]);
  return { dark: fit("dark"), light: fit("light") };
}

/** The colours that follow from an accent the caller gave. */
function accented(
  v: unknown,
  background: Tones,
  base: Tones,
): Partial<BrandFields> {
  if (v === undefined) return {};
  let raw: string;
  let accent: { dark: string; light: string };
  if (typeof v === "string") {
    raw = colour("accent", v);
    accent = {
      dark: readable(raw, background.dark),
      light: readable(raw, background.light),
    };
  } else {
    accent = legible("accent", v, tones("accent", v, base), background);
    raw = accent.light;
  }
  return {
    accent,
    suffixColor: accent,
    mark: raw,
    hue: Math.round(hueOf(raw) * 100) / 100,
    palette: derivePalette(raw),
  };
}

/**
 * A `Brand` from its description and, optionally, its own faces. Strict: an unknown key or a
 * wrong value is a VisError naming it. Every string that reaches SVG or HTML is a checked
 * colour, address, font name, path or text that the generators escape.
 */
export function defineBrand(
  spec: BrandSpec = {},
  fonts: BrandFonts = {},
): Brand {
  // `fontFiles` is no key of a description: this is a spread or cloned `Brand`.
  if (
    typeof spec === "object" &&
    (spec as object | null) &&
    "fontFiles" in spec
  )
    throw new VisError(
      "brand is a copy of a Brand, which cannot be copied or edited: pass what defineBrand returned, or describe the brand with defineBrand",
    );
  const o = record("brand", spec, KEYS);
  const preset = o.preset ?? "neutral";
  if (preset !== "neutral" && preset !== "dagnam")
    throw new VisError(
      `brand.preset must be "neutral" or "dagnam", got ${describeValue(preset)}`,
    );
  const base = (
    preset === "dagnam" ? DAGNAM_BRAND : NEUTRAL_BRAND
  ) as BrandData;
  const background = tones("background", o.background, base.background);
  grounds(background);
  // A preset's ink that no longer reads on a given ground gives way to white or black.
  const ink = (theme: "dark" | "light"): string =>
    contrast(base.foreground[theme], background[theme]) >= 4.5
      ? base.foreground[theme]
      : theme === "dark"
        ? "#ffffff"
        : "#000000";
  const foreground = legible(
    "foreground",
    o.foreground,
    tones("foreground", o.foreground, {
      dark: ink("dark"),
      light: ink("light"),
    }),
    background,
  );
  const accent = fitted(base.accent, o.background, background);
  const given: Partial<BrandFields> = {
    accent,
    suffixColor: fitted(base.suffixColor, o.background, background),
    ...accented(o.accent, background, accent),
  };
  if (o.name !== undefined) given.name = label("name", o.name, 40);
  if (o.suffix !== undefined) given.suffix = label("suffix", o.suffix, 12);
  given.shortName =
    o.shortName !== undefined
      ? label("shortName", o.shortName, 50)
      : (given.name ?? base.shortName);
  if (o.url !== undefined) {
    const url = label("url", o.url, 100);
    if (url !== "" && !ADDRESS.test(url))
      throw new VisError(
        `url must be an address such as example.org or example.org/blog, got ${describeValue(o.url)}`,
      );
    given.url = url;
  }
  if (o.uppercase !== undefined) {
    if (typeof o.uppercase !== "boolean")
      throw new VisError(
        `uppercase must be true or false, got ${describeValue(o.uppercase)}`,
      );
    given.uppercase = o.uppercase;
  }
  if (o.mark !== undefined) given.mark = colour("mark", o.mark);
  if (o.palette !== undefined) given.palette = paletteOf(o.palette);
  if (o.logo !== undefined) given.logo = parseLogo(o.logo);
  if (o.background !== undefined) given.stage = background.dark;

  const files: string[] = [];
  const faces = record("fonts", fonts, ["display", "text"]);
  for (const role of ["display", "text"] as const) {
    if (faces[role] === undefined) continue;
    given[role] = face(checkedFont(`fonts.${role}`, faces[role]));
    const { file } = faces[role] as { file?: unknown };
    if (file === undefined) continue;
    if (typeof file !== "string")
      throw new VisError(
        `fonts.${role}.file must be a path, got ${describeValue(file)}`,
      );
    files.push(file);
  }

  const palette = given.palette;
  const brand: BrandFields = {
    ...base,
    ...given,
    background,
    foreground,
    fontFiles: files,
    ...(palette !== undefined && {
      signal: [0, 2, 3, 5].map((i) =>
        cycle(palette, i),
      ) as unknown as BrandData["signal"],
    }),
  };
  // Another company's brand takes nothing drawn for this preset's own mark.
  if (preset === "dagnam" && o.logo !== undefined) delete brand.splashArt;
  const result = built(brand);
  made.add(result);
  return result;
}

made.add(NEUTRAL_BRAND);
made.add(DAGNAM_BRAND);

/** What a generator's `brand` option means: none is neutral, a `Brand` is itself, data is defined. */
export function resolveBrand(v: unknown): BrandData {
  if (v === undefined) return NEUTRAL_BRAND as BrandData;
  if (typeof v === "object" && v !== null && made.has(v)) return v as BrandData;
  return defineBrand(v as BrandSpec) as BrandData;
}
