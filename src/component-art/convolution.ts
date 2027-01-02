/** Convolutions and what makes a map larger. Small windows over a small example picture. */
import { curveOf } from "./curves.js";
import { fly, shown, trace } from "./motion.js";
import {
  cell,
  clamp,
  columnsOf,
  matrix,
  part,
  pick,
  remarks,
  seq,
  thinned,
  transpose,
  unit,
  weights,
  type Matrix,
} from "./numbers.js";
import { boxesOf, type Grid, type Pen } from "./parts.js";
import { FILTERS, FIVE, LINE, POOLED, filtered, slide } from "./sample.js";
import type { Draw, Scene } from "./scene.js";
import type { Settings } from "./settings.js";
import { spanOf, spreadOf } from "./shape-window.js";
import { MOST_MAPS, picturesOf, stepsOf } from "./signal.js";
import { outlines, stepAt, sweepColumns, sweepMaps } from "./sweep.js";

/** The first eight filters, resized to `k` by `k`. */
const filterOf = (i: number, k: number): Matrix => {
  const filter = pick(FILTERS, i);
  const resized = matrix(k, k, (r, c) =>
    cell(
      filter,
      Math.floor(((r + 0.5) * 3) / k),
      Math.floor(((c + 0.5) * 3) / k),
    ),
  );
  return resized.flat().some((w) => w !== 0) ? resized : [[1]];
};

/** Places of one axis of the drawn picture, and what is added before the first. */
function axisOf(
  n: number,
  kernel: number,
  set: Settings,
  axis: number,
): { k: number; lead: number; places: number } {
  const padding = set.padding("same");
  const stride = set.whole("stride", 1);
  const k = Math.min(kernel, n);
  return {
    k,
    lead:
      padding === "same"
        ? Math.floor((k - 1) / 2)
        : typeof padding === "string"
          ? 0
          : Math.min(2, pick(padding, Math.min(axis, padding.length - 1))),
    places: clamp(spanOf(n, k, stride, padding, axis), 1, 14),
  };
}

/** Each filter over the picture, through the activation, against its own largest. */
function convolved(
  set: Settings,
  map: Matrix,
  filters: readonly Matrix[],
): Matrix[] {
  const kernel = set.whole("kernelSize", 3);
  const [down, across] = [
    axisOf(map.length, kernel, set, 0),
    axisOf(columnsOf(map), kernel, set, 1),
  ];
  return filters.map((filter) => {
    const raw = slide(
      map,
      {
        stride: set.whole("stride", 1),
        top: down.lead,
        left: across.lead,
        down: down.places,
        across: across.places,
      },
      filtered(filter),
    );
    return activated(set, raw);
  });
}

/** Through the activation, and back to 0 to 1. */
function activated(set: Settings, raw: Matrix): Matrix {
  const act = curveOf(
    set.choice(
      "activation",
      "relu",
      "none",
      "relu6",
      "sigmoid",
      "tanh",
      "swish",
    ),
  );
  const most = Math.max(...raw.flat().map(Math.abs)) || 1;
  return unit(raw.map((row) => row.map((v) => act((3 * v) / most))));
}

/** The steps of a sequence as one line, at most 32 long. */
const lineOf = ({ inputs }: Scene): number[] =>
  pick(transpose(stepsOf(inputs[0], 32, 1, () => LINE.map((v) => [v]))), 0);

/** Filters over one line: a row for each. */
function convolvedLine(
  set: Settings,
  line: readonly number[],
  count: number,
): Matrix {
  const { k, lead, places } = axisOf(
    line.length,
    set.whole("kernelSize", 3),
    set,
    0,
  );
  const filters = weights(count, k, 61);
  return filters.flatMap((filter) =>
    activated(
      set,
      slide(
        [[...line]],
        {
          stride: set.whole("stride", 1),
          top: 0,
          left: lead,
          down: 1,
          across: Math.min(32, Math.max(places, 1)),
        },
        filtered([filter]),
      ),
    ),
  );
}

const windowShown = (set: Settings): number =>
  set.whole("stride", 1) === 1 ? Math.min(set.whole("kernelSize", 3), 10) : 1;

/** The map each filter makes. */
export const convolution: Draw = (scene) => {
  const { pen, set, inputs, given } = scene;
  const filters = set.whole("filters", 32);
  const n = Math.min(filters, MOST_MAPS);
  const note = part(n, filters, "maps");
  if (set.choice("dimensions", "2d", "1d", "3d") === "1d") {
    const rows = convolvedLine(set, lineOf(scene), n);
    const w = 256 / columnsOf(rows);
    sweepColumns(
      pen,
      rows,
      { x: 0, y: 64 - n * 8, w, h: 16 },
      windowShown(set),
    );
    return { note, maps: [transpose(rows)], ms: 7000 };
  }
  const maps = picturesOf(inputs[0], 10, [FIVE]);
  const map = matrix(pick(maps, 0).length, columnsOf(pick(maps, 0)), (r, c) =>
    maps.reduce((total, m) => total + cell(m, r, c), 0),
  );
  const kernel = Math.min(set.whole("kernelSize", 3), 10);
  const out = convolved(
    set,
    map,
    seq(n, (i) => filterOf(i, kernel)),
  );
  sweepMaps(pen, out, windowShown(set));
  const [depth] = pick(given, 0);
  return {
    note: remarks(
      note,
      pick(given, 0).length === 4 ? part(1, depth ?? 2, "slices") : "",
    ),
    maps: out,
    ms: 7000,
  };
};

/** One map for each channel, then the one they are mixed into. */
export const separable: Draw = (scene) => {
  const { pen, ink, set, inputs, given } = scene;
  const filters = set.whole("filters", 64);
  const channels = pick(given, 0).at(-1) ?? 3;
  const times = set.whole("depthMultiplier", 1);
  const kinds = [0, 1, 7];
  const shares = [0.9, 0.5, 0.7];
  const flat = set.choice("dimensions", "2d", "1d") === "1d";
  const own: Matrix[] = flat
    ? convolvedLine(set, lineOf(scene), Math.min(3, channels)).map((row) => [
        row,
      ])
    : picturesOf(inputs[0], 10, [FIVE, FIVE, FIVE])
        .slice(0, 3)
        .map((map, i) => {
          const kernel = Math.min(set.whole("kernelSize", 3), 10);
          return pick(
            convolved(set, map, [filterOf(pick(kinds, i), kernel)]),
            0,
          );
        });
  const head = pick(own, 0);
  const mixed = unit(
    matrix(head.length, columnsOf(head), (r, c) =>
      own.reduce((t, map, i) => t + pick(shares, i) * cell(map, r, c), 0),
    ),
  );
  const width = columnsOf(mixed);
  const grids = own.map((map, i): Grid => {
    if (flat) return { x: 0, y: i * 20 + 1, w: 256 / width, h: 17 };
    const w = 40 / Math.max(map.length, width);
    return { x: 2, y: i * 43.5 + 1, w, gap: 0.6 };
  });
  const size = 126 / Math.max(mixed.length, width);
  const total: Grid = flat
    ? { x: 0, y: 92, w: 256 / width, h: 32 }
    : { x: 129, y: 64 - (mixed.length * size) / 2, w: size };

  const count = mixed.length * width;
  pen.places([
    ...own.flatMap((map, i) => boxesOf(map, pick(grids, i))),
    ...boxesOf(mixed, total),
  ]);
  const one = seq(count, (p) =>
    shown(pen, stepAt(p, count, 0.04, 0.42), 0.012),
  );
  own.forEach((map, i) => {
    pen.cells(map, pick(grids, i), (r, c) => pick(one, r * width + c));
  });
  const { w, h = w } = pick(grids, 0);
  const k = flat ? 1 : windowShown(set);
  outlines(
    pen,
    grids.map(({ x, y }) => ({ x, y, w: k * w, h: k * h })),
    seq(count, (p) => [
      ((p % width) - (k - 1) / 2) * w,
      (Math.floor(p / width) - (k - 1) / 2) * h,
    ]),
    0.04,
    0.42,
  );
  if (flat) pen.path("M128 64v20m-6 -6l6 6l6 -6", ink.faint(0.56), 1.8);
  else joined(pen, own.length);
  const two = seq(count, (p) =>
    shown(pen, stepAt(p, count, 0.53, 0.85), 0.015),
  );
  pen.cells(mixed, total, (r, c) => pick(two, r * width + c));
  return {
    note: remarks(
      part(own.length, channels * times, "channels"),
      part(1, filters, "maps"),
    ),
    maps: flat ? [transpose(mixed)] : [mixed],
    ms: 7000,
  };
};

/** The lines from the maps of the channels to the one they are mixed into. */
function joined(pen: Pen, n: number): void {
  const middles = seq(n, (i) => 21 + i * 43.5);
  pen.path(
    `${middles.map((y) => `M50 ${y}H66V64`).join("")}M66 64H78`,
    pen.ink.faint(0.38),
    1.5,
  );
  pen.arrow(84, 64, 22);
  for (const y of middles)
    trace(
      pen,
      [
        [50, y],
        [66, y],
        [66, 64],
        [106, 64],
      ],
      0.43,
      0.53,
      { fill: pen.ink.colour },
    );
}

/** The small map of a picture that grows, and the room for the large one. */
function growing(
  { inputs, set }: Scene,
  example: Matrix,
  large: (n: number) => number,
): Matrix {
  const n = pick(
    [5, 4, 3, 2, 1].filter((v) => v === 1 || large(v) <= 14),
    0,
  );
  if (set.choice("dimensions", "2d", "1d", "3d") !== "1d")
    return thinned(pick(picturesOf(inputs[0], n, [example]), 0), n, n);
  return transpose(
    stepsOf(inputs[0], n, 1, () => LINE.slice(6).map((v) => [v])),
  );
}

/** A map, an arrow and the larger map it becomes; each large cell comes at the time of a small one. */
function becomes(
  pen: Pen,
  small: Matrix,
  large: Matrix,
  from: (row: number, column: number) => number,
  stamp?: number,
): void {
  const place = (m: Matrix, w: number, x: number): Required<Grid> => ({
    x,
    y: 64 - (m.length * w) / 2,
    w,
    h: w,
    gap: 1,
  });
  const width = columnsOf(large);
  const w = Math.min(12.6, 126 / Math.max(large.length, width));
  const [left, right] = [place(small, 12, 2), place(large, w, 255 - width * w)];
  pen.cells(small, left);
  pen.arrow(columnsOf(small) * 12 + 16, 64);
  const steps = boxesOf(small, left);
  const count = steps.length;
  const time = (s: number): number => stepAt(s, count, 0.06, 0.78);
  pen.places(boxesOf(large, right));
  if (stamp === undefined)
    large.forEach((row, r) => {
      row.forEach((v, c) => {
        if (v <= 0.004) return;
        const box = {
          x: right.x + c * w,
          y: right.y + r * w,
          w: w - 1,
          h: w - 1,
        };
        const a = time(from(r, c));
        fly(
          pen,
          pen.rect(box, pen.ink.value(v)),
          pick(steps, from(r, c)),
          a,
          a + 0.1,
        );
      });
    });
  else {
    const groups = steps.map((_, s) => shown(pen, time(s)));
    pen.cells(large, right, (r, c) => pick(groups, from(r, c)));
  }
  outlines(
    pen,
    [{ ...left, x: left.x - 0.5, y: left.y - 0.5, w: 12, h: 12 }],
    steps.map(({ x, y }) => [x - left.x, y - left.y]),
    0.06,
    0.78,
  );
}

/** The small map, and the larger one each of its places is stamped into. */
export const transposed: Draw = (scene) => {
  const { pen, set } = scene;
  const filters = set.whole("filters", 32);
  const k = Math.min(set.whole("kernelSize", 3), 7);
  const stride = set.whole("stride", 2);
  const padding = set.padding("same");
  const spread = (n: number): number => spreadOf(n, k, stride, padding);
  const small = growing(scene, pick(POOLED, 7), spread);
  const lead =
    padding === "same"
      ? Math.max(0, Math.floor((k - stride) / 2))
      : typeof padding === "string"
        ? 0
        : pick(padding, 0);
  const [rows, columns] = [small.length, columnsOf(small)];
  const size = (n: number): number => Math.min(14, spread(n));
  // The stamp: one ridge from corner to corner.
  const ridge = (i: number, j: number): number =>
    i < 0 || j < 0 || i >= k || j >= k
      ? 0
      : 1 - Math.abs(i + j - (k - 1)) / Math.max(1, k - 1);
  const large = unit(
    matrix(size(rows), size(columns), (r, c) =>
      small.reduce(
        (total, row, i) =>
          total +
          row.reduce(
            (t, v, j) =>
              t + v * ridge(r + lead - i * stride, c + lead - j * stride),
            0,
          ),
        0,
      ),
    ),
  );
  const firstOf = (at: number, n: number): number =>
    clamp(Math.ceil((at + lead - k + 1) / stride), 0, n - 1);
  becomes(
    pen,
    small,
    large,
    (r, c) => firstOf(r, rows) * columns + firstOf(c, columns),
    k,
  );
  return {
    note: part(1, filters, "maps"),
    maps: [large],
  };
};

/** The small map, then the same map with the steps filled in. */
export const upsample: Draw = (scene) => {
  const { pen, set } = scene;
  const by = set.number("scaleFactor", 2, 1, 64);
  const mode = set.choice(
    "mode",
    "nearest",
    "bilinear",
    "bicubic",
    "trilinear",
  );
  const corners = set.flag("alignCorners", false);
  const grow = (n: number): number => Math.floor(n * by);
  const small = growing(scene, pick(POOLED, 6), grow);
  const size = (n: number): number => Math.min(14, grow(n));
  const [rows, columns] = [small.length, columnsOf(small)];
  const flat = rows === 1 && columns > 1;
  const [height, width] = [flat ? 1 : size(rows), size(columns)];
  // Where a place of the large map lies in the small one.
  const back = (i: number, n: number, N: number): number =>
    corners && N > 1
      ? (i * (n - 1)) / (N - 1)
      : clamp(((i + 0.5) * n) / N - 0.5, 0, n - 1);
  const ease = (t: number): number =>
    mode === "bicubic" ? t * t * (3 - 2 * t) : t;
  const source = (i: number, n: number, N: number): number =>
    Math.min(n - 1, Math.floor((i * n) / N));
  const large = matrix(height, width, (r, c) => {
    if (mode === "nearest")
      return cell(small, source(r, rows, height), source(c, columns, width));
    const [y, x] = [back(r, rows, height), back(c, columns, width)];
    const [a, b] = [Math.floor(y), Math.floor(x)];
    const [v, u] = [ease(y - a), ease(x - b)];
    const at = (i: number, j: number): number =>
      cell(small, Math.min(rows - 1, i), Math.min(columns - 1, j));
    return (
      (at(a, b) * (1 - u) + at(a, b + 1) * u) * (1 - v) +
      (at(a + 1, b) * (1 - u) + at(a + 1, b + 1) * u) * v
    );
  });
  becomes(
    pen,
    small,
    large,
    (r, c) => source(r, rows, height) * columns + source(c, columns, width),
  );
  return {
    note: `${mode}, ${by} times as large`,
    maps: [flat ? transpose(large) : large],
  };
};

/** The small map, and its values put back where they came from. */
export const unpooling: Draw = (scene) => {
  const { pen, set } = scene;
  const by = set.whole("poolSize", 2);
  const small = growing(scene, pick(POOLED, 7), (n) => n * by);
  const k = Math.min(by, 14);
  const [rows, columns] = [small.length, columnsOf(small)];
  const spots = small.map((row, i) =>
    row.map((_, j) => ({
      r: i * k + ((i * 3 + j) % k),
      c: j * k + ((i + j * 2) % k),
    })),
  );
  const flat = rows === 1 && columns > 1;
  const large = matrix(flat ? 1 : rows * k, columns * k, (r, c) => {
    const [i, j] = [Math.floor(r / k), Math.floor(c / k)];
    const spot = pick(pick(spots, i), j);
    return (flat || spot.r === r) && spot.c === c ? cell(small, i, j) : 0;
  });
  becomes(
    pen,
    small,
    large,
    (r, c) => Math.floor(r / k) * columns + Math.floor(c / k),
  );
  return {
    note: "each value back in its place",
    maps: [flat ? transpose(large) : large],
  };
};
