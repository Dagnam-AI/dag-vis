import { describe, expect, it } from "vitest";

import { Settings } from "../../src/component-art/settings.js";
import {
  convolution,
  globally,
  patches,
  pooling,
  spanOf,
  spreadOf,
  transposed,
} from "../../src/component-art/shape-window.js";

describe("windows", () => {
  it("counts the places a window fits", () => {
    expect(spanOf(28, 3, 1, "valid")).toBe(26);
    expect(spanOf(28, 3, 2, "same")).toBe(14);
    expect(spanOf(28, 3, 1, [1, 0], 0)).toBe(28);
    expect(spanOf(28, 3, 1, [1, 0], 1)).toBe(26);
    // The last padding goes for the axes after it.
    expect(spanOf(28, 3, 1, [1], 2)).toBe(28);
    expect(spanOf(2, 5, 1, "valid")).toBeLessThan(1);
  });

  it("spreads places the other way round", () => {
    expect(spreadOf(5, 3, 2, "same")).toBe(10);
    expect(spreadOf(5, 3, 2, "valid")).toBe(11);
    expect(spreadOf(1, 3, 1, [9])).toBe(1);
  });

  it("says what does not fit", () => {
    const set = new Settings({
      kernelSize: 9,
      poolSize: 9,
      padding: "valid",
      patch_size: 50,
    });
    expect(convolution(set, [[4, 4, 1]])).toBe(
      "A 9 × 9 window does not fit a 4 × 4 picture.",
    );
    expect(pooling(set, [[4, 1]])).toBe("A window of 9 does not fit 4 steps.");
    expect(convolution(set, [[4, null, 1]])).toContain("4 × ?");
    expect(patches(set, [[40, 90, 3]])).toContain(
      "does not fit a 40 × 90 picture",
    );
    expect(patches(set, [[40]])).toContain("needs a picture");
    expect(transposed(set, [[4]])).toContain("[height, width, channels]");
  });

  it("knows global pooling", () => {
    expect(globally(new Settings({ poolingType: "global_max" }))).toBe(true);
    expect(globally(new Settings({}))).toBe(false);
  });
});
