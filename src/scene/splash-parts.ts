import { RING, logoTransform } from "../brand/mark.js";
import type { Logo } from "../brand/logo.js";
import type { Brand } from "../brand/presets.js";
import { fmt } from "../core/format.js";
import { el, text } from "../core/svg.js";
import { REF_CAP, widthOf } from "./share-text.js";
import { graphemes } from "./text.js";
import { FRONT } from "./splash-types.js";
import type { SplashInk, SplashLayer } from "./splash-types.js";

/** The box a splash mark is fitted into, in the units of its drawing. */
export interface MarkBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A logo with trimmed coordinates: half the bytes, less than a tenth of a pixel off. */
const compact = (path: string): string =>
  path
    .replace(/\d+\.\d+/g, (n) => fmt(Math.round(Number(n) * 10) / 10))
    .replace(/ (?=[A-Z])/g, "");

/** The logo's ink (its box when it names none), and the path as it is drawn. */
function inked(logo: Logo): MarkBox & { path: string; logo: Logo } {
  return {
    ...(logo.ink ?? logo),
    path: logo.ink === undefined ? logo.path : compact(logo.path),
    logo,
  };
}

/** `width` and `height` of the brand's mark fitted into `box`. */
export function markSize(
  brand: Brand,
  box: MarkBox,
): { width: number; height: number } {
  const mark = inked(brand.logo ?? RING);
  if (brand.logo === undefined && brand.name !== "")
    return { width: box.width, height: box.height };
  const k = Math.min(box.width / mark.width, box.height / mark.height);
  return { width: mark.width * k, height: mark.height * k };
}

/** How a mark is painted: a fill, or an outline of a width in the box's units. */
export interface MarkPaint {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

/**
 * The brand's mark as one element (so it can also be a clip shape): its logo, else its initial
 * in the display face, else a ring; fitted and centred in `box`.
 */
export function markShape(
  brand: Brand,
  box: MarkBox,
  { fill, stroke, strokeWidth }: MarkPaint = {},
): string {
  const initial = Array.from(brand.name)[0];
  if (brand.logo === undefined && initial !== undefined) {
    const { display } = brand;
    const size = (Math.min(box.width, box.height) * 0.9) / display.cap;
    return el(
      "text",
      {
        transform: `translate(${fmt(box.x + box.width / 2)} ${fmt(box.y + box.height / 2 + (display.cap * size) / 2)})`,
        "font-family": display.css,
        "font-size": size,
        "font-weight": String(display.weight),
        "text-anchor": "middle",
        fill,
        stroke,
        "stroke-width": strokeWidth,
      },
      text(initial.toUpperCase()),
    );
  }
  const mark = inked(brand.logo ?? RING);
  const k = Math.min(box.width / mark.width, box.height / mark.height);
  return el("path", {
    d: mark.path,
    transform: logoTransform(
      { ...mark.logo, x: mark.x, y: mark.y },
      box.x + (box.width - mark.width * k) / 2,
      box.y + (box.height - mark.height * k) / 2,
      k,
    ),
    "clip-rule": mark.logo.fillRule,
    "fill-rule": mark.logo.fillRule,
    fill,
    stroke,
    "stroke-width":
      strokeWidth === undefined ? undefined : fmt(strokeWidth / k),
  });
}

const TRACKING = 0.12;

/** The name and suffix as the splash writes them. */
export const wordParts = (brand: Brand): [string, string] => {
  const [name = "", suffix = ""] = [brand.name, brand.suffix].map((part) =>
    brand.uppercase ? part.toUpperCase() : part,
  );
  return [name, suffix];
};

/**
 * The wordmark centred on `x`, baseline at `y`, `size` units high for a capital of `REF_CAP`,
 * made smaller when it would be wider than `max`.
 */
export function wordmark(
  ink: SplashInk,
  {
    x,
    y,
    size,
    max,
    fill,
  }: { x: number; y: number; size: number; max: number; fill?: string },
): string {
  const { brand } = ink;
  const [name, suffix] = wordParts(brand);
  const { display } = brand;
  const count = graphemes(name + suffix).length;
  // Letters get their own x: the word keeps its place whether or not the face has loaded.
  const step = (s: string, at: number): number =>
    widthOf(display, s, at) + TRACKING * at * s.length;
  let set = (size * REF_CAP) / display.cap;
  const wide = step(name + suffix, set) - TRACKING * set;
  if (count > 0 && wide > max) set *= max / wide;
  // A face a page may not have loaded is centred by the browser instead.
  const loaded = brand.webFont !== undefined;
  return el(
    "text",
    {
      y,
      x: loaded ? x - (step(name + suffix, set) - TRACKING * set) / 2 : x,
      "font-family": ink.font,
      "font-size": set,
      "font-weight":
        display.weight === 400 ? undefined : String(display.weight),
      "letter-spacing": TRACKING * set,
      "text-anchor": loaded ? undefined : "middle",
      fill: fill ?? ink.fg,
    },
    text(name),
    el("tspan", { fill: ink.accent }, text(suffix)),
  );
}

/** The wordmark in its usual place: the foot of the front box. None without a name. */
export function footer(ink: SplashInk): SplashLayer[] {
  if (ink.brand.name + ink.brand.suffix === "") return [];
  return [
    {
      box: "front",
      body: wordmark(ink, {
        x: FRONT.width / 2,
        y: 382,
        size: 40,
        max: 440,
      }),
    },
  ];
}

/** The wordmark reversed out of a solid box in the middle. None without a name. */
export function nameplate(ink: SplashInk): SplashLayer[] {
  if (ink.brand.name + ink.brand.suffix === "") return [];
  return [
    {
      box: "front",
      body:
        el("path", { d: "M54 156h372v88H54z", fill: ink.fg }) +
        wordmark(ink, {
          x: FRONT.width / 2,
          y: 214,
          size: 40,
          max: 360,
          fill: ink.bg,
        }),
    },
  ];
}
