import { fmt } from "../core/format.js";
import { createRng } from "../core/rng.js";
import { el } from "../core/svg.js";
import { cycle } from "./cover-palettes.js";
import { MARK_PATH, footer, markAt, wordmark } from "./splash-parts.js";
import { BACK, FRONT } from "./splash-types.js";
import type { SplashArt, SplashInk, SplashLayer } from "./splash-types.js";

const MID = FRONT.width / 2;
/** A short dip that travels: with a stagger only a layer or two is ever faint, so the picture stays whole. */
const FIRE = "@keyframes s-fire{0%,40%,to{opacity:1}20%{opacity:.12}}";
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Packets of colour run through the mark: three strands in, one node, three strands out. */
export function signalArt(ink: SplashInk): SplashArt {
  const width = 380;
  const at = { x: MID - width / 2, y: 40 };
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
  const mark = el("path", {
    d: MARK_PATH,
    transform: markAt(at.x, at.y, width),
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
      footer(ink),
    ],
    keyframes: `@keyframes s-run{to{transform:translateX(${fmt((width / FRONT.width) * 100)}%)}}`,
  };
}

/** A model as its layers: wide, narrow, wide again, an outline that is also the mark's. */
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
    layers: [...planes, footer(ink)],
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
      {
        box: "front",
        body:
          el("path", { d: "M54 156h372v88H54z", fill: ink.fg }) +
          wordmark(ink, { x: MID, y: 214, size: 40, fill: ink.bg }),
      },
    ],
    keyframes: FIRE,
  };
}

/** The mark as a poster: every strand a bundle of colour that runs off the screen. */
export function bandsArt(ink: SplashInk): SplashArt {
  const down =
    "M-60 270C170 270 300 300 420 410L580 590C700 700 830 730 1060 730";
  const up =
    "M-60 730C170 730 300 700 420 590L580 410C700 300 830 270 1060 270";
  const d = `${down}${up}M-60 500H1060`;
  const widths = [212, 164, 116, 68];
  const bands = widths.map((w, i): SplashLayer => ({
    box: "back",
    body: el("path", { d, stroke: ink.signal[i], "stroke-width": w }),
    animation: `s-swell 1.6s cubic-bezier(.45,0,.55,1) ${fmt((3 - i) * 0.1)}s infinite`,
  }));
  return {
    layers: [
      ...bands,
      {
        box: "back",
        body: el("path", { d, stroke: ink.fg, "stroke-width": 22 }),
      },
      {
        box: "front",
        body:
          el("path", { d: "M54 156h372v88H54z", fill: ink.fg }) +
          wordmark(ink, { x: MID, y: 214, size: 40, fill: ink.bg }),
      },
    ],
    keyframes:
      "@keyframes s-swell{0%,70%,to{transform:none}35%{transform:scale(1.05)}}",
  };
}

/** The mark read off a feature map: cells light up from left to right. */
export function activationsArt(ink: SplashInk): SplashArt {
  // The left half and the top half of the mark; the rest is its mirror.
  const quarter = [
    "1111100000",
    "1111111000",
    "0001111100",
    "0000011110",
    "0000000111",
    "1111111111",
  ];
  const rng = createRng(11);
  const pitch = 24;
  const cell = 20;
  const phases = 6;
  const left = MID - (19 * pitch - 4) / 2;
  const off: string[] = [];
  const on = range(phases).map(() => ["", "", "", "", ""]);
  for (const row of range(11))
    for (const col of range(19)) {
      const line = cycle(quarter, Math.min(row, 10 - row));
      const d = `M${left + col * pitch} ${40 + row * pitch}h${cell}v${cell}h-${cell}z`;
      if (line[Math.min(col, 18 - col)] !== "1") {
        off.push(d);
        continue;
      }
      const phase = cycle(on, Math.floor((col / 19) * phases));
      // Colour by place, as activity moves through the map, with the odd neighbour or ink cell.
      const hue = Math.floor((col / 19) * 4);
      const roll = rng.next();
      const k = roll < 0.2 ? 4 : roll < 0.4 ? (hue + 1) % 4 : hue;
      phase[k] = `${cycle(phase, k)}${d}`;
    }
  const fills = [...ink.signal, ink.fg];
  return {
    layers: [
      { box: "front", body: el("path", { d: off.join(""), fill: ink.line }) },
      ...on.map((paths, i): SplashLayer => ({
        box: "front",
        body: paths.map((d, k) => el("path", { d, fill: fills[k] })).join(""),
        animation: `s-fire 1.5s ease-in-out ${fmt(i * 0.18)}s infinite`,
      })),
      footer(ink),
    ],
    keyframes: FIRE,
  };
}

/** The name as tokens that attend to each other. */
export function attentionArt(ink: SplashInk): SplashArt {
  const tokens = ["D", "A", "G", "N", "A", "M", ".AI"];
  const pitch = 66;
  const box = 58;
  const y = 262;
  const centre = (i: number): number => MID + (i - 3) * pitch;
  // from, to, weight
  const links: [number, number, number][] = [
    [0, 5, 9],
    [1, 4, 16],
    [2, 0, 6],
    [3, 1, 7],
    [4, 6, 12],
    [5, 3, 6],
    [6, 0, 7],
  ];
  const layers = links.map(([from, to, weight], i): SplashLayer => {
    const a = centre(from);
    const b = centre(to);
    const r = Math.abs(b - a) / 2;
    const stroke = i === 6 ? ink.accent : ink.signal[i % 4];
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
  const letters = tokens.map((t, i) => {
    const last = i === 6;
    return (
      el("path", {
        d: `M${centre(i) - box / 2} ${y}h${box}v${box}h-${box}z`,
        fill: last ? ink.accent : ink.fg,
      }) +
      el(
        "text",
        {
          x: centre(i),
          y: y + (last ? 40 : 46),
          "font-family": ink.font,
          "font-size": last ? 30 : 46,
          "text-anchor": "middle",
          fill: last ? ink.fg : ink.bg,
        },
        t,
      )
    );
  });
  return {
    layers: [...layers, { box: "front", body: letters.join("") }],
    keyframes: FIRE,
  };
}
