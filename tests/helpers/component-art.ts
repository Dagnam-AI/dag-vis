import { expect } from "vitest";

import {
  componentArt,
  type ComponentArtData,
  type ComponentArtOptions,
  type Dim,
  type Part,
  type Signal,
} from "../../src/component-art/index.js";

/** Every part of a picture, groups before what is in them. */
export const partsOf = (art: Pick<ComponentArtData, "parts">): Part[] => {
  const all = (parts: readonly Part[]): Part[] =>
    parts.flatMap((part) => [part, ...all(part.children)]);
  return all(art.parts);
};

/** All words in a picture. */
export const wordsOf = (art: Pick<ComponentArtData, "parts">): string[] =>
  partsOf(art).flatMap(({ words }) => words ?? []);

/** What holds for every picture, whatever it is made from. */
export function assertPicture(art: ComponentArtData): void {
  // A number that is not finite is null in JSON.
  const { parts, movers, ms, still } = art;
  const text = JSON.stringify({ parts, movers, ms, still });
  expect(/null|NaN|Infinity|undefined/.exec(text)?.[0]).toBeUndefined();
  expect(text.length).toBeLessThan(400_000);
  // The ceiling the README names.
  const cells = partsOf(art).filter(({ tag }) => tag === "rect");
  expect(cells.length).toBeLessThanOrEqual(1600);
  const maps = art.output.maps ?? [];
  expect(maps.length).toBeLessThanOrEqual(8);
  expect(JSON.stringify(maps)).not.toContain("null");
  for (const part of partsOf(art))
    if (part.mover !== undefined && movers[part.mover] === undefined)
      expect.fail(`there is no mover ${part.mover}`);
  for (const { frames } of art.movers) {
    expect(frames[0]?.at).toBe(0);
    expect(frames.at(-1)?.at).toBe(1);
    const keys = new Set(frames.flatMap((frame) => Object.keys(frame)));
    keys.delete("ease");
    frames.forEach((frame, i) => {
      if (frame.at < (frames[i - 1]?.at ?? 0)) expect.fail("frames go back");
      // A browser takes what a frame leaves out from the page, so no frame may.
      for (const key of keys)
        if (!(key in frame)) expect.fail(`a frame has no ${key}`);
    });
    const ways = new Set(frames.map(({ d }) => d?.replace(/[-\d. ]+/g, " ")));
    expect(ways.size).toBe(1);
  }
}

/** A picture that was checked. */
export function art(
  id: string,
  settings: Record<string, unknown> = {},
  inputs: readonly Signal[] = [],
  more: Partial<ComponentArtOptions> = {},
): ComponentArtData {
  const made = componentArt({ id, settings, inputs, ...more });
  assertPicture(made);
  return made;
}

/** An input that is only a shape. */
export const shaped = (...dims: Dim[]): Signal => ({ dims });

/** Settings and inputs of a component, and the shape and note its picture has. */
export type Case = [
  id: string,
  settings: Record<string, unknown>,
  inputs: Signal[],
  shape: string,
  note: string,
];

/** One row of `n` numbers, some below 0. */
export const row = (n: number): Signal => ({
  dims: [n],
  maps: [[Array.from({ length: n }, (_, i) => ((i * 7) % 11) / 10 - 0.4)]],
});

const grid = (rows: number, columns: number, seed = 0): number[][] =>
  Array.from({ length: rows }, (_, i) =>
    Array.from({ length: columns }, (_, j) => ((i * 5 + j * 3 + seed) % 7) / 7),
  );

/** A sequence of `n` steps, `width` numbers each. */
export const steps = (n: number, width: number): Signal => ({
  dims: [n, width],
  maps: [grid(n, width)],
});

/** A picture with its channels. */
export const maps = (
  height: number,
  width: number,
  channels: number,
): Signal => ({
  dims: [height, width, channels],
  maps: Array.from({ length: channels }, (_, k) => grid(height, width, k)),
});
