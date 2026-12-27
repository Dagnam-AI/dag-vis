import { LOGO } from "../brand/logo.js";
import { MOONHOUSE } from "../brand/moonhouse-metrics.js";
import { UNBOUNDED } from "../brand/unbounded-metrics.js";
import { fmt } from "../core/format.js";
import { el, text } from "../core/svg.js";
import {
  DISPLAY_FAMILY,
  SANS_FAMILY,
  asciiPunctuation,
  fontWidth,
  wrapFont,
  type FontMetrics,
} from "./text-fonts.js";

/** The type of the share cards: a title fitted to its box, and lines set by their capitals. */

export interface Face {
  metrics: FontMetrics;
  family: string;
  /** The height of a capital, in ems. */
  cap: number;
}
export const DISPLAY: Face = {
  metrics: MOONHOUSE,
  family: DISPLAY_FAMILY,
  cap: 0.548,
};
export const SANS: Face = {
  metrics: UNBOUNDED,
  family: SANS_FAMILY,
  cap: 0.75,
};

export const widthOf = (face: Face, line: string, size: number): number =>
  fontWidth(face.metrics, line, size);

export interface Fitted {
  face: Face;
  /** Px. */
  size: number;
  lines: string[];
}

/** The title sizes tried, largest first, for Moonhouse; Unbounded is set smaller to look alike. */
const SIZES = [136, 124, 112, 100, 90, 80, 72, 64, 58];
/** What a single very long word may shrink to, px. */
const MIN_SIZE = 36;
const SANS_SCALE = DISPLAY.cap / SANS.cap;

/**
 * `title` at the largest size at which it fits `width` in the lines that size may take, with
 * no word broken; else at the smallest, cut with an ellipsis. It is set in Moonhouse capitals,
 * or in Unbounded as written when Moonhouse lacks one of its characters (it has only Latin).
 */
export function fitTitle(
  title: string,
  width: number,
  maxLines: (size: number) => number,
): Fitted {
  const upper = asciiPunctuation(title).toUpperCase();
  const known = Array.from(upper).every((ch) =>
    MOONHOUSE.advances.has(Number(ch.codePointAt(0))),
  );
  const [face, words, scale] = known
    ? ([DISPLAY, upper, 1] as const)
    : ([SANS, title, SANS_SCALE] as const);
  const longest = Math.max(
    ...words.split(" ").map((word) => widthOf(face, word, 1)),
  );
  let size = 0;
  let lines: string[] = [];
  for (const step of SIZES) {
    size = Math.round(step * scale);
    const max = maxLines(step);
    lines = wrapFont(face.metrics, words, {
      size,
      maxWidth: width,
      maxLines: max,
      balance: true,
    });
    if (longest * size <= width && lines.join(" ") === words) break;
  }
  // One word wider than the line at the smallest size shrinks to it; it breaks only below that.
  if (longest * size > width) {
    size = Math.max(MIN_SIZE, Math.floor(width / longest));
    lines = wrapFont(face.metrics, words, {
      size,
      maxWidth: width,
      maxLines: maxLines(size),
      balance: true,
    });
  }
  return { face, size, lines: endOnWord(lines, words, known ? "..." : "…") };
}

/**
 * `lines` of `words` as they are, or, when the last one was cut with "…", cut back to a whole
 * word (if it has one) and ended with `mark`: Moonhouse has no "…", and one missing character
 * would send the whole line to another font.
 */
function endOnWord(
  lines: readonly string[],
  words: string,
  mark: string,
): string[] {
  if (!lines.join("").endsWith("…") || words.endsWith("…")) return [...lines];
  const before = lines.slice(0, -1);
  const last = lines.slice(-1).join("").slice(0, -1).split(" ");
  // The words before the cut are the title's own, so the last one is whole if it is the word at its place.
  const place =
    before.join(" ").split(" ").filter(Boolean).length + last.length;
  if (last.length > 1 && words.split(" ")[place - 1] !== last.at(-1))
    last.pop();
  return [...before, last.join(" ").replace(/[\s,;:.-]+$/, "") + mark];
}

/** One line of text whose capitals are centred on `y`. */
export function lineAt(
  face: Face,
  x: number,
  y: number,
  size: number,
  fill: string,
  ...content: string[]
): string {
  return el(
    "text",
    {
      x,
      y: y + (face.cap * size) / 2,
      "font-family": face.family,
      "font-size": size,
      "font-weight": "400",
      fill,
    },
    ...content,
  );
}

export const plain = text;

const WORD = ["DAGNAM", ".AI"] as const;
/** The mark is drawn this tall beside a wordmark of one em, and stands this far from it. */
const MARK = { height: 1.5, gap: 0.42 };

/** The mark and the wordmark, the wordmark at `size` px and both centred on `y`. */
export function brand(
  x: number,
  y: number,
  size: number,
  fill: string,
  accent: string,
): { svg: string; width: number } {
  const side = MARK.height * size;
  const k = side / LOGO.height;
  const left = x + side + MARK.gap * size;
  return {
    svg:
      el(
        "g",
        {
          transform: `translate(${fmt(x)} ${fmt(y - side / 2)}) scale(${fmt(k)}) translate(${fmt(-LOGO.x)} ${fmt(-LOGO.y)})`,
        },
        el("path", { d: LOGO.path, fill: accent }),
      ) +
      lineAt(
        DISPLAY,
        left,
        y,
        size,
        fill,
        WORD[0],
        el("tspan", { fill: accent }, WORD[1]),
      ),
    width: left - x + widthOf(DISPLAY, WORD.join(""), size),
  };
}
