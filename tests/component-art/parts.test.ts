import { describe, expect, it } from "vitest";

import { inkOf } from "../../src/component-art/palette.js";
import {
  bend,
  boxesOf,
  centred,
  n2,
  Pen,
  through,
  tiles,
} from "../../src/component-art/parts.js";

const pen = (): Pen => new Pen(inkOf("layer", "dark"));

describe("Pen", () => {
  it("lays shapes down in order, and into groups", () => {
    const p = pen();
    const group = p.group();
    p.circle(1, 2, 3, "#fff", group);
    p.rect({ x: 1, y: 2, w: -3, h: 4 }, "#fff");
    expect(p.parts.map(({ tag }) => tag)).toEqual(["g", "rect"]);
    expect(group.children[0]?.attrs).toEqual({
      cx: 1,
      cy: 2,
      r: 3,
      fill: "#fff",
    });
    // A size below 0 is no size.
    expect(p.parts[1]?.attrs).toMatchObject({ width: 0, height: 4 });
    p.frame({ x: 0, y: 0, w: 1, h: 1 }, "#000", 2);
    expect(p.parts[2]?.attrs).toMatchObject({
      fill: "none",
      "stroke-width": 2,
    });
  });

  it("sets words", () => {
    const p = pen();
    const plain = p.text(1, 2, "a");
    expect(plain.words).toBe("a");
    expect(plain.attrs).toMatchObject({
      "text-anchor": "middle",
      "font-size": 11,
    });
    const styled = p.text(1, 2, "b", { mono: true, anchor: "end", size: 9 });
    expect(styled.attrs["font-family"]).toContain("monospace");
    expect(p.sign(1, 2, "+").words).toBe("+");
    expect(p.arrow(0, 5).attrs.d).toContain("M0 5h18");
  });

  it("draws values as cells in their own groups, and empty places in one path", () => {
    const p = pen();
    const values = [
      [0, 1],
      [0.5, 0],
    ];
    const rows = [p.group(), p.group()];
    p.cells(values, { x: 0, y: 0, w: 10 }, (r) => rows[r]);
    expect(rows.map(({ children }) => children.length)).toEqual([2, 2]);
    expect(rows[1]?.children[1]?.attrs).toMatchObject({
      x: 10,
      y: 10,
      width: 9,
    });
    expect(rows[0]?.children[0]?.attrs.fill).toBe(p.ink.off);
    const d = String(
      p.places(boxesOf(values, { x: 0, y: 0, w: 10, h: 5 })).attrs.d,
    );
    expect(d.match(/M/g)).toHaveLength(4);
  });
});

describe("places and lines", () => {
  it("writes short paths", () => {
    expect(n2(1.23456)).toBe(1.23);
    expect(
      through([
        [0, 0],
        [1.005, 2],
      ]),
    ).toBe("M0 0L1 2");
    expect(bend(0, 0, 10, 20)).toBe("M0 0C0 10 10 10 10 20");
  });

  it.each([1, 2, 3, 4, 5, 8])("has room for %d maps in the picture", (n) => {
    const { size, at } = tiles(n);
    expect(at).toHaveLength(n);
    for (const [x, y] of at) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + size).toBeLessThanOrEqual(257);
      expect(y + size).toBeLessThanOrEqual(128);
    }
  });

  it("puts square cells in the middle", () => {
    expect(
      centred(
        [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
        [10, 0],
        40,
        1,
      ),
    ).toEqual({
      x: 20,
      y: 0,
      w: 10,
      h: 10,
      gap: 1,
    });
  });
});
