import { describe, expect, it } from "vitest";

import type { Signal } from "../../src/component-art/index.js";
import {
  art,
  maps,
  row,
  shaped,
  steps,
  type Case,
} from "../helpers/component-art.js";

describe("pictures of what moves numbers about", () => {
  it.each<Case>([
    ["flatten", {}, [], "[200]", ""],
    [
      "flatten",
      { startDim: 1 },
      [maps(4, 4, 3)],
      "[4, 12]",
      "the first dimensions stay",
    ],
    ["flatten", {}, [row(5)], "[5]", ""],
    ["reshape", {}, [], "[2, 256]", "the same values, in the same order"],
    [
      "reshape",
      { targetShape: "-1" },
      [],
      "[512]",
      "the same values, in the same order",
    ],
    [
      "reshape",
      { targetShape: "4,-1,2" },
      [row(16)],
      "[4, 2, 2]",
      "the same values, in the same order",
    ],
    ["permute", {}, [], "[7, 5]", "the order is now 1, 0"],
    [
      "permute",
      { dims: "0,1,2" },
      [],
      "[5, 7]",
      "the order is now 0, 1, the last two stay as they are",
    ],
    [
      "permute",
      { dims: "0,3,1,2" },
      [maps(4, 4, 3)],
      "[3, 4, 4]",
      "the order is now 2, 0, 1",
    ],
    [
      "permute",
      { dims: "2,1,0" },
      [maps(4, 3, 2)],
      "[2, 3, 4]",
      "the order is now 2, 1, 0",
    ],
    ["merge-node", {}, [], "[5, 5, 8]", ""],
    [
      "merge-node",
      { operation: "multiply" },
      [maps(4, 4, 2), maps(4, 4, 2), maps(4, 4, 2), maps(4, 4, 2)],
      "[4, 4, 2]",
      "3 of 4 inputs",
    ],
    [
      "merge-node",
      { operation: "average" },
      [],
      "[5, 5, 8]",
      "added, then divided",
    ],
    ["merge-node", { operation: "concatenate" }, [], "[5, 5, 16]", ""],
    ["merge-node", { operation: "concatenate", axis: 0 }, [], "[10, 5, 8]", ""],
    ["merge-node", {}, [row(3), row(3)], "[3]", ""],
    ["cls-extract", {}, [], "[768]", "one row kept out of 14"],
    [
      "cls-extract",
      { position: 2 },
      [steps(4, 3)],
      "[3]",
      "one row kept out of 4",
    ],
    [
      "cls-extract",
      { position: 30000 },
      [shaped(60000, 3)],
      "[3]",
      "one row kept out of 60,000",
    ],
    [
      "cls-extract",
      { position: 9 },
      [shaped(12, 3)],
      "[3]",
      "one row kept out of 12",
    ],
    [
      "quantization-aware",
      {},
      [],
      "[8, 16]",
      "256 steps, too fine to see here",
    ],
    [
      "quantization-aware",
      { bits: 2, quantization_type: "asymmetric" },
      [],
      "[8, 16]",
      "4 steps, so values jump",
    ],
    [
      "quantization-aware",
      { bits: 1 },
      [],
      "[8, 16]",
      "2 steps, so values jump",
    ],
    [
      "quantization-aware",
      { bits: 4 },
      [],
      "[8, 16]",
      "16 steps, so values jump",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("what becomes of the numbers", () => {
  const small: Signal = {
    dims: [2, 3],
    maps: [
      [
        [1, 2, 3],
        [4, 5, 6],
      ],
    ],
  };
  const ratio = (
    m: readonly (readonly number[])[] | undefined,
    by: number,
  ): number[][] => (m ?? []).map((row) => row.map((v) => Math.round(v * by)));

  it("keeps them in order in one row", () => {
    const { output } = art("flatten", {}, [small]);
    expect(ratio(output.maps?.[0], 6)).toEqual([[1, 2, 3, 4, 5, 6]]);
  });

  it("turns rows into columns", () => {
    const { output } = art("permute", {}, [small]);
    expect(ratio(output.maps?.[0], 6)).toEqual([
      [1, 4],
      [2, 5],
      [3, 6],
    ]);
  });

  it("adds, multiplies and joins", () => {
    const merged = (operation: string): unknown =>
      art("merge-node", { operation }, [small, small]).output.maps?.[0];
    expect(ratio(merged("add") as number[][], 6)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
    ]);
    expect(ratio(merged("multiply") as number[][], 36)).toEqual([
      [1, 4, 9],
      [16, 25, 36],
    ]);
    expect(ratio(merged("concatenate") as number[][], 6)).toEqual([
      [1, 2, 3, 1, 2, 3],
      [4, 5, 6, 4, 5, 6],
    ]);
  });
});
