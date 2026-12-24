import { labHex, labOf, parseColor } from "../core/color.js";
import type { Lab } from "../core/color.js";
import { fmt } from "../core/format.js";
import type { Size } from "../core/geometry.js";
import { createRng } from "../core/rng.js";
import type { Rng } from "../core/rng.js";
import { el } from "../core/svg.js";
import { cycle, shiftLab } from "./cover-palettes.js";

/**
 * The drawing kit of the vector looks (`cover-art-*.ts`): a palette in OKLab, the family's
 * random stream, the item's drift, and helpers that write gradients and shapes. Every
 * colour a look paints goes through `hex`, which keeps a banner's tones inside the range
 * its title can be read on and records the darkest and lightest one for the contrast model.
 */

/** What a vector look is drawn from: plain data, the same for every size. */
export interface CoverArt {
  /** The palette's six colours, after the hue, the item's shift and the intensity. */
  colors: string[];
  /** The palette's near black and near white. */
  ink: string;
  tint: string;
  /** The ground the look stands on. */
  page: string;
  /** Seeds what the whole family shares. */
  seed: number;
  /** Seeds what only this item does. */
  itemSeed: number;
  /** The item's place on four independent axes, each -amount..amount. */
  drift: [number, number, number, number];
  /** How far siblings differ, 0..1. */
  amount: number;
}

/** Everything is laid out on a canvas of this many square units, so bytes and detail do not depend on the size. */
const AREA = 640_000;
/** A banner's lightness is compressed towards its page, so a faint scrim is enough under the title. */
const TONE = {
  dark: { knee: 0.4, limit: 0.62 },
  light: { knee: 0.88, limit: 0.6 },
} as const;

type Colour = (t: number) => Lab;

export interface Brush {
  /** The canvas, in layout units. */
  w: number;
  h: number;
  dark: boolean;
  ink: Lab;
  tint: Lab;
  page: Lab;
  /** The cover's focal point, in layout units. */
  at: [number, number];
  /** The family's random stream. */
  f: Rng;
  /** The item's place on four axes, each -1..1 at the most. */
  drift: CoverArt["drift"];
  /** A nudge of at most `reach` either way that only this item gets. */
  jig: (reach: number) => number;
  /** The palette at `t`, 0..1 from its first colour to its last; it runs back beyond the ends. */
  hue: Colour;
  /** An `#rrggbb` of the picture. */
  hex: (c: Lab) => string;
  /** A gradient in layout units (`x1 y1 x2 y2`, or `cx cy r`); returns its `url(#...)`. */
  grad: (
    at: readonly number[],
    steps: number,
    colour: Colour,
    alpha?: (t: number) => number,
  ) => string;
  /** Adds markup to `<defs>`, given its new id; returns the id. */
  def: (markup: (id: string) => string) => string;
  add: (...markup: string[]) => void;
  /** A rectangle over the whole canvas. */
  fill: (paint: string) => void;
}

/** Layout units to one decimal. */
export const r1 = (v: number): number => Math.round(v * 10) / 10;

export const mixLab = (a: Lab, b: Lab, t: number): Lab => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Catmull-Rom through evenly spaced colours, `t` clamped to 0..1: no kinks at the stops. */
export function rampLab(cols: readonly Lab[], t: number): Lab {
  const last = cols.length - 1;
  const x = Math.min(1, Math.max(0, t)) * last;
  const i = Math.min(last - 1, Math.floor(x));
  const f = x - i;
  const at = (k: number): Lab => cycle(cols, Math.min(last, Math.max(0, k)));
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const channel = (k: 0 | 1 | 2): number =>
    p1[k] +
    0.5 *
      f *
      (p2[k] -
        p0[k] +
        f *
          (2 * p0[k] -
            5 * p1[k] +
            4 * p2[k] -
            p3[k] +
            f * (3 * (p1[k] - p2[k]) + p3[k] - p0[k])));
  return [channel(0), channel(1), channel(2)];
}

/**
 * `c` in shade, `t` 0..1 towards lightness `floor`. Yellows and oranges turn to red as they
 * darken: at their own hue they would go olive and brown.
 */
export function deepen(c: Lab, t: number, floor = 0.16): Lab {
  const hue = (Math.atan2(c[2], c[1]) * 180) / Math.PI;
  const warm = hue > 20 ? Math.min(1, Math.max(0, (140 - hue) / 40)) : 0;
  return shiftLab(
    c,
    -(hue - 20) * warm * 0.8 * t,
    1 - 0.35 * t,
    (floor - c[0]) * t,
  );
}

/**
 * `deepen` for a dark page: a pale colour gains chroma as it goes down, so it glows like an
 * ember where plain shade would leave it grey or brown.
 */
export function dusk(c: Lab, t: number, floor = 0.16): Lab {
  const [l, a, b] = deepen(c, t, floor);
  const chroma = Math.max(0.001, Math.hypot(a, b));
  const k = Math.max(1, (0.17 * Math.min(1, t * 4)) / chroma);
  return [l, a * k, b * k];
}

/** A smooth path through points. */
export function smoothPath(
  points: readonly (readonly [number, number])[],
): string {
  const last = points.length - 1;
  const p = (i: number): readonly [number, number] =>
    cycle(points, Math.min(last, Math.max(0, i)));
  const xy = (x: number, y: number): string => `${fmt(r1(x))} ${fmt(r1(y))}`;
  let d = `M${xy(...p(0))}`;
  for (let i = 0; i < last; i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    d += `C${xy(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6)} ${xy(c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6)} ${xy(...c)}`;
  }
  return d;
}

const linear = (v: number): number =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const luminance = (hex: string): number => {
  const { r, g, b } = parseColor(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** A banner's version of a colour: its lightness beyond the knee eased towards the limit. */
function tone(c: Lab, dark: boolean): Lab {
  const { knee, limit } = dark ? TONE.dark : TONE.light;
  const t = dark ? (c[0] - knee) / (1 - knee) : (knee - c[0]) / knee;
  if (t <= 0) return c;
  const l = knee + (limit - knee) * t;
  if (!dark) return [l, c[1], c[2]];
  // A pale colour brought down as it is goes grey, and a yellow olive: give it some colour, and warmth.
  const [, a, b] = deepen(c, Math.min(1, t * 1.05), c[0]);
  const chroma = Math.max(0.001, Math.hypot(a, b));
  const k = Math.max(1.5 * chroma, 0.16 * t) / chroma;
  return [l, a * k, b * k];
}

export interface Painted {
  defs: string;
  body: string;
  /** The darkest and the lightest colour painted: any point of the picture lies between them. */
  range: [string, string];
}

/** Runs `draw` with a brush for `size` px and returns the markup, its ids starting with `id`. */
export function paint(
  art: CoverArt,
  look: {
    theme: "light" | "dark";
    variant: "card" | "banner";
    at: readonly [number, number];
  },
  size: Size,
  id: string,
  draw: (b: Brush) => void,
): Painted {
  const scale = Math.sqrt(AREA / (size.width * size.height));
  const [w, h] = [size.width * scale, size.height * scale];
  const dark = look.theme === "dark";
  const colours = art.colors.map(labOf);
  const item = createRng(art.itemSeed);
  const defs: string[] = [];
  const body: string[] = [];
  const seen = new Map<string, number>();
  const hex = (c: Lab): string => {
    const out = labHex(look.variant === "banner" ? tone(c, dark) : c);
    if (!seen.has(out)) seen.set(out, luminance(out));
    return out;
  };
  const def: Brush["def"] = (markup) => {
    const name = `${id}-${defs.length.toString(36)}`;
    defs.push(markup(name));
    return name;
  };
  const fill = (paintWith: string): void => {
    body.push(el("rect", { width: r1(w), height: r1(h), fill: paintWith }));
  };
  const page = labOf(art.page);
  fill(hex(page));
  draw({
    w,
    h,
    dark,
    ink: labOf(art.ink),
    tint: labOf(art.tint),
    page,
    at: [(look.at[0] / 100) * w, (look.at[1] / 100) * h],
    f: createRng(art.seed),
    drift: art.drift,
    jig: (reach) => item.range(-1, 1) * art.amount * reach,
    hue: (t) => rampLab(colours, 1 - Math.abs(1 - (((t % 2) + 2) % 2))),
    hex,
    grad: (at, steps, colour, alpha) => {
      const [a, b, c, d] = at.map(r1);
      const stops = Array.from({ length: steps + 1 }, (_, i) =>
        el("stop", {
          offset: Math.round((i / steps) * 100) / 100,
          "stop-color": hex(colour(i / steps)),
          "stop-opacity": alpha && Math.round(alpha(i / steps) * 100) / 100,
        }),
      ).join("");
      const name = def((gid) =>
        d === undefined
          ? el(
              "radialGradient",
              { id: gid, gradientUnits: "userSpaceOnUse", cx: a, cy: b, r: c },
              stops,
            )
          : el(
              "linearGradient",
              {
                id: gid,
                gradientUnits: "userSpaceOnUse",
                x1: a,
                y1: b,
                x2: c,
                y2: d,
              },
              stops,
            ),
      );
      return `url(#${name})`;
    },
    def,
    add: (...markup) => {
      body.push(...markup);
    },
    fill,
  });
  const sorted = [...seen].sort((a, b) => a[1] - b[1]).map(([c]) => c);
  return {
    defs: defs.join(""),
    body: el(
      "g",
      { transform: `scale(${String(Math.round(1e6 / scale) / 1e6)})` },
      ...body,
    ),
    range: [cycle(sorted, 0), cycle(sorted, -1)],
  };
}
