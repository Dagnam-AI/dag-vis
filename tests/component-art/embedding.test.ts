import { describe, expect, it } from "vitest";

import { lookAt } from "../../src/component-art/motion.js";
import {
  art,
  maps,
  partsOf,
  steps,
  type Case,
} from "../helpers/component-art.js";

describe("pictures of embeddings", () => {
  it.each<Case>([
    [
      "embedding-layer",
      {},
      [],
      "[200, 256]",
      "13 of 256 values, a table of 10K rows",
    ],
    [
      "embedding-layer",
      { maskZero: true, inputLength: 3, embeddingDim: 4 },
      [],
      "[3, 4]",
      "a table of 10K rows, token 0 is left out",
    ],
    [
      "embedding-layer",
      { vocabSize: 5 },
      [],
      "[200, 256]",
      "13 of 256 values, a table of 5 rows",
    ],
    ["positional-encoding", {}, [], "[16, 32]", "waves, slower to the right"],
    [
      "positional-encoding",
      { encoding_type: "learned" },
      [],
      "[16, 32]",
      "one learned row for each position",
    ],
    [
      "positional-encoding",
      { d_model: 3 },
      [steps(4, 3)],
      "[4, 3]",
      "waves, slower to the right",
    ],
    [
      "rope",
      {},
      [],
      "[8, 16]",
      "4 of 32 pairs, base 10000, slower further down",
    ],
    [
      "rope",
      { dim: 4, base: 100 },
      [],
      "[8, 16]",
      "base 100, slower further down",
    ],
    [
      "patch-embedding",
      {},
      [],
      "[196, 768]",
      "14 × 14 patches, 4 of 196 rows, 8 of 768 values",
    ],
    [
      "patch-embedding",
      { patch_size: 112, embed_dim: 4 },
      [],
      "[4, 4]",
      "2 × 2 patches",
    ],
    [
      "patch-embedding",
      {},
      [maps(32, 16, 3)],
      "[2, 768]",
      "2 × 1 patches, 8 of 768 values",
    ],
    [
      "cls-token",
      {},
      [],
      "[14, 768]",
      "one row more, in front, 8 of 768 values",
    ],
    [
      "cls-token",
      {},
      [steps(20, 4)],
      "[21, 4]",
      "one row more, in front, 13 of 20 steps",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("the dials of a rotary embedding", () => {
  /** How far each hand is turned when the picture stands still, row by row. */
  const hands = (settings: Record<string, unknown>): number[][] => {
    const made = art("rope", settings);
    const all = partsOf(made)
      .filter(({ tag }) => tag === "path")
      .map(({ attrs }) => {
        const [x0, y0, x, y] = (String(attrs.d).match(/-?[\d.]+/g) ?? []).map(
          Number,
        ) as [number, number, number, number];
        return Math.atan2(y0 - y, x - x0);
      });
    return Array.from({ length: all.length / 8 }, (_, k) =>
      all.slice(k * 8, k * 8 + 8),
    );
  };

  it("does not turn the first place", () => {
    const made = art("rope");
    for (const mover of made.movers)
      expect(lookAt(mover, made.still).turn).toBe(0);
    for (const row of hands({})) expect(row[0]).toBeCloseTo(0, 2);
  });

  it("turns pair k by 1 / base^(k / pairs) a place", () => {
    // A hand is 13 long and written to a hundredth, so an angle is good to about 0.001.
    const [first, second, more] = hands({ dim: 4 });
    expect(more).toBeUndefined();
    expect(first?.[1]).toBeCloseTo(1, 2);
    expect(second?.[1]).toBeCloseTo(0.01, 2);
    expect(second?.[7]).toBeCloseTo(0.07, 2);
    expect(hands({ dim: 64 })[2]?.[1]).toBeCloseTo(0.01, 2);
  });
});
