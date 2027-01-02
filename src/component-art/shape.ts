/**
 * What comes out of a component, from its settings and the shapes that come in. Shapes are
 * without the batch and channels last. A size that is not known stays not known.
 */
import { first, known, lastOf, type Rule, type Shape } from "./dims.js";
import { pick } from "./numbers.js";
import { Settings, type SettingValues } from "./settings.js";
import { flatten, merge, permute, reshape } from "./shape-change.js";
import {
  convolution,
  patches,
  pooling,
  scaled,
  transposed,
} from "./shape-window.js";
import type { Dim } from "./signal.js";

const attention =
  (heads: string, ranks = 2): Rule =>
  (set, inputs) => {
    const dims = first(inputs);
    if (dims.length < 2 || dims.length > ranks)
      return "Attention needs a sequence as its input.";
    const n = set.whole(heads, 8);
    const width = lastOf(dims);
    return width !== null && width % n !== 0
      ? `${width} values do not split into ${n} heads. Pick a number that divides ${width}.`
      : dims;
  };

const recurrent =
  (name: string, bothWays: boolean): Rule =>
  (set, inputs) => {
    const dims = first(inputs);
    if (dims.length !== 2) return `${name} needs a sequence as its input.`;
    const ways = bothWays && set.flag("bidirectional", false) ? 2 : 1;
    const width = set.whole("units", 128) * ways;
    return set.flag("returnSequences", true) ? [pick(dims, 0), width] : [width];
  };

/** Sound in, one column for each step of the window. */
const sound =
  (rows: string, fallback: number): Rule =>
  (set, inputs) => [
    known(
      pick(first(inputs), 0),
      (n) => Math.floor(n / set.whole("hop_length", 512)) + 1,
    ),
    set.whole(rows, fallback),
  ];

const entry: Rule = (set) => {
  const typed = set.list("shape");
  const given = (rank: number): Dim[] | undefined =>
    typed.length === rank
      ? typed.map((d) => (d !== undefined && d > 0 ? d : null))
      : undefined;
  const size = (key: string, fallback: number): number =>
    set.whole(key, fallback);
  const [height, width, channels] = [
    size("height", 224),
    size("width", 224),
    size("channels", 3),
  ];
  switch (kindOf(set)) {
    case "audio":
      return [
        Math.floor(
          size("sample_rate", 16000) * set.number("duration", 4, 0.001, 1e6),
        ),
        size("audio_channels", 1),
      ];
    case "sequence":
      return given(1) ?? given(2) ?? [size("maxlen", 200)];
    case "video":
      return [size("frame_count", 16), height, width, channels];
    case "tabular":
    case "feature":
      return given(1) ?? [size("column_count", 10)];
    default:
      return given(3) ?? [height, width, channels];
  }
};

/** What an input or a dataset holds. */
export const kindOf = (
  set: Settings,
): "image" | "audio" | "sequence" | "video" | "tabular" | "feature" =>
  set.choice(
    "inputType",
    "image",
    "audio",
    "sequence",
    "video",
    "tabular",
    "feature",
  );

const output: Rule = (set, inputs) => {
  const dims = first(inputs);
  const classes = set.whole("numClasses", 10);
  switch (answerOf(set)) {
    case "segmentation":
      return dims.length < 3
        ? "A mask needs a picture as its input."
        : [...dims.slice(0, -1), classes];
    case "language_modeling":
      return dims.length !== 2
        ? "The next word needs a sequence as its input."
        : [pick(dims, 0), set.whole("vocabSize", 10000)];
    case "generation":
      return dims;
    case "regression":
      return dims.length === 1 ? [1] : ONE_ROW;
    default:
      return dims.length === 1 ? [classes] : ONE_ROW;
  }
};
const ONE_ROW =
  "Output needs one row of numbers for each example. Add a global pooling before it.";

/** What an output predicts. */
export const answerOf = (
  set: Settings,
):
  | "classification"
  | "regression"
  | "segmentation"
  | "language_modeling"
  | "generation" =>
  set.choice(
    "outputType",
    "classification",
    "regression",
    "segmentation",
    "language_modeling",
    "generation",
  );

const sequence =
  (name: string, next: (set: Settings, dims: Dim[]) => Shape): Rule =>
  (set, inputs) => {
    const dims = first(inputs);
    return dims.length === 2
      ? next(set, dims)
      : `${name} needs a sequence as its input.`;
  };

const same: Rule = (_, inputs) => first(inputs);

const RULES: Readonly<Record<string, Rule>> = {
  "dense-layer": (set, inputs) => {
    const dims = first(inputs);
    return dims.length > 2
      ? "A Dense Layer needs one flat row of numbers. Add Flatten or a global pooling before it."
      : [
          ...dims.slice(0, -1),
          set.is("units", "?") ? null : set.whole("units", 128),
        ];
  },
  "convolution-layer": convolution,
  "depthwise-separable-conv": (set, inputs) =>
    convolution(set.has("filters") ? set : set.with({ filters: 64 }), inputs),
  "transposed-convolution": transposed,
  "upsample-layer": scaled("scaleFactor"),
  "vae-reparameterization": (set) => [set.whole("latent_dim", 20)],
  "mel-spectrogram": sound("n_mels", 64),
  mfcc: sound("n_mfcc", 13),
  "dataset-node": entry,
  "input-layer": entry,
  "output-layer": output,
  "multi-head-attention": attention("numHeads"),
  // The places of a picture can look at a sequence too.
  "cross-attention": attention("num_heads", 3),
  "lstm-layer": recurrent("An LSTM", true),
  "gru-layer": recurrent("A GRU", false),
  "pooling-layer": pooling,
  "unpooling-layer": scaled("poolSize"),
  "embedding-layer": (set, inputs) => [
    pick(first(inputs), 0),
    set.whole("embeddingDim", 256),
  ],
  "positional-encoding": sequence("Positional Encoding", (set, dims) => {
    const [most, steps] = [set.whole("max_len", 512), pick(dims, 0)];
    return steps !== null && steps > most
      ? `There are ${most} positions for ${steps} steps. Raise the maximum length.`
      : dims;
  }),
  "patch-embedding": patches,
  "cls-token": sequence("CLS Token", (_, [steps = null, width = null]) => [
    known(steps, (n) => n + 1),
    width,
  ]),
  "timestep-embedding": (set) => [set.whole("hidden_dim", 512)],
  "group-normalization": (set, inputs) => {
    const dims = first(inputs);
    const [channels, groups] = [lastOf(dims), set.whole("numGroups", 32)];
    return channels !== null && channels % groups !== 0
      ? `${channels} channels do not split into ${groups} groups.`
      : dims;
  },
  flatten,
  reshape,
  permute,
  "merge-node": merge,
  "cls-extract": sequence(
    "CLS Readout",
    (set, [steps = null, width = null]) => {
      const at = set.whole("position", 0, 0);
      return steps !== null && at >= steps
        ? `There is no position ${at} in ${steps} steps.`
        : [width];
    },
  ),
};

const PICTURE: readonly Dim[] = [10, 10, 8];
const WORDS: readonly Dim[] = [8, 16];

/** What the pictures of a component are of when nothing is linked to it. */
const EXAMPLES: Readonly<Record<string, readonly (readonly Dim[])[]>> = {
  "dense-layer": [[200]],
  "convolution-layer": [[10, 10, 1]],
  "transposed-convolution": [[5, 5, 8]],
  "depthwise-separable-conv": [[10, 10, 3]],
  "upsample-layer": [[5, 5, 1]],
  "moe-layer": [[16, 256]],
  "lora-adapter": [[12]],
  "noise-scheduler": [[10, 10, 1]],
  "classifier-free-guidance": [[16], [16]],
  "mel-spectrogram": [[16000, 1]],
  mfcc: [[16000, 1]],
  "output-layer": [[10]],
  "multi-head-attention": [WORDS],
  "cross-attention": [WORDS, [16, 16]],
  "activation-function": [PICTURE],
  "lstm-layer": [[16, 16]],
  "gru-layer": [[16, 16]],
  "pooling-layer": [PICTURE],
  "unpooling-layer": [[5, 5, 1]],
  "embedding-layer": [[200]],
  "positional-encoding": [[16, 32]],
  rope: [WORDS],
  "patch-embedding": [[224, 224, 3]],
  "cls-token": [[13, 768]],
  "timestep-embedding": [[1]],
  "group-normalization": [[12, 64]],
  dropout: [[200]],
  "stochastic-depth": [PICTURE],
  flatten: [[5, 5, 8]],
  reshape: [[64, 8]],
  permute: [[5, 7]],
  "merge-node": [
    [5, 5, 8],
    [5, 5, 8],
  ],
  "cls-extract": [[14, 768]],
  "prebuilt-se": [PICTURE],
  "prebuilt-down": [[10, 10, 32]],
  "prebuilt-mid": [PICTURE],
  "prebuilt-up": [[5, 5, 128]],
  "prebuilt-audio": [[64, 1]],
};

/** The shapes that come in, or an example of them. */
export function inputsOf(
  id: string,
  set: Settings,
  inputs: readonly (readonly Dim[])[],
): Dim[][] {
  if (inputs.length > 0) return inputs.map((dims) => [...dims]);
  if (id === "embedding-layer") return [[set.whole("inputLength", 200)]];
  if (id === "output-layer") return [[...ANSWERED[answerOf(set)]]];
  if (id === "patch-embedding") {
    const side = set.whole("image_size", 224);
    return [[side, side, 3]];
  }
  const space = set.choice("dimensions", "2d", "1d", "3d");
  const example = (EXAMPLES[id] ?? [WORDS]).map((dims) => [...dims]);
  if (!SPATIAL.has(id) || space === "2d") return example;
  return example.map(([height = null, width = null, channels = null]) =>
    space === "1d" ? [32, channels] : [height, height, width, channels],
  );
}
const SPATIAL = new Set([
  "convolution-layer",
  "transposed-convolution",
  "depthwise-separable-conv",
  "upsample-layer",
  "pooling-layer",
]);
const ANSWERED: Readonly<Record<ReturnType<typeof answerOf>, readonly Dim[]>> =
  {
    classification: [10],
    regression: [10],
    segmentation: [10, 10, 8],
    language_modeling: [8, 16],
    generation: [10, 10, 3],
  };

/** A size the next component can take: at least 1, and not known when it is too large to count. */
const countable = (d: Dim): Dim =>
  known(d, (n) => (Number.isSafeInteger(n) ? Math.max(1, n) : null));

/**
 * The shape that comes out of a component. `inputs` are the shapes that come in; without
 * any, an example of them is used. A sentence comes back when the component cannot work
 * with what it is given.
 */
export function shapeOf(
  id: string,
  settings: SettingValues,
  inputs: readonly (readonly Dim[])[],
): Shape {
  const set = new Settings(settings);
  const given = inputsOf(id, set, inputs);
  // Nothing follows from a shape that is not known.
  if (given.some((dims) => dims.length === 0)) return [];
  const shape = (RULES[id] ?? same)(set, given);
  return typeof shape === "string" ? shape : shape.map(countable);
}
