/** What diffusion models are made of: a sampled latent, noise by steps, and guidance. */
import { END, run, shown, trace } from "./motion.js";
import {
  clamp,
  item,
  normal,
  part,
  pick,
  rng,
  seq,
  type Matrix,
} from "./numbers.js";
import { boxesOf, centred, n2, through } from "./parts.js";
import { FIVE } from "./sample.js";
import type { Draw } from "./scene.js";
import { numbersOf, picturesOf } from "./signal.js";

/** For each place a mean, a spread, and one sample from them. */
export const reparameterization: Draw = ({ pen, ink, set }) => {
  const size = set.whole("latent_dim", 20);
  const n = Math.min(size, 16);
  const each = 256 / n;
  const wide = Math.min(18, each - 3);
  const [gauss, even, again] = [normal(rng(52)), rng(53), rng(19)];
  const y = (v: number): number => 64 - clamp(v, -1.3, 1.3) * 46;
  pen.path("M0 64H256", ink.faint(0.25), 1);
  const drawn = seq(n, (i) => {
    const [mean, spread] = [gauss() * 0.55, 0.18 + even() * 0.5];
    const sample = mean + spread * clamp(gauss(), -1.4, 1.4);
    const x = i * each + each / 2;
    const [high, low] = [y(mean + spread), y(mean - spread)];
    pen.rect(
      { x: x - wide / 2, y: high, w: wide, h: low - high },
      ink.over(0.4),
      { stroke: ink.colour, "stroke-width": 1.2 },
    );
    pen.path(`M${n2(x - wide / 2)} ${n2(y(mean))}h${n2(wide)}`, ink.colour, 3);
    const dot = pen.rect({ x: x - 4, y: y(sample) - 4, w: 8, h: 8 }, ink.line);
    const places = seq(3, () => high + again() * (low - high) - y(sample));
    const at = (when: number, to: number) =>
      ({ at: when, y: to, ease: "smooth" }) as const;
    run(pen, dot, [
      at(0.2, 0),
      ...places.flatMap((to, k) => [
        at(0.27 + k * 0.25, to),
        at(0.45 + k * 0.245, to),
      ]),
      at(1, 0),
    ]);
    return sample;
  });
  return { note: part(n, size, "places"), maps: [[drawn]] };
};

/** How much of a picture is left after each of `n` steps. */
function kept(
  kind: "linear" | "cosine",
  n: number,
  from: number,
  to: number,
): (part: number) => number {
  if (kind === "cosine") {
    const curve = (t: number): number =>
      Math.cos((((t + 0.008) / 1.008) * Math.PI) / 2) ** 2;
    return (t) => curve(t) / curve(0);
  }
  // At most 1000 steps are reckoned; each stands for its share of them.
  const steps = Math.min(n, 1000);
  const each = n / steps;
  let left = 1;
  const all = [
    1,
    ...seq(steps, (t) => {
      const beta = from + ((to - from) * t) / Math.max(1, steps - 1);
      return (left *= (1 - beta) ** each);
    }),
  ];
  return (t) => item(all, Math.round(t * steps));
}

/** The same picture at four steps of the noise, over the curve of what is left. */
export const schedule: Draw = ({ pen, ink, set, inputs }) => {
  const kind = set.choice("schedule_type", "linear", "cosine");
  const steps = set.whole("num_timesteps", 1000);
  const left = kept(
    kind,
    steps,
    set.number("beta_start", 0.0001, 0, 0.999),
    set.number("beta_end", 0.02, 0, 0.999),
  );
  const picture = pick(picturesOf(inputs[0], 10, [FIVE]), 0);
  const y = (t: number): number => 121 - left(t) * 46;
  const times = [0, 0.2, 0.4, 0.8];
  const when = (t: number): number => 0.06 + t * 0.7;
  const maps = times.map((t, n): Matrix => {
    const gauss = normal(rng(60 + n));
    return picture.map((row) =>
      row.map((v) =>
        Math.min(
          1,
          Math.abs(
            Math.sqrt(left(t)) * v * 0.8 +
              Math.sqrt(Math.max(0, 1 - left(t))) * gauss() * 0.6,
          ),
        ),
      ),
    );
  });
  const grids = maps.map((map, i) => centred(map, [i * 65.6 + 1, 1], 59, 0.8));
  pen.places(maps.flatMap((map, i) => boxesOf(map, pick(grids, i))));
  maps.forEach((map, i) => {
    const group = shown(pen, when(pick(times, i)), 0.07);
    pen.cells(map, pick(grids, i), () => group);
  });
  pen.path("M0 122H256", ink.faint(0.25), 1);
  const line = seq(65, (i): [number, number] => [i * 4, y(i / 64)]);
  pen.path(through(line), ink.colour, 3);
  times.forEach((t) => {
    const x = t * 248;
    const mark = pen.rect({ x, y: y(t) - 4, w: 8, h: 8 }, ink.line);
    const a = when(t);
    run(
      pen,
      mark,
      [{ at: a - 0.01 }, { at: a + 0.02, sx: 1.7, sy: 1.7 }, { at: a + 0.08 }],
      [x + 4, y(t)],
    );
  });
  trace(pen, line, 0.06, 0.76, { fill: ink.colour, r: 5, until: END });
  return {
    note: `${kind}, ${steps} steps`,
    maps: [pick(maps, 1)],
  };
};

/** From the free answer, past the guided one, as far as the scale says. */
export const guidance: Draw = ({ pen, ink, set, inputs }) => {
  const scale = set.number("guidance_scale", 7.5, 0, 1000);
  const wave = seq(
    16,
    (i) => 0.5 * Math.sin(i * 0.55) + 0.1 * Math.sin(i * 1.9),
  );
  const free = numbersOf(inputs[1], wave).slice(0, 16);
  const guided = numbersOf(
    inputs[0],
    wave.map((v, i) => v + 0.28 * Math.sin(i * 0.8 + 1.2)),
  ).slice(0, 16);
  const n = Math.min(free.length, guided.length);
  const led = (s: number): number[] =>
    seq(n, (i) => item(free, i) + s * (item(guided, i) - item(free, i)));
  const answer = led(scale);
  // The far answer has to fit: everything is drawn against the largest.
  const most = Math.max(1.3, ...[...free, ...guided, ...answer].map(Math.abs));
  const x = (i: number): number => 4 + (i * 247.5) / Math.max(1, n - 1);
  const y = (v: number): number => 64 - (v / most) * 56;
  const way = (values: readonly number[]): string =>
    through(values.slice(0, n).map((v, i) => [x(i), y(v)]));
  const stops = [0, 0, 1, 1, scale, scale, 0];
  const times = [0, 0.1, 0.25, 0.42, 0.65, 0.93, 1];
  pen.path("M0 64H256", ink.faint(0.19), 1);
  seq(n, (i) => {
    const pull = (s: number): string =>
      `M${n2(x(i))} ${n2(y(item(free, i)))}L${n2(x(i))} ${n2(y(item(led(s), i)))}`;
    const line = pen.path(pull(scale), ink.colour, 1, { opacity: 0.4 });
    run(
      pen,
      line,
      stops.map((s, k) => ({ at: pick(times, k), d: pull(s), ease: "smooth" })),
    );
  });
  pen.path(way(free), ink.faint(0.5), 2);
  pen.path(way(guided), ink.over(1), 2, { "stroke-dasharray": "5 4" });
  const far = pen.path(way(answer), ink.colour, 4);
  run(
    pen,
    far,
    stops.map((s, k) => ({
      at: pick(times, k),
      d: way(led(s)),
      ease: "smooth",
    })),
  );
  return {
    note: `${scale} times the way from free to guided`,
    maps: [[answer]],
  };
};
