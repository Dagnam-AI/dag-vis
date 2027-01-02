import { describe, expect, it } from "vitest";

import type { Signal } from "../../src/component-art/index.js";
import { art, maps, steps, type Case } from "../helpers/component-art.js";

describe("pictures of regularizations", () => {
  it.each<Case>([
    ["dropout", {}, [], "[200]", "50% left out, only in training"],
    ["dropout", { rate: 0 }, [], "[200]", "nothing is left out"],
    ["dropout", { rate: 1 }, [], "[200]", "100% left out, only in training"],
    [
      "dropout",
      { dropoutMode: "spatial2d" },
      [],
      "[200]",
      "50% left out, whole maps at a time, only in training",
    ],
    ["dropout", {}, [steps(4, 6)], "[4, 6]", "50% left out, only in training"],
    [
      "dropout",
      {},
      [maps(4, 4, 3)],
      "[4, 4, 3]",
      "50% left out, only in training",
    ],
    [
      "l1-regularization",
      {},
      [],
      "[8, 16]",
      "the same off every weight, 8 of 24 reach 0, strength 0.01",
    ],
    [
      "l1-regularization",
      { l1: 10 },
      [],
      "[8, 16]",
      "the same off every weight, 24 of 24 reach 0, strength 10",
    ],
    [
      "l2-regularization",
      {},
      [],
      "[8, 16]",
      "the same part off every weight, strength 0.01",
    ],
    [
      "l2-regularization",
      { l2: 0 },
      [],
      "[8, 16]",
      "the same part off every weight, strength 0",
    ],
    [
      "stochastic-depth",
      {},
      [],
      "[10, 10, 8]",
      "up to 10% of the time, later blocks more often",
    ],
    [
      "stochastic-depth",
      { drop_prob: 0 },
      [],
      "[10, 10, 8]",
      "up to 0% of the time, later blocks more often",
    ],
    [
      "stochastic-depth",
      { drop_prob: 1 },
      [],
      "[10, 10, 8]",
      "up to 100% of the time, later blocks more often",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("what regularization leaves", () => {
  const ones: Signal = { dims: [200], maps: [[Array<number>(200).fill(1)]] };
  const left = (rate: number): number =>
    (art("dropout", { rate }, [ones]).output.maps?.[0]?.[0] ?? []).filter(
      (v) => v > 0,
    ).length;

  it("drops about as much as the rate says", () => {
    expect([left(0), left(1)]).toEqual([200, 0]);
    expect(left(0.5)).toBeGreaterThan(75);
    expect(left(0.5)).toBeLessThan(125);
    expect(left(0.2)).toBeGreaterThan(140);
  });

  it("drops a whole map at a time in the spatial kinds", () => {
    const { output } = art("dropout", { dropoutMode: "spatial2d" }, [
      maps(5, 5, 8),
    ]);
    const empty =
      output.maps?.map((map) => map.flat().every((v) => v === 0)) ?? [];
    expect(empty).toContain(true);
    expect(empty).toContain(false);
  });
});
