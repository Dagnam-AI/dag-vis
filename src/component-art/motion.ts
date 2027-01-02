/** Movement: keyframes on the parts of a picture, and the picture at any moment of its loop. */
import { clamp, pick } from "./numbers.js";
import { blend } from "./palette.js";
import {
  n2,
  type Box,
  type Frame,
  type Look,
  type Mover,
  type Part,
  type Pen,
} from "./parts.js";

/** Until here a loop keeps what it built; then it clears for the next one. */
export const END = 0.93;
/** The moment a picture is drawn at when it does not move: everything is in place. */
export const STILL = 0.9;

type Point = readonly [x: number, y: number];

const REST = { x: 0, y: 0, sx: 1, sy: 1, turn: 0, bright: 1, dash: 0 };

/** Moves a part. Frames are brought in order, and hold at both ends of the loop. */
export function run(
  pen: Pen,
  part: Part,
  frames: readonly Frame[],
  origin: Point = [0, 0],
): void {
  const keys = new Set(frames.flatMap((f) => Object.keys(f)));
  const rest: Record<string, unknown> = {
    ...REST,
    opacity: part.attrs.opacity ?? 1,
    fill: part.attrs.fill,
  };
  const base = Object.fromEntries(
    Object.entries(rest).filter(([key]) => keys.has(key)),
  );
  // Never backwards: sums of fractions can land a hair apart.
  let last = 0;
  const ordered = frames.map((f) => ({
    ...base,
    ...f,
    at: (last = clamp(f.at, last, 1)),
  }));
  const [first, final] = [ordered[0], ordered.at(-1)] as [Frame, Frame];
  if (first.at > 0) ordered.unshift({ ...first, at: 0 });
  if (final.at < 1) ordered.push({ ...final, at: 1 });
  part.mover = pen.movers.push({ origin, frames: ordered }) - 1;
}

/** Comes at `a`, stays, and leaves before the loop starts again. */
export function show(pen: Pen, part: Part, a: number, d = 0.04, low = 0): void {
  const opacity = Number(part.attrs.opacity ?? 1);
  run(pen, part, [
    { at: a, opacity: low },
    { at: a + d, opacity },
    { at: END, opacity },
    { at: 0.99, opacity: low },
  ]);
}

/** A group that comes at `a`. */
export function shown(pen: Pen, a: number, d = 0.03, into?: Part): Part {
  const group = pen.group(into);
  show(pen, group, a, d);
  return group;
}

/** There only between `a` and `b`. */
export function during(
  pen: Pen,
  part: Part,
  a: number,
  b: number,
  opacity = 1,
): void {
  run(pen, part, [
    { at: 0, opacity: 0, ease: "hold" },
    { at: a, opacity, ease: "hold" },
    { at: b, opacity: 0 },
  ]);
}

/** Comes in from a little way off. */
export function appear(
  pen: Pen,
  part: Part,
  a: number,
  [x, y]: Point = [0, 8],
  d = 0.06,
): void {
  run(pen, part, [
    { at: a, opacity: 0, x, y, ease: "smooth" },
    { at: a + d, opacity: 1 },
    { at: END, opacity: 1 },
    { at: 0.99, opacity: 0 },
  ]);
}

/** A part drawn in its own box leaves the place and size `from`, seen from `seen` on. */
export function fly(
  pen: Pen,
  part: Part,
  from: Box,
  a: number,
  b: number,
  seen = a - 0.01,
): void {
  const [x, y, w, h] = ["x", "y", "width", "height"].map((key) =>
    Number(part.attrs[key]),
  ) as [number, number, number, number];
  const there = {
    x: from.x - x,
    y: from.y - y,
    sx: from.w / w,
    sy: from.h / h,
  };
  run(
    pen,
    part,
    [
      { at: seen, ...there, opacity: 0 },
      { at: seen + 0.01, ...there, opacity: 1 },
      { at: a, ...there, opacity: 1, ease: "smooth" },
      { at: b, opacity: 1 },
      { at: END, opacity: 1 },
      { at: 0.99, opacity: 0 },
    ],
    [x, y],
  );
}

/** Steps through places between `a` and `b`, and is gone before and after. */
export function walk(
  pen: Pen,
  part: Part,
  points: readonly Point[],
  a = 0.04,
  b = 0.88,
): void {
  const last = pick(points, points.length - 1);
  const [x, y] = pick(points, 0);
  run(pen, part, [
    { at: 0, x, y, opacity: 0, ease: "hold" },
    ...points.map(([px, py], i): Frame => ({
      at: a + (i * (b - a)) / points.length,
      x: px,
      y: py,
      opacity: 1,
      ease: "hold",
    })),
    { at: b, x: last[0], y: last[1], opacity: 0 },
  ]);
}

/** How a travelling dot looks. */
export interface Dot {
  fill?: string;
  r?: number;
  /** How long it stays where it arrived. */
  until?: number;
}

/** A dot that goes along points between `a` and `b`. */
export function trace(
  pen: Pen,
  points: readonly Point[],
  a: number,
  b: number,
  { fill = pen.ink.text, r = 4, until = b }: Dot = {},
): void {
  const dot = pen.circle(0, 0, r, fill);
  dot.attrs.stroke = pen.ink.ground;
  dot.attrs["stroke-width"] = 1.5;
  const steps = points.map(([x, y], i) => {
    const [fromX, fromY] = pick(points, Math.max(0, i - 1));
    return Math.hypot(x - fromX, y - fromY);
  });
  const length = steps.reduce((total, step) => total + step, 0) || 1;
  let gone = 0;
  const looks = points.map(([x, y], i): Frame => {
    gone += pick(steps, i);
    return { at: a + ((b - a) * gone) / length, x, y, opacity: 1 };
  });
  const [first, last] = [looks[0], looks.at(-1)] as [Frame, Frame];
  run(pen, dot, [
    { ...first, at: a - 0.001, opacity: 0 },
    ...looks,
    { ...last, at: until },
    { ...last, at: until + 0.02, opacity: 0 },
  ]);
}

/** A line that draws itself at `a` and is gone after `b`. */
export function drawn(pen: Pen, path: Part, a: number, b: number): void {
  Object.assign(path.attrs, { pathLength: 1, "stroke-dasharray": 1 });
  run(pen, path, [
    { at: a - 0.004, opacity: 0, dash: 1 },
    { at: a, dash: 1, ease: "smooth" },
    { at: a + 0.06 },
    { at: b },
    { at: b + 0.04, opacity: 0 },
  ]);
}

/** The curve of "smooth", cubic-bezier(0.65, 0, 0.35, 1), by halving. */
export const SMOOTH = [0.65, 0, 0.35, 1] as const;
function smooth(t: number): number {
  const curve = (p: number, q: number, s: number): number =>
    3 * p * s * (1 - s) ** 2 + 3 * q * s * s * (1 - s) + s ** 3;
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (curve(SMOOTH[0], SMOOTH[2], middle) < t) low = middle;
    else high = middle;
  }
  return curve(SMOOTH[1], SMOOTH[3], low);
}

const between = (from: number, to: number, t: number): number =>
  from + (to - from) * t;

/** Two ways with the same commands: every number in them part of the way. */
function morphed(from: string, to: string, t: number): string {
  const numbers = Array.from(to.matchAll(/-?\d+(\.\d+)?/g), ([v]) => Number(v));
  let i = 0;
  return from.replace(/-?\d+(\.\d+)?/g, (v) =>
    String(n2(between(Number(v), pick(numbers, i++), t))),
  );
}

/** What a mover makes of its part at a moment of the loop, 0 to 1. */
export function lookAt({ frames }: Mover, t: number): Look {
  const next = frames.findIndex((f) => f.at > t);
  const [from, to] = (
    next === -1
      ? [frames.at(-1), frames.at(-1)]
      : [frames[next - 1], frames[next]]
  ) as [Frame, Frame];
  const { at, ease, ...look } = from;
  if (to === from || ease === "hold") return look;
  const even = (t - at) / (to.at - at);
  const k = ease === "smooth" ? smooth(even) : even;
  const moved = Object.entries(look).map(([key, v]: [string, unknown]) => {
    const w = to[key as keyof Look];
    if (typeof v === "number") return [key, between(v, Number(w), k)];
    const change = key === "d" ? morphed : blend;
    return [key, change(String(v), String(w), k)];
  });
  return Object.fromEntries(moved) as Look;
}
