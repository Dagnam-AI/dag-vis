import { describe, expect, it } from "vitest";

import { camera, VisError } from "./helpers.js";
import type { Place } from "./helpers.js";

const view = { scale: 2, from: [100, 50], to: [640, 400] } as const;
const length = (a: readonly number[], b: readonly number[]): number =>
  Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

describe("camera", () => {
  it("from above it is a plan: the ground keeps its shape and height does not show", () => {
    const c = camera({ tilt: 0, ...view });
    expect(c.scale).toBe(2);
    expect(c.at([100, 50])).toEqual([640, 400]);
    expect(c.at([110, 45])).toEqual([660, 390]);
    expect(c.at([110, 45, 30])[1]).toBeCloseTo(390, 9);
    expect(c.plane([110, 45])).toBe(
      "matrix(2.00000 0.00000 0.00000 2.00000 660.00 390.00)",
    );
  });

  it("lying down, the ground goes 2 across for 1 down and what stands is a little shorter", () => {
    const c = camera({ tilt: 1, ...view });
    const o = c.at([0, 0]);
    const along = c.at([1, 0]);
    expect((along[0] - o[0]) / (along[1] - o[1])).toBeCloseTo(2, 9);
    const edges = (
      [
        [1, 0],
        [0, 1],
        [0, 0, 1],
      ] as Place[]
    ).map((p) => length(c.at(p), o));
    expect(edges[0]).toBeCloseTo(edges[1]!, 9);
    expect(edges[2]! / edges[0]!).toBeCloseTo(Math.sqrt(0.8), 9);
    expect(c.at([0, 0, 1])[0]).toBeCloseTo(o[0], 9);
    expect(c.at([0, 0, 1])[1]).toBeLessThan(o[1]);
  });

  it("backs off by 15 percent half way, so that the turning world stays in the picture", () => {
    expect(camera({ tilt: 0.5, ...view }).scale).toBeCloseTo(1.7, 9);
    expect(camera({ tilt: 1, ...view }).scale).toBe(2);
  });

  it("stands anywhere: turned and leaned as the story needs it", () => {
    const lying = camera({ tilt: 1, ...view });
    const same = camera({ turn: 45, lean: 60, ...view });
    for (const p of [
      [0, 0],
      [30, -4, 12],
    ] as Place[])
      expect(length(same.at(p), lying.at(p))).toBeLessThan(1e-9);
    expect(same.tilt).toBe(1);

    // half round, what was at the back is in front
    const [front, back] = [0, 180].map((turn) =>
      camera({ turn, lean: 60, ...view }).at([100, 80]),
    );
    expect(front![1]).toBeGreaterThan(400);
    expect(back![1]).toBeLessThan(400);

    // from above there is no height, and at the horizon there is no ground
    expect(camera({ turn: 30, lean: 0, ...view }).tilt).toBe(0);
    const level = camera({ turn: 30, lean: 90, ...view });
    expect(level.at([-400, 900])[1]).toBeCloseTo(400, 9);
    expect(level.at([100, 50, 10])[1]).toBeLessThan(400);
  });

  it("says how far away a place is, so that what is near can be drawn last", () => {
    const c = camera({ turn: 0, lean: 60, ...view });
    expect(c.depth([100, 90])).toBeLessThan(c.depth([100, 50]));
    expect(c.depth([100, 50, 40])).toBeLessThan(c.depth([100, 50]));
    const above = camera({ tilt: 0, ...view });
    expect(above.depth([0, 0])).toBeCloseTo(above.depth([500, 90]), 9);
  });

  it("lays a drawing on any plane: its corners land where the world's do", () => {
    const c = camera({ tilt: 0.7, ...view });
    const at = [3, 4, 5] as const;
    const [a, b, d, e, x, y] = [
      ...c.plane(at, [0, 0, 2], [1, 1, 0]).matchAll(/-?[\d.]+/g),
    ].map(Number) as [number, number, number, number, number, number];
    const [u, v] = [10, 7];
    const drawn = [a * u + d * v + x, b * u + e * v + y];
    const meant = c.at([3 + v, 4 + v, 5 + 2 * u]);
    expect(length(drawn, meant)).toBeLessThan(0.01);
  });

  it("refuses a tilt it does not have and a scale that shows nothing", () => {
    for (const bad of [
      { tilt: 1.1, ...view },
      { tilt: NaN, ...view },
      { tilt: 0, ...view, scale: 0 },
      { turn: NaN, lean: 10, ...view },
      { turn: 0, lean: 91, ...view },
    ])
      expect(() => camera(bad)).toThrow(VisError);
  });
});
