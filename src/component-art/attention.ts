/** Attention: which place looks at which. Each row is shown against its strongest place. */
import { shown } from "./motion.js";
import {
  byRow,
  columnsOf,
  dot,
  item,
  many,
  matrix,
  part,
  pick,
  remarks,
  seq,
  softmax,
  weights,
  type Matrix,
} from "./numbers.js";
import { boxesOf, tiles } from "./parts.js";
import type { Draw } from "./scene.js";
import { MOST_MAPS, stepsOf } from "./signal.js";
import { outlines, stepAt, sweepRows } from "./sweep.js";

/** The rows of one sequence, turned into `width` numbers each by example weights. */
const turned = (rows: Matrix, width: number, seed: number): Matrix => {
  const by = weights(width, columnsOf(rows), seed);
  return rows.map((row) => by.map((w) => dot(w, row)));
};

/** What each row takes of the others. */
const shares = (
  from: Matrix,
  to: Matrix,
  seed: number,
  causal = false,
): Matrix => {
  const [queries, keys] = [turned(from, 4, seed), turned(to, 4, seed + 1)];
  const scores = queries.map((query) => keys.map((key) => dot(query, key)));
  // Whatever the size of the numbers, a row neither sees all alike nor one place alone.
  const all = scores.flat();
  const scale = Math.sqrt(dot(all, all) / all.length) / 1.6 || 1;
  return scores.map((row, i) => {
    const open = causal ? row.slice(0, i + 1) : row;
    const share = softmax(open.map((v) => v / scale));
    return keys.map((_, j) => item(share, j));
  });
};

/** The values the shares pick, as the numbers that go out. */
const mixed = (share: Matrix, values: Matrix): Matrix =>
  matrix(share.length, columnsOf(values), (i, j) =>
    values.reduce(
      (total, row, k) => total + item(share[i], k) * item(row, j),
      0,
    ),
  );

/** One table for each head. */
export const selfAttention: Draw = ({ pen, set, inputs }) => {
  const heads = set.whole("numHeads", 8);
  const groups = Math.min(heads, set.whole("numKvHeads", heads));
  const causal = set.flag("useCausalMask", false);
  const n = Math.min(heads, MOST_MAPS);
  const rows = stepsOf(inputs[0], 8, 16, () => weights(8, 16, 90));
  const tables = seq(n, (h) => shares(rows, rows, 91 + h * 2, causal));
  const room = tiles(n);
  const size = room.size / rows.length;
  const gap = n > 2 ? 0.8 : 1.2;
  const grids = tables.map((_, h) => {
    const [x, y] = pick(room.at, h);
    return { x, y, w: size, gap };
  });
  const count = rows.length;
  pen.places(tables.flatMap((table, h) => boxesOf(table, pick(grids, h))));
  const lines = seq(count, (r) => shown(pen, stepAt(r, count, 0.05, 0.85)));
  tables.forEach((table, h) => {
    pen.cells(byRow(table), pick(grids, h), (r) => pick(lines, r));
  });
  outlines(
    pen,
    grids.map(({ x, y }) => ({
      x: x - 0.6,
      y: y - 0.6,
      w: count * size,
      h: size,
    })),
    seq(count, (r) => [0, r * size]),
    0.05,
    0.85,
  );
  return {
    note: remarks(
      part(n, heads, "heads"),
      causal ? "no place looks ahead" : "",
      groups < heads ? `${many(groups, "set")} of keys and values` : "",
    ),
    maps: [mixed(pick(tables, 0), rows)],
  };
};

/** The places of one sequence look at those of another. */
export const crossAttention: Draw = ({ pen, set, inputs }) => {
  const heads = set.whole("num_heads", 8);
  const from = stepsOf(inputs[0], 8, 16, () => weights(8, 16, 94));
  const to = stepsOf(inputs[1], 16, 16, () => weights(16, 16, 95));
  const table = shares(from, to, 92);
  const w = Math.min(28, 256 / to.length);
  const h = Math.min(28, 128 / from.length);
  sweepRows(pen, byRow(table), {
    x: 128 - (w * to.length) / 2,
    y: 64 - (h * from.length) / 2,
    w,
    h,
    gap: 1.2,
  });
  return {
    note: remarks(part(1, heads, "heads"), "rows look at columns"),
    maps: [
      mixed(
        table,
        matrix(to.length, columnsOf(from), (i, j) => item(to[i], j)),
      ),
    ],
  };
};
