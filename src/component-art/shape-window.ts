/** Shapes of what slides a window over its input: convolutions, pooling and patches. */
import { first, known, lastOf, times, type Rule, type Shape } from "./dims.js";
import { pick } from "./numbers.js";
import type { Padding, Settings } from "./settings.js";
import type { Dim } from "./signal.js";

/** How much a window adds on one side of one axis. */
const padOf = (padding: Padding, axis: number): number =>
  typeof padding === "string"
    ? 0
    : pick(padding, Math.min(axis, padding.length - 1));

/** How often a window of `k` fits `n` in steps of `stride`. Below 1 it does not fit. */
export const spanOf = (
  n: number,
  k: number,
  stride: number,
  padding: Padding,
  axis = 0,
): number =>
  padding === "same"
    ? Math.ceil(n / stride)
    : Math.floor((n + 2 * padOf(padding, axis) - k) / stride) + 1;

/** The same the other way: what a window of `k` spreads `n` places over. */
export const spreadOf = (
  n: number,
  k: number,
  stride: number,
  padding: Padding,
  axis = 0,
): number =>
  padding === "same"
    ? n * stride
    : Math.max(1, (n - 1) * stride + k - 2 * padOf(padding, axis));

const SPACES = {
  "1d": "[steps, channels]",
  "2d": "[height, width, channels]",
  "3d": "[depth, height, width, channels]",
} as const;

/** The window slid over every axis but the last, or why it does not fit. */
function slid(
  dims: readonly Dim[],
  k: number,
  stride: number,
  padding: Padding,
): Shape {
  const room = dims.slice(0, -1);
  const out = room.map((d, axis) =>
    known(d, (n) => spanOf(n, k, stride, padding, axis)),
  );
  if (out.every((d) => d === null || d >= 1)) return out;
  const sizes = room.map((d) => d ?? "?").join(" × ");
  return room.length === 1
    ? `A window of ${k} does not fit ${sizes} steps.`
    : `A ${k} × ${k} window does not fit a ${sizes} picture.`;
}

export const convolution: Rule = (set, inputs) => {
  const dims = first(inputs);
  const space = set.choice("dimensions", "2d", "1d", "3d");
  if (dims.length !== Number(space[0]) + 1)
    return `A ${space} convolution needs ${SPACES[space]} as its input.`;
  const out = slid(
    dims,
    set.whole("kernelSize", 3),
    set.whole("stride", 1),
    set.padding("same"),
  );
  return typeof out === "string" ? out : [...out, set.whole("filters", 32)];
};

export const transposed: Rule = (set, inputs) => {
  const dims = first(inputs);
  const space = set.choice("dimensions", "2d", "3d");
  if (dims.length !== Number(space[0]) + 1)
    return `A ${space} transposed convolution needs ${SPACES[space]} as its input.`;
  const [k, stride, padding] = [
    set.whole("kernelSize", 3),
    set.whole("stride", 2),
    set.padding("same"),
  ];
  return [
    ...dims
      .slice(0, -1)
      .map((d, axis) => known(d, (n) => spreadOf(n, k, stride, padding, axis))),
    set.whole("filters", 32),
  ];
};

export const scaled =
  (key: string): Rule =>
  (set, inputs) => {
    const dims = first(inputs);
    const by = set.number(key, 2, 1, 64);
    return dims.map((d, i) =>
      i === dims.length - 1 ? d : known(d, (n) => Math.floor(n * by)),
    );
  };

export const pooling: Rule = (set, inputs) => {
  const dims = first(inputs);
  if (dims.length < 2) return "Pooling needs a picture or a sequence.";
  if (globally(set)) return [lastOf(dims)];
  const size = set.whole("poolSize", 2);
  const out = slid(dims, size, set.whole("stride", size), set.padding("valid"));
  return typeof out === "string" ? out : [...out, lastOf(dims)];
};

/** Whether pooling takes one number from all places. */
export const globally = (set: Settings): boolean =>
  set
    .choice("poolingType", "max", "average", "global_max", "global_average")
    .startsWith("global");

export const patches: Rule = (set, inputs) => {
  const dims = first(inputs);
  if (dims.length !== 3) return "Patch Embedding needs a picture as its input.";
  const size = set.whole("patch_size", 16);
  const cuts = dims
    .slice(0, 2)
    .map((d) => known(d, (n) => Math.floor(n / size)));
  return cuts.includes(0)
    ? `A ${size} × ${size} patch does not fit a ${dims.slice(0, 2).join(" × ")} picture.`
    : [times(cuts), set.whole("embed_dim", 768)];
};
