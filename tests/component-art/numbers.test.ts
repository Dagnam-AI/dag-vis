import { describe, expect, it } from "vitest";

import {
  apply,
  byRow,
  cell,
  clamp,
  columnsOf,
  dot,
  full,
  gelu,
  item,
  many,
  matrix,
  normal,
  part,
  pick,
  remarks,
  rng,
  seq,
  short,
  sigmoid,
  softmax,
  sum,
  thinned,
  transpose,
  unit,
  unitRow,
  weightRow,
  weights,
} from "../../src/component-art/numbers.js";

describe("numbers", () => {
  it("clamps, counts and adds", () => {
    expect([clamp(-1), clamp(0.4), clamp(2), clamp(9, 1, 5)]).toEqual([
      0, 0.4, 1, 5,
    ]);
    expect(seq(3, (i) => i * 2)).toEqual([0, 2, 4]);
    expect(sum([1, 2, 3])).toBe(6);
    expect(sum([])).toBe(0);
  });

  it("gives the same numbers between 0 and 1 for a seed, 0 and below included", () => {
    for (const seed of [0, -5, 17, 2147483647]) {
      const [a, b] = [rng(seed), rng(seed)];
      const drawn = seq(200, a);
      expect(drawn).toEqual(seq(200, b));
      expect(drawn.every((v) => v > 0 && v < 1)).toBe(true);
      expect(new Set(drawn).size).toBe(200);
    }
  });

  it("is near a normal distribution", () => {
    const drawn = seq(5000, normal(rng(3)));
    const mean = sum(drawn) / 5000;
    const spread = Math.sqrt(sum(drawn.map((v) => (v - mean) ** 2)) / 5000);
    expect(mean).toBeCloseTo(0, 1);
    expect(spread).toBeCloseTo(1, 1);
  });

  it("reads outside of a list and a matrix as 0", () => {
    const m = [
      [1, 2],
      [3, 4],
    ];
    expect([cell(m, 1, 0), cell(m, 2, 0), cell(m, 0, -1)]).toEqual([3, 0, 0]);
    expect([item(undefined, 0), item([5], 0), item([5], 1)]).toEqual([0, 5, 0]);
    expect([pick(["a", "b"], 3), pick(["a", "b"], 0)]).toEqual(["b", "a"]);
  });

  it("multiplies and turns matrices", () => {
    const m = [
      [1, 2, 3],
      [4, 5, 6],
    ];
    expect(dot([1, 2], [3, 4, 5])).toBe(11);
    expect(apply(m, [1, 0, 1])).toEqual([4, 10]);
    expect(transpose(m)).toEqual([
      [1, 4],
      [2, 5],
      [3, 6],
    ]);
    expect([columnsOf(m), columnsOf([])]).toEqual([3, 0]);
  });

  it("has the functions", () => {
    expect(sigmoid(0)).toBe(0.5);
    expect(gelu(3)).toBeCloseTo(2.98, 1);
    const shares = softmax([1, 1, 800]);
    expect(sum(shares)).toBeCloseTo(1);
    expect(shares[2]).toBeCloseTo(1);
  });

  it("measures against the largest, and leaves zeros", () => {
    expect(
      unit([
        [1, -4],
        [2, 0],
      ]),
    ).toEqual([
      [0.25, 1],
      [0.5, 0],
    ]);
    expect(unit([[0, 0]])).toEqual([[0, 0]]);
    expect(unitRow([-2, 1])).toEqual([1, 0.5]);
    expect(
      byRow([
        [1, 2],
        [5, 10],
      ]),
    ).toEqual([
      [0.5, 1],
      [0.5, 1],
    ]);
  });

  it("has weights that only depend on the seed", () => {
    expect(weights(2, 3, 5)).toEqual(weights(2, 3, 5));
    expect(weights(2, 3, 5)).not.toEqual(weights(2, 3, 6));
    expect(weights(1, 4, 9)).toEqual([weightRow(4, 9)]);
  });

  it("thins a matrix evenly, from the middle of each part", () => {
    const m = matrix(4, 6, (r, c) => r * 10 + c);
    expect(thinned(m, 2, 3)).toEqual([
      [11, 13, 15],
      [31, 33, 35],
    ]);
    expect(thinned(m, 9, 9)).toEqual(m);
  });

  it("writes numbers and remarks", () => {
    expect(
      [7, 9999, 10000, 25000, 1234567, 1.2e9].map((n) => short(n)),
    ).toEqual(["7", "9,999", "10K", "25K", "1.2M", "1.2B"]);
    expect([full(50257), full(999)]).toEqual(["50,257", "999"]);
    expect([many(1, "row"), many(3, "row")]).toEqual(["1 row", "3 rows"]);
    expect([part(8, 32, "maps"), part(8, 8, "maps")]).toEqual([
      "8 of 32 maps",
      "",
    ]);
    expect(remarks("", "a", "", "b")).toBe("a, b");
  });
});
