import { describe, expect, it } from "vitest";

import { lookAt, STILL } from "../../src/component-art/motion.js";
import { inkOf } from "../../src/component-art/palette.js";
import { Pen } from "../../src/component-art/parts.js";
import {
  outlines,
  stepAt,
  sweepColumns,
  sweepMaps,
  sweepRows,
} from "../../src/component-art/sweep.js";

const pen = (): Pen => new Pen(inkOf("layer", "dark"));
const values = [
  [0.1, 0.2, 0.3],
  [0.4, 0.5, 0.6],
];
/** How many of the filling groups, not the outline, can be seen at a moment. */
const filled = (p: Pen, t: number): number =>
  p.parts.filter(
    ({ tag, mover, children }) =>
      tag === "g" &&
      children[0]?.attrs.fill !== "none" &&
      mover !== undefined &&
      lookAt(p.movers[mover]!, t).opacity === 1,
  ).length;

describe("sweeps", () => {
  it("has its steps one after another", () => {
    expect([0, 1, 2].map((i) => stepAt(i, 2, 0, 1))).toEqual([0, 0.5, 1]);
    expect(stepAt(0, 5)).toBe(0.04);
  });

  it.each([
    [
      "maps, place by place",
      6,
      (p: Pen) => {
        sweepMaps(p, [values, values], 3);
      },
    ],
    [
      "columns",
      3,
      (p: Pen) => {
        sweepColumns(p, values, { x: 0, y: 0, w: 9 }, 2);
      },
    ],
    [
      "rows",
      2,
      (p: Pen) => {
        sweepRows(p, values, { x: 0, y: 0, w: 9, h: 4 });
      },
    ],
  ])("fills %s", (_, groups, draw) => {
    const p = pen();
    draw(p);
    expect(p.parts[0]?.tag).toBe("path");
    expect(filled(p, 0)).toBe(0);
    expect(filled(p, 0.3)).toBeGreaterThan(0);
    expect(filled(p, 0.3)).toBeLessThan(groups);
    // At the still moment all is filled and the outline is gone.
    expect(filled(p, STILL)).toBe(groups);
  });

  it("moves all outlines together", () => {
    const p = pen();
    outlines(
      p,
      [
        { x: 0, y: 0, w: 1, h: 1 },
        { x: 9, y: 0, w: 1, h: 1 },
      ],
      [
        [0, 0],
        [4, 0],
      ],
      0,
      1,
    );
    expect(p.movers).toHaveLength(1);
    expect(p.parts[0]?.children).toHaveLength(2);
    expect(lookAt(p.movers[0]!, 0.7).x).toBe(4);
  });
});
