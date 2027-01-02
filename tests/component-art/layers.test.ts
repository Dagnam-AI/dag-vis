import { describe, expect, it } from "vitest";

import { art, row, steps, type Case } from "../helpers/component-art.js";

describe("pictures of dense, feed-forward and LoRA", () => {
  it.each<Case>([
    ["dense-layer", {}, [], "[128]", "10 of 128 units"],
    ["dense-layer", { units: 3 }, [], "[3]", ""],
    [
      "dense-layer",
      { units: 4, activation: "softmax", useBias: false },
      [row(6)],
      "[4]",
      "",
    ],
    [
      "dense-layer",
      { units: 4 },
      [steps(5, 6)],
      "[5, 4]",
      "the same for each step",
    ],
    ["dense-layer", { units: 2, activation: "tanh" }, [], "[2]", ""],
    ["ffn-block", {}, [], "[8, 16]", "256 wide, 1,024 inside"],
    ["ffn-block", { dModel: 16, dFf: 8 }, [], "[8, 16]", "16 wide, 8 inside"],
    [
      "ffn-block",
      { activation: "relu", dFf: 1000000 },
      [],
      "[8, 16]",
      "256 wide, 1,000,000 inside",
    ],
    [
      "ffn-block",
      { activation: "geglu" },
      [],
      "[8, 16]",
      "256 wide, 1,024 inside",
    ],
    ["lora-adapter", {}, [], "[12]", "4 of 8 ranks, added at 2 times"],
    ["lora-adapter", { rank: 2, alpha: 1 }, [], "[12]", "added at 0.5 times"],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
