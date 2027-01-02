import { describe, expect, it } from "vitest";

import { first, known, lastOf, times } from "../../src/component-art/dims.js";

describe("dims", () => {
  it("keeps a size that is not known not known", () => {
    expect([known(3, (n) => n * 2), known(null, (n) => n * 2)]).toEqual([
      6,
      null,
    ]);
    expect([times([2, 3, 4]), times([2, null]), times([])]).toEqual([
      24,
      null,
      1,
    ]);
  });

  it("reads the first shape and the last size", () => {
    const shape = [4, 5];
    expect(first([shape, [9]])).toEqual(shape);
    expect(first([shape])).not.toBe(shape);
    expect(lastOf(shape)).toBe(5);
  });
});
