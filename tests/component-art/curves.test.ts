import { describe, expect, it } from "vitest";

import { curveOf } from "../../src/component-art/curves.js";

describe("curveOf", () => {
  it.each<[string, number[]]>([
    ["relu", [0, 0, 8]],
    ["relu6", [0, 0, 6]],
    ["clipped_relu", [0, 0, 5]],
    ["leaky_relu", [-0.4, 0, 8]],
    ["elu", [-0.173, 0, 8]],
    ["gelu", [-0.064, 0, 8]],
    ["swish", [-0.238, 0, 7.997]],
    ["sigmoid", [0.119, 0.5, 1]],
    ["tanh", [-0.964, 0, 1]],
    ["softmax", [0.063, 0.333, 0.999]],
    ["linear", [-2, 0, 8]],
    ["toString", [-2, 0, 8]],
  ])("%s at -2, 0 and 8", (name, out) => {
    const f = curveOf(name, 0.2, 5);
    [-2, 0, 8].forEach((v, i) => {
      expect(f(v)).toBeCloseTo(out[i]!, 2);
    });
  });

  it("has an alpha and a limit of its own", () => {
    expect(curveOf("leaky_relu")(-10)).toBeCloseTo(-3);
    expect(curveOf("clipped_relu")(10)).toBe(6);
  });
});
