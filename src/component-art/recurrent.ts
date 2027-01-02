/** LSTM and GRU: what each one keeps, and which of its gates change that. */
import { during, drawn, run, show } from "./motion.js";
import {
  item,
  many,
  matrix,
  pick,
  remarks,
  rng,
  seq,
  short,
  sum,
  weights,
} from "./numbers.js";
import { bend, type Frame, type Part } from "./parts.js";
import type { Draw } from "./scene.js";
import { stepsOf } from "./signal.js";

const STEPS = 4;
/** One step of time takes this much of the loop. */
const EACH = 0.93 / STEPS;

type Kind = "lstm" | "gru";

/** What happens in one step of time. */
interface Step {
  /** When it starts. */
  a: number;
  /** What is new, for each cell of the memory. */
  news: number[];
  /** The cells that are let go. */
  drop: boolean[];
  /** What goes out. */
  seen: number[];
}

/** The gates of each kind: name, place, width and when in a step it acts. */
const GATES: Readonly<
  Record<Kind, readonly [string, number, number, number][]>
> = {
  lstm: [
    ["forget", 66, 44, 0.14],
    ["write", 118, 44, 0.38],
    ["read", 170, 44, 0.6],
  ],
  gru: [
    ["reset", 80, 52, 0.14],
    ["update", 148, 52, 0.5],
  ],
};

const recurrent =
  (kind: Kind): Draw =>
  ({ pen, ink, set, inputs }) => {
    const lstm = kind === "lstm";
    const units = set.whole("units", 128);
    const layers = set.whole("numLayers", 1, 1, 1000);
    const both = lstm && set.flag("bidirectional", false);
    const every = set.flag("returnSequences", true);
    const n = Math.min(units, 8);
    const w = Math.min(18, 144 / n);
    const left = 140 - (n * w) / 2;
    const middle = left + (n * w) / 2;
    const random = rng(lstm ? 5 : 9);
    const shade = (v: number): string => (v > 0 ? ink.shade(v * 0.8) : ink.off);

    const linked = inputs[0]?.maps.length ?? 0;
    const read = stepsOf(inputs[0], STEPS, 16, () => []);
    const mix = weights(n, 16, lstm ? 75 : 81);
    const value = (s: number, i: number): number =>
      linked > 0
        ? Math.abs(
            Math.tanh(
              sum(
                pick(mix, i).map((v, j) => v * item(read[s % read.length], j)),
              ),
            ),
          )
        : 0.25 + random() * 0.6;

    // The memory after every gate of every step: a cell changes only when a gate acts on it.
    let now = seq(n, (i) => value(0, i));
    const first = now;
    const moves: [at: number, memory: number[]][] = [];
    const act = (at: number, next: (v: number, i: number) => number): void => {
      moves.push([at - 0.02, now]);
      now = now.map(next);
      moves.push([at + 0.02, now]);
    };
    const steps = seq(STEPS, (s): Step => {
      const a = s * EACH + 0.01;
      const drop = seq(n, () => (n === 1 ? s % 2 === 0 : random() < 0.35));
      const add = drop.map((gone) => n === 1 || gone || random() < 0.2);
      const news = seq(n, (i) => value(s, i));
      if (lstm) {
        act(a + EACH * 0.22, (v, i) => (drop[i] === true ? 0 : v));
        act(a + EACH * 0.46, (v, i) => (add[i] === true ? item(news, i) : v));
      } else
        act(a + EACH * 0.62, (v, i) =>
          add[i] === true ? v * 0.3 + item(news, i) * 0.7 : v,
        );
      const seen = now.map((v, i) => (lstm && i % 2 !== s % 2 ? v * 0.35 : v));
      return { a, news, drop, seen };
    });

    const label = (
      x: number,
      y: number,
      words: string,
      anchor: "start" | "end" = "end",
      fill = ink.quiet,
    ): void => {
      pen.text(x, y, words, { size: 9, anchor, fill });
    };
    // Layers lie behind each other, a frame for each, at most three.
    const behind = Math.min(layers, 4) - 1;
    seq(behind, (i) => {
      const o = (behind - i) * 3;
      pen.rect({ x: left + o, y: 8 - o, w: n * w - 2, h: 16 }, ink.ground, {
        stroke: ink.colour,
        opacity: 0.6,
      });
    });
    const right = left + n * w + 14;
    if (layers > 1) label(right, 8, `× ${layers}`, "start", ink.text);
    if (units > n) label(right, 20, `+${short(units - n)}`, "start");
    label(left - 6, 19, lstm ? "long memory" : "memory");
    seq(n, (i) => {
      const box = { x: left + i * w, y: 8, w: w - 2, h: 16 };
      pen.rect(box, ink.ground);
      const fill = (memory: readonly number[]): string =>
        shade(item(memory, i));
      run(pen, pen.rect(box, fill(now)), [
        { at: 0, fill: fill(first) },
        ...moves.map(([at, memory]) => ({ at, fill: fill(memory) })),
        { at: 0.95, fill: fill(now) },
        { at: 1, fill: fill(first) },
      ]);
    });

    const top = lstm ? 38 : 50;
    const under = pen.group();
    for (const [name, x, wide, from] of GATES[kind]) {
      const box = { x, y: top, w: wide, h: 16 };
      pen.path(
        bend(x + wide / 2, top, middle, 24),
        ink.faint(0.25),
        1,
        {},
        under,
      );
      pen.rect(box, ink.ground, { stroke: ink.colour, "stroke-width": 1.2 });
      pen.text(x + wide / 2, top + 11, name, { size: 9 });
      const lit = pen.group();
      pen.rect(box, ink.colour, {}, lit);
      pen.text(
        x + wide / 2,
        top + 11,
        name,
        { size: 9, fill: ink.ground, weight: 700 },
        lit,
      );
      run(pen, lit, [
        { at: 0, opacity: 0 },
        ...steps.flatMap(({ a }): Frame[] => {
          const at = a + EACH * from;
          return [
            { at, opacity: 0 },
            { at: at + 0.01, opacity: 1 },
            { at: at + EACH * 0.2, opacity: 1 },
            { at: at + EACH * 0.2 + 0.01, opacity: 0 },
          ];
        }),
      ]);
    }
    if (!lstm) {
      // A candidate is made from what reset lets through; then update mixes it in.
      label(left - 6, 39, "candidate");
      pen.places(seq(n, (i) => ({ x: left + i * w, y: 32, w: w - 2, h: 9 })));
      for (const { a, news, drop } of steps) {
        const row = pen.group();
        news.forEach((v, i) => {
          pen.rect(
            { x: left + i * w, y: 32, w: w - 2, h: 9 },
            shade(drop[i] === true ? v * 0.5 : v),
            {},
            row,
          );
        });
        during(pen, row, a + EACH * 0.32, a + EACH * 0.72);
      }
    }

    const at = (s: number): number => 86 + s * 36;
    label(at(0) - 18, 90, "output");
    steps.forEach(({ a, seen }, s) => {
      const kept = every || s === STEPS - 1;
      const column = pen.group();
      const back = pick(steps, STEPS - 1 - s).seen;
      seq(3, (j) => {
        const y = 72 + j * 10;
        const one = (x: number, wide: number, v: number): Part =>
          pen.rect(
            { x, y, w: wide, h: 9 },
            shade(v),
            kept ? {} : { opacity: 0.25 },
            column,
          );
        const v = pick(seen, j * 3);
        if (both) {
          one(at(s) - 11, 10, v);
          one(at(s) + 1, 10, pick(back, j * 3));
        } else one(at(s) - 11, 22, v);
      });
      if (!kept)
        pen.frame(
          { x: at(s) - 11, y: 72, w: 22, h: 29 },
          ink.line,
          0.8,
          column,
        ).attrs["stroke-dasharray"] = "3 3";
      const out = a + EACH * (lstm ? 0.66 : 0.78);
      show(pen, column, out, 0.03);
      const [x, y] = lstm ? [192, 54] : [middle, 24];
      const way = pen.path(bend(x, y, at(s), 72), ink.colour, 1.5, {}, under);
      drawn(pen, way, out - 0.04, out + EACH * 0.18);
    });

    // The input, a step at a time; reading both ways starts from the two ends.
    label(at(0) - 18, 121, "input");
    seq(STEPS, (s) => {
      pen.rect({ x: at(s) - 11, y: 112, w: 22, h: 12 }, ink.off, {
        stroke: ink.line,
        "stroke-width": 0.8,
      });
    });
    seq(STEPS, (s) => {
      const box = { x: at(s) - 11, y: 112, w: 22, h: 12 };
      const time = (from: number): [number, number] => [
        from * EACH + 0.01,
        (from + 1) * EACH,
      ];
      during(pen, pen.rect(box, ink.colour), ...time(s));
      if (both)
        during(pen, pen.frame(box, ink.colour, 2), ...time(STEPS - 1 - s));
    });
    if (both) label(at(3) + 18, 121, "⇄", "start", ink.text);
    const last = pick(steps, STEPS - 1).seen;
    return {
      note:
        remarks(
          every ? "" : "only the output of the last step leaves",
          both ? "read forwards and backwards" : "",
          layers > 1 ? `${many(layers, "layer")}, each feeding the next` : "",
        ) ||
        (lstm
          ? "a long memory beside a short output"
          : "one memory, which is also the output"),
      maps: every
        ? [matrix(STEPS, n, (s, i) => item(steps[s]?.seen, i))]
        : [[last]],
      ms: 10000,
      still: 0.905,
    };
  };

export const lstm: Draw = recurrent("lstm");
export const gru: Draw = recurrent("gru");
