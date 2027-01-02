/** The blocks that come with the library, as the nodes inside them. */
import type { BlockGraph, BlockNode } from "./graph.js";
import type { SettingValues } from "./settings.js";
import type { Dim } from "./signal.js";

type Step = readonly [
  component: string,
  name: string,
  settings?: SettingValues,
];

/** What follows from the width that comes in; "?" when that is not known. */
const unitsOf = (width: Dim, times: number): number | "?" =>
  width === null ? "?" : Math.max(1, Math.round(width * times));

const dense = (
  name: string,
  units: number | "?",
  activation = "linear",
): Step => ["dense-layer", name, { units, activation }];
const conv = (filters: number, dimensions = "2d"): Step => [
  "convolution-layer",
  `Conv${dimensions}`,
  { filters, dimensions, activation: "none" },
];
const relu: Step = ["activation-function", "ReLU", { function: "relu" }];
const batch: Step = ["batch-normalization", "BatchNorm"];
const layer = (n: number): Step => ["layer-normalization", `LayerNorm ${n}`];
const add = (n: number): Step => ["merge-node", `Residual Add ${n}`];
const gate: Step = ["swiglu-activation", "SwiGLU"];
const drop: Step = ["dropout", "Dropout", { rate: 0.1 }];
const twice = (filters: number): Step[] => [
  conv(filters),
  batch,
  relu,
  conv(filters),
  batch,
  relu,
];

/** A chain of steps; `more` are links that go round, `skips` and `sides` places in the chain. */
function chain(
  steps: readonly Step[],
  more: readonly (readonly [from: number, to: number])[] = [],
  skips: readonly number[] = [],
  sides: readonly number[] = [],
): BlockGraph {
  const id = (i: number): string => `n${i}`;
  return {
    nodes: steps.map(([component, name, settings = {}], i): BlockNode => ({
      id: id(i),
      component,
      name,
      settings,
    })),
    links: [...steps.slice(1).map((_, i) => [i, i + 1] as const), ...more].map(
      ([from, to]) => ({ from: id(from), to: id(to) }),
    ),
    skips: skips.map(id),
    sides: sides.map(id),
  };
}

const GRAPHS: Readonly<Record<string, (width: Dim) => BlockGraph>> = {
  "prebuilt-se": (width) =>
    chain(
      [
        ["pooling-layer", "AdaptiveAvgPool", { poolingType: "global_average" }],
        dense("Dense (Reduce)", unitsOf(width, 1 / 8)),
        relu,
        dense("Dense (Expand)", unitsOf(width, 1)),
        ["activation-function", "Sigmoid", { function: "sigmoid" }],
        ["merge-node", "Multiply", { operation: "multiply" }],
      ],
      [],
      [5],
    ),
  "prebuilt-ffn": (width) =>
    chain([
      dense("Dense (Up)", unitsOf(width, 4)),
      gate,
      drop,
      dense("Dense (Down)", unitsOf(width, 1)),
      drop,
    ]),
  "prebuilt-encoder": (width) =>
    chain(
      [
        layer(1),
        ["multi-head-attention", "Multi-Head Attention", { numHeads: 1 }],
        add(1),
        layer(2),
        dense("FFN Dense (Up)", unitsOf(width, 4)),
        gate,
        drop,
        dense("FFN Dense (Down)", unitsOf(width, 1)),
        drop,
        add(2),
      ],
      [[2, 9]],
      [2],
    ),
  "prebuilt-decoder": (width) =>
    chain(
      [
        layer(1),
        ["multi-head-attention", "Self-Attention", { numHeads: 1 }],
        add(1),
        layer(2),
        ["cross-attention", "Cross-Attention", { num_heads: 1 }],
        add(2),
        layer(3),
        dense("FFN Dense (Up)", unitsOf(width, 4)),
        gate,
        drop,
        dense("FFN Dense (Down)", unitsOf(width, 1)),
        add(3),
      ],
      [
        [2, 5],
        [5, 11],
      ],
      [2],
      [4],
    ),
  "prebuilt-down": () =>
    chain([...twice(64), ["pooling-layer", "MaxPool", { poolingType: "max" }]]),
  "prebuilt-mid": () =>
    chain(
      [...twice(128), ["cross-attention", "Cross-Attention", { num_heads: 4 }]],
      [],
      [],
      [6],
    ),
  "prebuilt-up": () =>
    chain(
      [
        ["transposed-convolution", "ConvTranspose2d", { filters: 64 }],
        ["merge-node", "Concat Skip", { operation: "concatenate" }],
        ...twice(64),
      ],
      [],
      [],
      [1],
    ),
  "prebuilt-audio": () =>
    chain([
      ...[64, 128, 256].flatMap((filters): Step[] => [
        conv(filters, "1d"),
        relu,
        batch,
      ]),
      ["pooling-layer", "GlobalAvgPool", { poolingType: "global_average" }],
    ]),
};

/**
 * A block of the library as its nodes, sized to what comes in; `undefined` for any other id.
 * Units that follow from a width that is not known are "?".
 */
export function blockGraph(
  id: string,
  dims: readonly Dim[],
): BlockGraph | undefined {
  if (!Object.hasOwn(GRAPHS, id)) return undefined;
  return GRAPHS[id]?.(dims.at(-1) ?? null);
}
