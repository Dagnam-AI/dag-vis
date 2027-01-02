import { describe, expect, it } from "vitest";

import { Settings } from "../../src/component-art/settings.js";
import {
  flatten,
  merge,
  mergeOf,
  orderOf,
  permute,
  reshape,
} from "../../src/component-art/shape-change.js";

const set = (values: Record<string, unknown>): Settings => new Settings(values);

describe("shapes of what moves numbers about", () => {
  it("flattens from a dimension on", () => {
    expect(flatten(set({}), [[2, 3, 4]])).toEqual([24]);
    expect(flatten(set({ startDim: 1 }), [[2, 3, 4]])).toEqual([2, 12]);
    expect(flatten(set({ startDim: 9 }), [[2, 3]])).toEqual([2, 3]);
  });

  it("works out the open size of a reshape, or says why not", () => {
    const to = (targetShape: unknown, ...dims: (number | null)[]): unknown =>
      reshape(set({ targetShape }), [dims]);
    expect(to("4,-1", 2, 6)).toEqual([4, 3]);
    expect(to("3,4", 12)).toEqual([3, 4]);
    expect(to("4,-1", null)).toEqual([4, null]);
    expect(to("5,-1", 12)).toBe("12 numbers do not fit the shape 5, -1.");
    expect(to("5,5", 12)).toContain("do not fit");
    expect(to("-1,-1", 12)).toContain("Only one size");
    expect(to("0,2", 12)).toContain("above 0");
    expect(to("", 12)).toContain("above 0");
  });

  it("reads the order of a permute, with or without the batch", () => {
    expect(orderOf(set({}), 2)).toEqual([1, 0]);
    expect(orderOf(set({ dims: "2,0,1" }), 3)).toEqual([2, 0, 1]);
    expect(orderOf(set({ dims: "0,3,1,2" }), 3)).toEqual([2, 0, 1]);
    expect(orderOf(set({ dims: "0,x,1" }), 2)).toBeUndefined();
    expect(orderOf(set({ dims: "0,0" }), 2)).toBeUndefined();
    expect(permute(set({ dims: "1" }), [[4, 5]])).toContain("0 to 1");
  });

  it("merges shapes that fit", () => {
    const join = set({ operation: "concatenate" });
    expect(mergeOf(set({}))).toBe("add");
    expect(
      merge(join, [
        [4, 2],
        [4, 3],
      ]),
    ).toEqual([4, 5]);
    expect(
      merge(join, [
        [4, 2],
        [4, null],
      ]),
    ).toEqual([4, null]);
    expect(merge(set({ operation: "concatenate", axis: 5 }), [[4]])).toContain(
      "no axis 5",
    );
    expect(
      merge(set({}), [
        [null, 2],
        [4, 2],
      ]),
    ).toEqual([4, 2]);
    expect(merge(set({}), [[null], [null]])).toEqual([null]);
    // One number for each channel, as in squeeze and excite.
    expect(merge(set({ operation: "multiply" }), [[8], [5, 5, 8]])).toEqual([
      5, 5, 8,
    ]);
    expect(
      merge(set({}), [
        [4, 2],
        [4, 3],
      ]),
    ).toContain("Concatenate would work.");
    expect(
      merge(set({}), [
        [4, 2],
        [5, 3],
      ]),
    ).not.toContain("Concatenate");
  });
});
