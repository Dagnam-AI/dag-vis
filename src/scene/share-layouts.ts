import { BRAND } from "../brand/tokens.js";
import { labOf, parseColor, toHex } from "../core/color.js";
import type { Lab } from "../core/color.js";
import { el } from "../core/svg.js";
import { OG_SIZE } from "./cover-contrast.js";
import type { CoverLook } from "./cover-look-types.js";
import { deepen, dusk, mixLab, paint, r1 } from "./cover-paint.js";
import type { Brush, CoverArt } from "./cover-paint.js";
import { coverSvgParts } from "./cover-svg.js";
import {
  SANS,
  brand,
  fitTitle,
  lineAt,
  plain,
  widthOf,
  type Fitted,
} from "./share-text.js";
import { wrapFont } from "./text-fonts.js";

/** What every layout draws from. */
export interface Card {
  title: string;
  subtitle: string | undefined;
  label: string | undefined;
  theme: "dark" | "light";
  /** The page's cover: `steps` shows it, the other layouts take its colours and its seeds. */
  cover: CoverLook;
  /** The same colours and seeds as drawing data, whatever the cover's look. */
  art: CoverArt;
  idPrefix: string;
}

export interface Parts {
  defs: string;
  body: string;
}

const { width: W, height: H } = OG_SIZE;
/** The card's text margin, px. */
const PAD = 64;
const INK = BRAND.background.dark;
const PAPER = BRAND.foreground.dark;
/** The brand red that reads on a light ground (6:1 on white; the bright one is 3.8:1). */
const MARK = toHex(parseColor(BRAND.mark));

/** Text, its ground, the accent and the quieter text, per theme. */
const tones = (dark: boolean) =>
  dark
    ? { text: PAPER, ground: INK, accent: BRAND.red, quiet: "#b8b8b8" }
    : { text: INK, ground: "#ffffff", accent: MARK, quiet: "#4a4a4a" };

/** The subtitle's lines, none when there is no subtitle. */
const subLines = (
  subtitle: string | undefined,
  size: number,
  maxWidth: number,
  maxLines: number,
): string[] =>
  subtitle === undefined
    ? []
    : wrapFont(SANS.metrics, subtitle, {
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

/**
 * `steps`: the cover fills the card, and the words stand on solid steps that grow from its
 * lower left corner, each as wide as its line: the title is a stack of layers itself.
 */
export function steps(card: Card): Parts {
  const { text, ground, accent, quiet } = tones(card.theme === "dark");
  const art = coverSvgParts(card.cover, {
    size: OG_SIZE,
    idPrefix: card.idPrefix,
    scrim: null,
  });
  const title = fitTitle(card.title, 960, (size) => (size > 72 ? 3 : 4));
  const sub = subLines(card.subtitle, 27, 860, 2);
  const step = Math.round(title.face.cap * title.size + 40);
  const [subStep, foot] = [40, 84];
  const subHeight = sub.length > 0 ? sub.length * subStep + 26 : 0;
  let y = H - foot - subHeight - title.lines.length * step;
  const body = [art.body];
  // Every step reaches a little under the next one, so no seam of art shows between them.
  for (const line of title.lines) {
    const width = PAD + widthOf(title.face, line, title.size) + 40;
    body.push(box(0, y, width, step + 1, ground));
    body.push(
      lineAt(title.face, PAD, y + step / 2, title.size, text, plain(line)),
    );
    y += step;
  }
  if (sub.length > 0) {
    const width = Math.max(...sub.map((line) => widthOf(SANS, line, 27)));
    body.push(box(0, y, PAD + width + 40, subHeight + 1, ground));
    sub.forEach((line, i) => {
      body.push(
        lineAt(SANS, PAD, y + 8 + (i + 0.5) * subStep, 27, quiet, plain(line)),
      );
    });
    y += subHeight;
  }
  const mark = brand(PAD, y + foot / 2, 30, text, accent);
  const end = PAD + mark.width + 40;
  body.push(box(0, y, end, foot, ground), mark.svg);
  if (card.label !== undefined) {
    const width = widthOf(SANS, card.label, 24);
    body.push(
      box(end, y, width + 64, foot, MARK),
      lineAt(SANS, end + 32, y + foot / 2, 24, "#ffffff", plain(card.label)),
    );
  }
  return { defs: art.defs, body: body.join("") };
}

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
 * cross and widen to the card's edge, the way the strands of the mark do.
 */
export function node(card: Card): Parts {
  const dark = card.theme === "dark";
  const { text, ground, accent, quiet } = tones(dark);
  const [x, right] = [40, 858];
  const inner = right - x - 2 * 44;
  const title = fitTitle(card.title, inner, (size) => (size > 90 ? 3 : 4));
  const lead = title.face.cap * title.size + 34;
  const sub = subLines(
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
    // What comes in: one band, in the brand's red.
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
  const mark = brand(x + 44, top + head / 2, 29, text, accent);
  let y = top + head + (height - head - body) / 2 + lead / 2;
  const out = [
    box(x, top, right - x, height, ground),
    box(x, top + head, right - x, 2, dark ? "#2c2c2c" : "#dcdcdc"),
    mark.svg,
    titleAt(title, x + 44, y, lead, text),
  ];
  y += title.lines.length * lead - lead / 2 + 16 + 20;
  sub.forEach((line, i) => {
    out.push(lineAt(SANS, x + 44, y + i * 40, 27, quiet, plain(line)));
  });
  if (card.label !== undefined)
    out.push(
      lineAt(
        SANS,
        right - 44 - widthOf(SANS, card.label, 24),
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

const linear = (v: number): number =>
  v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
/** Whether ink reads better than white on `hex` (the two are equal at a luminance of 0.18). */
function wantsInk(hex: string): boolean {
  const { r, g, b } = parseColor(hex);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) > 0.18;
}

/**
 * `poster`: one flat colour, the title as large as it goes across the whole card, and a row
 * of flat blocks along the bottom, a tensor's values as heights.
 */
export function poster(card: Card): Parts {
  const dark = card.theme === "dark";
  const title = fitTitle(card.title, W - 2 * PAD, (size) =>
    size > 112 ? 2 : size > 72 ? 3 : 4,
  );
  const lead = title.face.cap * title.size + 30;
  const titleTop = 150;
  const end = titleTop + title.lines.length * lead;
  let ground = "";
  const art = painted(card, (b) => {
    const k = b.w / W;
    const colours = card.art.colors.map(labOf);
    // The most colourful one is the paper; the dark card's is a deep shade of it.
    const chroma = (c: Lab): number => Math.hypot(c[1], c[2]);
    const loud = colours.reduce((a, c) => (chroma(c) > chroma(a) ? c : a));
    const paper = dark ? deepen(loud, 0.35) : loud;
    ground = b.hex(paper);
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
  const fill = wantsInk(ground) ? INK : "#ffffff";
  const mark = brand(PAD, 76, 32, fill, fill);
  const out = [mark.svg, titleAt(title, PAD, titleTop + lead / 2, lead, fill)];
  if (card.label !== undefined)
    out.push(
      lineAt(
        SANS,
        W - PAD - widthOf(SANS, card.label, 26),
        76,
        26,
        fill,
        plain(card.label),
      ),
    );
  return { defs: art.defs, body: art.body + out.join("") };
}
