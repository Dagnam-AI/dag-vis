/** Moving numbers about: flatten, reshape, permute, merge, take one out, quantize. */
import { END, during, fly, run } from "./motion.js";
import {
  cell,
  clamp,
  columnsOf,
  full,
  item,
  matrix,
  normal,
  part,
  pick,
  remarks,
  rng,
  seq,
  short,
  thinned,
  transpose,
  unit,
  unitRow,
  type Matrix,
} from "./numbers.js";
import {
  boxesOf,
  n2,
  through,
  type Box,
  type Grid,
  type Pen,
} from "./parts.js";
import { DIGITS, FLAT, POOLED } from "./sample.js";
import type { Draw } from "./scene.js";
import { mergeOf, orderOf } from "./shape-change.js";
import { numbersOf, type Input } from "./signal.js";

/** All values in one row: they leave their grid and are laid end to end. */
export const flatten: Draw = ({ pen, ink, set, inputs, given }) => {
  const dims = pick(given, 0);
  const start = Math.min(set.whole("startDim", 0, 0), dims.length - 1);
  const values = unitRow(numbersOf(inputs[0], FLAT));
  const n = values.length;
  // The dimensions before the first stay: that many rows are made.
  const lines = Math.min(
    4,
    dims.slice(0, start).reduce<number>((a, d) => a * (d ?? 4), 1),
  );
  const columns = Math.min(20, n);
  const rows = Math.ceil(n / columns);
  const each = Math.ceil(n / lines);
  const u = Math.min(200 / columns, 12);
  const high = Math.min(74 / rows, 12);
  const left = 128 - (columns * u) / 2;
  const grid = (i: number): Box => ({
    x: left + (i % columns) * u,
    y: 50 + Math.floor(i / columns) * high,
    w: u - 1,
    h: high - 0.8,
  });
  const empty = pen.places(seq(n, grid));
  during(pen, empty, 0.02, 0.76);
  const wide = 256 / each;
  const tall = lines === 1 ? 56 : 104 / lines - 4;
  const top = 64 - (lines * (tall + 4) - 4) / 2;
  values.forEach((v, i) => {
    const line = Math.floor(i / each);
    const at: Box = {
      x: (i % each) * wide,
      y: top + line * (tall + 4),
      w: wide + (wide < 2 ? 0 : -0.6),
      h: tall,
    };
    const from = grid(i);
    // Above the grid first, in the place it has in the row.
    const mid: Box = { ...at, y: 8 + line * (28 / lines), h: 28 / lines - 1 };
    const look = (box: Box) => ({
      x: box.x - at.x,
      y: box.y - at.y,
      sx: box.w / at.w,
      sy: box.h / at.h,
    });
    const a = 0.08 + Math.floor(i / columns) * (0.62 / rows);
    run(
      pen,
      pen.rect(at, v > 0.004 ? ink.shade(v) : ink.faint(0.05)),
      [
        { at: 0.01, ...look(from), opacity: 0 },
        { at: 0.04, ...look(from), opacity: 1 },
        { at: a, ...look(from), opacity: 1, ease: "smooth" },
        { at: a + 0.055, ...look(mid), opacity: 1 },
        { at: 0.76, ...look(mid), opacity: 1, ease: "smooth" },
        { at: 0.85, opacity: 1 },
        { at: END, opacity: 1 },
        { at: 0.99, opacity: 0 },
      ],
      [at.x, at.y],
    );
  });
  const total = dims.reduce<number | null>(
    (a, d) => (a === null || d === null ? null : a * d),
    1,
  );
  return {
    note: remarks(
      total === null ? "" : part(n, total, "values"),
      lines > 1 ? "the first dimensions stay" : "",
    ),
    maps: [matrix(lines, each, (r, c) => item(values, r * each + c))],
    ms: 7000,
  };
};

/** Two grids with an arrow between them; each cell of the second comes from one of the first. */
function moved(
  pen: Pen,
  before: Matrix,
  after: Matrix,
  from: (row: number, column: number) => number,
): void {
  const place = (m: Matrix, x: number): Required<Grid> => {
    const w = Math.min(18, 126 / m.length, 112 / columnsOf(m));
    return {
      x: x + 56 - (columnsOf(m) * w) / 2,
      y: 64 - (m.length * w) / 2,
      w,
      h: w,
      gap: 1.4,
    };
  };
  const [left, right] = [place(before, 0), place(after, 144)];
  pen.cells(before, left);
  pen.arrow(118, 64, 20);
  pen.places(boxesOf(after, right));
  const sources = boxesOf(before, left);
  const columns = columnsOf(after);
  const count = after.length * columns;
  boxesOf(after, right).forEach((box, i) => {
    const [r, c] = [Math.floor(i / columns), i % columns];
    const a = 0.12 + (i * 0.43) / count;
    const v = cell(after, r, c);
    if (v > 0.004)
      fly(
        pen,
        pen.rect(box, pen.ink.value(v)),
        pick(sources, from(r, c)),
        a,
        a + 0.2,
      );
  });
}

/** The ways 24 numbers fill a grid. */
const GRIDS = [2, 3, 4, 6, 8, 12];

/** The same 24 numbers in the proportions of what comes in and what goes out. */
export const reshape: Draw = ({ pen, given, dims }) => {
  const counted = (shape: readonly (number | null)[]): Matrix => {
    const columns = shape.at(-1) ?? 1;
    const rows = shape.slice(0, -1).reduce<number>((a, d) => a * (d ?? 1), 1);
    if (shape.length < 2) return [seq(24, (j) => 0.12 + (0.85 * j) / 23)];
    // Long shapes are drawn less long than they are, so that both can be seen.
    const wish = Math.log(rows / columns) / 2;
    const off = (r: number): number => Math.abs(Math.log((r * r) / 24) - wish);
    const r = GRIDS.reduce((a, b) => (off(b) < off(a) ? b : a));
    return matrix(r, 24 / r, (i, j) => 0.12 + (0.85 * (i * (24 / r) + j)) / 23);
  };
  const [before, after] = [counted(pick(given, 0)), counted(dims)];
  const columns = columnsOf(after);
  moved(pen, before, after, (r, c) => r * columns + c);
  return { note: "the same values, in the same order", maps: [after] };
};

/** A 5, and the same with its rows and columns in the new order. */
export const permute: Draw = ({ pen, set, inputs, given }) => {
  const dims = pick(given, 0);
  const order = orderOf(set, dims.length) ?? [];
  const input = inputs[0];
  const five = pick(DIGITS, 5).map((row, i) =>
    row.map((v) => (v ? 0.3 + i * 0.1 : 0)),
  );
  const source =
    input !== undefined && input.maps.length > 0
      ? unit(thinned(pick(input.maps, 0), 8, 8))
      : five;
  // A drawing has two directions: the last two, and whether they change places.
  const turns = order.indexOf(dims.length - 1) < order.indexOf(dims.length - 2);
  const after = turns ? transpose(source) : source;
  const columns = columnsOf(source);
  moved(pen, source, after, (r, c) =>
    turns ? c * columns + r : r * columns + c,
  );
  return {
    note: remarks(
      `the order is now ${order.join(", ")}`,
      turns ? "" : "the last two stay as they are",
    ),
    maps: dims.length === 2 ? [after] : [],
  };
};

const SIGNS = { add: "+", concatenate: "|", multiply: "×", average: "+" };

/** What each input shows: its own numbers, or an example. */
const shownOf = (input: Input | undefined, i: number): Matrix => {
  const map = input?.maps[0];
  if (map === undefined) return pick(POOLED, i).map((row) => [...row]);
  // One row of numbers is folded, so that it can be seen.
  const values = pick(map, 0);
  return unit(
    map.length > 1
      ? thinned(map, 8, 8)
      : matrix(
          clamp(Math.ceil(values.length / 5), 1, 5),
          Math.min(5, values.length),
          (r, c) => pick(values, r * 5 + c),
        ),
  );
};

/** Two or three maps, and what they make together. */
export const merge: Draw = ({ pen, ink, set, inputs }) => {
  const how = mergeOf(set);
  const count = Math.max(2, inputs.length);
  const n = Math.min(count, 3);
  const all = seq(n, (i) => shownOf(inputs[i], i));
  const rows = Math.max(...all.map((m) => m.length));
  const columns = Math.max(...all.map(columnsOf));
  const join = how === "concatenate";
  const typed = set.whole("axis", -1, -8, 8);
  const rank = inputs[0]?.dims.length ?? 3;
  // Along the height or the steps the maps go under each other, otherwise side by side.
  const under = join && (typed < 0 ? rank + typed : typed) === 0;
  const together = (i: number, j: number): number => {
    const values = all.map((m) => cell(m, i, j));
    return how === "multiply"
      ? values.reduce((a, b) => a * b, 1)
      : values.reduce((a, b) => a + b, 0) / (how === "average" ? n : 1);
  };
  const mixed: Matrix = join
    ? under
      ? all.flat()
      : matrix(rows, columns * n, (i, j) =>
          cell(pick(all, Math.floor(j / columns)), i, j % columns),
        )
    : unit(matrix(rows, columns, together));
  const gap = 28;
  const w = Math.min(
    13.2,
    (256 - gap * n) / (columns * (n + (join && !under ? n : 1))),
    124 / mixed.length,
  );
  const wide = columns * w;
  const room = wide * n + gap * n + columnsOf(mixed) * w;
  const left = 128 - room / 2;
  const top = (m: Matrix): number => 64 - (m.length * w) / 2;
  const x = (i: number): number => left + i * (wide + gap);
  const goal = { x: x(n), y: top(mixed), w, gap: 1.2 };
  all.forEach((m, i) => {
    const grid = { x: x(i), y: top(m), w, gap: 1.2 };
    pen.places(boxesOf(m, grid));
    pen.cells(m, grid);
    pen.sign(x(i) + wide + gap / 2 - 0.6, 71, i === n - 1 ? "=" : SIGNS[how]);
  });
  pen.places(boxesOf(mixed, goal));
  all.forEach((m, i) => {
    const copy = pen.group();
    pen.cells(m, { x: x(i), y: top(m), w, gap: 1.2 }, () => copy);
    const there = {
      x: goal.x + (join && !under ? i * wide : 0) - x(i),
      y: under ? goal.y + i * rows * w - top(m) : 0,
    };
    run(pen, copy, [
      { at: 0.16, opacity: 0 },
      { at: 0.2, opacity: 0.7, ease: "smooth" },
      { at: 0.5, opacity: 0.7, ...there },
      { at: 0.6, opacity: 0, ...there },
    ]);
  });
  const sum = pen.group();
  pen.cells(mixed, goal, () => sum);
  const lit = ink.glow(1.8);
  run(pen, sum, [
    { at: 0.48, opacity: 0, bright: lit },
    { at: 0.58, opacity: 1, bright: lit },
    { at: 0.72, opacity: 1 },
    { at: END, opacity: 1 },
    { at: 0.99, opacity: 0 },
  ]);
  return {
    note: remarks(
      how === "average" ? "added, then divided" : "",
      part(n, count, "inputs"),
    ),
    maps: [mixed],
  };
};

/** One row is kept, the others are dropped. */
export const extract: Draw = ({ pen, ink, set, inputs, given }) => {
  const [length = null, size = null] = pick(given, 0);
  const position = set.whole("position", 0, 0);
  const tokens = length ?? Math.max(14, position + 1);
  const width = size ?? 768;
  const columns = Math.min(width, 14);
  const w = Math.min(15, 196 / columns);
  const x = 142 - (columns * w) / 2;
  // The first rows, the one that is kept and the last, with a gap where some are left out.
  const near = [0, 1, 2, 3, position, tokens - 1]
    .filter((t, i, all) => t < tokens && all.indexOf(t) === i)
    .sort((a, b) => a - b);
  const listed = near.slice(0, 6);
  const input = inputs[0]?.maps[0];
  const gauss = normal(rng(13));
  const rowOf = (t: number): number[] => {
    const from = input?.[Math.floor((t * input.length) / tokens)];
    return unitRow(
      seq(columns, (j) => (from === undefined ? gauss() : pick(from, j))),
    );
  };
  const top = 64 - (listed.length * 20 - 5) / 2;
  let kept: number[] = [];
  listed.forEach((t, i) => {
    const mine = t === position;
    const y = top + i * 20;
    const row = pen.group();
    const values = rowOf(t);
    if (mine) kept = values;
    pen.cells(
      [values.map((v) => (mine ? 0.35 + v * 0.55 : 0.05 + v * 0.3))],
      { x, y, w, h: 16.5, gap: 1.5 },
      () => row,
    );
    const name =
      t === 0 && position === 0
        ? "CLS"
        : t > 9999
          ? short(t + 1)
          : String(t + 1);
    pen.text(
      x - 8,
      y + 11,
      name,
      {
        size: 9,
        anchor: "end",
        mono: true,
        fill: mine ? ink.text : ink.quiet,
        weight: mine ? 700 : 400,
      },
      row,
    );
    if (i > 0 && t - pick(listed, i - 1) > 1)
      pen.text(x + columns * w + 8, y + 2, "⋯", { fill: ink.quiet });
    if (!mine) {
      const late = (listed.length - i) * 0.025;
      // The others fall away from the one that is kept.
      const y = t < position ? -6 : 6;
      run(pen, row, [
        { at: 0.16 + late, opacity: 1, ease: "smooth" },
        { at: 0.3 + late, opacity: 0.16, y },
        { at: 0.92, opacity: 0.16, y, ease: "smooth" },
        { at: 1, opacity: 1 },
      ]);
      return;
    }
    pen.frame(
      { x: x - 2, y: y - 2, w: columns * w + 2.5, h: 19 },
      ink.line,
      1.8,
      row,
    );
    run(
      pen,
      row,
      [
        { at: 0.4, ease: "smooth" },
        { at: 0.6, x: 12, sx: 1.06, sy: 1.2 },
        { at: END, x: 12, sx: 1.06, sy: 1.2, ease: "smooth" },
        { at: 1 },
      ],
      [142, y + 7.5],
    );
  });
  return {
    note: `one row kept out of ${full(tokens)}`,
    maps: [[kept]],
  };
};

/** A smooth wave, and the steps that fit in the bits. */
export const quantize: Draw = ({ pen, ink, set }) => {
  const bits = set.whole("bits", 8, 1, 16);
  const symmetric =
    set.choice("quantization_type", "symmetric", "asymmetric") === "symmetric";
  const levels = 2 ** bits;
  const fine = levels > 32;
  const low = symmetric ? 0.06 : 0.3;
  const wave = seq(
    129,
    (i) => low + ((0.94 - low) * (Math.sin((i / 128) * Math.PI * 2) + 1)) / 2,
  );
  const y = (v: number): number => n2(122 - v * 116);
  const held = (n: number): string =>
    through(
      wave.slice(0, 128).flatMap((v, i): [number, number][] => {
        const at = y(Math.round(v * (n - 1)) / (n - 1));
        return [
          [i * 2, at],
          [(i + 1) * 2, at],
        ];
      }),
    );
  const lines = Math.min(32, levels - 1);
  pen.path(
    seq(lines + 1, (i) => `M0 ${y(i / lines)}H256`).join(""),
    ink.faint(0.2),
    0.6,
  );
  if (symmetric)
    pen.text(4, y(0.5) - 3, "0", {
      size: 9,
      anchor: "start",
      fill: ink.quiet,
      mono: true,
    });
  else
    pen.text(4, y(low) + 10, "lowest value", {
      size: 9,
      anchor: "start",
      fill: ink.quiet,
    });
  pen.path(through(wave.map((v, i) => [i * 2, y(v)])), ink.quiet, 2, {
    "stroke-dasharray": "5 4",
  });
  const step = pen.path(held(levels), ink.colour, 3.5);
  run(pen, step, [
    { at: 0, d: held(4096), ease: "smooth" },
    { at: 0.18, d: held(4096), ease: "smooth" },
    { at: 0.4, d: held(levels), ease: "smooth" },
    { at: END, d: held(levels), ease: "smooth" },
    { at: 1, d: held(4096) },
  ]);
  return {
    note: `${full(levels)} steps${fine ? ", too fine to see here" : ", so values jump"}`,
    ms: 6000,
  };
};
