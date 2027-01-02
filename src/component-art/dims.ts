/** Reckoning with shapes: a size that is not known stays not known. */
import { pick } from "./numbers.js";
import type { Settings } from "./settings.js";
import type { Dim } from "./signal.js";

/** A shape, or in one sentence why there is none. */
export type Shape = Dim[] | string;

/** How a component turns settings and shapes into a shape. */
export type Rule = (set: Settings, inputs: readonly Dim[][]) => Shape;

export const known = (d: Dim, f: (d: number) => Dim): Dim =>
  d === null ? null : f(d);
export const first = (inputs: readonly Dim[][]): Dim[] => [...pick(inputs, 0)];
export const lastOf = (dims: readonly Dim[]): Dim =>
  pick(dims, dims.length - 1);
export const times = (dims: readonly Dim[]): Dim =>
  known(
    dims.reduce((a, b) => (a === null || b === null ? null : a * b), 1),
    (n) => (Number.isSafeInteger(n) ? n : null),
  );
