/** Dense layers, feed-forward blocks and LoRA. The weights are examples, always the same. */
import { curveOf } from "./curves.js";
import { during, fly, run, shown } from "./motion.js";
import {
  apply,
  clamp,
  full,
  item,
  matrix,
  part,
  pick,
  remarks,
  rng,
  seq,
  softmax,
  unit,
  unitRow,
  weightRow,
  weights,
  type Matrix,
} from "./numbers.js";
import { boxesOf, type Box } from "./parts.js";
import { FLAT } from "./sample.js";
import type { Draw } from "./scene.js";
import { numbersOf, stepsOf } from "./signal.js";
import { outlines } from "./sweep.js";

/** One column for each unit, as bright as its answer. */
export const dense: Draw = ({ pen, ink, set, inputs, given }) => {
  const [input] = inputs;
  const units = set.whole("units", 128);
  const n = Math.min(units, 10);
  const name = set.choice(
    "activation",
    "relu",
    "sigmoid",
    "tanh",
    "softmax",
    "linear",
  );
  const perStep = pick(given, 0).length === 2;
  const rows: Matrix = perStep
    ? stepsOf(input, 8, 16, () => weights(8, 16, 12))
    : [numbersOf(input, FLAT)];
  const random = rng(11);
  const columns = pick(rows, 0).length;
  const mix = matrix(n, columns, () => random() - 0.47);
  const bias = set.flag("useBias", true) ? 0.1 : 0;
  const answers = rows.map((row) => {
    const sums = apply(mix, row).map((v) => v + bias);
    return name === "softmax" ? softmax(sums) : sums.map(curveOf(name));
  });

  const left = 128 - n * 12.8;
  const bars = seq(n, (i): Box => ({
    x: left + i * 25.6 + 1,
    y: 34,
    w: 22,
    h: 60,
  }));
  pen.places(bars);
  const feeds = Math.min(columns, 8);
  const feedX = (j: number): number => 128 + (j - (feeds - 1) / 2) * 30;
  seq(feeds, (j) =>
    pen.rect({ x: feedX(j) - 5, y: 4, w: 10, h: 10 }, ink.colour),
  );
  unitRow(pick(answers, 0)).forEach((v, i) => {
    const [bar, a] = [pick(bars, i), 0.05 + (i * 0.78) / n];
    const lines = pen.path(
      seq(feeds, (j) => `M${feedX(j)} 15L${bar.x + 11} 33`).join(""),
      ink.text,
      0.9,
    );
    during(pen, lines, a, a + 0.078, 0.6);
    run(
      pen,
      pen.rect(bar, ink.value(v)),
      [
        { at: a, sy: 0, ease: "smooth" },
        { at: a + 0.078 },
        { at: 0.93 },
        { at: 0.99, sy: 0 },
      ],
      [bar.x, 94],
    );
  });
  return {
    note: remarks(
      part(n, units, "units"),
      perStep ? "the same for each step" : "",
    ),
    maps: [answers],
  };
};

/** Eight numbers, widened by as much as the settings say, and back to eight. */
export const feedForward: Draw = ({ pen, ink, set }) => {
  const [width, inner] = [set.whole("dModel", 256), set.whole("dFf", 1024)];
  const times = clamp(Math.round((8 * inner) / width), 1, 32);
  const act = curveOf(
    { relu: "relu", geglu: "gelu", swiglu: "swish" }[
      set.choice("activation", "swiglu", "relu", "geglu")
    ],
  );
  const narrow = weightRow(8, 21);
  const wide = apply(weights(times, 8, 22), narrow).map(act);
  const back = apply(weights(8, times, 23), wide);
  const room = Math.min(4, 128 / times);
  const top = 64 - (times * room) / 2;
  const foot = 128 - top;
  pen.add("path", {
    d: `M58 48L100 ${top}V${foot}L58 80ZM198 48L156 ${top}V${foot}L198 80Z`,
    fill: ink.over(0.22),
  });
  const column = (x: number, w: number, y: number, h: number, n: number) =>
    seq(n, (j): Box => ({ x, y: y + j * h, w, h: h - 0.8 }));
  const [from, middle, to] = [
    column(0, 58, 48, 4, 8),
    column(100, 56, top, room, times),
    column(198, 58, 48, 4, 8),
  ] as const;
  const shade = (v: number): string => ink.shade(Math.max(0.04, v));
  pen.places([...from, ...middle, ...to]);
  unitRow(narrow).forEach((v, i) => {
    const box = pick(from, i);
    const a = 0.03 + i * 0.008;
    fly(pen, pen.rect(box, shade(v)), { ...box, x: -14 }, a, a + 0.11);
  });
  unitRow(wide).forEach((v, i) => {
    const a = 0.24 + ((i * 8) % times) * 0.004;
    const source = pick(from, Math.floor((i * 8) / times));
    fly(pen, pen.rect(pick(middle, i), shade(v)), source, a, a + 0.18, 0.22);
  });
  unitRow(back).forEach((v, i) => {
    const a = 0.54 + i * 0.015;
    const source = pick(middle, Math.floor((i * times) / 8));
    fly(pen, pen.rect(pick(to, i), shade(v)), source, a, a + 0.18);
  });
  return {
    note: `${full(width)} wide, ${full(inner)} inside`,
    maps: [[back]],
  };
};

/** A tall and a wide strip, and the full table they make. */
export const lora: Draw = ({ pen, ink, set }) => {
  const [rank, alpha] = [set.whole("rank", 8), set.number("alpha", 16, 0, 1e6)];
  const r = Math.min(rank, 4);
  const n = 14 - r;
  const size = 8.4;
  const [tall, wide] = [weights(n, r, 41), weights(r, n, 42)];
  const table = unit(
    matrix(n, n, (i, j) =>
      seq(r, (k) => item(tall[i], k) * item(wide[k], j)).reduce(
        (a, b) => a + b,
        0,
      ),
    ),
  );
  // The table is scaled by alpha over rank: twice is as drawn.
  const strength = clamp(Math.sqrt(alpha / rank / 2), 0.2, 1.5);
  const [x, y] = [76, r * size + 9.2];
  pen.cells(unit(tall), { x: x - r * size - 9.2, y, w: size });
  pen.cells(unit(wide), { x, y: 1, w: size });
  const grid = { x, y, w: size };
  pen.places(boxesOf(table, grid));
  const whole = pen.group();
  const rows = seq(n, (i) => shown(pen, 0.08 + (i * 0.62) / n, 0.04, whole));
  pen.cells(
    table.map((row) => row.map((v) => Math.min(1, v * strength))),
    grid,
    (i) => pick(rows, i),
  );
  run(pen, whole, [
    { at: 0.74 },
    { at: 0.82, bright: ink.glow(1.6) },
    { at: 0.9, bright: 1 },
  ]);
  const steps = seq(n, (i): [number, number] => [0, i * size]);
  outlines(
    pen,
    [
      { x: x - r * size - 9.8, y: y - 0.6, w: r * size + 0.6, h: size + 0.2 },
      { x: x - 0.6, y: y - 0.6, w: n * size + 0.8, h: size + 0.2 },
    ],
    steps,
    0.08,
    0.7,
  );
  const letter = (lx: number, ly: number, words: string): void => {
    pen.text(lx, ly, words, { size: 16, weight: 600, fill: ink.quiet });
  };
  letter(x - r * size - 26, y + 56, "A");
  letter(x + n * size + 15, 15, "B");
  letter(x + n * size + 23, y + 56, "A·B");
  return {
    note: remarks(
      part(r, rank, "ranks"),
      `added at ${Number((alpha / rank).toFixed(2))} times`,
    ),
  };
};
