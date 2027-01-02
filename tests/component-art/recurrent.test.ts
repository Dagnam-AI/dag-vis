import { describe, expect, it } from "vitest";

import { art, steps, type Case } from "../helpers/component-art.js";

describe("pictures of recurrent layers", () => {
  it.each<Case>([
    ["lstm-layer", {}, [], "[16, 128]", "a long memory beside a short output"],
    [
      "lstm-layer",
      { units: 4, bidirectional: true },
      [],
      "[16, 8]",
      "read forwards and backwards",
    ],
    [
      "lstm-layer",
      { returnSequences: false, numLayers: 2 },
      [],
      "[128]",
      "only the output of the last step leaves, 2 layers, each feeding the next",
    ],
    [
      "lstm-layer",
      { numLayers: 50, bidirectional: true, returnSequences: false },
      [steps(2, 3)],
      "[256]",
      "only the output of the last step leaves, read forwards and backwards, 50 layers, each feeding the next",
    ],
    ["gru-layer", {}, [], "[16, 128]", "one memory, which is also the output"],
    [
      "gru-layer",
      { units: 2, returnSequences: false, bidirectional: true },
      [],
      "[2]",
      "only the output of the last step leaves",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
