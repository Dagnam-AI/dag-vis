import { describe, expect, it } from "vitest";

import { checkFilm, film, framesOf, VisError } from "./helpers.js";

describe("framesOf", () => {
  it("spreads the frames over the film, so that a loop of any length meets itself", () => {
    const f = film({ seconds: 14.72 });
    const times = framesOf(f, 60);
    expect(times).toHaveLength(883);
    expect(times[0]).toBe(0);
    const step = times[1]!;
    expect(times[882]! + step).toBeCloseTo(14.72, 9);
    expect(Math.abs(step * 883 - 883 / 60)).toBeLessThan(0.5 / 60);
  });

  it("refuses a film without a frame", () => {
    for (const seconds of [0, 0.001, NaN])
      expect(() => framesOf(film({ seconds }), 60)).toThrow(VisError);
  });
});

describe("checkFilm", () => {
  it("finds nothing wrong with a film that is a function of the second", () => {
    expect(checkFilm(film())).toMatchObject({ faults: [], frames: 60 });
  });

  it("names a picture that depends on how often it was drawn", () => {
    let n = 0;
    const draw = (): string => `<svg id="n${n++}"/>`;
    const faults = checkFilm(film({ draw, seconds: 0.1 })).faults;
    expect(faults[0]).toContain("frame 0 is not the same picture");
    expect(faults[1]).toBe("the last moment is not the first one");
  });

  it("asks only a loop to meet itself", () => {
    const draw = (t: number): string => `<svg y="${t}"/>`;
    expect(checkFilm(film({ draw })).faults).toHaveLength(1);
    expect(checkFilm(film({ draw, loops: false })).faults).toEqual([]);
  });

  it("sees one changed sign in a large picture", () => {
    let n = 0;
    const draw = (): string =>
      `<svg>${"<g/>".repeat(5000)}${n++ === 3 ? "a" : "b"}${"<g/>".repeat(5000)}</svg>`;
    expect(checkFilm(film({ draw, loops: false }), 10)).toMatchObject({
      faults: ["frame 3 is not the same picture when drawn again"],
      still: { from: 0.4, seconds: 0.5 },
    });
  });

  it("finds a broken number in a tag, and leaves the word NaN on screen alone", () => {
    const draw = (t: number): string =>
      t < 0.5 ? "<svg><text>NaN</text></svg>" : '<svg><rect x="NaN"/></svg>';
    expect(checkFilm(film({ draw, loops: false }), 10).faults).toEqual([
      "frame 5 holds a broken number",
    ]);
  });

  it("refuses a name that is no file name", () => {
    expect(checkFilm(film({ id: "My Film" })).faults).toEqual([
      '"My Film" is not words-with-hyphens',
    ]);
  });

  it("says where nothing changes for longest", () => {
    const draw = (t: number): string =>
      `<svg>${t < 0.35 ? t : t < 0.75 ? "still" : t}</svg>`;
    const { still } = checkFilm(film({ draw, loops: false }), 10);
    expect(still.from).toBeCloseTo(0.4, 9);
    expect(still.seconds).toBeCloseTo(0.3, 9);
  });
});
