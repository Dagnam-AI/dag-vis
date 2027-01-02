import { describe, expect, it } from "vitest";

import { blockGraph } from "../../src/component-art/block-graphs.js";
import {
  COMPONENTS,
  isComponentId,
} from "../../src/component-art/components.js";
import { assertGraph, blockShape } from "../../src/component-art/graph.js";
import type { Dim } from "../../src/component-art/signal.js";

const BLOCKS = Object.keys(COMPONENTS).filter((id) =>
  id.startsWith("prebuilt-"),
);

describe("blockGraph", () => {
  it("has all eight blocks, made of components with a picture", () => {
    expect(BLOCKS).toHaveLength(8);
    for (const id of BLOCKS) {
      const graph = blockGraph(id, [8, 16]);
      assertGraph(graph);
      expect(
        graph.nodes.every(({ component }) => isComponentId(component)),
      ).toBe(true);
    }
  });

  it.each<[string, Dim[][], Dim[]]>([
    ["prebuilt-se", [[10, 10, 32]], [10, 10, 32]],
    ["prebuilt-ffn", [[8, 64]], [8, 64]],
    ["prebuilt-encoder", [[8, 64]], [8, 64]],
    [
      "prebuilt-decoder",
      [
        [8, 64],
        [20, 64],
      ],
      [8, 64],
    ],
    ["prebuilt-down", [[32, 32, 3]], [16, 16, 64]],
    [
      "prebuilt-mid",
      [
        [16, 16, 64],
        [20, 64],
      ],
      [16, 16, 128],
    ],
    [
      "prebuilt-up",
      [
        [16, 16, 128],
        [32, 32, 64],
      ],
      [32, 32, 64],
    ],
    ["prebuilt-audio", [[100, 1]], [256]],
  ])("%s keeps its promise about the shape", (id, inputs, out) => {
    expect(blockShape(blockGraph(id, inputs[0]!)!, inputs)).toEqual(out);
  });

  it("fits a width that is not known, and a very small one", () => {
    expect(
      blockGraph("prebuilt-ffn", [8, null])?.nodes[3]?.settings?.units,
    ).toBe(256);
    expect(blockGraph("prebuilt-se", [2])?.nodes[1]?.settings?.units).toBe(1);
  });

  it("knows no other block", () => {
    expect(blockGraph("dense-layer", [1])).toBeUndefined();
    expect(blockGraph("toString", [1])).toBeUndefined();
  });
});
