import { describe, expect, it } from "vitest";

import { blockGraph } from "../../src/component-art/block-graphs.js";
import {
  assertGraph,
  blockShape,
  placesOf,
  type BlockGraph,
} from "../../src/component-art/graph.js";
import { VisError } from "../../src/core/index.js";

/** "a>b" is a link; every name in a link is a node. */
const graph = (links: string, more: Partial<BlockGraph> = {}): BlockGraph => {
  const pairs = links
    .split(" ")
    .map((link) => link.split(">") as [string, string]);
  return {
    nodes: [...new Set(pairs.flat())].map((id) => ({
      id,
      component: "dropout",
    })),
    links: pairs.map(([from, to]) => ({ from, to })),
    ...more,
  };
};
const ids = (g: BlockGraph): string[] =>
  placesOf(g).map((place) => place.map(({ id }) => id).join(""));

describe("placesOf", () => {
  it("orders nodes by the longest way to them", () => {
    expect(ids(graph("a>b b>c a>c"))).toEqual(["a", "b", "c"]);
    expect(ids(graph("a>b a>c b>d c>d"))).toEqual(["a", "bc", "d"]);
  });

  it("survives circles, links to nowhere and links that come twice", () => {
    expect(ids(graph("a>b b>c c>b"))).toEqual(["a", "bc"]);
    expect(ids(graph("a>a"))).toEqual(["a"]);
    const { nodes } = graph("a>b");
    const links = ["a>b", "a>b", "a>z", "z>b"].map((l) => ({
      from: l[0]!,
      to: l[2]!,
    }));
    expect(ids({ nodes, links })).toEqual(["a", "b"]);
    expect(placesOf({ nodes: [], links: [] })).toEqual([]);
  });

  it("orders ten thousand nodes at once", () => {
    const nodes = Array.from({ length: 10_000 }, (_, i) => ({
      id: `${i}`,
      component: "x",
    }));
    const links = nodes.slice(1).map(({ id }, i) => ({ from: `${i}`, to: id }));
    const start = performance.now();
    expect(placesOf({ nodes, links })).toHaveLength(10_000);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe("blockShape", () => {
  const dense = (id: string, units: number): BlockGraph["nodes"][number] => ({
    id,
    component: "dense-layer",
    settings: { units },
  });
  const chain = (
    nodes: BlockGraph["nodes"],
    more: Partial<BlockGraph> = {},
  ): BlockGraph => ({
    nodes,
    links: nodes.slice(1).map(({ id }, i) => ({ from: nodes[i]!.id, to: id })),
    ...more,
  });

  it("walks the shape through the nodes", () => {
    expect(blockShape(chain([dense("a", 4), dense("b", 7)]), [[9]])).toEqual([
      7,
    ]);
    expect(blockShape({ nodes: [], links: [] }, [[9]])).toEqual([9]);
    expect(blockShape({ nodes: [], links: [] }, [])).toEqual([]);
  });

  it("brings what comes in to a skip, and the second input to a side", () => {
    const join = {
      id: "j",
      component: "merge-node",
      settings: { operation: "concatenate" },
    };
    const skip = chain([dense("a", 4), join], { skips: ["j"] });
    expect(blockShape(skip, [[9]])).toEqual([13]);
    const side = chain([dense("a", 4), join], { sides: ["j"] });
    expect(blockShape(side, [[9], [5]])).toEqual([9]);
    // Without a second input it gets the first one again.
    expect(blockShape(side, [[9]])).toEqual([8]);
  });

  it.each([
    ["prebuilt-se", [10, 10, 8], [10, 10, 8]],
    ["prebuilt-ffn", [8, 16], [8, 16]],
    ["prebuilt-encoder", [8, 16], [8, 16]],
    ["prebuilt-decoder", [8, 16], [8, 16]],
    ["prebuilt-down", [10, 10, 32], [5, 5, 64]],
    ["prebuilt-mid", [10, 10, 8], [10, 10, 128]],
    ["prebuilt-up", [5, 5, 128], [10, 10, 64]],
    ["prebuilt-audio", [64, 1], [256]],
  ])("walks through the nodes of %s inside a block", (component, into, out) => {
    const own = blockGraph(component, into);
    expect(blockShape(own!, [into])).toEqual(out);
    expect(blockShape(chain([{ id: "a", component }]), [into])).toEqual(out);
  });

  it("gives a block inside a block its second input, and its reasons", () => {
    const up = chain([{ id: "a", component: "prebuilt-up" }], { sides: ["a"] });
    expect(
      blockShape(up, [
        [5, 5, 128],
        [10, 10, 64],
      ]),
    ).toEqual([10, 10, 64]);
    expect(
      blockShape(up, [
        [5, 5, 128],
        [9, 9, 64],
      ]),
    ).toMatch(/^prebuilt-up: Concat Skip: /);
  });

  it("does not know what comes out of a component it does not know", () => {
    const mine = { id: "m", component: "router-gating" };
    expect(blockShape(chain([mine]), [[8, 16]])).toEqual([]);
    expect(blockShape(chain([mine, dense("a", 4)]), [[8, 16]])).toEqual([]);
    expect(blockShape(chain([dense("a", 4), mine]), [[8, 16]])).toEqual([]);
  });

  it("has a shape for nodes in a circle", () => {
    expect(blockShape(graph("a>b b>a"), [[9]])).toEqual([9]);
  });

  it("names the node that does not fit", () => {
    const wrong = chain([{ ...dense("a", 4), name: "Head" }]);
    expect(blockShape(wrong, [[3, 3, 3]])).toMatch(
      /^Head: A Dense Layer needs/,
    );
    expect(blockShape(chain([dense("a", 4)]), [[3, 3, 3]])).toMatch(
      /^dense-layer: /,
    );
  });
});

describe("assertGraph", () => {
  const ok = { nodes: [{ id: "a", component: "x" }], links: [] };
  it("takes a graph", () => {
    expect(() => {
      assertGraph({ ...ok, skips: ["a"], sides: [] });
    }).not.toThrow();
  });
  it.each<[string, unknown]>([
    ["must be an object", null],
    ["a list of at most 10000 nodes", {}],
    [
      "a list of at most 10000 nodes",
      { nodes: Array(10_001).fill(0), links: [] },
    ],
    ["a list of links", { nodes: [] }],
    [
      "nodes must have words as their name",
      { nodes: [{ id: "a", component: "x", name: 7 }], links: [] },
    ],
    [
      "nodes must have words as their name",
      { nodes: [{ id: "a", component: "x", name: null }], links: [] },
    ],
    [
      "nodes must have an object as their settings",
      { nodes: [{ id: "a", component: "x", settings: null }], links: [] },
    ],
    [
      "nodes must have an object as their settings",
      { nodes: [{ id: "a", component: "x", settings: [1] }], links: [] },
    ],
    ["nodes must have an id and a component", { nodes: [1], links: [] }],
    [
      "nodes must have an id and a component",
      { nodes: [{ id: 1 }], links: [] },
    ],
    [
      "nodes must have an id and a component",
      { nodes: [{ id: "a" }], links: [] },
    ],
    ["links must be { from, to }", { ...ok, links: [null] }],
    ["links must be { from, to }", { ...ok, links: [{ from: 1 }] }],
    ["links must be { from, to }", { ...ok, links: [{ from: "a" }] }],
    ["lists of node ids", { ...ok, skips: "a" }],
    ["lists of node ids", { ...ok, sides: 4 }],
  ])("refuses: %s", (message, v) => {
    expect(() => {
      assertGraph(v);
    }).toThrow(VisError);
    expect(() => {
      assertGraph(v);
    }).toThrow(message);
  });
});
