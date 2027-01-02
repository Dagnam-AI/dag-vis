/** A mixture of experts: a router sends each token to a few of them, until an expert is full. */
import { drawn, during, run, show, trace } from "./motion.js";
import {
  item,
  matrix,
  part,
  pick,
  remarks,
  rng,
  seq,
  sum,
  weights,
  type Matrix,
} from "./numbers.js";
import { bend, through, type Box, type Part, type Pen } from "./parts.js";
import type { Draw, Scene } from "./scene.js";
import { stepsOf } from "./signal.js";

const TOKENS = 3;
const MOST = 64;

interface Routes {
  /** For each token, the experts it is sent to, the likeliest first. */
  picks: number[][];
  /** For each token, the experts that had no room for it. */
  full: Set<number>[];
  /** For each expert, the tokens it takes. */
  load: number[][];
  /** How many tokens an expert has room for; 0 is no limit. */
  room: number;
}

/** Three tokens over `n` experts, `some` for each. */
function routesOf({ set, inputs }: Scene, n: number, some: number): Routes {
  const noisy =
    set.choice("routing_type", "top_k_softmax", "noisy_top_k") ===
    "noisy_top_k";
  const capacity = set.number("capacity_factor", 0, 0, 1e6);
  const room =
    capacity > 0 ? Math.max(1, Math.ceil((capacity * TOKENS * some) / n)) : 0;
  const random = rng(noisy ? 41 : 7);
  const linked = inputs[0]?.dims.length === 2 && inputs[0].maps.length > 0;
  const tokens = stepsOf(inputs[0], TOKENS, 16, () => []);
  const mix = weights(n, 16, 43);
  const load: number[][] = seq(n, () => []);
  const full = seq(TOKENS, () => new Set<number>());
  // Without an input the tokens go to neighbours, so that the wires stay apart.
  const score = (t: number, i: number): number =>
    linked
      ? -sum(pick(mix, i).map((w, j) => w * item(tokens[t % tokens.length], j)))
      : (i - t * Math.max(1, Math.floor(n / 3)) + n * 3) % n;
  const picks = seq(TOKENS, (t) =>
    seq(n, (i): [number, number] => [score(t, i) + random() * 0.4, i])
      .sort((p, q) => p[0] - q[0])
      .slice(0, some)
      .map(([, i]) => i),
  );
  picks.forEach((chosen, t) => {
    for (const i of chosen) {
      const taken = pick(load, i);
      if (room === 0 || taken.length < room) taken.push(t);
      else pick(full, t).add(i);
    }
  });
  return { picks, full, load, room };
}

/** The small network inside an expert: three layers, smaller the more experts there are. */
function network(
  pen: Pen,
  { x, y, w, h }: Box,
  n: number,
  colour: string,
  into: Part,
): void {
  const [counts, ys, r, most] =
    n <= 8
      ? [[2, 4, 2], [18, 29, 40], 1.9, 11]
      : n <= 16
        ? [[2, 3, 2], [4.5, h / 2, h - 4.5], 1.4, 7]
        : [[1, 2, 1], [1.8, h / 2, h - 1.8], 0.9, 5];
  const step = Math.min(most, (w - 2 * r - 4) / (Math.max(...counts) - 1));
  const rows = counts.map((count, l) =>
    seq(count, (j): [number, number] => [
      x + w / 2 + (j - (count - 1) / 2) * step,
      y + pick(ys, l),
    ]),
  );
  const ways = rows
    .slice(1)
    .flatMap((row, l) =>
      pick(rows, l).flatMap((from) => row.map((to) => through([from, to]))),
    );
  pen.path(ways.join(""), colour, 0.6, { opacity: 0.55 }, into);
  for (const [cx, cy] of rows.flat()) pen.circle(cx, cy, r, colour, into);
}

/** Points along a wire drawn by `bend`. */
const along = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): [number, number][] =>
  seq(13, (i) => {
    const t = i / 12;
    const s = t * t * (3 - 2 * t);
    // The bend is a cubic curve with both handles at half the height.
    const y = 1.5 * t * (1 - t) ** 2 + 1.5 * t * t * (1 - t) + t ** 3;
    return [x1 + (x2 - x1) * s, y1 + (y2 - y1) * y];
  });

export const experts: Draw = (scene) => {
  const { pen, ink, set } = scene;
  const total = set.whole("num_experts", 4);
  const n = Math.min(total, MOST);
  const asked = Math.min(set.whole("top_k", 2), total);
  const some = Math.min(asked, n);
  const noisy =
    set.choice("routing_type", "top_k_softmax", "noisy_top_k") ===
    "noisy_top_k";
  const columns = n <= 8 ? n : n <= 16 ? 8 : 16;
  const rows = Math.ceil(n / columns);
  const gap = n <= 8 ? 8 : 3;
  const w = Math.min(70, (248 - gap * (columns - 1)) / columns);
  const h = (46 - gap * (rows - 1)) / rows;
  const left = (256 - columns * w - gap * (columns - 1)) / 2;
  const boxes = seq(n, (i): Box => ({
    x: left + (i % columns) * (w + gap),
    y: 54 + Math.floor(i / columns) * (h + gap),
    w,
    h,
  }));
  const { picks, full, load, room } = routesOf(scene, n, some);
  type Ends = [number, number, number, number];
  const into = ({ x, y }: Box): Ends => {
    const middle = x + w / 2;
    const port = Math.min(164, Math.max(92, 128 + (middle - 128) * 0.35));
    return [port, 28, middle, y];
  };
  const away = ({ x, y }: Box): Ends => [x + w / 2, y + h, 128, 125];

  // Wires lie under the experts, so that one to a lower row passes behind.
  const wires = pen.group();
  const noise = rng(3);
  if (n <= 16)
    for (const box of boxes) {
      const faint = pen.path(
        bend(...into(box)),
        ink.line,
        1,
        { opacity: 0.22 },
        wires,
      );
      pen.path(bend(...away(box)), ink.line, 1, { opacity: 0.22 }, wires);
      if (noisy)
        run(
          pen,
          faint,
          seq(13, (j) => ({
            at: j / 12,
            opacity: j === 11 ? 0.22 : 0.12 + noise() * 0.5,
          })),
        );
    }
  boxes.forEach((box, i) => {
    pen.rect(box, ink.ground);
    pen.rect(box, ink.off, { stroke: ink.faint(0.5), "stroke-width": 0.8 });
    const label = (fill: string, group: Part): void => {
      if (n <= 8)
        pen.text(
          box.x + w / 2,
          box.y + 11,
          String(i + 1),
          { size: 8, fill, mono: true },
          group,
        );
      network(pen, box, n, fill, group);
    };
    label(ink.quiet, pen.group());
    const lit = pen.group();
    pen.rect(box, ink.colour, { opacity: 0.92 }, lit);
    label(ink.ground, lit);
    run(pen, lit, [
      { at: 0, opacity: 0 },
      ...picks.flatMap((_, t) => {
        const [a, on] = [t / TOKENS, pick(load, i).includes(t) ? 1 : 0];
        return [
          { at: a + 0.11, opacity: 0 },
          { at: a + 0.15, opacity: on },
          { at: a + 0.27, opacity: on },
          { at: a + 0.32, opacity: 0 },
        ];
      }),
    ]);
  });
  // The room of each expert: the line under it fills with every token it takes.
  if (room > 0)
    boxes.forEach((box, i) => {
      const thick = n <= 16 ? 2.5 : 1.5;
      pick(load, i).forEach((t, j) => {
        const bar = {
          x: box.x + (j * w) / room,
          y: box.y + h - thick,
          w: Math.max(0.8, w / room - 0.6),
          h: thick,
        };
        show(pen, pen.rect(bar, ink.colour), t / TOKENS + 0.14, 0.02);
      });
    });
  pen.rect({ x: 80, y: 10, w: 96, h: 18 }, ink.ground, {
    stroke: ink.colour,
    "stroke-width": 1.5,
  });
  pen.text(128, 23, "router", { size: 10 });

  const crowd = some > 4;
  const soft = crowd ? (n > 16 ? 0.3 : 0.7) : 1;
  picks.forEach((chosen, t) => {
    const a = t / TOKENS;
    trace(
      pen,
      [
        [128, 1],
        [128, 10],
      ],
      a + 0.02,
      a + 0.07,
      { fill: ink.colour, r: 3 },
    );
    chosen.forEach((i, rank) => {
      const box = pick(boxes, i);
      const width = crowd ? 0.75 : 2.2 - rank * 0.5;
      const wire = (ends: Ends, colour: string, opacity: number): Part =>
        pen.path(
          bend(...ends),
          colour,
          width,
          { opacity, "stroke-linecap": "round" },
          wires,
        );
      if (pick(full, t).has(i)) {
        // Turned away: this expert does not see the token.
        drawn(pen, wire(into(box), ink.line, 0.7), a + 0.07, a + 0.27);
        during(pen, pen.text(box.x + w / 2, box.y - 2, "×"), a + 0.12, a + 0.3);
        return;
      }
      drawn(pen, wire(into(box), ink.colour, soft), a + 0.07, a + 0.27);
      drawn(pen, wire(away(box), ink.colour, soft), a + 0.2, a + 0.3);
      if (crowd) return;
      const dot = { fill: ink.colour, r: 3 };
      trace(pen, along(...into(box)), a + 0.07, a + 0.13, dot);
      trace(pen, along(...away(box)), a + 0.2, a + 0.27, dot);
    });
  });
  pen.circle(128, 125, 3, ink.colour);

  const turned = sum(full.map((none) => none.size));
  const answers = weights(n, 16, 47);
  const maps: Matrix[] = [
    matrix(TOKENS, 16, (t, j) =>
      sum(
        pick(picks, t)
          .filter((i) => !pick(full, t).has(i))
          .map((i) => item(answers[i], j)),
      ),
    ),
  ];
  return {
    note: remarks(
      turned > 0
        ? `${turned} of ${TOKENS * some} picks meet a full expert`
        : noisy
          ? "noise on the scores, only in training"
          : asked === total
            ? total === 1
              ? "one expert answers each token"
              : `all ${total} experts answer each token`
            : `${total} experts, ${asked} answer${asked === 1 ? "s" : ""} each token`,
      part(n, total, "drawn"),
    ),
    maps,
    ms: 7500,
  };
};
