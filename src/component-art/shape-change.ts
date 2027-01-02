/** Shapes of what moves numbers about: flatten, reshape, permute and merge. */
import { first, known, lastOf, times, type Rule } from "./dims.js";
import { full, pick, seq } from "./numbers.js";
import type { Settings } from "./settings.js";
import { shapeText, type Dim } from "./signal.js";

export const flatten: Rule = (set, inputs) => {
  const dims = first(inputs);
  const start = Math.min(
    set.whole("startDim", 0, 0),
    Math.max(0, dims.length - 1),
  );
  return [...dims.slice(0, start), times(dims.slice(start))];
};

export const reshape: Rule = (set, inputs) => {
  const target = set.has("targetShape")
    ? set.list("targetShape")
    : [undefined, 256];
  const sizes = target.map((d) => (d === -1 ? undefined : d));
  if (sizes.length === 0 || sizes.some((d) => d !== undefined && d < 1))
    return "Target shape needs sizes above 0, such as 3,8.";
  const open = sizes.filter((d) => d === undefined).length;
  if (open > 1)
    return "Only one size of a target shape can be worked out (-1).";
  const count = times(first(inputs));
  const rest = sizes.reduce<number>((a, b) => a * (b ?? 1), 1);
  if (count !== null && (open === 1 ? count % rest : count - rest) !== 0)
    return `${full(count)} numbers do not fit the shape ${sizes.map((d) => d ?? -1).join(", ")}.`;
  return sizes.map((d) => d ?? known(count, (n) => n / rest));
};

/** The order a permute puts `rank` dimensions in; a leading 0 may stand for the batch. */
export function orderOf(set: Settings, rank: number): number[] | undefined {
  const typed = set.has("dims") ? set.list("dims") : [0, 2, 1];
  const order =
    typed.length === rank + 1 && typed[0] === 0
      ? typed.slice(1).map((d) => (d ?? 0) - 1)
      : typed;
  return order.length === rank &&
    seq(rank, (i) => order.includes(i)).every(Boolean)
    ? (order as number[])
    : undefined;
}

export const permute: Rule = (set, inputs) => {
  const dims = first(inputs);
  return (
    orderOf(set, dims.length)?.map((i) => pick(dims, i)) ??
    `The order has to name every dimension once: 0 to ${dims.length - 1}.`
  );
};

/** What a merge does with its inputs. */
export const mergeOf = (
  set: Settings,
): "add" | "concatenate" | "multiply" | "average" =>
  set.choice("operation", "add", "concatenate", "multiply", "average");

const agree = (a: Dim, b: Dim): boolean => a === null || b === null || a === b;

export const merge: Rule = (set, inputs) => {
  const joins = mergeOf(set) === "concatenate";
  // One number for each channel is spread over the places of the others.
  const a = first(
    joins ? inputs : [...inputs].sort((p, q) => q.length - p.length),
  );
  const rank = a.length;
  const typed = set.whole("axis", -1, -8, 8);
  const axis = typed < 0 ? rank + typed : typed;
  if (joins && (axis < 0 || axis >= rank))
    return `There is no axis ${typed} in ${shapeText(a)}.`;
  for (const b of inputs) {
    const fits =
      b.length === rank
        ? b.every((d, i) => (joins && i === axis) || agree(d, pick(a, i)))
        : !joins && b.length === 1 && agree(pick(b, 0), lastOf(a));
    if (!fits)
      return (
        `${shapeText(a)} and ${shapeText(b)} do not fit together.` +
        (!joins &&
        b.length === rank &&
        b.slice(0, -1).every((d, i) => agree(d, pick(a, i)))
          ? " Concatenate would work."
          : "")
      );
  }
  const same = inputs.filter((b) => b.length === rank);
  return a.map((d, i) => {
    const sizes = same.map((b) => pick(b, i));
    if (joins && i === axis)
      return sizes.reduce(
        (total, v) => (total === null || v === null ? null : total + v),
        0,
      );
    return d ?? sizes.find((v) => v !== null) ?? null;
  });
};
