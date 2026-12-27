import type { Brand } from "../brand/presets.js";
import { VisError } from "../core/errors.js";
import { fmt } from "../core/format.js";
import { createRng } from "../core/rng.js";
import { el, text } from "../core/svg.js";
import { describeValue } from "../core/validate.js";
import { cycle } from "./cover-palettes.js";
import {
  footer,
  markShape,
  markSize,
  nameplate,
  wordParts,
} from "./splash-parts.js";
import { widthOf } from "./share-text.js";
import { graphemes } from "./text.js";
import { BACK, FRONT } from "./splash-types.js";
import type { SplashArt, SplashInk, SplashLayer } from "./splash-types.js";

const MID = FRONT.width / 2;
/** A short dip that travels: with a stagger only a layer or two is ever faint, so the picture stays whole. */
const FIRE = "@keyframes s-fire{0%,40%,to{opacity:1}20%{opacity:.12}}";
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Packets of colour run through the mark: a logo, an initial or a ring. */
export function signalArt(ink: SplashInk): SplashArt {
  const width = 380;
  const at = { x: MID - width / 2, y: 40 };
  // At the top of 40..300, lower when the mark is much flatter or narrower than that.
  const room = { x: at.x, width, height: 260 };
  const drawn = markSize(ink.brand, { ...room, y: 0 });
  const drop = Math.max(0, 244 - drawn.height) / 2;
  const [a, b, c, d] = ink.signal;
  const bars: [string, number, number][] = [
    [a, 0, 62],
    [b, 78, 26],
    [c, 214, 40],
    [d, 270, 84],
  ];
  const strip = [-1, 0].flatMap((turn) =>
    bars.map(([fill, x, w]) =>
      el("path", {
        d: `M${fmt(at.x + turn * width + x)} 0h${w}v300h-${w}z`,
        fill,
      }),
    ),
  );
  const mark = markShape(ink.brand, {
    ...room,
    y: at.y + drop,
    height: drawn.height,
  });
  return {
    layers: [
      {
        box: "front",
        window: mark,
        body: el("path", { d: `M0 0h${FRONT.width}v300H0z`, fill: ink.fg }),
      },
      {
        box: "front",
        window: mark,
        body: strip.join(""),
        animation: "s-run 1.5s linear infinite",
      },
      ...footer(ink),
    ],
    keyframes: `@keyframes s-run{to{transform:translateX(${fmt((width / FRONT.width) * 100)}%)}}`,
  };
}

/** A model as its layers: wide, narrow, wide again. */
export function layersArt(ink: SplashInk): SplashArt {
  const [a, b, c, d] = ink.signal;
  const fills = [a, b, c, ink.fg, d, a, b];
  const edges = [264, 216, 132, 84, 84, 132, 216, 264];
  const width = 60;
  const gap = 6;
  const mid = 166;
  const cells = 4;
  const left = MID - (fills.length * (width + gap) - gap) / 2;
  const planes = fills.map((fill, i): SplashLayer => {
    const x = left + i * (width + gap);
    const h = cycle(edges, i);
    const k = cycle(edges, i + 1);
    // Hairlines cut the layer into cells: a feature map, not a bar.
    const cuts = range(cells - 1).map((n) => {
      const t = (n + 1) / cells - 0.5;
      return `M${x} ${fmt(mid + h * t)}L${x + width} ${fmt(mid + k * t)}M${x + (width * (n + 1)) / cells} ${mid - 140}v280`;
    });
    return {
      box: "front",
      body:
        el("path", {
          d: `M${x} ${mid - h / 2}L${x + width} ${mid - k / 2}v${k}L${x} ${mid + h / 2}z`,
          fill,
        }) +
        el("path", { d: cuts.join(""), stroke: ink.bg, "stroke-width": 1.5 }),
      animation: `s-lift 1.4s cubic-bezier(.45,0,.55,1) ${fmt(i * 0.08)}s infinite`,
    };
  });
  return {
    layers: [...planes, ...footer(ink)],
    keyframes:
      "@keyframes s-lift{0%,60%,to{transform:none}30%{transform:translateY(-6%)}}",
  };
}

/** A network across the whole screen; activity passes from layer to layer behind the name. */
export function graphArt(ink: SplashInk): SplashArt {
  const rng = createRng(3);
  const sizes = [4, 6, 5, 5, 6, 4];
  const step = 190;
  const columns = sizes.map((n, i) => {
    const pitch = 600 / n;
    return range(n).map((k) => ({
      x: BACK / 2 + (i - 2.5) * step,
      y: Math.round(BACK / 2 + (k - (n - 1) / 2) * pitch),
      hue: (k + i) % 4,
    }));
  });
  const R = 13;
  const bend = step / 2;
  const rest: string[] = [];
  const stages = columns.map((nodes, i): SplashLayer => {
    const next = columns[i + 1] ?? [];
    // Per signal colour: strong links, weak links, nodes.
    const paths = range(4).map((): [string, string, string] => ["", "", ""]);
    for (const n of nodes) {
      const path = cycle(paths, n.hue);
      const near = [...next]
        .sort((p, q) => Math.abs(p.y - n.y) - Math.abs(q.y - n.y))
        .slice(0, 3);
      const weak = rng.int(1, 2);
      near.forEach((m, k) => {
        // Horizontal at both ends, like the strands of the mark.
        const d = `M${n.x} ${n.y}c${bend} 0 ${step - bend} ${m.y - n.y} ${step} ${m.y - n.y}`;
        if (k === 0) path[0] += d;
        else if (k === weak) path[1] += d;
        else rest.push(d);
      });
      path[2] += `M${n.x - R} ${n.y - R}h${2 * R}v${2 * R}h-${2 * R}z`;
    }
    return {
      box: "back",
      body: paths
        .map(([strong, weak, squares], h) =>
          el(
            "g",
            { stroke: ink.signal[h] },
            el("path", { d: weak, "stroke-width": 4 }),
            el("path", { d: strong, "stroke-width": 9 }),
            el("path", { d: squares, stroke: "none", fill: ink.signal[h] }),
          ),
        )
        .join(""),
      animation: `s-fire 1.6s ease-in-out ${fmt(i * 0.2)}s infinite`,
    };
  });
  return {
    layers: [
      {
        box: "back",
        body: el("path", {
          d: rest.join(""),
          stroke: ink.line,
          "stroke-width": 2,
        }),
      },
      ...[...stages].reverse(),
      ...nameplate(ink),
    ],
    keyframes: FIRE,
  };
}

const SWELL =
  "@keyframes s-swell{0%,70%,to{transform:none}35%{transform:scale(1.05)}}";
const WIDTHS = [212, 164, 116, 68];
const swell = (i: number): string =>
  `s-swell 1.6s cubic-bezier(.45,0,.55,1) ${fmt((3 - i) * 0.1)}s infinite`;

/**
 * The mark as a poster, in bundles of colour: the preset's strands running off the screen, or
 * any mark's outline echoed outwards.
 */
export function bandsArt(ink: SplashInk): SplashArt {
  const strands = ink.brand.splashArt?.strands;
  const d = strands === undefined ? "" : `${strands.join("")}M-60 500H1060`;
  const stroke = (colour: string, width: number): string =>
    strands === undefined
      ? markShape(
          ink.brand,
          { x: 220, y: 220, width: 560, height: 560 },
          { stroke: colour, strokeWidth: width },
        )
      : el("path", { d, stroke: colour, "stroke-width": width });
  const bands = WIDTHS.map((w, i): SplashLayer => ({
    box: "back",
    body: stroke(cycle(ink.signal, i), w),
    animation: swell(i),
  }));
  return {
    layers: [
      ...bands,
      { box: "back", body: stroke(ink.fg, 22) },
      ...nameplate(ink),
    ],
    keyframes: SWELL,
  };
}

/** The mark read off a feature map: cells light up from left to right. */
export function activationsArt(ink: SplashInk): SplashArt {
  // The preset's mark as a bitmap (its left and top half, mirrored); any other mark is a
  // window cut into a full grid of cells.
  const quarter = ink.brand.splashArt?.cells;
  const [cols, rows, pitch] =
    quarter === undefined ? [30, 17, 15] : [19, 11, 24];
  const cell = pitch - 4;
  const window =
    quarter === undefined
      ? markShape(ink.brand, { x: MID - 210, y: 40, width: 420, height: 252 })
      : undefined;
  const rng = createRng(11);
  const phases = 6;
  const left = MID - (cols * pitch - 4) / 2;
  const off: string[] = [];
  const on = range(phases).map(() => ["", "", "", "", ""]);
  for (const row of range(rows))
    for (const col of range(cols)) {
      const d = `M${left + col * pitch} ${40 + row * pitch}h${cell}v${cell}h-${cell}z`;
      const lit =
        quarter === undefined ||
        cycle(quarter, Math.min(row, 10 - row))[Math.min(col, 18 - col)] ===
          "1";
      if (!lit) {
        off.push(d);
        continue;
      }
      const phase = cycle(on, Math.floor((col / cols) * phases));
      // Colour by place, as activity moves through the map, with the odd neighbour or ink cell.
      const hue = Math.floor((col / cols) * 4);
      const roll = rng.next();
      const k = roll < 0.2 ? 4 : roll < 0.4 ? (hue + 1) % 4 : hue;
      phase[k] = `${cycle(phase, k)}${d}`;
    }
  const fills = [...ink.signal, ink.fg];
  const through = window === undefined ? {} : { window };
  const still =
    window === undefined ? off.join("") : on.flat().filter(Boolean).join("");
  return {
    layers: [
      {
        box: "front",
        ...through,
        body: el("path", { d: still, fill: ink.line }),
      },
      ...on.map((paths, i): SplashLayer => ({
        box: "front",
        ...through,
        body: paths.map((d, k) => el("path", { d, fill: fills[k] })).join(""),
        animation: `s-fire 1.5s ease-in-out ${fmt(i * 0.18)}s infinite`,
      })),
      ...footer(ink),
    ],
    keyframes: FIRE,
  };
}

/** Most tokens a name is cut into, and the letters of one token of a long name. */
const TOKENS = { most: 7, long: 8, letters: 4 };

/** A name as tokens, the way a tokenizer cuts it: letters when short, else pieces of words. */
export function tokensOf(name: string): string[] {
  const letters = graphemes(name.replace(/\s+/g, ""));
  if (letters.length <= TOKENS.long) return letters;
  return name
    .split(/\s+/)
    .flatMap((word) => {
      const all = graphemes(word);
      const pieces = Math.ceil(all.length / TOKENS.letters);
      const size = Math.ceil(all.length / pieces);
      return Array.from({ length: pieces }, (_, i) =>
        all.slice(i * size, (i + 1) * size).join(""),
      );
    })
    .slice(0, TOKENS.most);
}

/** `from`, `to` and weight of seven tokens' arcs. */
const ARCS: [number, number, number][] = [
  [0, 5, 9],
  [1, 4, 16],
  [2, 0, 6],
  [3, 1, 7],
  [4, 6, 12],
  [5, 3, 6],
  [6, 0, 7],
];
const WEIGHTS = ARCS.map((arc) => arc[2]);

/** What the tokens of `attention` spell: the name's, then the suffix. It needs two or more. */
export function attentionTokens(brand: Brand): string[] {
  const [name, suffix] = wordParts(brand);
  const words = tokensOf(name);
  if (suffix !== "") words.push(suffix);
  return words;
}

/** The name as tokens that attend to each other. */
export function attentionArt(ink: SplashInk): SplashArt {
  const { brand } = ink;
  const [, suffix] = wordParts(brand);
  const tokens = attentionTokens(brand);
  // Never blank tokens: a splash that would spell nothing is refused.
  if (tokens.length < 2)
    throw new VisError(
      `attention spells the brand's name: set \`name\` to two characters or more, got ${describeValue(brand.name)}`,
    );
  const n = tokens.length;
  const pitch = Math.min(66, Math.floor(462 / n));
  const box = pitch - 8;
  const y = 262;
  const centre = (i: number): number => MID + (i - (n - 1) / 2) * pitch;
  const arcs =
    n === 7
      ? ARCS
      : range(n).map((i): [number, number, number] => [
          i,
          (i + 1 + ((i * 3) % (n - 1))) % n,
          cycle(WEIGHTS, i),
        ]);
  const layers = arcs.map(([from, to, weight], i): SplashLayer => {
    const a = centre(from);
    const b = centre(to);
    const r = Math.abs(b - a) / 2;
    const stroke = i === n - 1 ? ink.accent : ink.signal[i % 4];
    return {
      box: "front",
      body: el("path", {
        d: `M${a} ${y - 8}A${r} ${fmt(r * 1.12)} 0 0 ${b > a ? 1 : 0} ${b} ${y - 8}`,
        stroke,
        "stroke-width": weight,
      }),
      animation: `s-fire 1.7s ease-in-out ${fmt(i * 0.2)}s infinite`,
    };
  });
  const { display } = brand;
  const letters = tokens.map((t, i) => {
    const last = suffix !== "" && i === n - 1;
    const wanted = last ? 30 : 46;
    const fits = (0.9 * box) / widthOf(display, t, 1);
    const size = Math.min((wanted * 0.548) / display.cap, fits);
    return (
      el("path", {
        d: `M${centre(i) - box / 2} ${y}h${box}v${box}h-${box}z`,
        fill: last ? ink.accent : ink.fg,
      }) +
      el(
        "text",
        {
          x: centre(i),
          // The preset's face sits where it was drawn; any other is centred by its capitals.
          y:
            brand.splashArt === undefined
              ? y + box / 2 + (display.cap * size) / 2
              : y + (last ? 40 : 46),
          "font-family": ink.font,
          "font-size": size,
          "font-weight":
            display.weight === 400 ? undefined : String(display.weight),
          "text-anchor": "middle",
          fill: last ? ink.fg : ink.bg,
        },
        text(t),
      )
    );
  });
  return {
    layers: [...layers, { box: "front", body: letters.join("") }],
    keyframes: FIRE,
  };
}
