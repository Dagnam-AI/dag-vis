/** Activations: a curve, or one half of the numbers that opens the other. */
import { curveOf } from "./curves.js";
import { END, run, show, trace } from "./motion.js";
import {
  gelu,
  item,
  pick,
  remarks,
  seq,
  sigmoid,
  softmax,
  thinned,
  unitRow,
  weightRow,
} from "./numbers.js";
import { n2, through, type Box } from "./parts.js";
import { MAPS } from "./sample.js";
import type { Draw, Scene } from "./scene.js";
import { numbersOf, type Input } from "./signal.js";

const WORDS = {
  relu: "below 0 becomes 0",
  gelu: "a soft ReLU",
  sigmoid: "between 0 and 1",
  tanh: "between -1 and 1",
  leaky_relu: "below 0 is kept small",
  clipped_relu: "between 0 and the limit",
  elu: "below 0 bends to a floor",
  swish: "a soft ReLU with a dip",
} as const;

/** What the function makes of the numbers that came in. */
const applied = ({ inputs }: Scene, f: (v: number) => number): number[][][] =>
  (inputs[0]?.maps ?? MAPS).map((map) => map.map((row) => row.map(f)));

/** Where on the curve, of 61 places, up to nine of the values that came in end; the largest at its edge. */
function ends(input: Input | undefined): number[] {
  const all = input?.maps.flat(2) ?? [];
  const most = Math.max(0, ...all.map(Math.abs));
  return most === 0
    ? [6, 12, 18, 24, 36, 42, 48, 54, 60]
    : pick(thinned([all], 1, 9), 0).map(
        (v) => Math.round((v / most) * 30) + 30,
      );
}

/** The function from -6 to 6, and numbers that run along it. */
export const activation: Draw = (scene) => {
  const { pen, ink, set } = scene;
  const name = set.choice(
    "function",
    "relu",
    "gelu",
    "sigmoid",
    "tanh",
    "softmax",
    "leaky_relu",
    "clipped_relu",
    "elu",
    "swish",
  );
  if (name === "softmax") return chances(scene);
  const clip = set.number("clipValue", 6, 0.01, 1e6);
  const alpha = set.number("alpha", 0.3, 0, 100);
  const f = curveOf(name, alpha, clip);
  const values = seq(61, (i) => f(i / 5 - 6));
  const [low, high] = [Math.min(-0.2, ...values), Math.max(...values)];
  const x = (v: number): number => 128 + v * 20;
  const y = (v: number): number => 112 - ((v - low) / (high - low)) * 98;
  pen.path(`M8 ${n2(y(0))}H248M128 8V120`, ink.faint(0.19), 1);
  const line = values.map((v, i): [number, number] => [x(i / 5 - 6), y(v)]);
  pen.path(through(line), ink.colour, 4, { "stroke-linejoin": "round" });
  pen.frame(
    { x: 123, y: y(f(0)) - 5, w: 10, h: 10 },
    ink.colour,
    3,
  ).attrs.fill = ink.ground;
  ends(scene.inputs[0]).forEach((to, i) => {
    const a = 0.04 + i * 0.05;
    trace(pen, line.slice(0, to + 1), a, a + 0.3, {
      fill: to > 30 ? ink.colour : ink.quiet,
      r: 4.5,
      until: 0.92,
    });
  });
  const limit = name === "clipped_relu" ? `limit ${clip}` : "";
  const slope = name === "leaky_relu" || name === "elu" ? `alpha ${alpha}` : "";
  return {
    note: remarks(WORDS[name], limit, slope),
    maps: applied(scene, f),
  };
};

/** Softmax: the numbers, and the shares of 1 they become. */
function chances({ pen, ink, inputs }: Scene): ReturnType<Draw> {
  const scores = numbersOf(
    inputs[0],
    [0.4, 1.9, -0.6, 2.8, 0.9, -1.2, 1.3, 0.1],
  ).slice(0, 10);
  const share = softmax(scores);
  const n = scores.length;
  const each = Math.min(25.6, 112 / n);
  const before = unitRow(scores);
  const most = Math.max(...share);
  const bars = (left: number, values: readonly number[]): Box[] =>
    values.map((v, i) => ({
      x: left + i * each,
      y: 116 - Math.max(1.5, v * 104),
      w: each - 2,
      h: Math.max(1.5, v * 104),
    }));
  bars(2, before).forEach((bar) => pen.rect(bar, ink.over(0.4)));
  pen.arrow(118, 64, 18);
  bars(
    144,
    share.map((v) => v / most),
  ).forEach((bar, i) => {
    run(
      pen,
      pen.rect(bar, item(share, i) === most ? ink.colour : ink.over(0.7)),
      [
        { at: 0.1, sy: 0, ease: "smooth" },
        { at: 0.45 + i * 0.02 },
        { at: END },
        { at: 0.99, sy: 0 },
      ],
      [bar.x, 116],
    );
  });
  pen.path("M0 117H112M142 117H256", ink.faint(0.31), 1);
  return { note: "shares that add up to 1", maps: [[share]] };
}

/** A gated linear unit: one half of the numbers opens the other. */
export const gated: Draw = ({ pen, ink, set, inputs }) => {
  const variant = set.choice("variant", "swiglu", "geglu");
  const values = numbersOf(inputs[0], weightRow(16, 101)).slice(0, 16);
  const n = values.length;
  const raw = weightRow(n, 102);
  const gate = raw.map((v) =>
    variant === "geglu" ? gelu(1.8 * v) : 1.8 * v * sigmoid(1.8 * v),
  );
  const out = values.map((v, i) => v * item(gate, i));
  const each = 228.8 / n;
  const sign = ink.of("utility");
  const rows = [unitRow(values), unitRow(gate), unitRow(out)];
  const boxes = rows.map((row, r) =>
    row.map((_, j): Box => ({
      x: 28 + j * each,
      y: 6 + r * 44,
      w: each - 1.2,
      h: 28,
    })),
  );
  pen.places([...pick(boxes, 0), ...pick(boxes, 2)]);
  const cell = (r: number, j: number, fill: string) =>
    pen.rect(pick(pick(boxes, r), j), fill);
  seq(n, (j) => {
    show(pen, cell(0, j, ink.value(item(rows[0], j) * 0.9)), 0.03 + j * 0.01);
  });
  seq(n, (j) => {
    const open = item(rows[1], j);
    const bar = cell(1, j, sign);
    const opacity = 0.15 + 0.85 * open;
    bar.attrs.opacity = n2(opacity);
    run(pen, bar, [
      { at: 0.24, opacity: 0 },
      { at: 0.3, opacity, ease: "smooth" },
      { at: 0.44, opacity: opacity * 0.72, y: -44 },
      { at: 0.54, opacity: opacity * 0.72, y: -44, ease: "smooth" },
      { at: 0.66, opacity },
      { at: END, opacity },
      { at: 0.99, opacity: 0 },
    ]);
    show(pen, cell(2, j, ink.value(item(rows[2], j) * 0.9)), 0.66 + j * 0.012);
  });
  pen.sign(11, 71, "×");
  pen.sign(11, 115, "=");
  return {
    note:
      variant === "geglu"
        ? "the gate goes through GELU"
        : "the gate goes through Swish",
    maps: [[out]],
  };
};
