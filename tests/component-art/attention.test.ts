import { describe, expect, it } from "vitest";

import {
  art,
  maps,
  partsOf,
  steps,
  type Case,
} from "../helpers/component-art.js";
import { inkOf } from "../../src/component-art/palette.js";

describe("pictures of attention", () => {
  it.each<Case>([
    ["multi-head-attention", {}, [], "[8, 16]", ""],
    [
      "multi-head-attention",
      { numHeads: 2, useCausalMask: true },
      [],
      "[8, 16]",
      "no place looks ahead",
    ],
    [
      "multi-head-attention",
      { numHeads: 16, numKvHeads: 4 },
      [],
      "[8, 16]",
      "8 of 16 heads, 4 sets of keys and values",
    ],
    ["multi-head-attention", { numHeads: 1 }, [steps(3, 4)], "[3, 4]", ""],
    [
      "multi-head-attention",
      { numHeads: 4, numKvHeads: 1 },
      [],
      "[8, 16]",
      "1 set of keys and values",
    ],
    [
      "cross-attention",
      {},
      [],
      "[8, 16]",
      "1 of 8 heads, rows look at columns",
    ],
    [
      "cross-attention",
      { num_heads: 1 },
      [steps(4, 8), steps(6, 8)],
      "[4, 8]",
      "rows look at columns",
    ],
    [
      "cross-attention",
      { num_heads: 2 },
      [maps(4, 4, 2), steps(6, 8)],
      "[4, 4, 2]",
      "1 of 2 heads, rows look at columns",
    ],
    [
      "multi-head-attention",
      { numHeads: 1 },
      [
        {
          dims: [2, 2],
          maps: [
            [
              [0, 0],
              [0, 0],
            ],
          ],
        },
      ],
      "[2, 2]",
      "",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("where attention looks", () => {
  /** How light each cell of the table of a single head is, at the still moment. */
  const table = (settings: Record<string, unknown>): string[][] => {
    const made = art("multi-head-attention", { numHeads: 1, ...settings }, [
      steps(6, 8),
    ]);
    return partsOf(made)
      .filter(({ tag, children }) => tag === "g" && children.length === 6)
      .map(({ children }) => children.map(({ attrs }) => String(attrs.fill)));
  };

  it("has a row for each place, and with a mask nothing ahead of it", () => {
    const empty = inkOf("attention", "dark").off;
    const [open, masked] = [table({}), table({ useCausalMask: true })];
    expect([open.length, masked.length]).toEqual([6, 6]);
    expect(open.flat()).not.toContain(empty);
    masked.forEach((row, i) => {
      row.forEach((fill, j) => {
        expect(fill === empty).toBe(j > i);
      });
    });
  });
});
