import { describe, expect, it } from "vitest";

import { art, steps, type Case } from "../helpers/component-art.js";

describe("pictures of experts", () => {
  it.each<Case>([
    ["moe-layer", {}, [], "[16, 256]", "4 experts, 2 answer each token"],
    [
      "moe-layer",
      { num_experts: 1 },
      [],
      "[16, 256]",
      "one expert answers each token",
    ],
    [
      "moe-layer",
      { num_experts: 6, top_k: 6 },
      [],
      "[16, 256]",
      "all 6 experts answer each token",
    ],
    [
      "moe-layer",
      { num_experts: 200, top_k: 1 },
      [],
      "[16, 256]",
      "200 experts, 1 answers each token, 64 of 200 drawn",
    ],
    [
      "moe-layer",
      { capacity_factor: 0.3 },
      [],
      "[16, 256]",
      "2 of 6 picks meet a full expert",
    ],
    [
      "moe-layer",
      { routing_type: "noisy_top_k" },
      [],
      "[16, 256]",
      "noise on the scores, only in training",
    ],
    [
      "moe-layer",
      {},
      [steps(5, 6)],
      "[5, 6]",
      "4 experts, 2 answer each token",
    ],
    [
      "moe-layer",
      { num_experts: 16, top_k: 3 },
      [],
      "[16, 256]",
      "16 experts, 3 answer each token",
    ],
    [
      "moe-layer",
      { num_experts: 64, top_k: 8, capacity_factor: 0.5 },
      [],
      "[16, 256]",
      "64 experts, 8 answer each token",
    ],
    [
      "moe-layer",
      { num_experts: 20, top_k: 8, capacity_factor: 0.5 },
      [],
      "[16, 256]",
      "4 of 24 picks meet a full expert",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
