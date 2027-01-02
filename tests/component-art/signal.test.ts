import { describe, expect, it } from "vitest";

import {
  numbersOf,
  picturesOf,
  readSignals,
  shapeText,
  stepsOf,
  type Input,
} from "../../src/component-art/signal.js";
import { VisError } from "../../src/core/index.js";

const zeros = (rows: number, columns: number): number[][] =>
  Array.from({ length: rows }, () => Array<number>(columns).fill(0));

describe("readSignals", () => {
  it("takes what is drawn and no more", () => {
    const [picture, line] = readSignals([
      {
        dims: [64, 64, 20],
        maps: Array.from({ length: 20 }, () => zeros(64, 64)),
      },
      { dims: [5000], maps: [zeros(1, 5000)] },
    ]) as [Input, Input];
    expect(picture.maps).toHaveLength(8);
    expect([picture.maps[0]?.length, picture.maps[0]?.[0]?.length]).toEqual([
      16, 32,
    ]);
    expect(line.maps[0]?.[0]).toHaveLength(200);
    expect(readSignals(Array(100).fill({ dims: [1] }))).toHaveLength(64);
    expect(readSignals([{ dims: [null, 4] }])).toEqual([
      { dims: [null, 4], maps: [], before: [] },
    ]);
  });

  it.each<[string, unknown]>([
    ["inputs must be a list", 3],
    ["inputs[0] must be an object", [null]],
    ["inputs[0] must be an object", ["x"]],
    ["inputs[0].dims must be a list of at most 8 sizes", [{}]],
    ["inputs[0].dims must be a list", [{ dims: Array(9).fill(1) }]],
    [
      "inputs[1].dims[1] must be a whole number",
      [{ dims: [] }, { dims: [1, 0] }],
    ],
    ["inputs[0].dims[0] must be a whole number", [{ dims: [1.5] }]],
    ["inputs[0].maps must be a list of matrices", [{ dims: [1], maps: 1 }]],
    ["inputs[0].maps[0] must be a list of rows", [{ dims: [1], maps: [1] }]],
    ["inputs[0].maps[0] must be a list of rows", [{ dims: [1], maps: [[1]] }]],
    ["a matrix with numbers in it", [{ dims: [1], maps: [[]] }]],
    ["a matrix with numbers in it", [{ dims: [1], maps: [[[]]] }]],
    ["rows of one length", [{ dims: [1], maps: [[[1], [1, 2]]] }]],
    ["inputs[0].before must be a list of matrices", [{ dims: [1], before: 1 }]],
    ["finite numbers, got NaN", [{ dims: [1], maps: [[[NaN]]] }]],
  ])("refuses: %s", (message, v) => {
    expect(() => readSignals(v)).toThrow(VisError);
    expect(() => readSignals(v)).toThrow(message);
  });
});

describe("what a picture takes from an input", () => {
  const input = (dims: number[], ...maps: number[][][]): Input => ({
    dims,
    maps,
    before: [],
  });
  const example = [[[9]]];

  it("maps from a picture, else the example", () => {
    expect(
      picturesOf(
        input(
          [2, 2, 1],
          [
            [1, 2],
            [3, 4],
          ],
        ),
        1,
        example,
      ),
    ).toEqual([[[4]]]);
    expect(
      picturesOf(
        input(
          [2, 2],
          [
            [1, 2],
            [3, 4],
          ],
        ),
        1,
        example,
      ),
    ).toEqual(example);
    expect(picturesOf(input([2, 2, 1]), 4, example)).toEqual(example);
    expect(picturesOf(undefined, 4, example)).toEqual(example);
  });

  it("steps from a sequence, else the example", () => {
    const made = (): number[][] => [[9]];
    expect(stepsOf(input([2, 1], [[1], [2]]), 5, 5, made)).toEqual([[1], [2]]);
    expect(stepsOf(input([2], [[1, 2]]), 5, 5, made)).toEqual([[9]]);
    expect(stepsOf(undefined, 5, 5, made)).toEqual([[9]]);
  });

  it("all numbers in one row, else the example", () => {
    expect(
      numbersOf(
        input(
          [2, 2],
          [
            [1, 2],
            [3, 4],
          ],
        ),
        [9],
      ),
    ).toEqual([1, 2, 3, 4]);
    expect(numbersOf(input([2]), [9])).toEqual([9]);
    const many = numbersOf(
      undefined,
      Array.from({ length: 400 }, (_, i) => i),
    );
    expect([many.length, many[1]]).toEqual([200, 2]);
  });

  it("writes a shape", () => {
    expect(shapeText([10, null, 3])).toBe("[10, ?, 3]");
  });
});
