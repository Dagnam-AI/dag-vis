import { describe, expect, it } from "vitest";

import type { Signal } from "../../src/component-art/index.js";
import {
  art,
  maps,
  shaped,
  steps,
  type Case,
} from "../helpers/component-art.js";

describe("pictures of convolutions and what makes a map larger", () => {
  it.each<Case>([
    ["convolution-layer", {}, [], "[10, 10, 32]", "8 of 32 maps"],
    [
      "convolution-layer",
      { filters: 2, activation: "none" },
      [],
      "[10, 10, 2]",
      "",
    ],
    [
      "convolution-layer",
      { filters: 12, kernelSize: 7, stride: 2, activation: "tanh" },
      [],
      "[5, 5, 12]",
      "8 of 12 maps",
    ],
    ["convolution-layer", { dimensions: "1d", filters: 4 }, [], "[32, 4]", ""],
    [
      "convolution-layer",
      { dimensions: "1d", filters: 20, kernelSize: 5 },
      [steps(8, 3)],
      "[8, 20]",
      "8 of 20 maps",
    ],
    [
      "convolution-layer",
      { padding: "valid" },
      [maps(8, 8, 2)],
      "[6, 6, 32]",
      "8 of 32 maps",
    ],
    ["convolution-layer", { padding: 1 }, [], "[10, 10, 32]", "8 of 32 maps"],
    [
      "convolution-layer",
      { kernelSize: 10 },
      [],
      "[10, 10, 32]",
      "8 of 32 maps",
    ],
    [
      "convolution-layer",
      { kernelSize: 100 },
      [],
      "[10, 10, 32]",
      "8 of 32 maps",
    ],
    ["depthwise-separable-conv", {}, [], "[10, 10, 64]", "1 of 64 maps"],
    [
      "depthwise-separable-conv",
      { filters: 1, depthMultiplier: 2 },
      [],
      "[10, 10, 1]",
      "3 of 6 channels",
    ],
    [
      "depthwise-separable-conv",
      { dimensions: "1d" },
      [],
      "[32, 64]",
      "1 of 64 maps",
    ],
    ["transposed-convolution", {}, [], "[10, 10, 32]", "1 of 32 maps"],
    [
      "transposed-convolution",
      { filters: 1, stride: 1, padding: "valid", kernelSize: 5 },
      [],
      "[9, 9, 1]",
      "",
    ],
    [
      "transposed-convolution",
      { dimensions: "1d" },
      [],
      "?",
      "A 2d transposed convolution needs [height, width, channels] as its input.",
    ],
    [
      "transposed-convolution",
      { padding: [1, 2] },
      [],
      "[9, 7, 32]",
      "1 of 32 maps",
    ],
    [
      "transposed-convolution",
      { stride: 30 },
      [],
      "[150, 150, 32]",
      "1 of 32 maps",
    ],
    ["upsample-layer", {}, [], "[10, 10, 1]", "nearest, 2 times as large"],
    [
      "upsample-layer",
      { mode: "bilinear", alignCorners: true },
      [],
      "[10, 10, 1]",
      "bilinear, 2 times as large",
    ],
    [
      "upsample-layer",
      { mode: "bicubic", scaleFactor: 3 },
      [],
      "[15, 15, 1]",
      "bicubic, 3 times as large",
    ],
    [
      "upsample-layer",
      { dimensions: "1d" },
      [],
      "[64, 1]",
      "nearest, 2 times as large",
    ],
    [
      "upsample-layer",
      { scaleFactor: 64 },
      [],
      "[320, 320, 1]",
      "nearest, 64 times as large",
    ],
    [
      "upsample-layer",
      { scaleFactor: 1, mode: "bilinear" },
      [maps(1, 1, 1)],
      "[1, 1, 1]",
      "bilinear, 1 times as large",
    ],
    ["unpooling-layer", {}, [], "[10, 10, 1]", "each value back in its place"],
    [
      "unpooling-layer",
      { poolSize: 20 },
      [],
      "[100, 100, 1]",
      "each value back in its place",
    ],
    [
      "convolution-layer",
      { dimensions: "3d" },
      [],
      "[10, 10, 10, 32]",
      "8 of 32 maps, 1 of 10 slices",
    ],
    [
      "convolution-layer",
      { dimensions: "3d", filters: 1 },
      [shaped(null, 8, 8, 1)],
      "[?, 8, 8, 1]",
      "1 of 2 slices",
    ],
    [
      "unpooling-layer",
      { dimensions: "1d" },
      [],
      "[10, 10, 1]",
      "each value back in its place",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("what a convolution makes", () => {
  /** One light place on a dark picture. */
  const spot = (n: number): Signal => ({
    dims: [n, n, 1],
    maps: [
      Array.from({ length: n }, (_, i) =>
        Array.from({ length: n }, (_, j) => (i === 2 && j === 2 ? 1 : 0)),
      ),
    ],
  });

  it("is the filter laid on the numbers that came in", () => {
    const { output } = art(
      "convolution-layer",
      { filters: 4, activation: "relu" },
      [spot(5)],
    );
    // The fourth filter adds up its window: a light place becomes a light 3 by 3.
    expect(output.maps?.[3]).toEqual([
      [0, 0, 0, 0, 0],
      [0, 1, 1, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 0, 0, 0],
    ]);
    // The first finds edges: light on the left of the spot only.
    expect(output.maps?.[0]?.[2]).toEqual([0, 1, 0, 0, 0]);
  });

  it("steps by its stride and keeps to the edge without padding", () => {
    const { output } = art(
      "convolution-layer",
      { filters: 4, padding: "valid", stride: 2 },
      [spot(5)],
    );
    expect(output.maps?.[3]).toEqual([
      [1, 1],
      [1, 1],
    ]);
  });

  it("repeats values when it makes a map larger by the nearest", () => {
    const small: Signal = {
      dims: [2, 2, 1],
      maps: [
        [
          [1, 0],
          [0, 0.5],
        ],
      ],
    };
    expect(art("upsample-layer", {}, [small]).output.maps?.[0]).toEqual([
      [1, 1, 0, 0],
      [1, 1, 0, 0],
      [0, 0, 0.5, 0.5],
      [0, 0, 0.5, 0.5],
    ]);
    const smooth = art(
      "upsample-layer",
      { mode: "bilinear", alignCorners: true, scaleFactor: 1.5 },
      [small],
    );
    expect(smooth.output.maps?.[0]).toEqual([
      [1, 0.5, 0],
      [0.5, 0.375, 0.25],
      [0, 0.25, 0.5],
    ]);
  });

  it("puts each value back once when it unpools", () => {
    const small: Signal = {
      dims: [2, 2, 1],
      maps: [
        [
          [1, 0.2],
          [0.3, 0.5],
        ],
      ],
    };
    const [map] = art("unpooling-layer", {}, [small]).output.maps ?? [];
    expect(
      map
        ?.flat()
        .filter((v) => v > 0)
        .sort(),
    ).toEqual([0.2, 0.3, 0.5, 1]);
  });
});
