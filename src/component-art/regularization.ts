/** What keeps a network from learning its data by heart. */
import { run, trace } from "./motion.js";
import {
  item,
  matrix,
  pick,
  remarks,
  rng,
  seq,
  sum,
  unit,
  weightRow,
  type Matrix,
} from "./numbers.js";
import {
  boxesOf,
  centred,
  n2,
  tiles,
  type Box,
  type Part,
  type Pen,
} from "./parts.js";
import { FLAT, MAPS } from "./sample.js";
import type { Draw } from "./scene.js";
import { numbersOf } from "./signal.js";

/** How often a loop draws lots again. */
const BEATS = 4;

/** Parts that share the same beats, in one group that is there only in those. */
function beats(pen: Pen): (on: readonly boolean[]) => Part {
  const groups = new Map<string, Part>();
  return (on) => {
    const key = on.map(Number).join("");
    const had = groups.get(key);
    if (had !== undefined) return had;
    const group = pen.group();
    if (!on.every(Boolean))
      run(
        pen,
        group,
        on.map((v, b) => ({ at: b / BEATS, opacity: v ? 1 : 0, ease: "hold" })),
      );
    groups.set(key, group);
    return group;
  };
}

/** The values that stay, and a small cross for those that are left out this time. */
export const dropout: Draw = ({ pen, ink, set, inputs, given }) => {
  const rate = set.number("rate", 0.5, 0, 1);
  const mode = set.choice(
    "dropoutMode",
    "standard",
    "spatial1d",
    "spatial2d",
    "spatial3d",
  );
  const lots = seq(BEATS, (b) =>
    rng((set.whole("seed", 7, 0) + b * 13) * 99991 + 1e6),
  );
  const dims = pick(given, 0);
  const came = inputs[0]?.maps ?? [];
  const whole = mode !== "standard";
  const maps: readonly Matrix[] =
    dims.length > 2 && came.length > 0
      ? came
      : dims.length > 2 || whole
        ? MAPS
        : [];
  const group = beats(pen);
  const draw = (box: Box, v: number, kept: readonly boolean[]): void => {
    pen.rect(
      box,
      v > 0.004 ? ink.shade(v * 0.8) : ink.faint(0.11),
      {},
      group(kept),
    );
    const r = Math.min(box.w, box.h) * 0.23;
    const [x, y] = [n2(box.x + box.w / 2), n2(box.y + box.h / 2)];
    pen.path(
      `M${n2(x - r)} ${n2(y - r)}l${n2(2 * r)} ${n2(2 * r)}m0 ${n2(-2 * r)}l${n2(-2 * r)} ${n2(2 * r)}`,
      ink.faint(0.19),
      1,
      {},
      group(kept.map((v2) => !v2)),
    );
  };
  const kept = (): boolean[] => lots.map((next) => next() >= rate);
  let sent: Matrix[];
  if (maps.length > 0) {
    // At most 100 cells in each of eight maps; in the spatial kinds a whole map goes.
    const room = tiles(maps.length);
    const scaled = maps.map((map) =>
      unit(map)
        .filter((_, i) => i < 10)
        .map((row) => row.slice(0, 10)),
    );
    sent = scaled.map((map, m) => {
      const grid = centred(map, pick(room.at, m), room.size, 0.8);
      const boxes = boxesOf(map, grid);
      const all = kept();
      return map.map((row, i) =>
        row.map((v, j) => {
          const stays = whole ? all : kept();
          draw(pick(boxes, i * row.length + j), v, stays);
          return stays[BEATS - 1] === true ? v : 0;
        }),
      );
    });
  } else {
    const values = pick(unit([numbersOf(inputs[0], FLAT)]), 0);
    const columns = Math.min(25, values.length);
    const size = Math.min(28, 257.5 / columns);
    const rows = Math.ceil(values.length / columns);
    const [left, top] = [128 - (columns * size) / 2, 64 - (rows * size) / 2];
    sent = [
      [
        values.map((v, i) => {
          const stays = kept();
          const x = left + (i % columns) * size;
          const y = top + Math.floor(i / columns) * size;
          draw({ x, y, w: size - 1.5, h: size - 1.5 }, v, stays);
          return stays[BEATS - 1] === true ? v : 0;
        }),
      ],
    ];
  }
  return {
    note: remarks(
      rate === 0
        ? "nothing is left out"
        : `${Math.round(rate * 100)}% left out`,
      whole ? "whole maps at a time" : "",
      rate === 0 ? "" : "only in training",
    ),
    maps: dims.length === (maps.length > 0 ? 3 : 1) ? sent : [],
    ms: BEATS * 1100,
  };
};

const BEFORE = weightRow(24, 121).map((v) => v / 2.2);

/** The weights before, as outlines, and after, in colour. */
const shrinking =
  (
    key: string,
    after: (v: number, factor: number) => number,
    stagger: number,
    said: string,
  ): Draw =>
  ({ pen, ink, set }) => {
    const factor = set.number(key, 0.01, 0, 1e6);
    pen.path("M0 64H256", ink.faint(0.31), 1);
    const gone = BEFORE.map((v, i) => {
      const x = i * 10.7 + 0.8;
      const box = (a: number): Box => ({
        x,
        y: a > 0 ? 64 - a * 60 : 64,
        w: 8.4,
        h: Math.abs(a) * 60,
      });
      const was = box(v);
      pen.rect(was, ink.faint(0.05), { stroke: ink.faint(0.28) });
      const left = after(v, factor);
      const s = 0.15 + i * stagger;
      // Drawn at full size and made smaller from the middle line.
      const share = left / v;
      run(
        pen,
        pen.rect(was, ink.colour),
        [
          { at: s, ease: "smooth" },
          { at: s + 0.25, sy: share },
          { at: 0.91, sy: share, ease: "smooth" },
          { at: 0.98 },
        ],
        [x, 64],
      );
      return Math.abs(left) < 1e-9;
    });
    const zeros = sum(gone.map(Number));
    return {
      note: remarks(
        said,
        zeros > 0 ? `${zeros} of 24 reach 0` : "",
        `strength ${factor}`,
      ),
    };
  };

/** L1 takes the same from every weight, and the small ones reach zero. */
export const l1 = shrinking(
  "l1",
  (v, by) => Math.sign(v) * Math.max(0, Math.abs(v) - by * 26),
  0.012,
  "the same off every weight",
);
/** L2 takes the same part of every weight. */
export const l2 = shrinking(
  "l2",
  (v, by) => v / (1 + by * 66.7),
  0,
  "the same part off every weight",
);

/** The later a block, the more often it is left out. */
export const depth: Draw = ({ pen, ink, set }) => {
  const rate = set.number("drop_prob", 0.1, 0, 1);
  const n = 12;
  const lots = seq(BEATS, (b) => rng(1350000 + b * 170000));
  const skipped = matrix(BEATS, n, (b, i) =>
    pick(lots, b)() < ((i + 1) / n) * rate ? 1 : 0,
  );
  // The still picture is the last beat: with few skips it shows one all the same.
  const still = pick(skipped, BEATS - 1);
  if (rate > 0 && sum(still) === 0) still[n - 3] = 1;
  pen.path("M0 64H256", ink.faint(0.38), 1.5);
  seq(n, (i) => {
    const box = { x: i * 21.4 + 2.6, y: 30, w: 15, h: 68 };
    const on = skipped.map((row) => item(row, i) === 0);
    const held = (part: Part, when: readonly boolean[]): void => {
      if (!when.every(Boolean))
        run(
          pen,
          part,
          when.map((v, b) => ({
            at: b / BEATS,
            opacity: v ? 1 : 0,
            ease: "hold",
          })),
        );
    };
    held(pen.rect(box, ink.colour), on);
    if (on.every(Boolean)) return;
    const out = pen.group();
    pen.rect(
      box,
      ink.ground,
      {
        stroke: ink.faint(0.31),
        "stroke-width": 1.2,
        "stroke-dasharray": "4 3",
      },
      out,
    );
    pen.path(`M${n2(box.x)} 64h15`, ink.faint(0.56), 1.5, {}, out);
    held(
      out,
      on.map((v) => !v),
    );
  });
  seq(BEATS, (b) => {
    trace(
      pen,
      [
        [0, 64],
        [256, 64],
      ],
      (b + 0.04) / BEATS,
      (b + (b === BEATS - 1 ? 0.5 : 0.92)) / BEATS,
    );
  });
  return {
    note: `up to ${Math.round(rate * 100)}% of the time, later blocks more often`,
    ms: BEATS * 1600,
  };
};
