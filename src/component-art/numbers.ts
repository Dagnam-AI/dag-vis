/**
 * The arithmetic behind the pictures. Every "random" number comes from a seed, so the
 * same settings always give the same picture.
 */

/** Rows of numbers. */
export type Matrix = number[][];

/** From `low` to `high`. */
export const clamp = (v: number, low = 0, high = 1): number =>
  Math.min(high, Math.max(low, v));

const PRIME = 2147483647;

/** The minimal standard generator: numbers between 0 and 1. Any integer is a seed. */
export const rng = (seed: number): (() => number) => {
  let state = Math.abs(seed) % PRIME || 1;
  return () => (state = (state * 16807) % PRIME) / PRIME;
};

/** Near enough to a normal distribution, from six even numbers. */
export const normal = (random: () => number) => (): number =>
  (random() + random() + random() + random() + random() + random() - 3) * 1.414;

export const seq = <T>(n: number, make: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => make(i));

export const matrix = (
  rows: number,
  columns: number,
  make: (row: number, column: number) => number,
): Matrix => seq(rows, (i) => seq(columns, (j) => make(i, j)));

/** An entry of a list; outside of it there is nothing, which counts as 0. */
export const item = (list: readonly number[] | undefined, i: number): number =>
  list?.[i] ?? 0;

/** An entry of a matrix; outside of it is 0. */
export const cell = (m: Matrix, row: number, column: number): number =>
  item(m[row], column);

/** An entry of a list that is never empty, counted round and round. */
export const pick = <T>(list: readonly T[], i: number): T =>
  list[i % list.length] as T;

export const sum = (values: readonly number[]): number =>
  values.reduce((total, v) => total + v, 0);
export const sigmoid = (v: number): number => 1 / (1 + Math.exp(-v));
export const gelu = (v: number): number => v * sigmoid(1.702 * v);
export const dot = (a: readonly number[], b: readonly number[]): number =>
  a.reduce((total, v, i) => total + v * item(b, i), 0);
export const apply = (m: Matrix, v: readonly number[]): number[] =>
  m.map((row) => dot(row, v));
export const transpose = (m: Matrix): Matrix =>
  seq(columnsOf(m), (j) => m.map((row) => item(row, j)));
export const columnsOf = (m: Matrix): number => m[0]?.length ?? 0;

export const softmax = (values: readonly number[]): number[] => {
  const top = Math.max(...values);
  const raised = values.map((v) => Math.exp(v - top));
  const total = sum(raised);
  return raised.map((v) => v / total);
};

/** The largest size in a list, or 1 when all of it is 0. */
const top = (values: readonly number[]): number =>
  values.reduce((most, v) => Math.max(most, Math.abs(v)), 0) || 1;

/** Every entry by its size, as a part of the largest: 0 to 1. */
export const unit = (m: Matrix): Matrix => {
  const most = top(m.flat());
  return m.map((row) => row.map((v) => Math.abs(v) / most));
};
export const unitRow = (row: readonly number[]): number[] => {
  const most = top(row);
  return row.map((v) => Math.abs(v) / most);
};

/** Example weights: the same seed gives the same matrix. */
export const weights = (rows: number, columns: number, seed: number): Matrix =>
  matrix(rows, columns, normal(rng(seed)));
export const weightRow = (columns: number, seed: number): number[] =>
  seq(columns, normal(rng(seed)));

/** Each row against its strongest entry. */
export const byRow = (m: Matrix): Matrix => m.map(unitRow);

/** At most `rows` by `columns` of a matrix, evenly picked. */
export const thinned = (m: Matrix, rows: number, columns: number): Matrix => {
  const [height, width] = [m.length, columnsOf(m)];
  const [h, w] = [Math.min(rows, height), Math.min(columns, width)];
  return matrix(h, w, (i, j) =>
    cell(
      m,
      Math.floor(((i + 0.5) * height) / h),
      Math.floor(((j + 0.5) * width) / w),
    ),
  );
};

/** 25000 as "25K", 1200000000 as "1.2B"; numbers under ten thousand in full. */
export function short(n: number): string {
  for (const [size, letter] of [
    [1e9, "B"],
    [1e6, "M"],
    [1e3, "K"],
  ] as const)
    if (n >= size && n >= 1e4)
      return `${Number((n / size).toFixed(1))}${letter}`;
  return full(n);
}

/** 50257 as "50,257". */
export const full = (n: number): string =>
  String(n).replace(/\B(?=(\d{3})+$)/g, ",");

export const many = (n: number, word: string): string =>
  `${short(n)} ${word}${n === 1 ? "" : "s"}`;

/** "8 of 32 maps", or nothing when all of them are shown. */
export const part = (shown: number, total: number, word: string): string =>
  shown < total ? `${full(shown)} of ${full(total)} ${word}` : "";

/** The remarks that say something, in one line. */
export const remarks = (...all: string[]): string =>
  all.filter((remark) => remark !== "").join(", ");
