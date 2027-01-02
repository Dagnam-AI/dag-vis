/** Unpooling: the values that pooling kept, each put back where it was. */
import { becomes, mostOf } from "./convolution.js";
import {
  cell,
  columnsOf,
  matrix,
  pick,
  seq,
  thinned,
  transpose,
  type Matrix,
} from "./numbers.js";
import { LINE, MAPS } from "./sample.js";
import type { Draw } from "./scene.js";

/** The largest value in a window of `by`, and where in the window it is. */
function topOf(
  before: Matrix,
  by: number,
  i: number,
  j: number,
): { v: number; r: number; c: number } {
  let top = { v: -Infinity, r: 0, c: 0 };
  before.slice(i * by, (i + 1) * by).forEach((row, r) => {
    row.slice(j * by, (j + 1) * by).forEach((v, c) => {
      if (v > top.v) top = { v, r, c };
    });
  });
  return top;
}

/** The small map, and its values put back where they came from. */
export const unpooling: Draw = ({ pen, set, inputs }) => {
  const by = set.whole("poolSize", 2);
  const line = set.choice("dimensions", "2d", "1d", "3d") === "1d";
  // The steps of a sequence are drawn from left to right.
  const laid = (m: Matrix): Matrix =>
    line ? transpose(thinned(m, m.length, 1)) : m;
  const came = inputs[0];
  const input =
    came !== undefined &&
    came.maps.length > 0 &&
    (line ? came.dims.length === 2 : came.dims.length > 2)
      ? came
      : undefined;
  const before: Matrix =
    input === undefined
      ? line
        ? [[...LINE]]
        : pick(MAPS, 7)
      : input.before.slice(0, 1).flatMap(laid);
  const windows = (n: number): number => Math.ceil(n / by);
  const all =
    input === undefined
      ? matrix(
          windows(before.length),
          windows(columnsOf(before)),
          (i, j) => topOf(before, by, i, j).v,
        )
      : laid(pick(input.maps, 0));
  const home = all.every((row, i) =>
    row.every((v, j) => v === topOf(before, by, i, j).v),
  );

  const n = mostOf((v) => v * by);
  const small = thinned(all, n, n);
  const [rows, columns] = [small.length, columnsOf(small)];
  const k = Math.min(by, 14);
  const from = (i: number, shown: number, total: number): number =>
    Math.floor(((i + 0.5) * total) / shown);
  const spots = seq(rows, (i) =>
    seq(columns, (j) => {
      const { r, c } = topOf(
        home ? before : [],
        by,
        from(i, rows, all.length),
        from(j, columns, columnsOf(all)),
      );
      // A window larger than can be drawn is drawn smaller, with the value as far into it.
      const into = (at: number): number => Math.floor((at * k) / by);
      return { r: i * k + into(r), c: j * k + into(c) };
    }),
  );
  const large = matrix(line ? 1 : rows * k, columns * k, (r, c) => {
    const [i, j] = [Math.floor(r / k), Math.floor(c / k)];
    const spot = pick(pick(spots, i), j);
    return spot.r === r && spot.c === c ? cell(small, i, j) : 0;
  });
  becomes(
    pen,
    small,
    large,
    (r, c) => Math.floor(r / k) * columns + Math.floor(c / k),
  );
  return {
    note: home
      ? "each value back in its place"
      : "each value in the corner of its window",
    maps: [line ? transpose(large) : large],
  };
};
