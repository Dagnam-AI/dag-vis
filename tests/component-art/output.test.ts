import { describe, expect, it } from "vitest";

import { lookAt } from "../../src/component-art/motion.js";
import { inkOf } from "../../src/component-art/palette.js";
import { art, partsOf, row, type Case } from "../helpers/component-art.js";

describe("pictures of where numbers go", () => {
  it.each<Case>([
    ["output-layer", {}, [], "[10]", "the most likely class wins"],
    ["output-layer", {}, [row(4)], "[10]", "the most likely class wins"],
    [
      "output-layer",
      { numClasses: 3 },
      [],
      "[3]",
      "the most likely class wins",
    ],
    ["output-layer", { numClasses: 1 }, [], "[1]", "yes or no, split at 0.5"],
    [
      "output-layer",
      { numClasses: 500 },
      [],
      "[500]",
      "the 10 most likely of 500",
    ],
    ["output-layer", { outputType: "regression" }, [], "[1]", "one number"],
    [
      "output-layer",
      { outputType: "regression" },
      [row(1)],
      "[1]",
      "one number",
    ],
    [
      "output-layer",
      { outputType: "segmentation" },
      [],
      "[10, 10, 10]",
      "a class for each pixel, 6 of 10 drawn",
    ],
    [
      "output-layer",
      { outputType: "segmentation", numClasses: 1 },
      [],
      "[10, 10, 1]",
      "in the mask or not, for each pixel",
    ],
    [
      "output-layer",
      { outputType: "segmentation", numClasses: 3 },
      [],
      "[10, 10, 3]",
      "a class for each pixel",
    ],
    [
      "output-layer",
      { outputType: "language_modeling" },
      [],
      "[8, 10000]",
      "the next word, out of 10,000",
    ],
    [
      "output-layer",
      { outputType: "language_modeling", vocabSize: 3 },
      [],
      "[8, 3]",
      "the next word, out of 3",
    ],
    [
      "output-layer",
      { outputType: "generation" },
      [],
      "[10, 10, 3]",
      "a picture, out of noise",
    ],
    ["model", {}, [], "[8, 16]", "the base stays, an adapter learns"],
    [
      "model",
      { kind: "classifier", blocks: 12 },
      [],
      "[8, 16]",
      "the base learns with a new head",
    ],
    [
      "model",
      { kind: "pictures", blocks: 200 },
      [],
      "[8, 16]",
      "28 of 200 blocks drawn",
    ],
    [
      "output-layer",
      { outputType: "language_modeling", vocabSize: 2 },
      [],
      "[8, 2]",
      "the next word, out of 2",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("the names under the classes", () => {
  it("are lit with the bar that wins, as the winner changes", () => {
    const made = art("output-layer");
    const ink = inkOf("output", "dark");
    const fills = (tag: string, at: number): unknown[] =>
      partsOf(made)
        .filter((part) => part.tag === tag && part.mover !== undefined)
        .map(({ mover }) => lookAt(made.movers[mover!]!, at).fill);
    const winners = [0.1, 0.45, made.still].map((at) => {
      const [bars, names] = [fills("rect", at), fills("text", at)];
      const winner = bars.indexOf(ink.colour);
      expect(names).toEqual(
        bars.map((_, i) => (i === winner ? ink.text : ink.quiet)),
      );
      return winner;
    });
    expect(new Set(winners).size).toBe(3);
  });
});
