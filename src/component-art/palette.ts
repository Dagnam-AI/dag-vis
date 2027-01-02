/** The colours a picture is drawn with: one category on one background. */
import { parseColor, toHex } from "../core/index.js";
import {
  CATEGORIES,
  NEUTRALS,
  type Category,
  type Theme,
} from "./categories.js";

/** From one colour to the other, as a browser moves a fill: see-through colours weigh less. */
export function blend(from: string, to: string, t: number): string {
  const [p, q] = [parseColor(from), parseColor(to)];
  const a = p.a * (1 - t) + q.a * t;
  const channel = (key: "r" | "g" | "b"): number =>
    (p[key] * p.a * (1 - t) + q[key] * q.a * t) / (a || 1);
  return toHex({ r: channel("r"), g: channel("g"), b: channel("b"), a });
}

/** What a drawing may paint with. */
export interface Ink {
  theme: Theme;
  /** The colour of the category. */
  colour: string;
  ground: string;
  /** White on dark, black on light. */
  line: string;
  text: string;
  /** Words that are not the point, and what was not chosen. */
  quiet: string;
  /** An empty place. */
  off: string;
  /** The category's colour, thin. */
  soft: string;
  /** A value from 0 to 1 as a shade: near the ground, then the colour, then towards the line. */
  shade: (v: number) => string;
  /** A value in a cell: an empty place when there is nothing. */
  value: (v: number) => string;
  /** The category's colour over the ground. */
  over: (t: number) => string;
  /** The line colour, this opaque (0 to 1). */
  faint: (alpha: number) => string;
  /** How bright a lit part gets: more on dark, deeper on light. */
  glow: (v: number) => number;
  /** The colour of another category. */
  of: (category: Category) => string;
}

/** Nearly the ground, where a shade of 0 starts. */
const LOW: Readonly<Record<Theme, string>> = {
  dark: "#121214",
  light: "#eef0f4",
};

export function inkOf(category: Category, theme: Theme): Ink {
  const { ground, line, text, quiet } = NEUTRALS[theme];
  const dark = theme === "dark";
  const plain = CATEGORIES[category][theme].colour;
  // The grey of utilities is quiet; in a picture it is lifted so that values show.
  const colour =
    category === "utility" && dark ? blend(plain, line, 0.35) : plain;
  const shade = (v: number): string =>
    v < 0.5
      ? blend(LOW[theme], colour, 0.12 + v * 1.76)
      : blend(colour, line, (v - 0.5) * (dark ? 1.7 : 1.15));
  const faint = (alpha: number): string =>
    line +
    Math.round(alpha * 255)
      .toString(16)
      .padStart(2, "0");
  const off = faint(0.07);
  return {
    theme,
    colour,
    ground,
    line,
    text,
    quiet,
    off,
    soft: blend(ground, colour, 0.28),
    shade,
    value: (v) => (v > 0.004 ? shade(Math.min(1, v)) : off),
    over: (t) => blend(ground, colour, t),
    faint,
    glow: (v) => (dark ? v : 0.9),
    of: (other) => CATEGORIES[other][theme].colour,
  };
}
