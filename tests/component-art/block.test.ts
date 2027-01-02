import { describe, expect, it } from "vitest";

import type {
  BlockGraph,
  ComponentArtData,
} from "../../src/component-art/index.js";
import { lookAt } from "../../src/component-art/motion.js";
import { art, partsOf, wordsOf } from "../helpers/component-art.js";

const chain = (
  components: string[],
  more: Partial<BlockGraph> = {},
): BlockGraph => ({
  nodes: components.map((component, i) => ({ id: `n${i}`, component })),
  links: components
    .slice(1)
    .map((_, i) => ({ from: `n${i}`, to: `n${i + 1}` })),
  ...more,
});
const block = (graph: BlockGraph): ComponentArtData =>
  art("mine", {}, [], { graph });
const repeat = (n: number, part: string[]): string[] =>
  Array.from({ length: n }, () => part).flat();
const PART = ["layer-normalization", "multi-head-attention", "dropout"];

describe("a block drawn from its nodes", () => {
  it.each([0, 1, 2, 5, 9, 10, 13, 14, 48, 480])(
    "has a picture for %d nodes",
    (n) => {
      const made = block(chain(repeat(n, ["dropout"])));
      expect(made.note).toBe(
        n === 0
          ? "no nodes"
          : `${n} node${n === 1 ? "" : "s"}${n > 13 ? ", repeats drawn once" : ""}`,
      );
      expect(wordsOf(made).includes("nothing inside yet")).toBe(n === 0);
    },
  );

  it("lights one part after another, each with its name", () => {
    const made = block(chain(["dropout", "flatten", "dense-layer"]));
    const names = partsOf(made).filter(({ words }) => words !== undefined);
    const at = (t: number): (string | undefined)[] =>
      names
        .filter(({ mover }) => lookAt(made.movers[mover!]!, t).opacity === 1)
        .map(({ words }) => words);
    expect([0.2, 0.5, 0.8].map(at)).toEqual([
      ["dropout"],
      ["flatten"],
      ["dense-layer"],
    ]);
    // The still picture has every part lit and no name over it.
    expect(at(made.still)).toEqual([]);
  });

  it("draws a run that repeats once, with how often", () => {
    const made = block(chain([...repeat(12, PART), "dense-layer"]));
    expect(wordsOf(made)).toContain("× 12");
    expect(made.note).toBe("37 nodes, repeats drawn once");
  });

  it("draws a long mix as eight stretches", () => {
    const kinds = [
      "dropout",
      "flatten",
      "dense-layer",
      "l1-regularization",
      "rope",
    ];
    // A walk without a period.
    const mixed = Array.from(
      { length: 200 },
      (_, i) => kinds[(i * i + ((i * 7) % 11)) % 5]!,
    );
    const made = block(chain(mixed));
    expect(made.note).toBe("200 nodes, 200 steps in 8 stretches");
    const names = wordsOf(made);
    expect(names).toHaveLength(8);
    expect(names[0]).toMatch(/^steps 1 to 25, mostly [a-z]+$/);
    expect(names[7]).toMatch(/^steps 176 to 200/);
  });

  it("puts branches side by side, at most three", () => {
    const branches = ["a", "b", "c", "d", "e"];
    const made = block({
      nodes: [
        { id: "in", component: "dropout" },
        ...branches.map((id) => ({ id, component: "dense-layer" })),
        {
          id: "out",
          component: "merge-node",
          settings: { operation: "concatenate" },
        },
      ],
      links: branches.flatMap((id) => [
        { from: "in", to: id },
        { from: id, to: "out" },
      ]),
    });
    expect(wordsOf(made)).toEqual(
      expect.arrayContaining(["+2", "5 side by side", "|"]),
    );
  });

  it("shows ways round the parts, and inputs from the side", () => {
    const plain = ["dropout", "dropout", "merge-node", "dropout", "merge-node"];
    const count = (g: BlockGraph): number =>
      partsOf(block(g)).filter(({ tag }) => tag === "path" || tag === "circle")
        .length;
    const bare = count(chain(plain));
    // A line and a dot that runs along it.
    expect(count(chain(plain, { skips: ["n2"] }))).toBe(bare + 2);
    expect(count(chain(plain, { sides: ["n3"] }))).toBe(bare + 2);
    const links = [...chain(plain).links, { from: "n2", to: "n4" }];
    expect(count(chain(plain, { links }))).toBe(bare + 2);
    // At most three ways round, and none to a node that is not there.
    expect(
      count(
        chain(plain, { skips: ["n1", "n2", "n3", "n4", "zz"], sides: ["zz"] }),
      ),
    ).toBe(bare + 6);
  });

  it("writes the name of a node, cut when it is long", () => {
    const made = block({
      nodes: [{ id: "a", component: "dropout", name: "x".repeat(99) }],
      links: [],
    });
    expect(wordsOf(made)).toContain("x".repeat(32));
  });

  it("marks what joins by what it does", () => {
    for (const [operation, mark] of Object.entries({
      add: "+",
      average: "+",
      multiply: "×",
      concatenate: "|",
    }))
      expect(
        wordsOf(
          block({
            nodes: [
              { id: "a", component: "merge-node", settings: { operation } },
            ],
            links: [],
          }),
        ),
      ).toContain(mark);
  });

  it("keeps drawing the chain when a shape does not fit", () => {
    const made = art("mine", {}, [{ dims: [4, 4, 3] }], {
      graph: chain(["dropout", "dense-layer"]),
    });
    expect(made.shape).toBe("?");
    expect(made.wrong).toMatch(/^dense-layer: /);
    expect(made.parts.length).toBeGreaterThan(3);
  });
});
