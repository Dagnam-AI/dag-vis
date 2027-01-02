import { describe, expect, it } from "vitest";

import type { Signal } from "../../src/component-art/index.js";
import { MAPS, POOLED } from "../../src/component-art/sample.js";
import { art, maps, steps, type Case } from "../helpers/component-art.js";

const HOME = "each value back in its place";
const CORNER = "each value in the corner of its window";

/** Pools a signal and unpools what comes out. */
const thereAndBack = (
  signal: Signal,
  pool: Record<string, unknown> = {},
  back: Record<string, unknown> = {},
): { map: readonly (readonly number[])[] | undefined; note: string } => {
  const small = art("pooling-layer", pool, [signal]).output;
  const { output, note } = art("unpooling-layer", back, [small]);
  return { map: output.maps?.[0], note };
};

describe("unpooling", () => {
  it.each<Case>([
    ["unpooling-layer", {}, [], "[10, 10, 1]", HOME],
    ["unpooling-layer", { poolSize: 3 }, [], "[15, 15, 1]", HOME],
    ["unpooling-layer", { poolSize: 20 }, [], "[100, 100, 1]", HOME],
    ["unpooling-layer", { dimensions: "1d" }, [], "[10, 10, 1]", HOME],
    ["unpooling-layer", {}, [maps(5, 5, 1)], "[10, 10, 1]", CORNER],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    expect(made.movers.length).toBeGreaterThan(0);
  });

  it("puts the values of the example where they were before pooling", () => {
    const large = art("unpooling-layer").output.maps?.[0];
    const [before, small] = [MAPS[7], POOLED[7]];
    const lit = (m: readonly (readonly number[])[] | undefined): number[] =>
      (m ?? [])
        .flat()
        .filter((v) => v > 0)
        .sort((a, b) => a - b);
    expect(lit(large)).toEqual(lit(small));
    large?.forEach((row, r) => {
      row.forEach((v, c) => {
        if (v > 0) expect(v).toBe(before?.[r]?.[c]);
      });
    });
  });

  const picture: Signal = {
    dims: [4, 4, 1],
    maps: [
      [
        [0.1, 0.2, 0.3, 0],
        [0.9, 0, 0, 0.8],
        [0, 0.7, 0, 0],
        [0, 0, 0.6, 0],
      ],
    ],
  };

  it("puts each maximum where the pooling before it found it", () => {
    expect(thereAndBack(picture)).toEqual({
      note: HOME,
      map: [
        [0, 0, 0, 0],
        [0.9, 0, 0, 0.8],
        [0, 0.7, 0, 0],
        [0, 0, 0.6, 0],
      ],
    });
  });

  it("does the same for a sequence", () => {
    const line: Signal = { dims: [4, 1], maps: [[[0.2], [1], [0.5], [0]]] };
    const space = { dimensions: "1d" };
    expect(thereAndBack(line, {}, space)).toEqual({
      note: HOME,
      map: [[0], [1], [0.5], [0]],
    });
    const alone = art("unpooling-layer", space, [steps(3, 1)]);
    expect(alone.note).toBe(CORNER);
  });

  it("says so when it cannot know the places", () => {
    // An average was nowhere, and windows of another size do not fit.
    for (const [pool, back] of [
      [{ poolingType: "average" }, {}],
      [{}, { poolSize: 3 }],
      [{ stride: 1 }, {}],
    ] as const)
      expect(thereAndBack(picture, pool, back).note).toBe(CORNER);
    const { note, map } = thereAndBack(picture, { poolingType: "average" });
    expect(note).toBe(CORNER);
    map?.forEach((row, r) => {
      row.forEach((v, c) => {
        if (v > 0) expect([r % 2, c % 2]).toEqual([0, 0]);
      });
    });
  });

  it("keeps a value from far into a window larger than can be drawn", () => {
    const before = Array.from({ length: 16 }, (_, r) =>
      Array.from({ length: 16 }, (_, c) => (r === 15 && c === 15 ? 1 : 0)),
    );
    const small: Signal = { dims: [1, 1, 1], maps: [[[1]]], before: [before] };
    const { output, note } = art("unpooling-layer", { poolSize: 16 }, [small]);
    expect(note).toBe(HOME);
    const map = output.maps?.[0];
    expect([map?.length, map?.[0]?.length]).toEqual([14, 14]);
    // 15 of 16 places in is 13 of 14.
    expect(map?.[13]?.[13]).toBe(1);
    expect(map?.flat().filter((v) => v > 0)).toHaveLength(1);
  });

  it("knows the places behind a component that passes the numbers on", () => {
    const small = art("pooling-layer", {}, [picture]).output;
    const same = art("l2-regularization", {}, [small]).output;
    expect(art("unpooling-layer", {}, [same]).note).toBe(HOME);
  });
});
