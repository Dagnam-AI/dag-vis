/** One small example, used everywhere: a picture of the digit 5, the filters, and what they make of it. */
import { cell, matrix, rng, seq, unit, type Matrix } from "./numbers.js";

/** The digit 5 on 10 by 10 places. */
export const FIVE: Matrix = [
  "0000000000",
  "0011111110",
  "0011111110",
  "0011000000",
  "0011111100",
  "0011111110",
  "0000000110",
  "0110000110",
  "0111111100",
  "0000000000",
].map((row) => Array.from(row, Number));

/** The ten digits on 5 by 7 places, a row of five bits in two hex signs. */
export const DIGITS: readonly Matrix[] = [
  "0e11131519110e",
  "040c040404040e",
  "0e11010204081f",
  "1f02040201110e",
  "02060a121f0202",
  "1f101e0101110e",
  "0608101e11110e",
  "1f010204080808",
  "0e11110e11110e",
  "0e11110f01020c",
].map((rows) =>
  matrix(
    7,
    5,
    (r, q) => (parseInt(rows.slice(r * 2, r * 2 + 2), 16) >> (4 - q)) & 1,
  ),
);

/** Eight filters of 3 by 3: edges from four sides, two slopes, a blur and a spot. */
export const FILTERS: readonly Matrix[] = [
  [
    [-1, 0, 1],
    [-1, 0, 1],
    [-1, 0, 1],
  ],
  [
    [-1, -1, -1],
    [0, 0, 0],
    [1, 1, 1],
  ],
  [
    [0, 1, 1],
    [-1, 0, 1],
    [-1, -1, 0],
  ],
  [
    [1, 1, 1],
    [1, 1, 1],
    [1, 1, 1],
  ],
  [
    [1, 0, -1],
    [1, 0, -1],
    [1, 0, -1],
  ],
  [
    [1, 1, 1],
    [0, 0, 0],
    [-1, -1, -1],
  ],
  [
    [1, 1, 0],
    [1, 0, -1],
    [0, -1, -1],
  ],
  [
    [0, -1, 0],
    [-1, 4, -1],
    [0, -1, 0],
  ],
];

/** How a window goes over a map: its step, what is added before the first row and column, and its places. */
export interface Window {
  stride: number;
  top: number;
  left: number;
  down: number;
  across: number;
}

/** What a window finds at each of its places; outside the map it reads `undefined`. */
export const slide = (
  map: Matrix,
  { stride, top, left, down, across }: Window,
  find: (read: (i: number, j: number) => number | undefined) => number,
): Matrix =>
  matrix(down, across, (r, c) =>
    find((i, j) => map[r * stride + i - top]?.[c * stride + j - left]),
  );

/** A filter laid on what a window reads: its pairs multiplied and added. */
export const filtered =
  (filter: Matrix) =>
  (read: (i: number, j: number) => number | undefined): number =>
    filter.reduce(
      (total, row, i) =>
        total + row.reduce((t, w, j) => t + w * (read(i, j) ?? 0), 0),
      0,
    );

/** Each filter laid on the picture at every place, below zero as zero, against its own largest. */
export const MAPS: readonly Matrix[] = FILTERS.map((filter) =>
  unit(
    slide(
      FIVE,
      { stride: 1, top: 1, left: 1, down: 10, across: 10 },
      filtered(filter),
    ).map((row) => row.map((v) => Math.max(0, v))),
  ),
);

/** The maps after the largest of each 2 by 2. */
export const POOLED: readonly Matrix[] = MAPS.map((map) =>
  matrix(5, 5, (y, x) =>
    Math.max(
      ...[0, 1, 2, 3].map((i) => cell(map, 2 * y + (i >> 1), 2 * x + (i & 1))),
    ),
  ),
);

/** The same in one row of 200. */
export const FLAT: readonly number[] = POOLED.flat(2);

/** A sound in 32 steps, for what reads one line. */
const loud = rng(17);
export const LINE: readonly number[] = seq(
  32,
  (i) => Math.abs(Math.sin(i * 0.42)) * (0.45 + 0.55 * loud()),
);
