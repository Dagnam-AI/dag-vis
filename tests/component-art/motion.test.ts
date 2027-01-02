import { describe, expect, it } from "vitest";

import {
  appear,
  drawn,
  during,
  END,
  fly,
  lookAt,
  run,
  show,
  shown,
  STILL,
  trace,
  walk,
} from "../../src/component-art/motion.js";
import { inkOf } from "../../src/component-art/palette.js";
import { Pen, type Look, type Part } from "../../src/component-art/parts.js";

const pen = (): Pen => new Pen(inkOf("layer", "dark"));
const box = (p: Pen): Part => p.rect({ x: 10, y: 20, w: 4, h: 5 }, "#000000");
/** The look of the part that was moved last. */
const seen = (p: Pen, t: number): Look => lookAt(p.movers.at(-1)!, t);

describe("run", () => {
  it("fills what a frame leaves out, and holds at both ends", () => {
    const p = pen();
    const part = box(p);
    run(p, part, [
      { at: 0.2, x: 5 },
      { at: 0.6, opacity: 0.5, fill: "#ffffff" },
    ]);
    expect(part.mover).toBe(0);
    expect(p.movers[0]?.frames).toEqual([
      { at: 0, x: 5, opacity: 1, fill: "#000000" },
      { at: 0.2, x: 5, opacity: 1, fill: "#000000" },
      { at: 0.6, x: 0, opacity: 0.5, fill: "#ffffff" },
      { at: 1, x: 0, opacity: 0.5, fill: "#ffffff" },
    ]);
  });

  it("never goes back or past the end", () => {
    const p = pen();
    run(p, box(p), [{ at: 0.5 }, { at: 0.4 }, { at: 1.2 }]);
    expect(p.movers[0]?.frames.map(({ at }) => at)).toEqual([0, 0.5, 0.5, 1]);
  });
});

describe("lookAt", () => {
  it("goes evenly, smoothly or not at all to the next frame", () => {
    for (const [ease, quarter] of [
      [undefined, 2.5],
      ["hold", 0],
    ] as const) {
      const p = pen();
      run(p, box(p), [
        { at: 0, x: 0, ...(ease && { ease }) },
        { at: 1, x: 10 },
      ]);
      expect(seen(p, 0.25).x).toBe(quarter);
      expect(seen(p, 1).x).toBe(10);
    }
    const p = pen();
    run(p, box(p), [
      { at: 0, x: 0, ease: "smooth" },
      { at: 1, x: 10 },
    ]);
    expect(seen(p, 0.25).x).toBeLessThan(1.5);
    expect(seen(p, 0.5).x).toBeCloseTo(5);
    expect(seen(p, 0.75).x).toBeGreaterThan(8.5);
  });

  it("mixes colours and the numbers of a path", () => {
    const p = pen();
    run(p, box(p), [
      { at: 0, fill: "#000000", d: "M0 0L10 -4" },
      { at: 1, fill: "#ffffff", d: "M0 2L20 4.5" },
    ]);
    expect(seen(p, 0.5)).toEqual({ fill: "#808080", d: "M0 1L15 0.25" });
  });
});

describe("the ways a part moves", () => {
  it("is all there at the still moment, and gone at the end of the loop", () => {
    const p = pen();
    show(p, box(p), 0.3);
    shown(p, 0.3);
    appear(p, box(p), 0.3);
    fly(p, box(p), { x: 0, y: 0, w: 8, h: 10 }, 0.3, 0.5);
    for (const mover of p.movers) {
      const look = lookAt(mover, STILL);
      expect(look.opacity).toBe(1);
      expect(look.x ?? 0).toBe(0);
      expect(look.sx ?? 1).toBe(1);
      expect(lookAt(mover, END).opacity).toBe(1);
      expect(lookAt(mover, 0.995).opacity).toBe(0);
    }
  });

  it("keeps the opacity a part was drawn with", () => {
    const p = pen();
    const part = box(p);
    part.attrs.opacity = 0.4;
    show(p, part, 0.1);
    expect(seen(p, 0.5).opacity).toBe(0.4);
  });

  it("flies from another place and size", () => {
    const p = pen();
    fly(p, box(p), { x: 0, y: 0, w: 8, h: 10 }, 0.3, 0.5);
    expect(seen(p, 0.3)).toMatchObject({ x: -10, y: -20, sx: 2, sy: 2 });
    expect(p.movers[0]?.origin).toEqual([10, 20]);
  });

  it("is there during its time only", () => {
    const p = pen();
    during(p, box(p), 0.2, 0.4, 0.7);
    expect([0.1, 0.3, 0.5].map((t) => seen(p, t).opacity)).toEqual([0, 0.7, 0]);
  });

  it("walks in steps, and is gone at the still moment", () => {
    const p = pen();
    walk(
      p,
      box(p),
      [
        [0, 0],
        [5, 0],
        [5, 9],
      ],
      0,
      0.6,
    );
    expect([0.1, 0.3, 0.5].map((t) => [seen(p, t).x, seen(p, t).y])).toEqual([
      [0, 0],
      [5, 0],
      [5, 9],
    ]);
    expect(seen(p, STILL).opacity).toBe(0);
  });

  it("traces a way at one speed", () => {
    const p = pen();
    trace(
      p,
      [
        [0, 0],
        [30, 0],
        [30, 10],
      ],
      0.2,
      0.6,
      { until: 0.8 },
    );
    expect(seen(p, 0.35)).toMatchObject({ x: 15, y: 0, opacity: 1 });
    expect(seen(p, 0.7)).toMatchObject({ x: 30, y: 10, opacity: 1 });
    expect(seen(p, 0.9).opacity).toBe(0);
    trace(
      p,
      [
        [3, 3],
        [3, 3],
      ],
      0.2,
      0.6,
    );
    expect(seen(p, 0.4)).toMatchObject({ x: 3, y: 3 });
  });

  it("draws a line along itself", () => {
    const p = pen();
    const line = p.path("M0 0H9", "#fff", 1);
    drawn(p, line, 0.2, 0.6);
    expect(line.attrs).toMatchObject({ pathLength: 1, "stroke-dasharray": 1 });
    expect([seen(p, 0.1), seen(p, 0.5), seen(p, 0.9)]).toEqual([
      { opacity: 0, dash: 1 },
      { opacity: 1, dash: 0 },
      { opacity: 0, dash: 0 },
    ]);
  });
});
