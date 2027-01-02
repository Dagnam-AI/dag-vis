/** Timestep Embedding: one step number, read off waves of different speeds. */
import { during, run } from "./motion.js";
import { full, pick, rng, seq } from "./numbers.js";
import { n2, through, type Frame, type Look } from "./parts.js";
import type { Draw } from "./scene.js";

/** The steps the loop stops at. */
const AT = [40, 260, 640, 950];

/** The looks of the loop: at each stop held, then on to the next. */
const ride = (look: (t: number) => Look): Frame[] => [
  ...AT.flatMap((t, i): Frame[] => {
    const next = pick(AT, i + 1);
    return [
      { at: i / 4, ...look(t) },
      { at: i / 4 + 0.15, ...look(t) },
      ...seq(12, (j): Frame => {
        const u = (j + 1) / 13;
        const gone = u * u * (3 - 2 * u);
        return { at: i / 4 + 0.15 + u * 0.1, ...look(t + (next - t) * gone) };
      }),
    ];
  }),
  { at: 1, ...look(pick(AT, 0)) },
];

/** The same for a cell that only changes its shade, `late` after the step has moved. */
const change = (fill: (stop: number) => string, late: number): Frame[] => [
  ...AT.flatMap((_, i): Frame[] => [
    { at: i / 4 + (i > 0 ? late : 0), fill: fill(i) },
    { at: i / 4 + 0.15 + late / 2, fill: fill(i) },
  ]),
  { at: 1, fill: fill(0) },
];

export const timestep: Draw = ({ pen, ink, set }) => {
  const size = set.whole("time_dim", 128);
  const period = set.number("max_period", 10000, 1, 1e12);
  const hidden = set.whole("hidden_dim", 512);
  const half = Math.max(1, Math.floor(Math.min(size, 32) / 2));
  // The longer the longest period, the slower the last wave.
  const slow = Math.min(4, Math.max(0.25, 2 / (Math.log10(period + 1) - 1)));
  const turns = (f: number): number => 8 * (slow / 8) ** f;
  const angle = (t: number, f: number): number =>
    (2 * Math.PI * turns(f) * t) / 999;
  const x = (t: number): number => 12 + (t / 999) * 232;

  pen.text(12, 12, "step", { size: 9, anchor: "start", fill: ink.quiet });
  AT.forEach((t, i) => {
    during(
      pen,
      pen.text(40, 13, String(t), {
        size: 13,
        weight: 700,
        anchor: "start",
        mono: true,
      }),
      i / 4 + (i > 0 ? 0.02 : 0),
      (i + 1) / 4 - 0.02,
    );
  });
  pen.rect({ x: 88, y: 8, w: 156, h: 2 }, ink.faint(0.35));
  run(
    pen,
    pen.circle(0, 9, 4, ink.text),
    ride((t) => ({ x: n2(88 + (t / 999) * 156) })),
  );
  const rows = [
    [0, 32],
    [0.5, 53],
    [1, 74],
  ] as const;
  const wave = (t: number, [f, y]: readonly [number, number]): number =>
    n2(y - Math.sin(angle(t, f)) * 9);
  for (const row of rows) {
    pen.path(`M12 ${row[1]}H244`, ink.faint(0.3), 0.6);
    const line = seq(117, (i): [number, number] => {
      const t = (i / 116) * 999;
      return [x(t), wave(t, row)];
    });
    pen.path(through(line), ink.colour, 1.8);
  }
  run(
    pen,
    pen.path("M0 20V84", ink.text, 1.2),
    ride((t) => ({ x: n2(x(t)) })),
  );
  for (const row of rows) {
    const dot = pen.circle(0, 0, 4, ink.text);
    Object.assign(dot.attrs, { stroke: ink.ground, "stroke-width": 1.5 });
    run(
      pen,
      dot,
      ride((t) => ({ x: n2(x(t)), y: wave(t, row) })),
    );
  }

  // Cosines in the first half, sines in the second.
  const n = half * 2;
  const wide = 232 / n;
  seq(n, (i) => {
    const f = (i % half) / Math.max(1, half - 1);
    const fill = (stop: number): string => {
      const v = angle(pick(AT, stop), f);
      return ink.shade(((i < half ? Math.cos(v) : Math.sin(v)) + 1) * 0.4);
    };
    const box = { x: 12 + i * wide, y: 90, w: wide - 1, h: 14 };
    run(pen, pen.rect(box, fill(3)), change(fill, 0.03));
  });
  // The same step after two dense layers, as wide as the hidden size.
  const out = Math.min(hidden, 24);
  const each = 232 / out;
  const random = rng(53);
  pen.text(128, 112, "2 layers ↓", { size: 8, fill: ink.quiet });
  const answer = seq(out, (i) => {
    const values = AT.map(() => random());
    const fill = (stop: number): string => ink.shade(pick(values, stop) * 0.8);
    const box = { x: 12 + i * each, y: 115, w: each - 1, h: 11 };
    run(pen, pen.rect(box, fill(3)), change(fill, 0.07));
    return pick(values, 3);
  });
  return {
    note: `${full(size)} in, 2 layers, ${full(hidden)} out`,
    maps: [[answer]],
    ms: 9000,
  };
};
