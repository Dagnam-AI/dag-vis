import { readable } from "../brand/define-brand.js";
import type { Brand } from "../brand/presets.js";
import {
  contrast,
  labOf,
  luminance,
  mix,
  parseColor,
  toHex,
} from "../core/color.js";
import type { Lab } from "../core/color.js";
import { el } from "../core/svg.js";
import { OG_SIZE } from "./cover-contrast.js";
import type { CoverLook } from "./cover-look-types.js";
import { deepen, dusk, mixLab, paint, r1 } from "./cover-paint.js";
import type { Brush, CoverArt } from "./cover-paint.js";
import { coverSvgParts } from "./cover-svg.js";
import {
  brandRow,
  fitTitle,
  lineAt,
  plain,
  widthOf,
  type Face,
  type Fitted,
} from "./share-text.js";
import { wrapFont } from "./text-fonts.js";

/** What every layout draws from. */
export interface Card {
  title: string;
  subtitle: string | undefined;
  label: string | undefined;
  theme: "dark" | "light";
  /** The page's cover: `fade` shows it, the other layouts take its colours and its seeds. */
  cover: CoverLook;
  /** The same colours and seeds as drawing data, whatever the cover's look. */
  art: CoverArt;
  idPrefix: string;
  brand: Brand;
}

export interface Parts {
  defs: string;
  body: string;
}

const { width: W, height: H } = OG_SIZE;
/** The card's text margin, px. */
const PAD = 64;

/** Text, its ground, the accent and the quieter text, per theme. */
const tones = ({ brand, theme }: Card) => {
  const text = brand.foreground[theme];
  const ground = brand.background[theme];
  const grey = theme === "dark" ? "#b8b8b8" : "#4a4a4a";
  return {
    text,
    ground,
    accent: brand.accent[theme],
    quiet: contrast(grey, ground) >= 4.5 ? grey : text,
  };
};

/** The subtitle's lines, none when there is no subtitle. */
const subLines = (
  face: Brand["text"],
  subtitle: string | undefined,
  size: number,
  maxWidth: number,
  maxLines: number,
): string[] =>
  subtitle === undefined
    ? []
    : wrapFont(face.metrics, subtitle, {
        size,
        maxWidth,
        maxLines,
        balance: true,
      });

const box = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
): string =>
  el("rect", {
    x: r1(x),
    y: r1(y),
    width: r1(width),
    height: r1(height),
    fill,
  });

/** The title's lines, the first one's capitals centred on `y`, `lead` px apart. */
const titleAt = (
  { face, size, lines }: Fitted,
  x: number,
  y: number,
  lead: number,
  fill: string,
): string =>
  lines
    .map((line, i) => lineAt(face, x, y + i * lead, size, fill, plain(line)))
    .join("");

/** How solid the fade is along its way, 0..1: an S curve, so that no edge of it shows. */
const FADE = [1, 0.97, 0.9, 0.78, 0.65, 0.5, 0.35, 0.22, 0.1, 0.03, 0];
/** The fade's stops: `peak` solid up to `from` (0..1 of its length), gone at its end. */
const fadeStops = (from: number, ground: string, peak = 1): string =>
  FADE.map((alpha, i) =>
    el("stop", {
      offset: Math.round((from + ((1 - from) * i) / 10) * 1000) / 1000,
      "stop-color": ground,
      "stop-opacity": Math.round(alpha * peak * 100) / 100,
    }),
  ).join("");

/** Where the title's lines may end, 0..1 of the way out: there the fade is still about 0.6. */
const REACH = 0.76;
/** The same for the subtitle: its grey ink needs more of the fade behind it. */
const SUB_REACH = 0.68;

/** The least contrast between a theme's ink and the colour `fade` fades into. */
const VEIL = 18;

/**
 * What `fade` fades into: the brand's ground, taken towards black (dark) or white (light) until it
 * is far enough from that theme's ink for words to read with the picture showing through. A preset's
 * grounds already are, and stay as they are.
 */
function veil(ground: string, theme: Card["theme"]): string {
  const [ink, pole] = theme === "dark" ? ["#fff", "#000"] : ["#000", "#fff"];
  let out = ground;
  for (let t = 0.1; contrast(ink, out) < VEIL && t <= 1; t += 0.1)
    out = toHex(mix(parseColor(ground), parseColor(pole), t));
  return out;
}

/** The most of the picture that shows behind the title: at `REACH` out the fade is 0.56 solid. */
const SHOWN = 0.44;
/** A contrast on the flat veil that keeps 4.5:1 for the brand's row, where the fade is nearly solid. */
const ROW = 5.2;

/**
 * The inks of `fade`, chosen against what is drawn behind the words, which is not the brand's
 * own ground: the veil, with the picture showing through above the brand's row.
 */
function inks({ brand, theme, art }: Card, ground: string) {
  const dark = theme === "dark";
  const pole = dark ? "#ffffff" : "#000000";
  // As SVG composites: in sRGB, not the OKLab of `mix`.
  const through = (colour: string, shown: number): string => {
    const [from, to] = [parseColor(ground), parseColor(colour)];
    const at = (k: "r" | "g" | "b"): number =>
      from[k] + (to[k] - from[k]) * shown;
    return toHex({ r: at("r"), g: at("g"), b: at("b"), a: 1 });
  };
  // Light: black under the veil. Dark: the palette's lightest colour, and, for the highlights
  // a look adds to a dim palette, white a little weaker (as measured over every look).
  const behind = dark
    ? [
        through(
          art.colors.reduce((a, b) => (luminance(b) > luminance(a) ? b : a)),
          SHOWN,
        ),
        through("#ffffff", SHOWN - 0.02),
      ]
    : [through("#000000", SHOWN)];
  const text = brand.foreground[theme];
  return {
    title: behind.every((c) => contrast(text, c) >= 4.5) ? text : pole,
    name: contrast(text, ground) >= ROW ? text : pole,
    accent: readable(brand.accent[theme], ground, ROW),
    quiet: dark ? "#b8b8b8" : "#4a4a4a",
  };
}

/**
 * `fade`: the page's cover, as the covers of a course are drawn. The picture fades into the
 * page's colour towards the lower left corner, where the words stand on it with a soft shadow.
 */
export function fade(card: Card): Parts {
  const { idPrefix, brand, theme } = card;
  const ground = veil(brand.background[theme], theme);
  const ink = inks(card, ground);
  const art = coverSvgParts(card.cover, {
    size: OG_SIZE,
    idPrefix,
    scrim: null,
  });
  const title = fitTitle(brand, card.title, 1000, (size) =>
    size > 100 ? 1 : size > 72 ? 2 : size > 58 ? 3 : 4,
  );
  const sub = subLines(brand.text, card.subtitle, 28, 860, 2);
  // Capitals can be set close. Mixed case needs room for descenders, whatever the face.
  const lead = Math.round(
    title.size * (card.brand.uppercase ? 0.88 : title.face.cap + 0.34),
  );
  const cap = title.face.cap * title.size;
  // From the bottom up: the mark, the subtitle's lines, the title's.
  const foot = H - 74;
  const subTop = foot - 60 - sub.length * 40;
  const last = (sub.length > 0 ? subTop - 32 : foot - 62) - cap / 2;
  const first = last - (title.lines.length - 1) * lead;
  const top = first - cap / 2;
  // An ellipse round the lower left corner, just wide enough that every line of the title ends
  // where it is still `REACH` of the way out, and a strip along the bottom. The subtitle's grey
  // ink is closer to the picture, and its lines must end nearer the middle of the fade.
  const ry = (H - top) / 0.6;
  const wide = (
    line: string,
    face: Face,
    size: number,
    y: number,
    reach: number,
  ): number =>
    (PAD + widthOf(face, line, size)) /
    Math.sqrt(reach ** 2 - ((H - y) / ry) ** 2);
  const rx = Math.max(
    ...title.lines.map((line, i) =>
      wide(line, title.face, title.size, top + i * lead, REACH),
    ),
    ...sub.map((line, i) =>
      wide(line, brand.text, 28, subTop + i * 40, SUB_REACH),
    ),
  );
  const defs = [
    el(
      "radialGradient",
      {
        id: `${idPrefix}-fade`,
        gradientUnits: "userSpaceOnUse",
        cx: 0,
        cy: 0,
        r: 1,
        gradientTransform: `translate(0 ${H}) scale(${r1(rx)} ${r1(ry)})`,
      },
      fadeStops(0.6, ground, 0.86),
    ),
    el(
      "linearGradient",
      { id: `${idPrefix}-foot`, x1: 0, y1: 1, x2: 0, y2: 0 },
      fadeStops(0.26, ground),
    ),
    el(
      "filter",
      {
        id: `${idPrefix}-soft`,
        x: "-10%",
        y: "-20%",
        width: "120%",
        height: "140%",
      },
      el("feDropShadow", {
        dx: 0,
        dy: 2,
        stdDeviation: 10,
        "flood-color": ground,
        "flood-opacity": 0.7,
      }),
    ),
  ];
  const strip = (H - top) * 0.72;
  const body = [
    art.body,
    box(0, H - strip, W, strip, `url(#${idPrefix}-foot)`),
    box(0, 0, W, H, `url(#${idPrefix}-fade)`),
    el(
      "g",
      { filter: `url(#${idPrefix}-soft)` },
      titleAt(title, PAD, first, lead, ink.title),
      ...sub.map((line, i) =>
        lineAt(
          brand.text,
          PAD,
          subTop + (i + 0.5) * 40,
          28,
          ink.quiet,
          plain(line),
        ),
      ),
      brandRow(brand, PAD, foot, 32, ink.name, ink.accent, W - 2 * PAD).svg,
    ),
  ];
  return { defs: art.defs + defs.join(""), body: body.join("") };
}

/** What of `width` the card's label, set at `size`, leaves the brand's row. */
const beside = (card: Card, width: number, size: number): number =>
  card.label === undefined
    ? width
    : width - widthOf(card.brand.text, card.label, size) - 32;

/** Runs `draw` over the whole card with the card's colours and seeds. */
const painted = (card: Card, draw: (b: Brush) => void): Parts =>
  paint(
    card.art,
    { theme: card.theme, variant: "card", at: card.cover.params.anchor },
    OG_SIZE,
    `${card.idPrefix}-v`,
    draw,
  );

/**
 * `node`: the title is a node of a graph. What flows into it leaves it as bands of colour that
 * cross and widen to the card's edge, the way strands leave a node.
 */
export function node(card: Card): Parts {
  const dark = card.theme === "dark";
  const { brand } = card;
  const { text, ground, accent, quiet } = tones(card);
  const [x, right] = [40, 858];
  const inner = right - x - 2 * 44;
  const title = fitTitle(brand, card.title, inner, (size) =>
    size > 90 ? 3 : 4,
  );
  const lead = title.face.cap * title.size + 34;
  const sub = subLines(
    brand.text,
    card.subtitle,
    27,
    inner,
    title.lines.length > 3 ? 1 : 2,
  );
  const head = 84;
  const body =
    title.lines.length * lead + (sub.length > 0 ? 16 : 0) + sub.length * 40;
  const height = Math.min(H - 80, Math.max(400, head + body + 84));
  const top = (H - height) / 2;
  const art = painted(card, (b) => {
    const k = b.w / W;
    b.fill(
      b.grad([0, 0, b.w, b.h], 4, (t) =>
        dark
          ? mixLab(b.page, deepen(b.hue(0.2 + b.drift[0]), 0.7), 0.5 * t)
          : mixLab(b.page, b.hue(0.2 + b.drift[0]), 0.12 * t),
      ),
    );
    const count = 6;
    const slot = height / count;
    // Neighbours trade places on the way out, and one band crosses them all.
    const order = b.f.pick([
      [1, 0, 3, 5, 2, 4],
      [2, 0, 1, 4, 5, 3],
      [1, 3, 0, 2, 5, 4],
      [3, 0, 2, 1, 5, 4],
    ]);
    const spread = (H + 90) / count;
    const from = b.f.range(0, 0.12) + b.drift[0] * 0.1;
    const bands = order.map((place, i) => {
      const colour = b.hue(from + (i / (count - 1)) * 0.86);
      const [y0, y1] = [top + i * slot, -45 + place * spread + b.drift[1] * 24];
      const [l, c0, c1, r] = [right - 60, right + 130, W - 190, W + 60].map(
        (v) => String(r1(v * k)),
      );
      const [t0, t1, b0, b1] = [y0, y1 + 7, y0 + slot, y1 + spread - 7].map(
        (v) => String(r1(v * k)),
      );
      return el("path", {
        d: `M${l} ${t0}C${c0} ${t0} ${c1} ${t1} ${r} ${t1}V${b1}C${c1} ${b1} ${c0} ${b0} ${l} ${b0}Z`,
        fill: b.grad([right * k, 0, W * k, 0], 6, (t) => band(b, colour, t)),
      });
    });
    // What comes in: one band, in the brand's accent.
    b.add(
      el("rect", {
        y: r1((H / 2 - 34) * k),
        width: r1(x * k + 2),
        height: r1(68 * k),
        fill: b.hex(labOf(accent)),
      }),
      el("g", { stroke: b.hex(b.page), "stroke-width": 3 }, ...bands),
    );
  });
  const mark = brandRow(
    brand,
    x + 44,
    top + head / 2,
    29,
    text,
    accent,
    beside(card, inner, 24),
  );
  let y = top + head + (height - head - body) / 2 + lead / 2;
  const out = [
    box(x, top, right - x, height, ground),
    box(x, top + head, right - x, 2, dark ? "#2c2c2c" : "#dcdcdc"),
    mark.svg,
    titleAt(title, x + 44, y, lead, text),
  ];
  y += title.lines.length * lead - lead / 2 + 16 + 20;
  sub.forEach((line, i) => {
    out.push(lineAt(brand.text, x + 44, y + i * 40, 27, quiet, plain(line)));
  });
  if (card.label !== undefined)
    out.push(
      lineAt(
        brand.text,
        right - 44 - widthOf(brand.text, card.label, 24),
        top + head / 2,
        24,
        quiet,
        plain(card.label),
      ),
    );
  return { defs: art.defs, body: art.body + out.join("") };
}

/** A band of `node`, `t` from the node to the edge: lit at the port, in shade where it crosses. */
const band = (b: Brush, colour: Lab, t: number): Lab =>
  b.dark
    ? dusk(colour, 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI))
    : deepen(colour, 0.14 * Math.sin(t * Math.PI));

/**
 * The poster's ink on `ground`: the brand's dark ground, or white, and where neither reads at
 * 4.5:1 (equal to black or white at a luminance of 0.18) pure black or white.
 */
function inkOn(ground: string, dark: string): string {
  const onPale = luminance(ground) > 0.18;
  const wanted = onPale ? dark : "#ffffff";
  // White reads on every ground that is not pale, so only black is ever the fallback.
  return contrast(wanted, ground) >= 4.5 ? wanted : "#000000";
}

/**
 * `poster`: one flat colour, the title as large as it goes across the whole card, and a row
 * of flat blocks along the bottom, a tensor's values as heights.
 */
export function poster(card: Card): Parts {
  const { brand } = card;
  const title = fitTitle(brand, card.title, W - 2 * PAD, (size) =>
    size > 112 ? 2 : size > 72 ? 3 : 4,
  );
  const lead = title.face.cap * title.size + 30;
  const titleTop = 150;
  const end = titleTop + title.lines.length * lead;
  let ground = "";
  const art = painted(card, (b) => {
    const k = b.w / W;
    const colours = card.art.colors.map(labOf);
    // One of the palette's stronger colours is the paper, in both themes.
    const chroma = (c: Lab): number => Math.hypot(c[1], c[2]);
    const most = Math.max(...colours.map(chroma));
    const loud = b.f.pick(colours.filter((c) => chroma(c) > most * 0.5));
    ground = b.hex(loud);
    b.fill(ground);
    const side = 62 * k;
    const [dx, dy] = [side * 0.866, side * 0.5];
    const p = b.f.range(0, 6.28) + b.drift[1] * 3;
    // The tallest block stops short of the title.
    const room = (H - end - 26) * k - 3 * dy;
    for (let row = 0; row < 3; row++)
      for (let i = -1; i * 2 * dx < b.w + 2 * dx; i++) {
        const cx = i * 2 * dx + (row % 2 ? dx : 0);
        const wave = 0.5 + 0.5 * Math.sin(cx * 0.0062 + p + row * 0.9);
        const y =
          b.h -
          dy * 2 +
          row * dy -
          room * (0.12 + 0.88 * wave) * (1 - row * 0.24);
        const c = b.hue(b.drift[0] * 0.3 + wave * 0.5 + i * 0.11 + row * 0.2);
        const [X, Y, h] = [dx, dy, b.h].map(r1) as [number, number, number];
        // The top, then the left and the right side.
        const faces: [string, Lab][] = [
          [
            `M${r1(cx)} ${r1(y - dy)}l${X} ${Y}l${-X} ${Y}l${-X} ${-Y}z`,
            mixLab(c, b.tint, 0.28),
          ],
          [`M${r1(cx)} ${r1(y + dy)}v${h}h${-X}V${r1(y)}z`, deepen(c, 0.18)],
          [`M${r1(cx)} ${r1(y + dy)}v${h}h${X}V${r1(y)}z`, deepen(c, 0.6)],
        ];
        for (const [d, colour] of faces)
          b.add(el("path", { d, fill: b.hex(colour) }));
      }
  });
  const fill = inkOn(ground, brand.background.dark);
  const room = beside(card, W - 2 * PAD, 26);
  const mark = brandRow(brand, PAD, 76, 32, fill, fill, room);
  const out = [mark.svg, titleAt(title, PAD, titleTop + lead / 2, lead, fill)];
  if (card.label !== undefined)
    out.push(
      lineAt(
        brand.text,
        W - PAD - widthOf(brand.text, card.label, 26),
        76,
        26,
        fill,
        plain(card.label),
      ),
    );
  return { defs: art.defs, body: art.body + out.join("") };
}
