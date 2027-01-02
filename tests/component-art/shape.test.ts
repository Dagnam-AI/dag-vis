import { describe, expect, it } from "vitest";

import { shapeOf } from "../../src/component-art/shape.js";
import type { Dim } from "../../src/component-art/signal.js";

type Case = [
  id: string,
  settings: Record<string, unknown>,
  inputs: Dim[][],
  out: Dim[] | string,
];

const picture: Dim[] = [10, 10, 8];
const words: Dim[] = [12, 64];

const CASES: Case[] = [
  // Layers
  ["dense-layer", { units: 10 }, [[200]], [10]],
  ["dense-layer", {}, [[8, 16]], [8, 128]],
  ["dense-layer", {}, [picture], "flat row"],
  ["convolution-layer", { filters: 8 }, [[10, 10, 1]], [10, 10, 8]],
  [
    "convolution-layer",
    { kernelSize: 5, stride: 2, padding: "valid" },
    [[28, 28, 1]],
    [12, 12, 32],
  ],
  [
    "convolution-layer",
    { padding: { mode: "explicit", value: [1, 2] } },
    [[28, 28, 1]],
    [28, 30, 32],
  ],
  ["convolution-layer", { padding: 1 }, [[28, 28, 1]], [28, 28, 32]],
  ["convolution-layer", {}, [[null, 28, 1]], [null, 28, 32]],
  ["convolution-layer", { dimensions: "1d" }, [[100, 4]], [100, 32]],
  [
    "convolution-layer",
    { dimensions: "3d", stride: 2 },
    [[16, 8, 8, 1]],
    [8, 4, 4, 32],
  ],
  [
    "convolution-layer",
    { kernelSize: 5, padding: "valid" },
    [[3, 3, 1]],
    "5 × 5 window does not fit",
  ],
  ["convolution-layer", {}, [words], "[height, width, channels]"],
  ["convolution-layer", { dimensions: "1d" }, [[5]], "[steps, channels]"],
  [
    "convolution-layer",
    { dimensions: "3d" },
    [picture],
    "[depth, height, width, channels]",
  ],
  ["depthwise-separable-conv", {}, [[10, 10, 3]], [10, 10, 64]],
  ["transposed-convolution", {}, [[5, 5, 8]], [10, 10, 32]],
  [
    "transposed-convolution",
    { padding: "valid", filters: 1 },
    [[5, 5, 8]],
    [11, 11, 1],
  ],
  ["transposed-convolution", { padding: 1 }, [[null, 5, 8]], [null, 9, 32]],
  ["upsample-layer", {}, [[5, 5, 8]], [10, 10, 8]],
  ["upsample-layer", { dimensions: "1d" }, [[5, 8]], [10, 8]],
  ["upsample-layer", { scaleFactor: 1.5 }, [[5, null, 8]], [7, null, 8]],
  ["ffn-block", {}, [words], words],
  ["moe-layer", {}, [words], words],
  ["lora-adapter", {}, [[12]], [12]],
  ["vae-reparameterization", { latent_dim: 8 }, [[64]], [8]],
  ["noise-scheduler", {}, [picture], picture],
  ["classifier-free-guidance", {}, [[16], [16]], [16]],
  ["mel-spectrogram", {}, [[16000, 1]], [32, 64]],
  ["mfcc", { hop_length: 160 }, [[16000, 1]], [101, 13]],
  ["mfcc", {}, [[null, 1]], [null, 13]],
  // Data
  ["input-layer", {}, [], [224, 224, 3]],
  ["input-layer", { shape: "28,28,1" }, [], [28, 28, 1]],
  ["input-layer", { shape: "", height: 32, width: 16 }, [], [32, 16, 3]],
  ["input-layer", { inputType: "audio" }, [], [64000, 1]],
  ["input-layer", { inputType: "sequence" }, [], [200]],
  ["input-layer", { inputType: "sequence", shape: "128" }, [], [128]],
  ["input-layer", { inputType: "video" }, [], [16, 224, 224, 3]],
  ["input-layer", { inputType: "tabular" }, [], [10]],
  ["input-layer", { inputType: "feature", shape: "-1" }, [], [null]],
  ["dataset-node", { inputType: "sequence", maxlen: 64 }, [], [64]],
  ["output-layer", {}, [[10]], [10]],
  ["output-layer", { numClasses: 3 }, [], [3]],
  ["output-layer", { outputType: "regression" }, [[10]], [1]],
  ["output-layer", { outputType: "regression" }, [words], "one row"],
  ["output-layer", {}, [words], "one row"],
  ["output-layer", { outputType: "segmentation" }, [picture], [10, 10, 10]],
  ["output-layer", { outputType: "segmentation" }, [[10]], "picture"],
  ["output-layer", { outputType: "generation" }, [picture], picture],
  ["output-layer", { outputType: "language_modeling" }, [words], [12, 10000]],
  ["output-layer", { outputType: "language_modeling" }, [[10]], "sequence"],
  ["model", {}, [[100]], [100]],
  // Attention and recurrent
  ["multi-head-attention", {}, [words, words, words], words],
  ["multi-head-attention", { numHeads: 7 }, [words], "7 heads"],
  ["multi-head-attention", { numHeads: 7 }, [[12, null]], [12, null]],
  ["multi-head-attention", {}, [[64]], "sequence"],
  ["cross-attention", { num_heads: 3 }, [words], "3 heads"],
  ["cross-attention", {}, [words, [7, 16]], words],
  ["lstm-layer", {}, [words], [12, 128]],
  ["lstm-layer", { bidirectional: true }, [words], [12, 256]],
  ["lstm-layer", { returnSequences: false, units: 9 }, [words], [9]],
  ["gru-layer", { bidirectional: true }, [words], [12, 128]],
  ["gru-layer", {}, [[3]], "sequence"],
  // Pooling
  ["pooling-layer", {}, [picture], [5, 5, 8]],
  ["pooling-layer", { poolingType: "global_max" }, [picture], [8]],
  ["pooling-layer", { padding: "same" }, [[11, 8]], [6, 8]],
  ["pooling-layer", { poolSize: 3 }, [[2, 2, 8]], "3 × 3 window does not fit"],
  ["pooling-layer", { poolSize: 3 }, [[2, 8]], "window of 3 does not fit"],
  ["pooling-layer", {}, [[8]], "picture or a sequence"],
  ["unpooling-layer", {}, [[5, 5, 8]], [10, 10, 8]],
  // Embedding
  ["embedding-layer", {}, [], [200, 256]],
  ["embedding-layer", {}, [[64]], [64, 256]],
  ["embedding-layer", {}, [[64, 1]], [64, 256]],
  ["positional-encoding", {}, [words], words],
  ["positional-encoding", { max_len: 8 }, [words], "8 positions"],
  ["positional-encoding", {}, [[null, 64]], [null, 64]],
  ["rope", {}, [words], words],
  ["patch-embedding", {}, [[224, 224, 3]], [196, 768]],
  ["patch-embedding", {}, [[null, 224, 3]], [null, 768]],
  ["patch-embedding", { patch_size: 64 }, [[32, 32, 3]], "64 × 64 patch"],
  ["patch-embedding", {}, [words], "picture"],
  ["cls-token", {}, [[196, 768]], [197, 768]],
  ["cls-token", {}, [[null, 768]], [null, 768]],
  ["timestep-embedding", {}, [], [512]],
  // Normalization and regularization pass through
  ["batch-normalization", {}, [picture], picture],
  ["layer-normalization", {}, [words], words],
  ["instance-normalization", {}, [picture], picture],
  ["rms-normalization", {}, [words], words],
  ["group-normalization", { numGroups: 4 }, [picture], picture],
  ["group-normalization", { numGroups: 3 }, [picture], "3 groups"],
  ["dropout", {}, [[200]], [200]],
  // Activation
  ["activation-function", {}, [picture], picture],
  ["swiglu-activation", {}, [[16]], [16]],
  // Utility
  ["flatten", {}, [[5, 5, 8]], [200]],
  ["flatten", { startDim: 1 }, [[5, 5, 8]], [5, 40]],
  ["flatten", { startDim: 9 }, [[5, null, 8]], [5, null, 8]],
  ["flatten", {}, [[5, null]], [null]],
  ["reshape", {}, [[8, 64]], [2, 256]],
  ["reshape", { targetShape: "3,8" }, [[6, 4]], [3, 8]],
  ["reshape", { targetShape: "3,7" }, [[6, 4]], "24 numbers"],
  ["reshape", { targetShape: "-1,7" }, [[6, 4]], "24 numbers"],
  ["reshape", { targetShape: "-1,-1" }, [[6, 4]], "Only one size"],
  ["reshape", { targetShape: "" }, [[6, 4]], "Target shape"],
  ["reshape", { targetShape: "3,0" }, [[6, 4]], "Target shape"],
  ["reshape", { targetShape: "-1,8" }, [[null, 4]], [null, 8]],
  ["permute", { dims: "1,0" }, [[5, 7]], [7, 5]],
  ["permute", {}, [[5, 7]], [7, 5]],
  ["permute", {}, [[5, 7, 3]], [5, 3, 7]],
  ["permute", { dims: "0,0" }, [[5, 7]], "every dimension once"],
  ["permute", { dims: "x" }, [[5, 7]], "every dimension once"],
  ["merge-node", {}, [words, words], words],
  ["merge-node", {}, [[12, null], words], words],
  ["merge-node", {}, [words, [12, 32]], "Concatenate would work"],
  ["merge-node", {}, [words, [10, 64]], "[10, 64]"],
  ["merge-node", { operation: "multiply" }, [picture, [8]], picture],
  ["merge-node", { operation: "multiply" }, [[8], picture], picture],
  ["merge-node", {}, [picture, words], "[12, 64]"],
  ["merge-node", { operation: "concatenate" }, [words, [12, 32]], [12, 96]],
  ["merge-node", { operation: "concatenate" }, [words, [12, null]], [12, null]],
  [
    "merge-node",
    { operation: "concatenate", axis: 0 },
    [words, [3, 64]],
    [15, 64],
  ],
  ["merge-node", { operation: "concatenate" }, [words, [3, 64]], "[3, 64]"],
  ["merge-node", { operation: "concatenate" }, [words, [64]], "[64]"],
  ["merge-node", { operation: "concatenate", axis: 3 }, [words, words], "axis"],
  ["cls-extract", {}, [words], [64]],
  ["cls-extract", { position: 12 }, [words], "12 steps"],
  ["quantization-aware", {}, [words], words],
];

describe("shapeOf", () => {
  it.each(CASES)("%s %j of %j", (id, settings, inputs, out) => {
    const shape = shapeOf(id, settings, inputs);
    if (typeof out === "string") expect(shape).toContain(out);
    else expect(shape).toEqual(out);
  });

  it("takes an example when nothing is linked", () => {
    expect(shapeOf("convolution-layer", {}, [])).toEqual([10, 10, 32]);
    expect(shapeOf("merge-node", {}, [])).toEqual([5, 5, 8]);
    expect(shapeOf("merge-node", {}, [[7]])).toEqual([7]);
  });
});
