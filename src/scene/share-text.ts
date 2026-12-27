import { logoTransform } from "../brand/mark.js";
import type { Brand, Face } from "../brand/presets.js";
import { el, text } from "../core/svg.js";
import { asciiPunctuation, fontWidth, wrapFont } from "./text-fonts.js";

/** The type of the share cards: a title fitted to its box, and lines set by their capitals. */

export type { Face };

/** The capital height every size below is stated for, in ems; a face with taller capitals is set smaller. */
export const REF_CAP = 0.548;

/** `size`, which is stated for a capital of `REF_CAP`, for this face. */
export const scaleOf = (face: Face): number => REF_CAP / face.cap;

/** Whether the face has a glyph for every character of `line`. */
export const covers = (face: Face, line: string): boolean =>
  Array.from(line).every((ch) =>
    face.metrics.advances.has(Number(ch.codePointAt(0))),
  );

export const widthOf = (face: Face, line: string, size: number): number =>
  fontWidth(face.metrics, line, size);

export interface Fitted {
  face: Face;
  /** Px. */
  size: number;
  lines: string[];
}

/** The title sizes tried, largest first, for a capital of `REF_CAP`. */
const SIZES = [136, 124, 112, 100, 90, 80, 72, 64, 58];
/** What a single very long word may shrink to, px. */
const MIN_SIZE = 36;

/**
 * The words of a title and the face they are set in: the brand's display face, in capitals
 * when it says so, else (a character the face lacks) its text face, as written. Typographic
 * punctuation a display face may lack is swapped for ASCII first.
 */
export function titleWords(
  brand: Brand,
  title: string,
): { face: Face; words: string } {
  const { display, uppercase } = brand;
  const ascii = asciiPunctuation(title);
  const words = uppercase
    ? ascii.toUpperCase()
    : covers(display, title)
      ? title
      : ascii;
  return covers(display, words)
    ? { face: display, words }
    : { face: brand.text, words: title };
}

/**
 * `title` at the largest size at which it fits `width` in the lines that size may take, with
 * no word broken; else at the smallest, cut with an ellipsis.
 */
export function fitTitle(
  brand: Brand,
  title: string,
  width: number,
  maxLines: (size: number) => number,
): Fitted {
  const { face, words } = titleWords(brand, title);
  const scale = scaleOf(face);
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
  const mark = covers(face, "…") ? "…" : "...";
  return { face, size, lines: endOnWord(lines, words, mark) };
}

/**
 * `lines` of `words` as they are, or, when the last one was cut with "…", cut back to a whole
 * word (if it has one) and ended with `mark`: a face may lack "…", and one missing character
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
      "font-family": face.css,
      "font-size": size,
      "font-weight": String(face.weight),
      fill,
    },
    ...content,
  );
}

export const plain = text;

/** The mark is drawn this tall beside a wordmark of one em, and stands this far from it. */
const MARK = { height: 1.5, gap: 0.42 };
/** A wide logo is at most this many times as wide as that height. */
const WIDEST = 3;

/**
 * The logo and the wordmark, the wordmark stated at `size` px for a capital of `REF_CAP`, both
 * centred on `y`. A brand without a logo shows its name alone, one without a name its logo. A row
 * wider than `widest` is set smaller until it fits.
 */
export function brandRow(
  brand: Brand,
  x: number,
  y: number,
  size: number,
  fill: string,
  accent: string,
  widest = Infinity,
): { svg: string; width: number } {
  const { logo, display } = brand;
  const [name = "", suffix = ""] = [brand.name, brand.suffix].map((part) =>
    brand.uppercase ? part.toUpperCase() : part,
  );
  let svg = "";
  let left = x;
  let end = x;
  if (logo !== undefined) {
    const side = MARK.height * size;
    const k = Math.min(side / logo.height, (WIDEST * side) / logo.width);
    end = x + logo.width * k;
    left = end + MARK.gap * size;
    svg = el(
      "g",
      { transform: logoTransform(logo, x, y - (logo.height * k) / 2, k) },
      el("path", { d: logo.path, fill: accent, "fill-rule": logo.fillRule }),
    );
  }
  if (name + suffix !== "") {
    const set = size * scaleOf(display);
    svg += lineAt(
      display,
      left,
      y,
      set,
      fill,
      text(name),
      el("tspan", { fill: accent }, text(suffix)),
    );
    end = left + widthOf(display, name + suffix, set);
  }
  const width = end - x;
  // Everything in the row is stated in `size`, so it shrinks as one.
  return width > widest
    ? brandRow(brand, x, y, (size * widest) / width, fill, accent)
    : { svg, width };
}
