import { BRAND } from "../brand/tokens.js";
import { mix, parseColor, toHex } from "../core/color.js";
import { VisError } from "../core/errors.js";
import { fmt } from "../core/format.js";
import { el, svgDoc } from "../core/svg.js";
import {
  assertOptions,
  describeValue,
  orDefault,
  parseSize,
} from "../core/validate.js";
import type { Size } from "../core/geometry.js";
import { COVER_PALETTES, PALETTE_EXPECTED } from "./cover-palettes.js";
import {
  activationsArt,
  attentionArt,
  bandsArt,
  graphArt,
  signalArt,
  layersArt,
} from "./splash-art.js";
import { BACK, FRONT } from "./splash-types.js";
import type { SplashArt, SplashInk, SplashLayer } from "./splash-types.js";
import { DISPLAY_FAMILY } from "./text-fonts.js";

const ART = {
  signal: signalArt,
  layers: layersArt,
  graph: graphArt,
  bands: bandsArt,
  activations: activationsArt,
  attention: attentionArt,
} as const satisfies Record<string, (ink: SplashInk) => SplashArt>;

export type SplashName = keyof typeof ART;
export type SplashTheme = "light" | "dark";
/** Every splash, in the order a contact sheet shows them. */
export const SPLASH_NAMES = Object.freeze(
  Object.keys(ART),
) as readonly SplashName[];

export interface SplashOptions {
  name: SplashName;
  /** Colours of the moving parts: `stripes` (the brand's four, the default) or the name of one of the `COVER_PALETTES`. */
  palette?: string;
}

export interface SplashHtmlOptions extends SplashOptions {
  /** URL of the Moonhouse .ttf the page preloads: a root-absolute or https path. Default `/fonts/moonhouse.ttf`. */
  fontUrl?: string;
}

export interface SplashStillOptions extends SplashOptions, Size {
  theme: SplashTheme;
}

type Signal = SplashInk["signal"];

function parseName(v: unknown): SplashName {
  if (typeof v !== "string" || !Object.hasOwn(ART, v))
    throw new VisError(
      `name must be one of ${SPLASH_NAMES.join(", ")}, got ${describeValue(v)}`,
    );
  return v as SplashName;
}

function parseSignal(v: unknown): Signal {
  const name = orDefault<unknown>(v, "stripes");
  if (name === "stripes") return BRAND.stripes;
  const colors = COVER_PALETTES.find((p) => p.name === name)?.colors;
  if (colors === undefined)
    throw new VisError(
      `palette must be stripes or ${PALETTE_EXPECTED}, got ${describeValue(name)}`,
    );
  // Four of a palette's six, its two ends and two from the middle: neighbours are too close to tell apart.
  return [0, 2, 3, 5].map((i) => colors[i]) as unknown as Signal;
}

/** The page's own colours per theme, as hex: resvg reads no oklch. */
function themeInk(theme: SplashTheme): Omit<SplashInk, "signal" | "font"> {
  const bg = BRAND.background[theme];
  const fg = BRAND.foreground[theme];
  return {
    bg,
    fg,
    line: toHex(mix(parseColor(bg), parseColor(fg), 0.12)),
    accent: toHex(parseColor(BRAND.accent[theme])),
  };
}

const VAR_INK: Omit<SplashInk, "signal"> = {
  bg: "var(--s-bg)",
  fg: "var(--s-fg)",
  line: "var(--s-line)",
  accent: "var(--s-accent)",
  font: "MoonhouseSplash,Moonhouse,sans-serif",
};

const variables = (theme: SplashTheme): string =>
  Object.entries(themeInk(theme))
    .map(([k, v]) => `--s-${k}:${v}`)
    .join(";");

const FRONT_VIEW = `0 0 ${FRONT.width} ${FRONT.height}`;

function layerHtml(layer: SplashLayer, windows: string[]): string {
  const front = layer.box === "front";
  const svg = (cls: string): string =>
    el(
      "svg",
      {
        class: cls,
        viewBox: front ? FRONT_VIEW : `0 0 ${BACK} ${BACK}`,
        preserveAspectRatio: front ? undefined : "xMidYMid slice",
        style:
          layer.animation === undefined
            ? undefined
            : `animation:${layer.animation}`,
      },
      layer.body,
    );
  if (layer.window === undefined) return svg(front ? "f" : "b");
  let k = windows.indexOf(layer.window);
  if (k === -1) k = windows.push(layer.window) - 1;
  return `<div class="f" style="clip-path:url(#s-w${k})">${svg("w")}</div>`;
}

/**
 * The boot splash as one block for an app's index.html: a `<style>` and the
 * `#app-splash` element. It paints on the first frame (no request but the
 * preloaded font, no script), follows `html.dark`, moves only opacity and
 * transform of whole layers, rests as a still picture under reduced motion, and
 * hides itself after 12 s. Add the class `is-hidden` to fade it (0.4 s), then remove it.
 */
export function splashHtml(opts: SplashHtmlOptions): string {
  assertOptions(opts);
  const name = parseName(opts.name);
  const signal = parseSignal(opts.palette);
  const fontUrl = orDefault<unknown>(opts.fontUrl, "/fonts/moonhouse.ttf");
  if (
    typeof fontUrl !== "string" ||
    !/^(?:https:\/)?\/[\w./~%-]+$/.test(fontUrl)
  )
    throw new VisError(
      `fontUrl must be a root-absolute path or an https URL with no query, got ${describeValue(fontUrl)}`,
    );
  const art = ART[name]({ ...VAR_INK, signal });
  const windows: string[] = [];
  const layers = art.layers.map((l) => layerHtml(l, windows)).join("\n");
  const defs = windows.map((shape, i) =>
    el(
      "clipPath",
      { id: `s-w${i}`, clipPathUnits: "objectBoundingBox" },
      shape.replace(
        'transform="',
        `transform="scale(${(1 / FRONT.width).toFixed(8)} ${(1 / FRONT.height).toFixed(8)}) `,
      ),
    ),
  );
  const css = `@font-face{font-family:MoonhouseSplash;src:url("${fontUrl}") format("truetype");font-display:block}
html{background:${BRAND.background.light};color-scheme:light}
html.dark{background:${BRAND.background.dark};color-scheme:dark}
#app-splash{${variables("light")};position:fixed;inset:0;z-index:2147483647;overflow:hidden;background:var(--s-bg);transition:opacity .4s ease;animation:app-splash-failsafe 0s linear 12s forwards}
html.dark #app-splash{${variables("dark")}}
#app-splash.is-hidden{opacity:0}
#app-splash svg{fill:none;overflow:visible}
#app-splash .f{position:absolute;inset:0;margin:auto;width:min(90vw,${FRONT.max}px,108vh);aspect-ratio:${FRONT.width}/${FRONT.height}}
#app-splash .w{display:block;width:100%;height:100%}
#app-splash .b{position:absolute;inset:0;width:100%;height:100%}
@media (orientation:portrait){#app-splash .b{inset:calc(50% - 50vw) auto auto calc(50% - 50vh);width:100vh;height:100vw;rotate:90deg}}
${art.keyframes}
@keyframes app-splash-failsafe{to{opacity:0;visibility:hidden;pointer-events:none}}
@media (prefers-reduced-motion:reduce){#app-splash{transition:none}#app-splash *{animation:none!important}}`;
  return `<style>
${css}
</style>
<div id="app-splash" aria-hidden="true" role="presentation">
${defs.length === 0 ? "" : `<svg width="0" height="0" style="position:absolute">${defs.join("")}</svg>\n`}${layers}
</div>
`;
}

/** The splash at rest as an SVG of `width` x `height`: a launch image. */
export function splashSvg(opts: SplashStillOptions): string {
  assertOptions(opts);
  const name = parseName(opts.name);
  const theme: unknown = opts.theme;
  if (theme !== "light" && theme !== "dark")
    throw new VisError(
      `theme must be "light" or "dark", got ${describeValue(theme)}`,
    );
  const { width, height } = parseSize("size", {
    width: opts.width,
    height: opts.height,
  });
  const ink: SplashInk = {
    ...themeInk(theme),
    signal: parseSignal(opts.palette),
    font: DISPLAY_FAMILY,
  };
  // The same boxes as the page's CSS: the centred front and the covering, turned back.
  const k = Math.min(0.9 * width, FRONT.max, 1.08 * height) / FRONT.width;
  const front = `translate(${fmt((width - FRONT.width * k) / 2)} ${fmt((height - FRONT.height * k) / 2)}) scale(${fmt(k)})`;
  const turn = height > width ? " rotate(90)" : "";
  const back = `translate(${fmt(width / 2)} ${fmt(height / 2)})${turn} scale(${fmt(Math.max(width, height) / BACK)}) translate(${-BACK / 2} ${-BACK / 2})`;
  const layers = ART[name](ink).layers.map((layer, i) => {
    const id = `s-w${i}`;
    return el(
      "g",
      { transform: layer.box === "front" ? front : back, fill: "none" },
      layer.window === undefined ? "" : el("clipPath", { id }, layer.window),
      el(
        "g",
        { "clip-path": layer.window === undefined ? undefined : `url(#${id})` },
        layer.body,
      ),
    );
  });
  return svgDoc(
    { width, height },
    el("rect", { width, height, fill: ink.bg }),
    ...layers,
  );
}
