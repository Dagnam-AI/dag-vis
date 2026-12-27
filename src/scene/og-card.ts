import type { BrandSpec } from "../brand/define-brand.js";
import { resolveBrand } from "../brand/define-brand.js";
import { logoTransform } from "../brand/mark.js";
import type { Brand } from "../brand/presets.js";
import { VisError } from "../core/errors.js";
import { el, svgDoc, text } from "../core/svg.js";
import {
  MAX_DIMENSION,
  bounded,
  describeValue,
  orDefault,
  parseId,
  parseSeed,
  within,
} from "../core/validate.js";
import type { GradientSpec } from "../gradient/index.js";
import type { CoverLook } from "./cover-look-types.js";
import { brandBackgroundLayers } from "./brand-background.js";
import type { BrandBackgroundOptions } from "./brand-background.js";
import { socialCard } from "./og-social-card.js";
import { scaleOf } from "./share-text.js";
import { middleBaseline, topBaseline, wrapFont } from "./text-fonts.js";
import { cleanText, optionalText } from "./text.js";

/** Overrides for the brand background layers; the card sets size, seed and id. */
export type OgBackground = Partial<
  Omit<BrandBackgroundOptions, "width" | "height" | "seed" | "idPrefix">
>;

export interface OgCardOptions {
  /** Px, 16..16384. Default 1200. */
  width?: number;
  /** Px, 16..16384. Default 630. */
  height?: number;
  /** Required. Whitespace and newlines collapse; at most 3 lines (2 with a subtitle), then "…", wrapped to even lines. Set in the brand's text face. With `cover`: in its display face, 92 px (for a capital of 0.548 em) stepping down to 52 to fit 3 lines. */
  title: string;
  /** At most 2 lines, wrapped to even lines, in Unbounded. Omitted when blank. */
  subtitle?: string;
  /** Small uppercase label above the title, in Unbounded; one line. Omitted when blank. */
  eyebrow?: string;
  /** One line along the bottom, in Unbounded; a "•" in it is drawn in the accent. Omitted when blank. */
  footer?: string;
  /**
   * Overrides for the brand background layers. They win over the theme's own defaults
   * (see `theme`).
   */
  background?: OgBackground;
  /**
   * Default "dark". "light" is a light page with dark text and the brand's light-ground
   * accent, and its own background defaults: `band` 0.04, `glow` 0.5 at
   * `glowRadius` 0.09, `hairlineWidth` 2.4, no `vignette`. Any `background` option
   * overrides these.
   */
  theme?: "dark" | "light";
  /** Safe integer, default 1; seeds the background. */
  seed?: number;
  /** `<defs>` id namespace (a letter or `_`, then up to 59 letters, digits, `_` or `-`). Default `"vis" + seed`. */
  idPrefix?: string;
  /**
   * Selects the SOCIAL layout (the per-post og:image): this gradient spec, drawn
   * at 1200x630, is the background; pass `coverSpec({ theme: "dark", variant:
   * "banner", ... })`. The social layout takes only `title`, `excerpt`, `seed`,
   * `idPrefix` and `cover` (its `seed`, default 1, and `idPrefix` override any inside the
   * spec; a `coverLook({ theme: "dark", ... })` is accepted too: it keeps its own seed,
   * draws its texture and gets a scrim fitted to the title block, so the card matches the
   * hero; and a `width` of 1200, `height` of 630 and `theme` of
   * "dark", which are all it draws); `subtitle`, `eyebrow`, `footer` and
   * `background` throw. Its text is set in the brand's faces; give `renderPng` the
   * brand's `fontFiles`.
   */
  cover?: GradientSpec | CoverLook;
  /** Name, address, colours, logo and faces. Default: the neutral brand. */
  brand?: Brand | BrandSpec;
  /** The social layout's second text: at most 2 lines, omitted when blank. Needs `cover`. */
  excerpt?: string;
}

const MIN_SIDE = 16;

/**
 * A social-preview card: logo + wordmark, wrapped title, accent rule, subtitle and footer;
 * or, with `cover`, the social layout (title, excerpt and the brand's bar over the cover's
 * art). Every line is wrapped by the advance widths of the font it is drawn in, so Node and a
 * browser wrap alike.
 */
export function ogCard(opts: OgCardOptions): string {
  const input: unknown = opts;
  if (typeof input !== "object" || input === null)
    throw new VisError(
      `options must be an object, got ${describeValue(input)}`,
    );
  if (opts.cover !== undefined) return socialCard(opts);
  if (opts.excerpt !== undefined)
    throw new VisError(
      "excerpt is only supported with cover: it is the social layout's second text",
    );
  const width = bounded(
    "width",
    orDefault<unknown>(opts.width, 1200),
    MIN_SIDE,
    MAX_DIMENSION,
  );
  const height = bounded(
    "height",
    orDefault<unknown>(opts.height, 630),
    MIN_SIDE,
    MAX_DIMENSION,
  );
  const brand = resolveBrand(opts.brand);
  const sansFace = brand.text;
  const title = cleanText("title", opts.title);
  if (title === "") throw new VisError("title must not be empty");
  const subtitle = optionalText("subtitle", opts.subtitle);
  const eyebrow = optionalText("eyebrow", opts.eyebrow)?.toUpperCase();
  const footer = optionalText("footer", opts.footer);
  const theme = orDefault<unknown>(opts.theme, "dark");
  if (theme !== "dark" && theme !== "light")
    throw new VisError(
      `theme must be "dark" or "light", got ${describeValue(theme)}`,
    );
  const seed = parseSeed(opts.seed);
  const idPrefix = parseId(
    "idPrefix",
    orDefault<unknown>(opts.idPrefix, `vis${seed}`),
    60,
  );
  const overrides = orDefault<unknown>(opts.background, {});
  if (
    typeof overrides !== "object" ||
    overrides === null ||
    Array.isArray(overrides)
  )
    throw new VisError(
      `background must be an object, got ${describeValue(overrides)}`,
    );

  const dark = theme === "dark";
  const fg = brand.foreground[theme];
  const accent = brand.accent[theme];
  const bg = within("background", () =>
    brandBackgroundLayers({
      ...(dark
        ? {}
        : {
            // Crisp, not a wash: on white a wide glow or a band reads as pink fog and a
            // vignette as grey, so the light card keeps the hairlines and the outline
            // (a bit heavier than the dark card's) and only a small, bright bloom where the strokes
            // converge at the right edge (a wide soft one read as a muddy smudge).
            base: brand.background.light,
            band: 0.04,
            glow: 0.5,
            glowRadius: 0.09,
            hairlineWidth: 2.4,
            vignette: 0,
          }),
      ...(overrides as OgBackground),
      width,
      height,
      seed,
      idPrefix,
      brand,
    }),
  );

  // Everything scales with `u`, so the card keeps its proportions on any
  // aspect ratio and only the crop and margins change (1200x630 gives u = 630).
  const u = Math.min(height, 0.525 * width);
  const pad = u / 7;
  const sans = (
    size: number,
    extra: Record<string, string | number | undefined>,
  ) => ({
    "font-family": sansFace.css,
    "font-size": size,
    "font-weight": String(sansFace.weight),
    fill: fg,
    ...extra,
  });
  const parts: string[] = [bg.body];

  // Logo mark + wordmark, each only if the brand has it.
  const { logo, display } = brand;
  const logoSize = 0.09 * u;
  let wordX = pad;
  if (logo !== undefined) {
    const k = Math.min(logoSize / logo.height, (3 * logoSize) / logo.width);
    wordX += logo.width * k + 0.04 * u;
    parts.push(
      el(
        "g",
        {
          transform: logoTransform(
            logo,
            pad,
            pad + (logoSize - logo.height * k) / 2,
            k,
          ),
        },
        el("path", {
          d: logo.path,
          fill: accent,
          "fill-rule": logo.fillRule,
        }),
      ),
    );
  }
  const [name = "", suffix = ""] = [brand.name, brand.suffix].map((part) =>
    brand.uppercase ? part.toUpperCase() : part,
  );
  const wordSize = 0.055 * u * scaleOf(display);
  if (name + suffix !== "")
    parts.push(
      el(
        "text",
        {
          x: wordX,
          y: pad + logoSize / 2 + middleBaseline(display.metrics, wordSize),
          "font-family": display.css,
          "font-size": wordSize,
          "font-weight":
            display.weight === 400 ? undefined : String(display.weight),
          fill: fg,
        },
        text(name),
        el("tspan", { fill: accent }, text(suffix)),
      ),
    );

  // Text blocks, measured first so the group can be centred between the header and footer.
  const titleSize = 0.09 * u;
  const subSize = 0.04 * u;
  const eyebrowSize = 0.028 * u;
  const footerSize = 0.028 * u;
  const wrap = (
    value: string,
    size: number,
    maxWidth: number,
    maxLines: number,
    extra: { letterSpacing?: number; balance?: boolean } = {},
  ): string[] =>
    wrapFont(sansFace.metrics, value, { size, maxWidth, maxLines, ...extra });
  const titleLines = wrap(
    title,
    titleSize,
    0.6 * width,
    subtitle === undefined ? 3 : 2,
    { balance: true },
  );
  const subLines =
    subtitle === undefined
      ? []
      : wrap(subtitle, subSize, 0.55 * width, 2, { balance: true });
  const eyebrowSpacing = 0.006 * u;
  const eyebrowLines =
    eyebrow === undefined
      ? []
      : wrap(eyebrow, eyebrowSize, 0.6 * width, 1, {
          letterSpacing: eyebrowSpacing,
        });
  const footerLines =
    footer === undefined ? [] : wrap(footer, footerSize, width - 2 * pad, 1);

  const titleLead = 1.15 * titleSize;
  const subLead = 1.5 * subSize;
  const gap = 0.04 * u;
  const rule = 0.006 * u;
  const eyebrowBlock =
    eyebrowLines.length > 0 ? 1.4 * eyebrowSize + 0.03 * u : 0;
  const subBlock =
    subLines.length > 0
      ? gap + rule + gap + subLines.length * subLead
      : gap + rule;
  const blockHeight = eyebrowBlock + titleLines.length * titleLead + subBlock;

  const footerBase = height - 0.6 * pad;
  const regionTop = pad + logoSize + 0.04 * u;
  const regionBottom =
    footerLines.length > 0 ? footerBase - footerSize - 0.04 * u : footerBase;
  let top =
    regionTop + Math.max(0, (regionBottom - regionTop - blockHeight) / 2);

  for (const line of eyebrowLines) {
    parts.push(
      el(
        "text",
        {
          x: pad,
          y: top + topBaseline(sansFace.metrics, eyebrowSize),
          ...sans(eyebrowSize, {
            "letter-spacing": eyebrowSpacing,
            fill: accent,
          }),
        },
        text(line),
      ),
    );
  }
  if (eyebrowLines.length > 0) top += eyebrowBlock;
  for (const line of titleLines) {
    parts.push(
      el(
        "text",
        {
          x: pad,
          y: top + topBaseline(sansFace.metrics, titleSize),
          ...sans(titleSize, {}),
        },
        text(line),
      ),
    );
    top += titleLead;
  }
  top += gap;
  parts.push(
    el("rect", {
      x: pad,
      y: top,
      width: 0.085 * width,
      height: rule,
      fill: accent,
    }),
  );
  top += rule + gap;
  for (const line of subLines) {
    parts.push(
      el(
        "text",
        {
          x: pad,
          y: top + topBaseline(sansFace.metrics, subSize),
          ...sans(subSize, { opacity: 0.72 }),
        },
        text(line),
      ),
    );
    top += subLead;
  }
  for (const line of footerLines) {
    parts.push(
      el(
        "text",
        {
          x: pad,
          y: footerBase,
          // Light: dim only the text's fill, so the bullets can restore their own (a
          // 60% red on white is 3.3:1; dark keeps the one line opacity, unchanged).
          ...sans(
            footerSize,
            dark ? { opacity: 0.6 } : { "fill-opacity": 0.6 },
          ),
        },
        ...line
          .split("•")
          .flatMap((piece, i) => [
            ...(i > 0
              ? [
                  el(
                    "tspan",
                    dark
                      ? { fill: accent }
                      : { fill: accent, "fill-opacity": 1 },
                    "•",
                  ),
                ]
              : []),
            text(piece),
          ]),
      ),
    );
  }

  return svgDoc({ width, height }, el("defs", {}, bg.defs), ...parts);
}
