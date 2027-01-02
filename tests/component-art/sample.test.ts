import { describe, expect, it } from "vitest";

import { columnsOf, sum } from "../../src/component-art/numbers.js";
import {
  DIGITS,
  filtered,
  FILTERS,
  FIVE,
  FLAT,
  LINE,
  MAPS,
  POOLED,
  slide,
} from "../../src/component-art/sample.js";

const sizeOf = (m: number[][]): number[] => [m.length, columnsOf(m)];

describe("the example", () => {
  it("is a 5, ten digits and eight filters", () => {
    expect(sizeOf(FIVE)).toEqual([10, 10]);
    expect(DIGITS).toHaveLength(10);
    expect(DIGITS[1]?.map((row) => row.join(""))).toEqual([
      "00100",
      "01100",
      "00100",
      "00100",
      "00100",
      "00100",
      "01110",
    ]);
    expect(FILTERS).toHaveLength(8);
  });

  it("is laid under the filters as a convolution would", () => {
    // The edge filter at the left side of the 5: dark on its left, light on its right.
    expect(MAPS[0]?.[2]?.[1]).toBe(1);
    expect(MAPS[0]?.[2]?.[5]).toBe(0);
    for (const map of MAPS) {
      expect(sizeOf(map)).toEqual([10, 10]);
      expect(Math.max(...map.flat())).toBe(1);
      expect(Math.min(...map.flat())).toBe(0);
    }
  });

  it("is pooled by the largest and flattened in order", () => {
    expect(POOLED.map(sizeOf)).toEqual(Array(8).fill([5, 5]));
    expect(POOLED[0]?.[0]?.[0]).toBe(
      Math.max(
        MAPS[0]![0]![0]!,
        MAPS[0]![0]![1]!,
        MAPS[0]![1]![0]!,
        MAPS[0]![1]![1]!,
      ),
    );
    expect(FLAT).toHaveLength(200);
    expect(FLAT[25]).toBe(POOLED[1]?.[0]?.[0]);
    expect(LINE).toHaveLength(32);
  });
});

describe("slide", () => {
  it("steps a window over a map; outside there is nothing", () => {
    const map = [
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
    ];
    const window = { stride: 2, top: 1, left: 1, down: 2, across: 2 };
    const ones = [
      [1, 1],
      [1, 1],
    ];
    expect(slide(map, window, filtered(ones))).toEqual([
      [1, 5],
      [11, 28],
    ]);
    expect(
      slide(map, window, (read) => (read(0, 0) === undefined ? 0 : 1)),
    ).toEqual([
      [0, 0],
      [0, 1],
    ]);
    expect(sum(ones.flat())).toBe(4);
  });
});
