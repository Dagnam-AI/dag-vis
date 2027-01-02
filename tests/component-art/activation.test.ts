import { describe, expect, it } from "vitest";

import { art, row, type Case } from "../helpers/component-art.js";

describe("pictures of activations", () => {
  it.each<Case>([
    [
      "activation-function",
      { function: "relu" },
      [],
      "[10, 10, 8]",
      "below 0 becomes 0",
    ],
    [
      "activation-function",
      { function: "relu6" },
      [],
      "[10, 10, 8]",
      "below 0 becomes 0",
    ],
    [
      "activation-function",
      { function: "clipped_relu" },
      [],
      "[10, 10, 8]",
      "between 0 and the limit, limit 6",
    ],
    [
      "activation-function",
      { function: "leaky_relu" },
      [],
      "[10, 10, 8]",
      "below 0 is kept small, alpha 0.3",
    ],
    [
      "activation-function",
      { function: "elu" },
      [],
      "[10, 10, 8]",
      "below 0 bends to a floor, alpha 0.3",
    ],
    [
      "activation-function",
      { function: "gelu" },
      [],
      "[10, 10, 8]",
      "a soft ReLU",
    ],
    [
      "activation-function",
      { function: "swish" },
      [],
      "[10, 10, 8]",
      "a soft ReLU with a dip",
    ],
    [
      "activation-function",
      { function: "sigmoid" },
      [],
      "[10, 10, 8]",
      "between 0 and 1",
    ],
    [
      "activation-function",
      { function: "tanh" },
      [],
      "[10, 10, 8]",
      "between -1 and 1",
    ],
    [
      "activation-function",
      { function: "softmax" },
      [],
      "[10, 10, 8]",
      "shares that add up to 1",
    ],
    [
      "activation-function",
      { function: "linear" },
      [],
      "[10, 10, 8]",
      "below 0 becomes 0",
    ],
    ["activation-function", {}, [row(5)], "[5]", "below 0 becomes 0"],
    [
      "activation-function",
      { function: "clipped_relu", clipValue: 1 },
      [],
      "[10, 10, 8]",
      "between 0 and the limit, limit 1",
    ],
    ["swiglu-activation", {}, [], "[8, 16]", "the gate goes through Swish"],
    [
      "swiglu-activation",
      { variant: "geglu" },
      [row(4)],
      "[4]",
      "the gate goes through GELU",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
