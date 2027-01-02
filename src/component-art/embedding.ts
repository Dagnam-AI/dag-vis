/** Embeddings: tokens, places, turned pairs, patches and the class token. */
import { drawn, during, END, fly, run, show } from "./motion.js";
import {
  apply,
  cell,
  columnsOf,
  item,
  many,
  matrix,
  part,
  pick,
  remarks,
  seq,
  thinned,
  unit,
  weights,
  type Matrix,
} from "./numbers.js";
import { boxesOf, n2, through, type Box } from "./parts.js";
import { FIVE } from "./sample.js";
import type { Draw } from "./scene.js";
import { picturesOf, stepsOf } from "./signal.js";
import { outlines, stepAt } from "./sweep.js";

const TOKENS = [464, 3797, 3332, 319, 262, 2603, 13, 0];

/** The number of each token, and its row of the table. */
export const lookup: Draw = ({ pen, ink, set, given }) => {
  const words = set.whole("vocabSize", 10000);
  const width = set.whole("embeddingDim", 256);
  const masked = set.flag("maskZero", false);
  const steps = pick(pick(given, 0), 0) ?? 200;
  const rows = Math.min(steps, 8);
  const columns = Math.min(width, 13);
  const ids = TOKENS.slice(8 - rows).map((id) => id % words);
  // A token always finds the same row.
  const table = unit(ids.map((id) => pick(weights(1, columns, 71 + id), 0)));
  const top = 64 - (rows * 15.7) / 2;
  const grid = { x: 52, y: top, w: 15.7, gap: 1.2 };
  const given0 = (i: number): boolean => masked && ids[i] === 0;
  pen.places(boxesOf(table, grid));
  ids.forEach((id, i) => {
    const a = stepAt(i, rows, 0.05, 0.85);
    const word = pen.text(42, n2(top + i * 15.7 + 12), String(id), {
      size: 12.5,
      anchor: "end",
      mono: true,
      fill: given0(i) ? ink.quiet : ink.text,
    });
    run(pen, word, [
      { at: a - 0.01, opacity: 0.35 },
      { at: a, opacity: 1 },
      { at: END, opacity: 1 },
      { at: 0.99, opacity: 0.35 },
    ]);
  });
  const lines = ids.map((_, i) => {
    const group = pen.group();
    const a = stepAt(i, rows, 0.05, 0.85);
    run(pen, group, [
      { at: a, opacity: 0, x: 34, ease: "smooth" },
      { at: a + 0.07, opacity: 1 },
      { at: END, opacity: 1 },
      { at: 0.99, opacity: 0 },
    ]);
    return group;
  });
  const out = table.map((row, i) => (given0(i) ? row.map(() => 0) : row));
  pen.cells(out, grid, (i) => pick(lines, i));
  outlines(
    pen,
    [{ x: 1, y: top, w: 44, h: 15.7 }],
    seq(rows, (i) => [0, i * 15.7]),
    0.05,
    0.85,
  );
  return {
    note: remarks(
      part(columns, width, "values"),
      `a table of ${many(words, "row")}`,
      masked ? "token 0 is left out" : "",
    ),
    maps: [out],
  };
};

/** Each position has its own row; the columns are waves, fast on the left and slow on the right. */
export const positional: Draw = ({ pen, ink, set, inputs, given }) => {
  const learned =
    set.choice("encoding_type", "sinusoidal", "learned") === "learned";
  const width = pick(pick(given, 0), 1) ?? set.whole("d_model", 256);
  const columns = Math.min(width, 32);
  const angle = (place: number, c: number): number =>
    place / 10000 ** ((c - (c % 2)) / columns);
  const signal = (place: number, c: number): number =>
    c % 2 ? Math.cos(angle(place, c)) : Math.sin(angle(place, c));
  const table = learned
    ? unit(weights(16, columns, 76))
    : matrix(
        16,
        columns,
        (place, c) => 0.72 * Math.max(0.02, (signal(place, c) + 1) / 2),
      );
  const w = 256 / columns;
  const grid = { x: 0, y: 0, w, h: 8, gap: 0.8 };
  pen.places(boxesOf(table, grid));
  const all = pen.group();
  const rows = table.map((_, place) => {
    const row = pen.group(all);
    show(pen, row, 0.02 + place * 0.022, 0.02);
    return row;
  });
  pen.cells(table, grid, (place) => pick(rows, place));
  outlines(
    pen,
    [{ x: 0, y: 0, w: 256, h: 8 }],
    seq(16, (place) => [0, place * 8]),
    0.02,
    0.38,
  );
  if (!learned) {
    run(pen, all, [
      { at: 0.4, opacity: 1 },
      { at: 0.44, opacity: 0.28 },
      { at: 0.82, opacity: 0.28 },
      { at: 0.86, opacity: 1 },
    ]);
    const waves = [0, 4, 8, 16].filter((c) => c < columns);
    const span = 0.38 / waves.length;
    waves.forEach((c, n) => {
      const a = 0.44 + n * span;
      const column = pen.group();
      pen.cells(
        table.map((row) => [item(row, c)]),
        { ...grid, x: c * w },
        () => column,
      );
      during(pen, column, a, a + span);
      const way = through(
        seq(61, (s): [number, number] => {
          const v = Math.sin(angle(s / 4, c)) / 2;
          return [c * w + w / 2 + v * 32, s * 2 + 4];
        }),
      );
      for (const [stroke, wide] of [
        [ink.ground, 6],
        [ink.text, 2.5],
      ] as const)
        drawn(pen, pen.path(way, stroke, wide), a, a + span - 0.05);
    });
  }
  const steps = stepsOf(inputs[0], 16, columns, () => []);
  return {
    note: learned
      ? "one learned row for each position"
      : "waves, slower to the right",
    maps: [table.map((row, i) => row.map((v, j) => v + cell(steps, i, j)))],
    ms: 9000,
  };
};

/** A dial for each pair of values, turned by the position. */
export const rotary: Draw = ({ pen, ink, set }) => {
  const width = set.whole("dim", 64, 2);
  const base = set.number("base", 10000, 1.01, 1e12);
  const pairs = Math.max(1, Math.floor(width / 2));
  const rows = Math.min(pairs, 4);
  const top = 64 - rows * 16;
  seq(rows, (k) =>
    seq(8, (place) => {
      // The rows are spread over all pairs of values.
      const angle = place / base ** (Math.floor((k * pairs) / rows) / pairs);
      const [x, y] = [place * 32 + 16, top + k * 32 + 16];
      const dial = pen.circle(x, y, 13, ink.over(0.14));
      Object.assign(dial.attrs, { stroke: ink.over(0.5), "stroke-width": 1.2 });
      const hand = pen.path(
        `M${x} ${y}L${n2(x + 13 * Math.cos(angle))} ${n2(y - 13 * Math.sin(angle))}`,
        ink.colour,
        3,
      );
      run(
        pen,
        hand,
        [
          { at: 0, turn: 0 },
          { at: 1, turn: -360 * 2 ** (3 - k) },
        ],
        [x, y],
      );
    }),
  );
  return {
    note: remarks(
      part(rows, pairs, "pairs"),
      `base ${base}`,
      "slower further down",
    ),
    ms: 19200,
    // Nothing is turned yet: the first place has no angle.
    still: 0,
  };
};

/** The picture cut into patches, and the row of numbers each of them becomes. */
export const patches: Draw = ({ pen, ink, set, inputs, given }) => {
  const [height, width] = pick(given, 0);
  const size = set.whole("patch_size", 16);
  const wide = set.whole("embed_dim", 768);
  const cuts = (side: number | null | undefined): number =>
    Math.max(1, Math.floor((side ?? 224) / size));
  const [down, across] = [cuts(height), cuts(width)];
  const [rows, columns] = [Math.min(down, 5), Math.min(across, 5)];
  const picture = pick(picturesOf(inputs[0], 10, [FIVE]), 0);
  const [tall, long] = [
    Math.max(1, Math.floor(10 / rows)),
    Math.max(1, Math.floor(10 / columns)),
  ];
  const gap = 4;
  const u = Math.min(
    (114 - gap * (rows - 1)) / (rows * tall),
    (114 - gap * (columns - 1)) / (columns * long),
  );
  const [stepY, stepX] = [tall * u + gap, long * u + gap];
  const top = 64 - (rows * stepY - gap) / 2;
  const cut = (p: number): Matrix => {
    const [r, c] = [Math.floor(p / columns), p % columns];
    return matrix(tall, long, (i, j) =>
      cell(
        picture,
        Math.floor(((r * tall + i) * picture.length) / (rows * tall)),
        Math.floor(((c * long + j) * columnsOf(picture)) / (columns * long)),
      ),
    );
  };
  const corner = (p: number): [number, number] => [
    (p % columns) * stepX,
    top + Math.floor(p / columns) * stepY,
  ];
  const parts = seq(rows * columns, cut);
  parts.forEach((values, p) => {
    const [x, y] = corner(p);
    const grid = { x, y, w: u, gap: Math.min(1, u / 8) };
    pen.places(boxesOf(values, grid));
    pen.cells(
      values.map((row) => row.map((v) => v * 0.7)),
      grid,
    );
  });
  pen.arrow(120, 64);
  // Rows for four patches from all over the picture; the rest go the same way.
  const shown = Math.min(parts.length, 4);
  const taken = seq(shown, (i) =>
    Math.floor(((i + 0.5) * parts.length) / shown),
  );
  const numbers = Math.min(wide, 8);
  const by = weights(numbers, tall * long, 72);
  const all = parts.map((values) => apply(by, values.flat()));
  const made = unit(all);
  const first = 64 - (shown * 29.5 - 5.5) / 2;
  const boxes = seq(shown, (p) =>
    seq(numbers, (j): Box => ({
      x: 145 + j * 13.9,
      y: first + p * 29.5,
      w: 12.9,
      h: 24,
    })),
  );
  pen.places(boxes.flat());
  boxes.forEach((row, i) => {
    const p = pick(taken, i);
    const [x, y] = corner(p);
    const a = stepAt(i, shown, 0.08, 0.88);
    row.forEach((box, j) => {
      const from = {
        x: x + (j * long * u) / numbers,
        y,
        w: (long * u) / numbers,
        h: tall * u,
      };
      const late = j * 0.006;
      fly(
        pen,
        pen.rect(box, ink.value(cell(made, p, j))),
        from,
        a + 0.04 + late,
        a + 0.15 + late,
        a + 0.03,
      );
    });
  });
  outlines(
    pen,
    [{ x: -0.5, y: top - 0.5, w: long * u, h: tall * u }],
    taken.map((p) => [corner(p)[0], corner(p)[1] - top]),
    0.08,
    0.88,
  );
  return {
    note: remarks(
      `${down} × ${across} patches`,
      part(shown, down * across, "rows"),
      part(numbers, wide, "values"),
    ),
    maps: [thinned(all, 16, 32)],
  };
};

/** One more row in front of the others, which the answer is read from. */
export const classToken: Draw = ({ pen, ink, inputs, given }) => {
  const [steps = null, width = null] = pick(given, 0);
  const others = stepsOf(inputs[0], 13, 8, () => weights(13, 8, 73));
  const token = pick(unit(weights(1, columnsOf(others), 74)), 0).map(
    (v) => 0.45 + 0.55 * v,
  );
  const n = others.length;
  const high = columnsOf(others);
  const size = Math.min(16, 128 / high);
  const top = 64 - (high * size) / 2;
  const grid = { y: top, w: size, gap: 1.2 };
  const rest = pen.group();
  pen.places(
    boxesOf(
      matrix(high, n, () => 0),
      { ...grid, x: 34 },
    ),
    rest,
  );
  pen.cells(
    matrix(high, n, (i, j) => cell(unit(others), j, i) * 0.4),
    { ...grid, x: 34 },
    () => rest,
  );
  run(pen, rest, [
    { at: 0.18, x: -30, ease: "smooth" },
    { at: 0.38 },
    { at: 0.94, ease: "smooth" },
    { at: 1, x: -30 },
  ]);
  const own = pen.group();
  pen.cells(
    token.map((v) => [v]),
    { ...grid, x: 4 },
    () => own,
  );
  pen.frame(
    { x: 1.6, y: top - 1.5, w: size + 3.2, h: high * size + 2 },
    ink.line,
    2,
    own,
  );
  run(pen, own, [
    { at: 0.38, opacity: 0, y: -40, ease: "smooth" },
    { at: 0.56, opacity: 1 },
    { at: END, opacity: 1 },
    { at: 0.98, opacity: 0 },
  ]);
  return {
    note: remarks(
      "one row more, in front",
      part(n, steps ?? n, "steps"),
      part(high, width ?? high, "values"),
    ),
    maps: [[token, ...others]],
  };
};
