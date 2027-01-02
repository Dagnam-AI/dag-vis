import { VisError } from "../core/errors.js";

/** From 0 to 1 in, from 0 to 1 out. */
export type Ease = (x: number) => number;

const clamp = (x: number): number => Math.min(1, Math.max(0, x));
/** Halvings of the search in `bezier`: 2^-40 is far below a pixel. */
const HALVINGS = 40;

/** A CSS `cubic-bezier`, for x1 and x2 in 0..1. */
export function bezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const at = (t: number, a: number, b: number): number =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < HALVINGS; i++) {
      const t = (low + high) / 2;
      if (at(t, x1, x2) < x) low = t;
      else high = t;
    }
    return at((low + high) / 2, y1, y2);
  };
}

/**
 * The five ways a thing moves. `inOut` for what goes from one place to another,
 * `out` for what arrives, `into` for what leaves, `camera` for the camera (no
 * corner in speed or acceleration at either end), `linear` for what never stops.
 */
export const EASE = {
  linear: clamp,
  inOut: bezier(0.65, 0, 0.35, 1),
  out: bezier(0.16, 1, 0.3, 1),
  into: bezier(0.5, 0, 0.9, 0.5),
  camera: (x: number): number => {
    const v = clamp(x);
    // rounding can make it a hair more than 1, and a camera refuses that
    return clamp(v * v * v * (v * (6 * v - 15) + 10));
  },
} as const satisfies Record<string, Ease>;

/** How far a move is at second `t`: 0 before `from`, 1 after `from + seconds`. A move of no length is a cut. */
export const progress = (
  t: number,
  from: number,
  seconds: number,
  ease: Ease = EASE.inOut,
): number => (seconds > 0 ? ease((t - from) / seconds) : Number(t >= from));

/** 1 between two seconds, coming in over `enter` and going after `to` over `leave`. */
export const during = (
  t: number,
  from: number,
  to: number,
  enter = 0.32,
  leave = 0.24,
): number => progress(t, from, enter, EASE.out) * (1 - progress(t, to, leave));

/** One stop of `keyframes`: the second, the value there, and how it is reached. */
export type Stop = readonly [at: number, value: number, ease?: Ease];

/** The value at second `t` between stops in order of time. */
export function keyframes(t: number, stops: readonly Stop[]): number {
  const first = stops[0];
  if (first === undefined) throw new VisError("keyframes needs a stop");
  let before = first;
  for (const stop of stops) {
    if (t < stop[0]) {
      if (stop === first) return first[1];
      const part = (t - before[0]) / (stop[0] - before[0]);
      return before[1] + (stop[1] - before[1]) * (stop[2] ?? EASE.inOut)(part);
    }
    before = stop;
  }
  return before[1];
}

/**
 * The value at second `t` on one smooth way through all the points, in order of
 * time: it starts and ends at rest, and does not stop at the points between.
 * `keyframes` is for a thing that arrives; this is for a camera that keeps moving.
 * It never goes past a point: it turns round only at a point.
 */
export function glide(
  t: number,
  points: readonly (readonly [at: number, value: number])[],
): number {
  const first = points[0];
  if (first === undefined) throw new VisError("glide needs a point");
  let before = first;
  const legs = points.slice(1).map((to) => {
    const from = before;
    if (!(to[0] > from[0]))
      throw new VisError("the points of glide must be in order of time");
    before = to;
    return { from, to, slope: (to[1] - from[1]) / (to[0] - from[0]) };
  });
  if (t <= first[0]) return first[1];
  const i = legs.findIndex(({ to }) => t < to[0]);
  const leg = legs[i];
  if (leg === undefined) return before[1];
  // the speed at a point: none at the ends and where the way turns round, else between the speeds on both sides
  const speed = (a = 0, b = 0): number =>
    a * b > 0 ? (2 * a * b) / (a + b) : 0;
  const { from, to, slope } = leg;
  const seconds = to[0] - from[0];
  const x = (t - from[0]) / seconds;
  return (
    from[1] +
    (to[1] - from[1]) * x * x * (3 - 2 * x) +
    seconds *
      x *
      (1 - x) *
      (speed(legs[i - 1]?.slope, slope) * (1 - x) -
        speed(slope, legs[i + 1]?.slope) * x)
  );
}

/** The first frame that shows something which happens at second `t`. */
export const frameOf = (t: number, fps: number): number =>
  Math.max(0, Math.ceil(t * fps - 1e-6));
