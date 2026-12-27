import { LOGO } from "../brand/logo.js";
import { MOONHOUSE } from "../brand/moonhouse-metrics.js";
import { fmt } from "../core/format.js";
import { el } from "../core/svg.js";
import { fontWidth } from "./text-fonts.js";
import { FRONT } from "./splash-types.js";
import type { SplashInk, SplashLayer } from "./splash-types.js";

/** The mark's outline with one decimal per coordinate: half the bytes, less than a tenth of a pixel off at any splash size. */
export const MARK_PATH = LOGO.path
  .replace(/\d+\.\d+/g, (n) => fmt(Math.round(Number(n) * 10) / 10))
  .replace(/ (?=[A-Z])/g, "");

/** `x,y` of the mark's ink (its viewBox has empty bands above and below) and its size, in mark units. */
export const MARK = { x: 206, y: 308, width: 614, height: 396 } as const;

/** Transform that puts the mark's ink at `x,y`, `width` units wide. */
export function markAt(x: number, y: number, width: number): string {
  const s = width / MARK.width;
  return `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(s)}) translate(${-MARK.x} ${-MARK.y})`;
}

const NAME = "DAGNAM";
const SUFFIX = ".AI";
const TRACKING = 0.12;

/** "DAGNAM.AI" centred on `x`, `size` units high, baseline at `y`. */
export function wordmark(
  ink: SplashInk,
  { x, y, size, fill }: { x: number; y: number; size: number; fill?: string },
): string {
  // Letters get their own x: the word keeps its place whether or not the face has loaded.
  const step = (s: string): number =>
    fontWidth(MOONHOUSE, s, size) + TRACKING * size * s.length;
  const left = x - (step(NAME + SUFFIX) - TRACKING * size) / 2;
  return el(
    "text",
    {
      y,
      x: left,
      "font-family": ink.font,
      "font-size": size,
      "letter-spacing": TRACKING * size,
      fill: fill ?? ink.fg,
    },
    NAME,
    el("tspan", { fill: ink.accent }, SUFFIX),
  );
}

/** The wordmark in its usual place: the foot of the front box. */
export function footer(ink: SplashInk): SplashLayer {
  return {
    box: "front",
    body: wordmark(ink, { x: FRONT.width / 2, y: 382, size: 40 }),
  };
}
