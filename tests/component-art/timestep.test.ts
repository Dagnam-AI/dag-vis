import { describe, expect, it } from "vitest";

import { art, type Case } from "../helpers/component-art.js";

describe("pictures of the timestep", () => {
  it.each<Case>([
    ["timestep-embedding", {}, [], "[512]", "128 in, 2 layers, 512 out"],
    [
      "timestep-embedding",
      { time_dim: 2, hidden_dim: 3 },
      [],
      "[3]",
      "2 in, 2 layers, 3 out",
    ],
    [
      "timestep-embedding",
      { max_period: 1 },
      [],
      "[512]",
      "128 in, 2 layers, 512 out",
    ],
    [
      "timestep-embedding",
      { max_period: 5000000, time_dim: 1000 },
      [],
      "[512]",
      "1,000 in, 2 layers, 512 out",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
