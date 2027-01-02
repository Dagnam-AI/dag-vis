import { describe, expect, it } from "vitest";

import { art, maps, type Case } from "../helpers/component-art.js";

describe("pictures of normalizations", () => {
  it.each<Case>([
    ["batch-normalization", {}, [], "[8, 16]", "one channel, over all samples"],
    ["layer-normalization", {}, [], "[8, 16]", "one sample, over all channels"],
    ["instance-normalization", {}, [], "[8, 16]", "one channel of one sample"],
    [
      "group-normalization",
      {},
      [],
      "[12, 64]",
      "32 groups of 2 channels, each on its own",
    ],
    [
      "rms-normalization",
      {},
      [],
      "[8, 16]",
      "one sample; the middle is not moved",
    ],
    [
      "group-normalization",
      { numGroups: 3 },
      [],
      "?",
      "64 channels do not split into 3 groups.",
    ],
    [
      "group-normalization",
      { numGroups: 64 },
      [],
      "[12, 64]",
      "64 groups of 1 channel, each on its own",
    ],
    [
      "group-normalization",
      { numGroups: 1 },
      [],
      "[12, 64]",
      "1 group of 64 channels, each on its own",
    ],
    [
      "batch-normalization",
      {},
      [maps(4, 4, 3)],
      "[4, 4, 3]",
      "one channel, over all samples",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
