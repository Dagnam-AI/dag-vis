/** What one component sends to the next: a shape, and a few example numbers in it. */
import { VisError } from "../core/index.js";
import { describeValue } from "../core/validate.js";
import { pick, seq, thinned, type Matrix } from "./numbers.js";

/** A size; `null` is one that is not known. */
export type Dim = number | null;

/** What a link carries. */
export interface Signal {
  /**
   * The shape without the batch, channels last: `[height, width, channels]` for a picture,
   * `[steps, width]` for a sequence, `[width]` for one row.
   */
  dims: readonly Dim[];
  /**
   * Example numbers: one matrix per channel for a picture, one of steps by width for a
   * sequence, one with a single row for a row. Without them the picture makes its own.
   */
  maps?: readonly (readonly (readonly number[])[])[];
  /** The numbers before pooling made them fewer; unpooling finds in them where each one was. */
  before?: readonly (readonly (readonly number[])[])[];
}

/** The most that is ever drawn of anything: 8 maps, and 200 cells in each. */
export const MOST_MAPS = 8;
const MOST_CELLS = 200;
const MOST_INPUTS = 64;
const MOST_DIMS = 8;

const bad = (name: string, what: string, v: unknown): never => {
  throw new VisError(`${name} must be ${what}, got ${describeValue(v)}`);
};

function readDims(name: string, v: unknown): Dim[] {
  if (!Array.isArray(v) || v.length > MOST_DIMS)
    return bad(name, `a list of at most ${MOST_DIMS} sizes`, v);
  return v.map((size: unknown, i) =>
    size === null || (Number.isSafeInteger(size) && (size as number) > 0)
      ? (size as Dim)
      : bad(`${name}[${i}]`, "a whole number above 0, or null", size),
  );
}

/** At most eight maps, each thinned to what can be drawn, and rows of one length. */
function readMaps(name: string, v: unknown): Matrix[] {
  if (!Array.isArray(v)) return bad(name, "a list of matrices", v);
  return v.slice(0, MOST_MAPS).map((map: unknown, m) => {
    const at = `${name}[${m}]`;
    if (!Array.isArray(map) || !map.every(Array.isArray))
      return bad(at, "a list of rows", map);
    const width = (map[0] as unknown[] | undefined)?.length ?? 0;
    if (width === 0) return bad(at, "a matrix with numbers in it", map);
    for (const row of map as unknown[][]) {
      if (row.length !== width) bad(at, "rows of one length", row);
      const odd = row.find((n) => !Number.isFinite(n));
      if (odd !== undefined) bad(at, "finite numbers", odd);
    }
    return thinned(
      map as Matrix,
      map.length === 1 ? 1 : 16,
      map.length === 1 ? MOST_CELLS : 32,
    );
  });
}

/** An input, checked and cut to what is used. */
export interface Input {
  dims: Dim[];
  maps: Matrix[];
  before: Matrix[];
}

/** JS callers can pass anything, so the links are checked. */
export function readSignals(v: unknown): Input[] {
  if (!Array.isArray(v)) return bad("inputs", "a list", v);
  return v.slice(0, MOST_INPUTS).map((signal: unknown, i) => {
    const name = `inputs[${i}]`;
    if (typeof signal !== "object" || signal === null)
      return bad(name, "an object { dims, maps? }", signal);
    const {
      dims,
      maps = [],
      before = [],
    } = signal as Partial<Record<keyof Signal, unknown>>;
    return {
      dims: readDims(`${name}.dims`, dims),
      maps: readMaps(`${name}.maps`, maps),
      before: readMaps(`${name}.before`, before),
    };
  });
}

/** The maps of a picture, each at most `side` by `side`; `example` when none came in. */
export const picturesOf = (
  input: Input | undefined,
  side: number,
  example: readonly Matrix[],
): Matrix[] =>
  (input && input.dims.length > 2 && input.maps.length > 0
    ? input.maps
    : example
  ).map((map) => thinned(map, side, side));

/** The steps of a sequence; `example` when none came in. */
export const stepsOf = (
  input: Input | undefined,
  rows: number,
  columns: number,
  example: () => Matrix,
): Matrix => {
  const map = input?.dims.length === 2 ? input.maps[0] : undefined;
  return thinned(map ?? example(), rows, columns);
};

/** All numbers that came in, in one row of at most 200; `example` when none did. */
export const numbersOf = (
  input: Input | undefined,
  example: readonly number[],
): number[] => {
  const all = input?.maps.flat(2) ?? [];
  const source = all.length > 0 ? all : example;
  const n = Math.min(source.length, MOST_CELLS);
  return seq(n, (i) => pick(source, Math.floor((i * source.length) / n)));
};

/** "[10, 10, 8]"; a size that is not known is "?", and so is a whole shape. */
export const shapeText = (dims: readonly Dim[]): string =>
  dims.length === 0 ? "?" : `[${dims.map((d) => d ?? "?").join(", ")}]`;
