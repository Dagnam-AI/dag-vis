import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  COMPONENTS,
  componentArt,
  componentArtSvg,
  isComponentId,
  type ComponentArtOptions,
  type Dim,
  type Signal,
} from "../../src/component-art/index.js";
import { VisError } from "../../src/core/index.js";
import { art, shaped, steps, wordsOf } from "../helpers/component-art.js";
import { expectGolden } from "../helpers/golden.js";

const IDS = Object.keys(COMPONENTS);

describe("componentArt", () => {
  it.each(IDS)("%s has a picture that moves", (id) => {
    const made = art(id);
    expect(made.id).toBe(id);
    expect([made.width, made.height]).toEqual([256, 128]);
    expect(made.parts.length).toBeGreaterThan(0);
    expect(made.movers.length).toBeGreaterThan(0);
    expect(made.ms).toBeGreaterThanOrEqual(3000);
    expect(made.ms).toBeLessThanOrEqual(20_000);
    expect(made.shape).toMatch(/^\[[\d, ]+\]$/);
    expect(made).not.toHaveProperty("wrong");
  });

  it("draws all components the same way on every machine", () => {
    const lines = (["dark", "light"] as const).flatMap((theme) =>
      IDS.map((id) => {
        const svg = componentArtSvg(componentArt({ id, theme }));
        return `${createHash("sha256").update(svg).digest("hex")}  ${theme} ${id}`;
      }),
    );
    expectGolden("component-art/stills.sha256", `${lines.join("\n")}\n`);
  });

  it.each(["dense-layer", "stochastic-depth", "prebuilt-encoder"])(
    "%s looks as it did",
    (id) => {
      expectGolden(
        `component-art/${id}.svg`,
        `${componentArtSvg(componentArt({ id }))}\n`,
      );
    },
  );

  const SHAPES: Dim[][] = [
    [],
    [1],
    [null],
    [7],
    [1, 1],
    [null, 64],
    [12, null],
    [3, 5000],
    [1, 1, 1],
    [null, null, null],
    [28, 28, 3],
    [1, 400, 16],
    [4, 4, 4, 2],
    [2, 2, 2, 2, 2, 2, 2, 2],
  ];
  const ODD = [0, 1, 2, 7, 1000, -3, 0.5, "", "3", "no", null, true, [], {}];

  it.each(IDS)("%s can draw any shape and any value of a setting", (id) => {
    const keys = [
      "units filters kernelSize stride padding dimensions scaleFactor poolSize poolingType mode",
      "dModel dFf rank alpha num_experts top_k capacity_factor latent_dim num_timesteps beta_end",
      "guidance_scale n_fft n_mels n_mfcc numHeads numKvHeads num_heads function clipValue numLayers",
      "rate drop_prob l1 l2 bits axis position startDim targetShape dims vocabSize embeddingDim",
      "patch_size embed_dim time_dim max_period hidden_dim numGroups numClasses blocks rows shape",
    ]
      .join(" ")
      .split(" ");
    SHAPES.forEach((dims, s) => {
      art(id, {}, [shaped(...dims)]);
      const row = [Array.from({ length: 9 }, (_, i) => i - 4)];
      const maps = [dims.length === 1 ? row : [...row, ...row, ...row]];
      art(id, {}, [{ dims, maps }, shaped(...dims)]);
      const settings = Object.fromEntries(
        keys.map((key, k) => [key, ODD[(k * 5 + s) % ODD.length]]),
      );
      art(id, settings, [{ dims, maps }]);
      art(id, settings);
    });
  });

  it.each<[string, Record<string, unknown>[]]>([
    ["dense-layer", [{ units: 4 }, { activation: "tanh" }, { useBias: false }]],
    [
      "convolution-layer",
      [
        { filters: 3 },
        { kernelSize: 5 },
        { stride: 2 },
        { padding: "valid" },
        { dimensions: "1d" },
        { activation: "tanh" },
      ],
    ],
    [
      "transposed-convolution",
      [{ filters: 1 }, { kernelSize: 5 }, { stride: 1 }, { padding: "valid" }],
    ],
    [
      "depthwise-separable-conv",
      [
        { filters: 1 },
        { kernelSize: 5 },
        { stride: 2 },
        { depthMultiplier: 2 },
      ],
    ],
    ["upsample-layer", [{ scaleFactor: 3 }, { mode: "bilinear" }]],
    ["ffn-block", [{ dModel: 64 }, { dFf: 256 }, { activation: "relu" }]],
    [
      "moe-layer",
      [
        { num_experts: 8 },
        { top_k: 1 },
        { capacity_factor: 0.3 },
        { routing_type: "noisy_top_k" },
      ],
    ],
    ["lora-adapter", [{ rank: 2 }, { alpha: 1 }]],
    ["vae-reparameterization", [{ latent_dim: 4 }]],
    [
      "noise-scheduler",
      [{ schedule_type: "cosine" }, { num_timesteps: 50 }, { beta_end: 0.001 }],
    ],
    ["classifier-free-guidance", [{ guidance_scale: 2 }]],
    ["mel-spectrogram", [{ n_mels: 12 }, { n_fft: 128 }]],
    ["mfcc", [{ n_mfcc: 5 }]],
    ["dataset-node", [{ inputType: "audio" }, { shuffleData: false }]],
    ["input-layer", [{ shape: "8,8,1" }, { inputType: "sequence" }]],
    ["output-layer", [{ numClasses: 3 }, { outputType: "segmentation" }]],
    ["model", [{ kind: "classifier" }, { blocks: 6 }]],
    [
      "multi-head-attention",
      [{ numHeads: 2 }, { numKvHeads: 2 }, { useCausalMask: true }],
    ],
    ["cross-attention", [{ num_heads: 1 }]],
    ["swiglu-activation", [{ variant: "geglu" }]],
    [
      "lstm-layer",
      [
        { units: 2 },
        { numLayers: 2 },
        { returnSequences: false },
        { bidirectional: true },
      ],
    ],
    ["gru-layer", [{ units: 2 }, { numLayers: 2 }, { returnSequences: false }]],
    [
      "pooling-layer",
      [
        { poolingType: "average" },
        { poolSize: 5 },
        { stride: 1 },
        { padding: 1, poolSize: 3 },
      ],
    ],
    ["unpooling-layer", [{ poolSize: 3 }]],
    [
      "embedding-layer",
      [{ vocabSize: 9 }, { embeddingDim: 3 }, { maskZero: true }],
    ],
    ["positional-encoding", [{ encoding_type: "learned" }]],
    ["rope", [{ dim: 4 }, { base: 10 }]],
    ["patch-embedding", [{ patch_size: 112 }, { embed_dim: 3 }]],
    ["timestep-embedding", [{ time_dim: 4 }, { max_period: 10 }]],
    ["group-normalization", [{ numGroups: 4 }]],
    ["dropout", [{ rate: 0.1 }, { dropoutMode: "spatial2d" }, { seed: 3 }]],
    ["l1-regularization", [{ l1: 0.03 }]],
    ["l2-regularization", [{ l2: 0.1 }]],
    ["stochastic-depth", [{ drop_prob: 0.9 }]],
    ["reshape", [{ targetShape: "32,-1" }]],
    ["permute", [{ dims: "0,1,2" }]],
    ["merge-node", [{ operation: "concatenate" }, { operation: "multiply" }]],
    ["cls-extract", [{ position: 4 }]],
    [
      "quantization-aware",
      [{ bits: 3 }, { bits: 3, quantization_type: "asymmetric" }],
    ],
  ])("%s follows its settings", (id, changes) => {
    const look = (settings: Record<string, unknown>): string => {
      const { parts, movers, note } = art(id, settings);
      return JSON.stringify({ parts, movers, note });
    };
    const all = [{}, ...changes].map(look);
    expect(new Set(all).size).toBe(all.length);
  });

  it.each([
    "convolution-layer",
    "pooling-layer",
    "activation-function",
    "dropout",
    "flatten",
    "merge-node",
    "noise-scheduler",
    "upsample-layer",
  ])("%s draws the numbers it is given", (id) => {
    const look = (turn: number): string => {
      const map = Array.from({ length: 6 }, (_, i) =>
        Array.from({ length: 6 }, (_, j) => ((i * 6 + j + turn) % 36) / 35),
      );
      const { parts, movers } = art(id, {}, [{ dims: [6, 6, 1], maps: [map] }]);
      return JSON.stringify({ parts, movers });
    };
    expect(look(8)).not.toBe(look(25));
  });

  it("gives its output to the next component", () => {
    const first = art("convolution-layer", { filters: 4 });
    expect(first.output.dims).toEqual([10, 10, 4]);
    expect(first.output.maps).toHaveLength(4);
    const next = art("pooling-layer", {}, [first.output]);
    expect(next.shape).toBe("[5, 5, 4]");
    expect(next.output.maps?.[0]).toHaveLength(5);
  });

  it("passes numbers on when it does not change them, and only then", () => {
    const signal: Signal = {
      dims: [2, 2],
      maps: [
        [
          [1, 2],
          [3, 4],
        ],
      ],
    };
    expect(art("l2-regularization", {}, [signal]).output).toEqual(signal);
    expect(art("lora-adapter", {}, [signal]).output).toEqual(signal);
    expect(art("mfcc", {}, [signal]).output.maps).not.toEqual(signal.maps);
    expect(
      art("mine", {}, [signal], { graph: { nodes: [], links: [] } }).output,
    ).toEqual({
      dims: [2, 2],
    });
  });

  it("says in the note why a component cannot work, and draws empty places", () => {
    const made = art("dense-layer", {}, [shaped(8, 8, 3)]);
    expect(made.shape).toBe("?");
    expect(made.wrong).toContain("needs one flat row");
    expect(made.note).toBe(made.wrong);
    expect(made.output).toEqual({ dims: [] });
    expect(made.parts).toHaveLength(1);
    expect(made.parts[0]?.attrs["stroke-dasharray"]).toBe("4 3");
    expect(made.movers).toEqual([]);
  });

  it("draws any other id from its nodes", () => {
    const made = art("my-block", {}, [], {
      graph: {
        nodes: [{ id: "a", component: "dense-layer", settings: { units: 3 } }],
        links: [],
      },
    });
    expect([made.name, made.category, made.shape]).toEqual([
      "Block",
      "block",
      "[8, 3]",
    ]);
    expect(wordsOf(made)).toContain("dense-layer");
  });

  it("draws a block of the library from a changed graph", () => {
    const made = art("prebuilt-ffn", {}, [], {
      graph: { nodes: [], links: [] },
    });
    expect([made.name, made.note]).toEqual(["FFN Block", "no nodes"]);
  });

  it.each<[string, string, Record<string, unknown>, Signal[], Dim[]]>([
    [
      "a sound of half a sample",
      "input-layer",
      { inputType: "audio", sample_rate: 1, duration: 0.5 },
      [],
      [1, 1],
    ],
    [
      "a place past the steps that are drawn",
      "cls-extract",
      { position: 20 },
      [{ ...steps(8, 16), dims: [null, 16] }],
      [16],
    ],
    [
      "a side too long to count",
      "upsample-layer",
      { scaleFactor: 64 },
      [shaped(9e15, 4, 3)],
      [null, 256, 3],
    ],
    [
      "more values than can be counted",
      "flatten",
      {},
      [shaped(1e9, 1e9, 3)],
      [null],
    ],
    [
      "a typed size that is too large",
      "input-layer",
      { shape: [1e20, 4, 3] },
      [],
      [null, 4, 3],
    ],
  ])(
    "gives an output that any component takes: %s",
    (_, id, settings, inputs, dims) => {
      const { output } = art(id, settings, inputs);
      expect(output.dims).toEqual(dims);
      for (const map of output.maps ?? [])
        expect(map[0]?.length).toBeGreaterThan(0);
      for (const next of IDS) art(next, {}, [output, output]);
    },
  );

  it("does not claim a shape when a block holds a component it does not know", () => {
    const nodes = [{ id: "a", component: "router-gating" }];
    const made = art("mine", {}, [shaped(8, 16)], {
      graph: { nodes, links: [] },
    });
    expect([made.shape, made.output]).toEqual(["?", { dims: [] }]);
    expect(made).not.toHaveProperty("wrong");
    const after = art("dropout", {}, [made.output]);
    expect(after.shape).toBe("?");
  });

  it("knows no component that isComponentId does not know", () => {
    expect(isComponentId("router-gating")).toBe(false);
    expect(() => componentArt({ id: "router-gating" })).toThrow(VisError);
  });

  it("follows the theme", () => {
    const [dark, light] = (["dark", "light"] as const).map((theme) =>
      JSON.stringify(art("dense-layer", {}, [], { theme }).parts),
    );
    expect(dark).not.toBe(light);
    expect(JSON.stringify(art("dense-layer").parts)).toBe(dark);
  });

  it.each<[string, unknown]>([
    ["options must be an object", undefined],
    ['there is no component "nope"', { id: "nope" }],
    ["there is no component", {}],
    ['there is no component "toString"', { id: "toString" }],
    ['theme must be "dark" or "light"', { id: "dropout", theme: "blue" }],
    ["settings must be an object", { id: "dropout", settings: [1] }],
    ["settings must be an object", { id: "dropout", settings: null }],
    ["settings must be an object", { id: "dropout", settings: 4 }],
    ["inputs must be a list", { id: "dropout", inputs: {} }],
    ["graph must be an object", { id: "dropout", graph: 3 }],
  ])("refuses what it cannot read: %s", (message, options) => {
    const make = (): unknown => componentArt(options as ComponentArtOptions);
    expect(make).toThrow(VisError);
    expect(make).toThrow(message);
  });

  it("does not change what it is given", () => {
    const signal: Signal = {
      dims: [2, 2],
      maps: [
        [
          [1, 2],
          [3, 4],
        ],
      ],
    };
    const before = JSON.stringify(signal);
    for (const id of IDS) componentArt({ id, inputs: [signal, signal] });
    expect(JSON.stringify(signal)).toBe(before);
  });
});
