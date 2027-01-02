/** Where numbers come from: a dataset by what it holds, and an input by its shape. */
import { appear, END, run, show } from "./motion.js";
import {
  many,
  matrix,
  part,
  pick,
  remarks,
  rng,
  seq,
  short,
  type Matrix,
} from "./numbers.js";
import type { Part, Pen } from "./parts.js";
import { DIGITS } from "./sample.js";
import type { Draw, Scene } from "./scene.js";
import { kindOf } from "./shape.js";
import type { Dim } from "./signal.js";

/** A place that holds nothing yet. */
const empty = (pen: Pen, x: number, y: number, w: number, h: number): void => {
  const box = pen.frame({ x, y, w, h }, pen.ink.faint(0.6), 1);
  box.attrs["stroke-dasharray"] = "4 3";
};

/** What a dataset is made of: what is drawn for it, and how many rows there are to draw. */
type Examples = (scene: Scene, rows: number) => string;

const ORDER = [6, 3, 9, 0, 7, 1, 8, 4, 2, 5];

const images: Examples = ({ pen, set }, rows) => {
  const count = Math.min(rows, 10);
  const one = count === 1;
  const size = one ? 14 : 8;
  const at = (i: number): [number, number] =>
    one
      ? [93, 15]
      : [
          (i % 5) * 53 + 2 + (5 - Math.min(count, 5)) * 26.5,
          Math.floor(i / 5) * 68 + (count > 5 ? 2 : 36),
        ];
  const shuffled = count === 10 && set.flag("shuffleData", true);
  seq(count, (i) => {
    const [x, y] = at(i);
    const group = pen.group();
    pen.cells(
      pick(DIGITS, i).map((row) => row.map((v) => v * 0.62)),
      { x, y, w: size },
      () => group,
    );
    if (!shuffled) {
      appear(pen, group, 0.04 + i * 0.05, [0, 8]);
      return;
    }
    const a = 0.02 + i * 0.027;
    const [toX, toY] = at(pick(ORDER, i));
    const away = { x: toX - x, y: toY - y };
    run(pen, group, [
      { at: a, opacity: 0, x: 12 },
      { at: a + 0.05, opacity: 1 },
      { at: 0.4, opacity: 1, ease: "smooth" },
      { at: 0.52, opacity: 1, ...away },
      { at: 0.66, opacity: 1, ...away, ease: "smooth" },
      { at: 0.78, opacity: 1 },
      { at: 0.95, opacity: 1 },
      { at: 1, opacity: 0 },
    ]);
  });
  return shuffled ? "examples, then shuffled" : "examples";
};

const texts: Examples = ({ pen, ink }, rows) => {
  const random = rng(11);
  seq(Math.min(rows, 5), (row) => {
    for (let x = 8, token = 0; x < 220; token++) {
      const w = 12 + Math.floor(random() * 30);
      const word = pen.rect(
        { x, y: 6 + row * 25, w: Math.min(w, 248 - x), h: 15 },
        x > 110 ? ink.colour : ink.soft,
      );
      show(pen, word, 0.04 + row * 0.16 + token * 0.018, 0.02);
      x += w + 3;
    }
  });
  return "examples, as a model reads them";
};

const sounds: Examples = ({ pen, ink }, rows) => {
  const random = rng(11);
  const clips = Math.min(rows, 3);
  seq(clips, (c) =>
    seq(60, (i) => {
      const y = clips === 1 ? 64 : 22 + c * 42;
      const h =
        3 +
        Math.abs(Math.sin(i * 0.21 + c * 2)) *
          random() *
          (clips === 1 ? 70 : 30);
      const bar = pen.rect(
        { x: 8 + i * 4, y: y - h / 2, w: 2.4, h },
        ink.colour,
      );
      const a = 0.05 + (i / 60) * 0.8;
      run(pen, bar, [
        { at: a - 0.02, opacity: 0.3 },
        { at: a, opacity: 1 },
        { at: END, opacity: 1 },
        { at: 0.99, opacity: 0.3 },
      ]);
    }),
  );
  const sweep = pen.path("M8 4V124", ink.text, 1.5);
  run(pen, sweep, [
    { at: 0.05 },
    { at: 0.85, x: 240 },
    { at: END, x: 240 },
    { at: 0.99 },
  ]);
  return "clips, played through";
};

const table: Examples = ({ pen, ink, dims }, rows) => {
  const random = rng(11);
  const columns = unknown(dims[0], 10);
  const n = Math.min(columns, 7);
  const more = columns - n;
  const slots = n + (more > 0 ? 1 : 0);
  const w = 240 / Math.max(slots, 2);
  const left = (256 - w * slots) / 2;
  seq(n, (c) => {
    const x = left + c * w;
    pen.rect({ x: x + 1, y: 6, w: w - 2, h: 14 }, ink.soft);
    pen.rect({ x: x + 5, y: 11.5, w: (w - 10) * 0.6, h: 3 }, ink.text);
  });
  if (more > 0) rest(pen, left + n * w + w / 2, 70, more);
  seq(Math.min(rows, 5), (row) => {
    const group = pen.group();
    const y = 24 + row * 20;
    seq(n, (c) => {
      const x = left + c * w;
      pen.rect({ x: x + 1, y, w: w - 2, h: 17 }, ink.off, {}, group);
      pen.rect(
        { x: x + 5, y: y + 6, w: (w - 10) * (0.3 + random() * 0.7), h: 5 },
        c === n - 1 && columns > 1 ? ink.colour : ink.quiet,
        {},
        group,
      );
    });
    appear(pen, group, 0.08 + row * 0.12, [-12, 0]);
  });
  return remarks(part(n, columns, "columns"), "the last column is the target");
};

const videos: Examples = ({ pen, ink }, rows) => {
  const clips = Math.min(rows, 3);
  seq(clips, (c) => {
    const y = clips === 1 ? 46 : 5 + c * 42;
    seq(5, (f) => {
      pen.rect({ x: 10 + f * 48, y, w: 44, h: 34 }, ink.off, {
        stroke: ink.line,
        "stroke-width": 0.8,
      });
      pen.circle(
        18 + f * 54 + c * 2,
        y + 22 - Math.sin((f / 4) * Math.PI) * 12,
        5,
        ink.colour,
      );
    });
    seq(11, (i) =>
      pen.rect({ x: 12 + i * 22, y: y - 3, w: 4, h: 2 }, ink.quiet),
    );
  });
  const tall = clips === 1 ? 34 : 34 + (clips - 1) * 42;
  const cursor = pen.frame(
    { x: 10, y: clips === 1 ? 46 : 5, w: 44, h: tall },
    ink.text,
    1.5,
  );
  run(
    pen,
    cursor,
    seq(5, (f) => ({ at: 0.05 + f * 0.17, x: f * 48, ease: "hold" })),
  );
  return "clips, frame by frame";
};

const files: Examples = ({ pen, ink }, rows) => {
  seq(Math.min(rows, 3), (i) => {
    const [x, y] = [70 + i * 34, 24 + i * 6];
    const group = pen.group();
    const sheet = pen.path(
      `M${x} ${y}h46l16 16v66h-62z`,
      ink.colour,
      1.5,
      {},
      group,
    );
    sheet.attrs.fill = ink.ground;
    pen.path(`M${x + 46} ${y}v16h16`, ink.colour, 1.5, {}, group);
    appear(pen, group, 0.08 + i * 0.14, [0, -16]);
  });
  return "no preview for this kind of data";
};

const EXAMPLES: Readonly<Record<ReturnType<typeof kindOf>, Examples>> = {
  image: images,
  sequence: texts,
  audio: sounds,
  tabular: table,
  feature: table,
  video: videos,
};

/** A dataset by what it holds. */
export const dataset: Draw = (scene) => {
  const { pen, ink, set } = scene;
  const rows = set.whole("rows", 1000, 0);
  if (rows === 0) {
    seq(3, (i) => {
      empty(pen, 8, 10 + i * 38, 240, 32);
    });
    pen.text(128, 68, "no rows yet", { fill: ink.quiet });
    return { note: "no rows yet" };
  }
  const kind = kindOf(set);
  const known = !set.has("inputType") || set.is("inputType", kind);
  const said = (known ? EXAMPLES[kind] : files)(scene, rows);
  return {
    note: remarks(set.has("rows") ? many(rows, "row") : "", said),
    ms: 6000,
    ...(kind === "image" && known
      ? { maps: [pick(DIGITS, 0).map((row) => [...row])] }
      : {}),
  };
};

/** "+42": how many more there are than are drawn. */
const rest = (pen: Pen, x: number, y: number, more: number): void => {
  if (more > 0)
    pen.text(x, y, `+${short(more)}`, { fill: pen.ink.quiet, mono: true });
};

const unknown = (d: Dim | undefined, fallback: number): number => d ?? fallback;

/** Made-up values in the shape of the input, so that a design can be tried on them. */
export const input: Draw = (scene) => {
  const { pen, ink, set, dims } = scene;
  const kind = kindOf(set);
  const random = rng(32);
  const cells: Part[] = [];
  const values: number[] = [];
  const cell = (
    x: number,
    y: number,
    w: number,
    h: number,
    v = random(),
  ): void => {
    values.push(v);
    cells.push(pen.rect({ x, y, w, h }, ink.shade(0.15 + v * 0.6)));
  };
  empty(pen, 2, 2, 252, 124);
  const size = unknown(dims[0], 8);
  let said: string;
  let maps: Matrix[] = [];
  /** How many of `size` fit, where the first one stands, and "+n" after the last. */
  const row = (most: number, w: number): { n: number; left: number } => {
    const n = Math.min(size, most);
    const left = (256 - (n * w + (size > n ? 34 : 0))) / 2;
    rest(pen, left + n * w + 18, 68, size - n);
    return { n, left };
  };
  switch (kind) {
    case "image": {
      const [height, width, channels] = [
        size,
        unknown(dims[1], 8),
        unknown(dims[2], 3),
      ];
      const [rows, columns] = [Math.min(height, 12), Math.min(width, 12)];
      const planes = Math.min(channels, 3);
      const u = Math.min(108 / rows, 108 / columns);
      const behind = (planes - 1) * 9;
      const x = 128 - (columns * u + behind + (channels > planes ? 40 : 0)) / 2;
      const y = 64 - (rows * u) / 2 + (planes - 1) * 2.5;
      for (let i = planes - 1; i > 0; i--)
        pen.rect(
          { x: x + i * 9, y: y - i * 5, w: columns * u, h: rows * u },
          ink.ground,
          { stroke: ink.colour, "stroke-width": 1.2 },
        );
      const map = matrix(rows, columns, () => random());
      map.forEach((line, r) => {
        line.forEach((v, c) => {
          cell(x + c * u, y + r * u, u - 1, u - 1, v);
        });
      });
      rest(pen, x + columns * u + behind + 22, 68, channels - planes);
      maps = [map];
      said = `${height} × ${width}, ${many(channels, "channel")}`;
      break;
    }
    case "audio": {
      const channels = Math.min(unknown(dims[1], 1), 2);
      const n = Math.max(8, Math.min(60, size));
      const w = 236 / n;
      seq(channels, (c) =>
        seq(n, (i) => {
          const h = 6 + random() * (channels === 1 ? 80 : 38);
          const middle = channels === 1 ? 64 : 36 + c * 56;
          cell(10 + i * w, middle - h / 2, Math.max(1.5, w - 1.5), h);
        }),
      );
      said = many(size, "sample");
      break;
    }
    case "sequence": {
      const { n, left } = row(8, 24);
      seq(n, (i) => {
        cell(left + i * 24, 46, 22, 36);
        pen.text(
          left + i * 24 + 11,
          99,
          String(100 + Math.floor(random() * 900)),
          {
            size: 8,
            fill: ink.quiet,
            mono: true,
          },
        );
      });
      said = many(size, "token");
      break;
    }
    case "video": {
      const { n, left } = row(4, 48);
      seq(n, (f) => {
        const x = left + f * 48;
        pen.frame({ x: x - 1, y: 40, w: 46, h: 48 }, ink.line, 1);
        seq(16, (i) => {
          cell(x + (i % 4) * 11, 42 + Math.floor(i / 4) * 11, 10, 10);
        });
      });
      said = many(size, "frame");
      break;
    }
    case "tabular": {
      const { n, left } = row(9, 22);
      seq(n, (i) => {
        cell(left + i * 22, 52, 21, 24);
      });
      said = many(size, "column");
      break;
    }
    default: {
      const n = Math.min(size, 32);
      const { left } = row(32, Math.min(14, 212 / n));
      const w = Math.min(14, 212 / n);
      seq(n, (i) => {
        const v = random();
        const h = 12 + v * 92;
        cell(left + i * w, 116 - h, w - 1.5, h, v);
      });
      said = many(size, "number");
    }
  }
  // New values twice in a loop, then the ones the picture stays with.
  const change = [rng(717), rng(734)];
  cells.forEach((box, i) => {
    const a = 0.03 + (i / cells.length) * 0.2;
    const own = String(box.attrs.fill);
    const [one, two] = change.map((next) => ink.shade(0.15 + next() * 0.6)) as [
      string,
      string,
    ];
    run(pen, box, [
      { at: a, opacity: 0.08, fill: one },
      { at: a + 0.03, opacity: 1, fill: one },
      { at: 0.42, opacity: 1, fill: one },
      { at: 0.48, opacity: 1, fill: two },
      { at: 0.66, opacity: 1, fill: two },
      { at: 0.72, opacity: 1, fill: own },
      { at: END, opacity: 1, fill: own },
      { at: 0.99, opacity: 0.08, fill: one },
    ]);
  });
  const row1 = kind === "tabular" || kind === "feature" || kind === "sequence";
  return {
    note: `made-up values: ${said}`,
    maps: row1 ? [[values]] : maps,
    ms: 6000,
  };
};
