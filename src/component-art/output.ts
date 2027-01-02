/** The answer of a model, by what it predicts. */
import { appear, during, END, run, show } from "./motion.js";
import {
  clamp,
  full,
  item,
  many,
  matrix,
  pick,
  rng,
  seq,
  unitRow,
} from "./numbers.js";
import type { Frame } from "./parts.js";
import type { Draw, Drawn, Scene } from "./scene.js";
import { answerOf } from "./shape.js";

const MS = 6000;

/** One of three answers after another; the last one stays longest. */
const settle = (look: (answer: number) => Omit<Frame, "at">): Frame[] =>
  [0.02, 0.26, 0.36, 0.56, 0.66, 0.92, 1].map((at, i) => ({
    at,
    ...look(pick([0, 0, 1, 1, 2, 2, 0], i)),
    ease: "smooth",
  }));

/** Yes or no: one chance against a half. */
function yesOrNo({ pen, ink }: Scene): Drawn {
  const box = { x: 16, y: 50, w: 224, h: 30 };
  pen.rect(box, ink.off);
  const chances = [0.86, 0.18, 0.64];
  run(
    pen,
    pen.rect(box, ink.colour),
    settle((i) => ({ sx: pick(chances, i) })),
    [16, 50],
  );
  pen.path("M128 40V90", ink.text, 2, { "stroke-dasharray": "4 3" });
  pen.text(16, 104, "no", { anchor: "start", fill: ink.quiet });
  pen.text(240, 104, "yes", { anchor: "end", fill: ink.quiet });
  pen.text(128, 32, "0.5", { fill: ink.quiet, mono: true });
  return { note: "yes or no, split at 0.5", ms: MS };
}

/** The chance of each class, the winner in colour. */
function classes(scene: Scene): Drawn {
  const { pen, ink, set, inputs } = scene;
  const total = set.whole("numClasses", 10);
  if (total === 1) return yesOrNo(scene);
  const random = rng(23);
  const n = Math.min(total, 10);
  const w = Math.min(44, 248 / n);
  const left = (256 - n * w) / 2;
  const answers = seq(3, () => {
    const winner = Math.floor(random() * n);
    return seq(n, (i) => (i === winner ? 1 : 0.08 + random() * 0.38));
  });
  const came = inputs[0]?.maps[0]?.[0];
  // The answer that stays is the real one, when there are numbers to take it from.
  if (came !== undefined)
    answers[2] = unitRow(
      seq(n, (i) => Math.exp(pick(came, i) - Math.max(...came))),
    );
  const winners = answers.map((a) => a.indexOf(1));
  const names =
    total > 10 ? seq(n, () => Math.floor(random() * total)) : undefined;
  seq(n, (i) => {
    const box = { x: left + i * w + 2, y: 8, w: w - 4, h: 96 };
    pen.rect(box, ink.off);
    run(
      pen,
      pen.rect(box, ink.colour),
      settle((a) => ({
        sy: Math.max(0.02, item(answers[a], i)),
        fill: pick(winners, a) === i ? ink.colour : ink.quiet,
      })),
      [box.x, 104],
    );
    const name = pen.text(left + i * w + w / 2, 120, String(names?.[i] ?? i), {
      size: total > 10 ? 7 : 11,
      mono: true,
    });
    run(
      pen,
      name,
      settle((a) => ({ fill: pick(winners, a) === i ? ink.text : ink.quiet })),
    );
  });
  return {
    note:
      total > 10
        ? `the 10 most likely of ${full(total)}`
        : "the most likely class wins",
    maps: [[pick(answers, 2)]],
    ms: MS,
  };
}

/** One number on a line. */
function number({ pen, ink }: Scene): Drawn {
  pen.path(
    `M12 80H244${seq(13, (i) => `M${16 + i * 18.6} 80v${i % 3 ? 5 : 10}`).join("")}`,
    ink.faint(0.7),
    1.2,
  );
  const values = [6.42, 1.87, 9.05];
  const x = (v: number): number => 16 + (v / 12) * 223.2;
  const dot = pen.circle(0, 80, 8, ink.colour);
  Object.assign(dot.attrs, { stroke: ink.ground, "stroke-width": 2 });
  run(
    pen,
    dot,
    settle((i) => ({ x: x(pick(values, i)) })),
  );
  values.forEach((v, i) => {
    during(
      pen,
      pen.text(128, 44, v.toFixed(2), { size: 26, weight: 600, mono: true }),
      pick([0, 0.36, 0.66], i),
      pick([0.28, 0.58, 0.94], i),
    );
  });
  return { note: "one number", maps: [[[9.05]]], ms: MS };
}

/** What lies where in the example picture: 0 is the background. */
const region = (x: number, y: number): number => {
  if (Math.hypot(x - 5, y - 4) < 2.6) return 1;
  if (Math.hypot(x - 11, y - 3) < 1.7) return 2;
  if (y > 5) return 3;
  if (x > 12 && y > 2) return 4;
  return y < 1 && x < 5 ? 5 : 0;
};

/** A class for each pixel. */
function mask({ pen, set }: Scene): Drawn {
  const total = set.whole("numClasses", 10);
  const n = Math.min(total, 6);
  const shades = [0, 0.5, 0.85, 0.3, 0.6, 0.12];
  const kinds = matrix(8, 16, (y, x) => {
    const kind = region(x, y);
    return total === 1 ? (kind === 1 ? 1 : 0) : kind % n;
  });
  const grid = { x: 0.5, y: 0.5, w: 16 };
  pen.places(
    seq(128, (i) => ({
      x: (i % 16) * 16 + 0.5,
      y: Math.floor(i / 16) * 16 + 0.5,
      w: 15,
      h: 15,
    })),
  );
  pen
    .cells(
      kinds.map((row) => row.map((kind) => pick(shades, kind))),
      grid,
    )
    .forEach((row, y) => {
      row.forEach((box, x) => {
        const kind = pick(pick(kinds, y), x);
        const a = total === 1 ? x * 0.035 : kind * 0.11 + x * 0.005;
        show(pen, box, 0.08 + a);
      });
    });
  return {
    note:
      total === 1
        ? "in the mask or not, for each pixel"
        : total > 6
          ? `a class for each pixel, 6 of ${full(total)} drawn`
          : "a class for each pixel",
    maps: [kinds],
    ms: MS,
  };
}

/** The next word, and the line it is added to. */
function nextWord({ pen, ink, set }: Scene): Drawn {
  const vocabulary = set.whole("vocabSize", 10000);
  const bits = vocabulary === 2;
  const words = bits ? ["0", "1"] : ["the", "mat", "a", "my", "its"];
  const said = bits ? ["0", "1", "1"] : ["The", "cat", "sat", "on"];
  const picks = bits ? ["1", "0", "1"] : ["the", "mat", "."];
  const n = words.length;
  const w = n === 2 ? 60 : 44;
  const left = (256 - n * (w + 6)) / 2;
  words.forEach((word, i) => {
    const box = { x: left + i * (w + 6), y: 10, w, h: 44 };
    run(
      pen,
      pen.rect(box, ink.colour),
      settle((s) => ({
        sy: i === s % n ? 1 : 0.12 + ((i * 7 + s * 3) % 5) / 12,
        fill: i === s % n ? ink.colour : ink.quiet,
      })),
      [box.x, 54],
    );
    pen.text(box.x + w / 2, 67, word, {
      size: 10,
      fill: ink.quiet,
      mono: true,
    });
  });
  const line = [...said, ...picks];
  const each = 248 / line.length;
  line.forEach((word, i) => {
    const group = pen.group();
    const fresh = i - said.length;
    pen.rect(
      { x: 5 + i * each, y: 88, w: each - 3, h: 24 },
      fresh < 0 ? ink.off : ink.soft,
      {},
      group,
    );
    pen.text(4 + i * each + each / 2, 104, word, { mono: true }, group);
    if (fresh >= 0) appear(pen, group, 0.16 + fresh * 0.3, [0, -34], 0.08);
  });
  return { note: `the next word, out of ${full(vocabulary)}`, ms: MS };
}

/** A picture that comes out of noise. */
function generated({ pen, ink }: Scene): Drawn {
  const random = rng(23);
  const picture = matrix(8, 16, (y, x) => {
    const side = Math.abs(x - 5);
    if (Math.hypot(x - 11, y - 2) < 1.6) return 0.8;
    if (y > 2 + side * 0.8 && y <= 5) return 0.44;
    return y > 5 ? 0.28 : 0.1;
  });
  pen.cells(picture, { x: 0.5, y: 0.5, w: 16 }).forEach((row) => {
    for (const box of row) {
      const own = String(box.attrs.fill);
      const noise = (at: number): Frame => ({
        at,
        fill: ink.shade(random() * 0.75),
      });
      const start = noise(0.02);
      run(pen, box, [
        start,
        noise(0.16),
        noise(0.3),
        noise(0.44),
        { at: 0.62, fill: own },
        { at: END, fill: own },
        { ...start, at: 1 },
      ]);
    }
  });
  return { note: "a picture, out of noise", maps: [picture], ms: MS };
}

/** What a model answers. */
export const output: Draw = (scene) => {
  switch (answerOf(scene.set)) {
    case "regression":
      return number(scene);
    case "segmentation":
      return mask(scene);
    case "language_modeling":
      return nextWord(scene);
    case "generation":
      return generated(scene);
    default:
      return classes(scene);
  }
};

const KINDS = {
  chat: "the base stays, an adapter learns",
  classifier: "the base learns with a new head",
  pictures: "a picture in, words out",
} as const;

/** A whole model: its blocks, what goes in, what comes out, and what is trained on it. */
export const model: Draw = ({ pen, ink, set }) => {
  const kind = set.choice("kind", "chat", "classifier", "pictures");
  const blocks = set.whole("blocks", 28);
  const n = Math.min(blocks, 28);
  const w = Math.min(40, 150 / n);
  const left = 128 - (n * w) / 2;
  const adapter = kind !== "classifier";
  const wide = Math.max(2, w - 1.5);
  seq(n, (i) => {
    const x = left + i * w + 0.5;
    const lit = 0.18 + (i / n) * 0.45;
    run(
      pen,
      pen.rect(
        { x, y: 30, w: wide, h: 60 },
        adapter ? ink.over(0.66) : ink.colour,
      ),
      [
        { at: lit - 0.03, bright: 1 },
        { at: lit, bright: ink.glow(2.1) },
        { at: lit + 0.08, bright: 1 },
      ],
    );
    if (adapter)
      run(pen, pen.rect({ x, y: 96, w: wide, h: 8 }, ink.colour), [
        { at: lit - 0.02, opacity: 0.35 },
        { at: lit, opacity: 1 },
        { at: END, opacity: 1 },
        { at: 0.99, opacity: 0.35 },
      ]);
  });
  if (adapter) pen.text(128, 118, "adapter", { size: 9, fill: ink.quiet });
  if (kind === "pictures")
    [0.15, 0.2, 0.95, 0.3, 0.55, 0.35, 0.6, 0.7, 0.6].forEach((v, i) => {
      pen.rect(
        { x: 4 + (i % 3) * 11, y: 44 + Math.floor(i / 3) * 11, w: 10, h: 10 },
        ink.shade(v),
      );
    });
  else
    seq(4, (i) => {
      const word = pen.rect(
        { x: 6, y: 32 + i * 15, w: 18 + ((i * 7) % 13), h: 11 },
        ink.faint(0.62),
      );
      appear(pen, word, 0.02 + i * 0.035, [-8, 0]);
    });
  const signal = pen.circle(0, 60, 4, ink.text);
  Object.assign(signal.attrs, { stroke: ink.ground, "stroke-width": 1.5 });
  run(pen, signal, [
    { at: 0.149, x: 34, opacity: 0 },
    { at: 0.15, x: 34, opacity: 1 },
    { at: 0.66, x: 222, opacity: 1 },
    { at: 0.68, x: 222, opacity: 0 },
  ]);
  if (kind === "classifier") {
    pen.rect({ x: 212, y: 26, w: 1.5, h: 68 }, ink.text);
    [0.28, 1, 0.16].forEach((v, i) => {
      const box = { x: 220, y: 34 + i * 20, w: 32, h: 13 };
      pen.rect(box, ink.off);
      run(
        pen,
        pen.rect({ ...box, w: 32 * v }, v === 1 ? ink.colour : ink.quiet),
        [
          { at: 0.66, sx: 0, ease: "smooth" },
          { at: 0.8 },
          { at: END },
          { at: 0.99, sx: 0 },
        ],
        [220, box.y],
      );
    });
  } else
    seq(4, (i) => {
      const word = pen.rect(
        {
          x: 224,
          y: 32 + i * 15,
          w: clamp(14 + ((i * 11) % 15), 0, 30),
          h: 11,
        },
        ink.colour,
      );
      appear(pen, word, 0.64 + i * 0.065, [-10, 0], 0.04);
    });
  return {
    note: blocks > n ? `${n} of ${many(blocks, "block")} drawn` : KINDS[kind],
    ms: MS,
  };
};
