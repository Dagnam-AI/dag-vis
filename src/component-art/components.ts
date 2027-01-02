/** Every component there is a picture of: its name, its category, and what the picture shows. */
import type { Category } from "./categories.js";

export interface ComponentInfo {
  name: string;
  category: Category;
  /** What the picture shows. */
  shows: string;
  /** What happens in it while it moves. */
  moves: string;
}

const of =
  (category: Category) =>
  (name: string, shows: string, moves: string): ComponentInfo => ({
    name,
    category,
    shows,
    moves,
  });
const [layer, attention, activation, recurrent, pooling] = [
  of("layer"),
  of("attention"),
  of("activation"),
  of("recurrent"),
  of("pooling"),
];
const [embedding, normalization, regularization, utility] = [
  of("embedding"),
  of("normalization"),
  of("regularization"),
  of("utility"),
];
const block = (name: string): ComponentInfo =>
  of("block")(
    name,
    "The chain of its parts, each in the colour of its category",
    "The signal runs through the chain, part after part",
  );

export const COMPONENTS = {
  "dense-layer": layer(
    "Dense Layer",
    "One column for each unit, as bright as its answer",
    "Each column adds up its inputs, one after another",
  ),
  "convolution-layer": layer(
    "Conv Layer",
    "The map each filter makes",
    "The window steps over the input and each map fills in",
  ),
  "transposed-convolution": layer(
    "Transposed Conv",
    "The small map, then the larger one it is spread into",
    "Each small cell is stamped into the large map",
  ),
  "depthwise-separable-conv": layer(
    "Separable Conv",
    "One map per channel, then the one they are mixed into",
    "First a window per channel, then the channels are mixed",
  ),
  "upsample-layer": layer(
    "Upsample",
    "The small map, then the same map with the steps filled in",
    "The large map fills in from the small one",
  ),
  "ffn-block": layer(
    "FFN Block",
    "Eight numbers, widened, and back to eight",
    "The middle widens and closes again",
  ),
  "moe-layer": layer(
    "MoE Layer",
    "A router, and the experts it sends each token to",
    "Token after token goes to its experts, until one is full",
  ),
  "lora-adapter": layer(
    "LoRA",
    "A tall and a wide strip, and the full table they make",
    "Row after row of the table is made from the two strips",
  ),
  "vae-reparameterization": layer(
    "VAE Reparam",
    "Mean and spread of each number, and the sample taken from it",
    "A new sample is taken in each beat",
  ),
  "noise-scheduler": layer(
    "Noise Scheduler",
    "The picture at 4 steps, and the curve of what is left of it",
    "A point runs down the curve and the picture fills with noise",
  ),
  "classifier-free-guidance": layer(
    "CFG",
    "Without the prompt, with it, and pushed past it",
    "The line is pushed further out as the scale grows",
  ),
  "mel-spectrogram": layer(
    "Mel Spec",
    "Time across, pitch up, loudness as brightness",
    "The window moves along the sound and writes a column",
  ),
  mfcc: layer(
    "MFCC",
    "Time across, the numbers that describe the sound down",
    "The window moves along the sound and writes a column",
  ),
  "dataset-node": of("dataset")(
    "Dataset",
    "Examples of what the dataset holds",
    "The examples come in, and shuffling changes their order",
  ),
  "input-layer": of("input")(
    "Input",
    "Made-up values in the shape of the input",
    "New values come in",
  ),
  "output-layer": of("output")(
    "Output",
    "The answer: a class, a number, a mask, a word or a picture",
    "The answer settles again for the next example",
  ),
  model: of("model")(
    "Model",
    "One bar for each of its blocks",
    "The signal runs through its blocks",
  ),
  "multi-head-attention": attention(
    "Multi-Head Attention",
    "A table for each head: which place each place looks at",
    "Row after row: where this place looks",
  ),
  "cross-attention": attention(
    "Cross-Attention",
    "Which place of the other sequence each place looks at",
    "Row after row, over the places of the second input",
  ),
  "activation-function": activation(
    "Activation",
    "The curve of the function",
    "Values run along the curve",
  ),
  "swiglu-activation": activation(
    "GLU",
    "Values, their gate, and the two multiplied",
    "The gate closes over the values",
  ),
  "lstm-layer": recurrent(
    "LSTM",
    "A long memory, its three gates, and what goes out at each step",
    "Step after step the gates let go, write and read",
  ),
  "gru-layer": recurrent(
    "GRU",
    "One memory, its two gates, and what goes out at each step",
    "Step after step the gates mix in what is new",
  ),
  "pooling-layer": pooling(
    "Pooling",
    "The maps after pooling",
    "The window steps, and the value it takes lights up",
  ),
  "unpooling-layer": pooling(
    "Unpooling",
    "The small map, and its values put back where they came from",
    "Each value goes back to its place",
  ),
  "embedding-layer": embedding(
    "Embedding Layer",
    "The number of each token and its row of values",
    "Each token pulls its row out of the table",
  ),
  "positional-encoding": embedding(
    "Positional Encoding",
    "A row for each position; the columns are waves",
    "Position after position is written, then the waves behind them show",
  ),
  rope: embedding(
    "RoPE",
    "A dial for each pair of values, turned by the position",
    "The dials turn with the position, slower further down",
  ),
  "patch-embedding": embedding(
    "Patch Embedding",
    "The picture cut in patches, and a row for each",
    "Each patch becomes its row",
  ),
  "cls-token": embedding(
    "CLS Token",
    "The added first token in front of the others",
    "The first token slides in front",
  ),
  "timestep-embedding": embedding(
    "Timestep Embedding",
    "One step number, read off waves of different speeds",
    "The step moves on and the numbers follow it",
  ),
  "batch-normalization": normalization(
    "Batch Norm",
    "One channel over all samples shares an average; then the spread around 0",
    "The frame moves from group to group and the spread slides to 0",
  ),
  "layer-normalization": normalization(
    "Layer Norm",
    "One sample over all channels shares an average; then the spread around 0",
    "The same, sample after sample",
  ),
  "instance-normalization": normalization(
    "Instance Norm",
    "One channel of one sample shares an average; then the spread around 0",
    "The same, one channel of one sample after another",
  ),
  "group-normalization": normalization(
    "Group Norm",
    "A group of channels of one sample shares an average; then the spread around 0",
    "The same; the frame is as wide as a group",
  ),
  "rms-normalization": normalization(
    "RMS Norm",
    "One sample gets its size; its middle is not moved to 0",
    "The spread gets its size; its middle stays",
  ),
  dropout: regularization(
    "Dropout",
    "The values that stay, and a small cross for those that are dropped",
    "Other values are dropped in each beat",
  ),
  "l1-regularization": regularization(
    "L1",
    "Each weight before (outline) and after: small ones go to 0",
    "The bars shrink; the small ones arrive at 0",
  ),
  "l2-regularization": regularization(
    "L2",
    "Each weight before (outline) and after: all shrink by the same part",
    "All bars shrink by the same part",
  ),
  "stochastic-depth": regularization(
    "Stochastic Depth",
    "The blocks that run, and the ones that are skipped (dashed)",
    "Other blocks are skipped in each beat",
  ),
  flatten: utility(
    "Flatten",
    "All values in one row",
    "The maps unroll into the row",
  ),
  reshape: utility(
    "Reshape",
    "The same values in another shape",
    "The cells move to their new places",
  ),
  permute: utility(
    "Permute",
    "The same values with rows and columns changed over",
    "Every cell goes to its new place",
  ),
  "merge-node": utility(
    "Merge",
    "The inputs, and what they make together",
    "The inputs slide together",
  ),
  "cls-extract": utility(
    "CLS Readout",
    "The row that is kept, and the others that are dropped",
    "One row is lifted out",
  ),
  "quantization-aware": utility(
    "Quantize",
    "The exact curve, and the steps it is rounded to",
    "The smooth curve snaps to the steps",
  ),
  "prebuilt-se": block("SE Block"),
  "prebuilt-ffn": block("FFN Block"),
  "prebuilt-encoder": block("Transformer Encoder Block"),
  "prebuilt-decoder": block("Transformer Decoder Block"),
  "prebuilt-down": block("U-Net Down Block"),
  "prebuilt-mid": block("U-Net Mid Block"),
  "prebuilt-up": block("U-Net Up Block"),
  "prebuilt-audio": block("Audio Encoder Block"),
} as const satisfies Readonly<Record<string, ComponentInfo>>;

/** The id of a component that has a picture of its own. */
export type ComponentId = keyof typeof COMPONENTS;

export const isComponentId = (id: unknown): id is ComponentId =>
  typeof id === "string" && Object.hasOwn(COMPONENTS, id);

/** The category of a component. One that is not known holds others: a block. */
export const categoryOf = (id: string): Category =>
  isComponentId(id) ? COMPONENTS[id].category : "block";
