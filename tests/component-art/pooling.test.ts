import { describe, expect, it } from "vitest";

import type { Signal } from "../../src/component-art/index.js";
import { art, maps, steps, type Case } from "../helpers/component-art.js";

describe("pictures of pooling", () => {
  it.each<Case>([
    ["pooling-layer", {}, [], "[5, 5, 8]", ""],
    [
      "pooling-layer",
      { poolingType: "average", poolSize: 3, stride: 1, padding: "same" },
      [],
      "[10, 10, 8]",
      "",
    ],
    [
      "pooling-layer",
      { poolingType: "average", poolSize: 5 },
      [],
      "[2, 2, 8]",
      "",
    ],
    ["pooling-layer", { padding: 1, poolSize: 3 }, [], "[4, 4, 8]", ""],
    [
      "pooling-layer",
      { poolingType: "global_max" },
      [],
      "[8]",
      "one number for each map",
    ],
    [
      "pooling-layer",
      { poolingType: "global_average" },
      [maps(4, 4, 3)],
      "[3]",
      "one number for each map",
    ],
    ["pooling-layer", {}, [steps(8, 4)], "[4, 4]", ""],
    [
      "pooling-layer",
      { poolingType: "global_average" },
      [steps(8, 4)],
      "[4]",
      "one number for each channel",
    ],
    ["pooling-layer", { dimensions: "1d" }, [], "[16, 8]", ""],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("what pooling keeps", () => {
  const map: Signal = {
    dims: [4, 4, 1],
    maps: [
      [
        [1, 0, 0, 0],
        [0, 0, 0, 0.4],
        [0.2, 0.2, 0, 0],
        [0.2, 0.2, 0, 0],
      ],
    ],
  };
  const kept = (settings: Record<string, unknown>): unknown =>
    art("pooling-layer", settings, [map]).output.maps?.[0];

  it("is the largest or the average of each window", () => {
    expect(kept({})).toEqual([
      [1, 0.4],
      [0.2, 0],
    ]);
    expect(kept({ poolingType: "average" })).toEqual([
      [0.25, 0.1],
      [0.2, 0],
    ]);
  });

  it("is one number for all places when it is global", () => {
    expect(kept({ poolingType: "global_max" })).toEqual([[1]]);
  });
});
