/** Grids that fill in while an outline goes over them: how most layers show their work. */
import { shown, walk } from "./motion.js";
import { columnsOf, pick, seq, type Matrix } from "./numbers.js";
import {
  boxesOf,
  centred,
  tiles,
  type Box,
  type Grid,
  type Pen,
} from "./parts.js";

const START = 0.04;
const STOP = 0.88;

/** When step `i` of `n` begins. */
export const stepAt = (i: number, n: number, a = START, b = STOP): number =>
  a + (i * (b - a)) / n;

/** One or more outlines that go through the same steps together. */
export function outlines(
  pen: Pen,
  boxes: readonly Box[],
  steps: readonly (readonly [x: number, y: number])[],
  a = START,
  b = STOP,
): void {
  const all = pen.group();
  boxes.forEach((box) => pen.frame(box, pen.ink.text, 1.5, all));
  walk(pen, all, steps, a, b);
}

/** Up to eight maps, each place of all of them at the same time, under windows of `k` cells. */
export function sweepMaps(pen: Pen, maps: readonly Matrix[], k = 1): void {
  const room = tiles(maps.length);
  const grids = maps.map((map, i) =>
    centred(map, pick(room.at, i), room.size, room.size > 100 ? 1 : 0.8),
  );
  pen.places(maps.flatMap((map, i) => boxesOf(map, pick(grids, i))));
  const map = pick(maps, 0);
  const columns = columnsOf(map);
  const count = map.length * columns;
  const groups = seq(count, (p) => shown(pen, stepAt(p, count), 0.012));
  maps.forEach((values, i) => {
    pen.cells(values, pick(grids, i), (row, column) =>
      pick(groups, row * columns + column),
    );
  });
  const { w } = pick(grids, 0);
  outlines(
    pen,
    grids.map(({ x, y }) => ({ x: x - 0.4, y: y - 0.4, w: k * w, h: k * w })),
    seq(count, (p) => [
      ((p % columns) - (k - 1) / 2) * w,
      (Math.floor(p / columns) - (k - 1) / 2) * w,
    ]),
  );
}

/** A grid that is written column after column, under a window of `k` columns. */
export function sweepColumns(
  pen: Pen,
  values: Matrix,
  grid: Grid,
  k = 1,
): void {
  const { x, y, w, h = w } = grid;
  const n = columnsOf(values);
  pen.places(boxesOf(values, grid));
  const groups = seq(n, (c) => shown(pen, stepAt(c, n), 0.02));
  pen.cells(values, grid, (_, c) => pick(groups, c));
  outlines(
    pen,
    [{ x: x - 0.5, y: y - 0.5, w: k * w, h: values.length * h }],
    seq(n, (c) => [(c - (k - 1) / 2) * w, 0]),
  );
}

/** Rows that are written one after another. */
export function sweepRows(
  pen: Pen,
  values: Matrix,
  grid: Grid,
  a = START,
  b = STOP,
): void {
  const { x, y, w, h = w } = grid;
  const n = values.length;
  pen.places(boxesOf(values, grid));
  const groups = seq(n, (r) => shown(pen, stepAt(r, n, a, b)));
  pen.cells(values, grid, (r) => pick(groups, r));
  outlines(
    pen,
    [{ x: x - 0.5, y: y - 0.5, w: columnsOf(values) * w, h }],
    seq(n, (r) => [0, r * h]),
    a,
    b,
  );
}
