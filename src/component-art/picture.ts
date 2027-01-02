/** The picture of a component: its settings and what is linked to it in, parts and movers out. */
import { VisError } from "../core/index.js";
import { assertOptions, describeValue, orDefault } from "../core/validate.js";
import { activation, gated } from "./activation.js";
import { crossAttention, selfAttention } from "./attention.js";
import { drawBlock } from "./block.js";
import { blockGraph } from "./block-graphs.js";
import type { Category, Theme } from "./categories.js";
import { COMPONENTS, isComponentId, type ComponentId } from "./components.js";
import * as convolution from "./convolution.js";
import { dataset, input } from "./data.js";
import * as embedding from "./embedding.js";
import * as generative from "./generative.js";
import { assertGraph, blockShape, type BlockGraph } from "./graph.js";
import { dense, feedForward, lora } from "./layers.js";
import { experts } from "./moe.js";
import { STILL } from "./motion.js";
import * as normalization from "./normalization.js";
import { pick, seq } from "./numbers.js";
import { model, output } from "./output.js";
import { inkOf } from "./palette.js";
import { HEIGHT, Pen, WIDTH, type Mover, type Part } from "./parts.js";
import { pooling } from "./pooling.js";
import { gru, lstm } from "./recurrent.js";
import * as regularization from "./regularization.js";
import type { Draw, Drawn } from "./scene.js";
import { Settings, type SettingValues } from "./settings.js";
import { inputsOf, shapeOf } from "./shape.js";
import { readSignals, shapeText, type Signal } from "./signal.js";
import { mel, mfcc } from "./sound.js";
import { timestep } from "./timestep.js";
import { unpooling } from "./unpooling.js";
import * as utility from "./utility.js";

/** What a picture is made from. */
export interface ComponentArtOptions {
  /** The id of the component; any other id with a `graph` is a block of your own. */
  id: string;
  /** The settings of the component. What is missing, or makes no sense, is the default. */
  settings?: SettingValues;
  /** What the linked components send, in the order of the inputs: their `output`. */
  inputs?: readonly Signal[];
  /** The nodes inside a block. Without them a block of the library shows its own. */
  graph?: BlockGraph;
  /** The background it stands on. Default "dark". */
  theme?: Theme;
}

/** A picture as plain data. */
export interface ComponentArtData {
  id: string;
  name: string;
  category: Category;
  /** The room it is drawn in. */
  width: number;
  height: number;
  parts: readonly Part[];
  /** The movements; a part names its own with `mover`. */
  movers: readonly Mover[];
  /** How long one loop of the movement takes, in milliseconds. */
  ms: number;
  /** The moment of the loop, 0 to 1, that the picture stands still at. */
  still: number;
  /** The shape that goes out, such as "[10, 10, 8]"; "?" when there is none or it is not known. */
  shape: string;
  /** What is left out or made up, such as "8 of 32 maps"; empty when there is nothing to say. */
  note: string;
  /** Why the component cannot work with what it is given. */
  wrong?: string;
  /** What goes out, for the `inputs` of the next component. */
  output: Signal;
}

/** The blocks are drawn from their nodes, everything else by its own function. */
type Drawable = Exclude<ComponentId, `prebuilt-${string}`>;

const DRAW: Readonly<Record<Drawable, Draw>> = {
  "dense-layer": dense,
  "convolution-layer": convolution.convolution,
  "transposed-convolution": convolution.transposed,
  "depthwise-separable-conv": convolution.separable,
  "upsample-layer": convolution.upsample,
  "ffn-block": feedForward,
  "moe-layer": experts,
  "lora-adapter": lora,
  "vae-reparameterization": generative.reparameterization,
  "noise-scheduler": generative.schedule,
  "classifier-free-guidance": generative.guidance,
  "mel-spectrogram": mel,
  mfcc,
  "dataset-node": dataset,
  "input-layer": input,
  "output-layer": output,
  model,
  "multi-head-attention": selfAttention,
  "cross-attention": crossAttention,
  "activation-function": activation,
  "swiglu-activation": gated,
  "lstm-layer": lstm,
  "gru-layer": gru,
  "pooling-layer": pooling,
  "unpooling-layer": unpooling,
  "embedding-layer": embedding.lookup,
  "positional-encoding": embedding.positional,
  rope: embedding.rotary,
  "patch-embedding": embedding.patches,
  "cls-token": embedding.classToken,
  "timestep-embedding": timestep,
  "batch-normalization": normalization.batch,
  "layer-normalization": normalization.layer,
  "instance-normalization": normalization.instance,
  "group-normalization": normalization.group,
  "rms-normalization": normalization.rms,
  dropout: regularization.dropout,
  "l1-regularization": regularization.l1,
  "l2-regularization": regularization.l2,
  "stochastic-depth": regularization.depth,
  flatten: utility.flatten,
  reshape: utility.reshape,
  permute: utility.permute,
  "merge-node": utility.merge,
  "cls-extract": utility.extract,
  "quantization-aware": utility.quantize,
};

const MS = 5000;

/** Empty places, for a component that cannot work with what it is given. */
function nothing(pen: Pen): void {
  const d = seq(9, (i) => `M${i * 28.6 + 2} 32h22v64h-22z`).join("");
  pen.path(d, pen.ink.faint(0.28), 1, { "stroke-dasharray": "4 3" });
}

function readTheme(v: unknown): Theme {
  const theme = orDefault(v, "dark");
  if (theme === "dark" || theme === "light") return theme;
  throw new VisError(
    `theme must be "dark" or "light", got ${describeValue(theme)}`,
  );
}

function readSettings(v: unknown): SettingValues {
  const settings = orDefault(v, {});
  if (
    typeof settings === "object" &&
    settings !== null &&
    !Array.isArray(settings)
  )
    return settings as SettingValues;
  throw new VisError(
    `settings must be an object, got ${describeValue(settings)}`,
  );
}

/**
 * Draws a component: a still picture, its movement and the shape of what goes out. The same
 * input always gives the same picture. The numbers are examples, never those of a trained model.
 */
export function componentArt(options: ComponentArtOptions): ComponentArtData {
  assertOptions(options);
  const { id, graph } = options;
  const theme = readTheme(options.theme);
  const settings = readSettings(options.settings);
  const inputs = readSignals(orDefault<unknown>(options.inputs, []));
  if (graph !== undefined) assertGraph(graph);
  const known = isComponentId(id);
  if (!known && graph === undefined)
    throw new VisError(`there is no component ${describeValue(id)}`);
  const info = known
    ? COMPONENTS[id]
    : { name: "Block", category: "block" as const };

  const set = new Settings(settings);
  const linked = inputs.map(({ dims }) => dims);
  const given = inputsOf(id, set, linked);
  const nodes = graph ?? blockGraph(id, pick(given, 0));
  const shape =
    nodes === undefined
      ? shapeOf(id, settings, linked)
      : blockShape(nodes, given);
  const wrong = typeof shape === "string" ? shape : undefined;
  const dims = typeof shape === "string" ? [] : shape;

  const pen = new Pen(inkOf(info.category, theme));
  let drawn: Drawn = { note: wrong ?? "" };
  if (nodes !== undefined) drawn = drawBlock(pen, nodes);
  else if (wrong !== undefined) nothing(pen);
  else
    drawn = DRAW[id as Drawable]({
      pen,
      ink: pen.ink,
      set,
      inputs,
      given,
      dims,
    });
  // What keeps the shape and says nothing about its numbers passes them on.
  const came = inputs[0];
  const passes =
    drawn.maps === undefined &&
    nodes === undefined &&
    came !== undefined &&
    shapeText(came.dims) === shapeText(dims);
  const { maps = [], before = [] } = passes ? came : drawn;
  return {
    id,
    name: info.name,
    category: info.category,
    width: WIDTH,
    height: HEIGHT,
    parts: pen.parts,
    movers: pen.movers,
    ms: drawn.ms ?? MS,
    still: drawn.still ?? STILL,
    shape: wrong === undefined ? shapeText(dims) : "?",
    note: wrong ?? drawn.note,
    ...(wrong === undefined ? {} : { wrong }),
    output: {
      dims,
      ...(maps.length > 0 && wrong === undefined ? { maps } : {}),
      ...(before.length > 0 && wrong === undefined ? { before } : {}),
    },
  };
}
