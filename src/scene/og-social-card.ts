import { resolveBrand } from "../brand/define-brand.js";
import { VisError } from "../core/errors.js";
import { el, svgDoc, text } from "../core/svg.js";
import {
  describeValue,
  orDefault,
  parseId,
  parseSeed,
  within,
} from "../core/validate.js";
import { gradient } from "../gradient/index.js";
import type { GradientSpec } from "../gradient/index.js";
import { OG_SIZE, OG_ZONE, scrimFor } from "./cover-contrast.js";
import { isCoverLook } from "./cover-look-types.js";
import { coverSvgParts } from "./cover-svg.js";
import type { OgCardOptions } from "./og-card.js";
import { covers, scaleOf, titleWords } from "./share-text.js";
import {
  fontWidth,
  middleBaseline,
  topBaseline,
  wrapGreedy,
} from "./text-fonts.js";
import { cleanText, optionalText } from "./text.js";

/** The social layout's numbers, px, as the blog app's canvas card drew them. */
const SOCIAL = {
  width: 1200,
  height: 630,
  pad: 80,
  bar: 104,
  /** Tried largest first; the smallest also stands when none fits (the title is then cut). */
  titleSizes: [92, 84, 76, 68, 60, 52],
  titleMin: 52,
  titleLead: 1.02,
  titleLines: 3,
  excerptSize: 30,
  excerptLead: 44,
  excerptLines: 2,
  excerptGap: 24,
  wordmarkSize: 34,
  addressSize: 22,
  /** The least room between the wordmark and the address. */
  barGap: 32,
} as const;
const TEXT_WIDTH = SOCIAL.width - 2 * SOCIAL.pad;

/**
 * The social card. Text is set in the brand's two faces: lines are wrapped
 * by their advance widths (no canvas, no font parsing: the same lines in a
 * browser and in Node), and each line's SVG baseline is its canvas top (or
 * middle) plus the font's normalised ascent (`topBaseline`, `middleBaseline`).
 */
export function socialCard(opts: OgCardOptions): string {
  for (const name of ["subtitle", "eyebrow", "footer", "background"] as const)
    if (opts[name] !== undefined)
      throw new VisError(
        `${name} is not supported with cover: the social layout has no ${name}`,
      );
  const theme: unknown = opts.theme;
  if (theme !== undefined && theme !== "dark")
    throw new VisError(
      `theme must be "dark" with cover, got ${describeValue(theme)}`,
    );
  for (const [name, value, fixed] of [
    ["width", opts.width, SOCIAL.width],
    ["height", opts.height, SOCIAL.height],
  ] as const)
    if (value !== undefined && value !== fixed)
      throw new VisError(
        `${name} must be ${fixed} with cover, got ${describeValue(value)}`,
      );
  const brand = resolveBrand(opts.brand);
  const sans = brand.text;
  const title = cleanText("title", opts.title);
  if (title === "") throw new VisError("title must not be empty");
  const excerpt = optionalText("excerpt", opts.excerpt);
  const cover: unknown = opts.cover;
  if (typeof cover !== "object" || cover === null || Array.isArray(cover))
    throw new VisError(
      `cover must be a gradient spec object or a cover look object, got ${describeValue(cover)}`,
    );
  const seed = parseSeed(opts.seed);
  const idPrefix = parseId(
    "idPrefix",
    orDefault<unknown>(opts.idPrefix, `vis${seed}`),
    60,
  );
  const size = { width: SOCIAL.width, height: SOCIAL.height };
  const art = within("cover", () => {
    if (!isCoverLook(cover))
      return gradient({ ...(cover as GradientSpec), size, seed, idPrefix });
    // A look brings its own seed (its blobs and rings must match the hero) and a scrim
    // fitted to this card's title block, so the card's `seed` does not apply.
    if (cover.theme !== "dark")
      throw new VisError(
        `a cover look must be a dark one for the social card, got ${describeValue(cover.theme)}`,
      );
    if (cover.variant !== "banner")
      throw new VisError(
        `a cover look must be a banner for the social card (a card's texture is drawn for 400 px), got ${describeValue(cover.variant)}`,
      );
    const { scrim } = scrimFor(cover, OG_ZONE, OG_SIZE);
    const parts = coverSvgParts(cover, { size, idPrefix, scrim });
    return { defs: parts.defs, svg: parts.body };
  });

  // The title: the largest size that fits three lines, else the smallest with an ellipsis.
  // A display face may lack curly quotes, dashes or "…", and resvg would then draw the whole
  // line in a fallback face: ASCII stand-ins keep it in the face ("..." for "…").
  const { face: display, words } = titleWords(brand, title);
  const scale = scaleOf(display);
  const wrapTitle = (size: number): string[] =>
    wrapGreedy(
      (t) => fontWidth(display.metrics, t, size),
      words,
      TEXT_WIDTH,
      SOCIAL.titleLines,
      covers(display, "…") && !brand.uppercase ? "…" : "...",
    );
  const sizes = SOCIAL.titleSizes.map((size) => Math.round(size * scale));
  const fits = sizes.find((size) => wrapTitle(size).join(" ") === words);
  const titleSize = fits ?? Math.round(SOCIAL.titleMin * scale);
  const titleRows = wrapTitle(titleSize);
  const fill = { fill: "#ffffff" };
  const parts: string[] = [el("defs", {}, art.defs), art.svg];
  const line = (
    x: number,
    y: number,
    family: string,
    size: number,
    attrs: Record<string, string | undefined>,
    ...content: string[]
  ): string =>
    el(
      "text",
      { x, y, "font-family": family, "font-size": size, ...attrs },
      ...content,
    );

  titleRows.forEach((row, i) => {
    const top = SOCIAL.pad + i * titleSize * SOCIAL.titleLead;
    parts.push(
      line(
        SOCIAL.pad,
        top + topBaseline(display.metrics, titleSize),
        display.css,
        titleSize,
        { ...weightOf(display), ...fill },
        text(row),
      ),
    );
  });

  const excerptTop =
    SOCIAL.pad +
    titleRows.length * titleSize * SOCIAL.titleLead +
    SOCIAL.excerptGap;
  wrapGreedy(
    (t) => fontWidth(sans.metrics, t, SOCIAL.excerptSize),
    excerpt ?? "",
    TEXT_WIDTH,
    SOCIAL.excerptLines,
    "…",
  ).forEach((row, i) => {
    parts.push(
      line(
        SOCIAL.pad,
        excerptTop +
          i * SOCIAL.excerptLead +
          topBaseline(sans.metrics, SOCIAL.excerptSize),
        sans.css,
        SOCIAL.excerptSize,
        {
          "font-weight": String(sans.weight),
          ...fill,
          "fill-opacity": "0.72",
        },
        text(row),
      ),
    );
  });

  // The bar: a rule, then the wordmark and the address centred on the bar's middle.
  const barTop = SOCIAL.height - SOCIAL.bar;
  const middle = barTop + SOCIAL.bar / 2;
  // A vector look can be any colour down here, the accent included: the bar stands on the page.
  if (isCoverLook(cover) && cover.art)
    parts.push(
      el("rect", {
        y: barTop,
        width: SOCIAL.width,
        height: SOCIAL.bar,
        fill: cover.art.page,
      }),
    );
  parts.push(
    el("rect", {
      x: SOCIAL.pad,
      y: barTop,
      width: TEXT_WIDTH,
      height: 1,
      ...fill,
      "fill-opacity": "0.14",
    }),
  );
  const [name = "", suffix = ""] = [brand.name, brand.suffix].map((part) =>
    brand.uppercase ? part.toUpperCase() : part,
  );
  const word = brand.display;
  let wordSize = SOCIAL.wordmarkSize * scaleOf(word);
  let addressSize: number = SOCIAL.addressSize;
  // A long name and a long address shrink together until a gap stands between them.
  const taken =
    fontWidth(word.metrics, name + suffix, wordSize) +
    fontWidth(sans.metrics, brand.url, addressSize);
  const k = Math.min(1, (TEXT_WIDTH - SOCIAL.barGap) / taken);
  wordSize *= k;
  addressSize *= k;
  if (name + suffix !== "")
    parts.push(
      line(
        SOCIAL.pad,
        middle + middleBaseline(word.metrics, wordSize),
        word.css,
        wordSize,
        { ...weightOf(word), ...fill },
        text(name),
        el("tspan", { fill: brand.accent.dark }, text(suffix)),
      ),
    );
  if (brand.url !== "")
    parts.push(
      line(
        SOCIAL.width - SOCIAL.pad,
        middle + middleBaseline(sans.metrics, addressSize),
        sans.css,
        addressSize,
        {
          "text-anchor": "end",
          "font-weight": String(sans.weight),
          ...fill,
          "fill-opacity": "0.6",
        },
        text(brand.url),
      ),
    );
  return svgDoc({ width: SOCIAL.width, height: SOCIAL.height }, ...parts);
}

/** `font-weight` of a display line: left out at 400, the default. */
const weightOf = ({ weight }: { weight: number }) => ({
  "font-weight": weight === 400 ? undefined : String(weight),
});
