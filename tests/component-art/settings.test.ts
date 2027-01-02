import { describe, expect, it } from "vitest";

import { Settings } from "../../src/component-art/settings.js";

const of = (v: unknown): Settings => new Settings({ v });

describe("Settings", () => {
  it.each([
    [5, 5],
    ["7", 7],
    [" 2.5 ", 2.5],
    [99, 10],
    [-4, 1],
    ["", 3],
    ["abc", 3],
    [NaN, 3],
    [Infinity, 3],
    [null, 3],
    [undefined, 3],
    [[4], 3],
    [true, 3],
  ])("reads %j as the number %d", (v, out) => {
    expect(of(v).number("v", 3, 1, 10)).toBe(out);
  });

  it("rounds whole numbers, which start at 1 unless told", () => {
    expect([of(2.6).whole("v", 1), of(0).whole("v", 5)]).toEqual([3, 1]);
    expect(of(0).whole("v", 5, 0)).toBe(0);
  });

  it("reads flags and choices, or the default", () => {
    expect([of(false).flag("v", true), of("no").flag("v", true)]).toEqual([
      false,
      true,
    ]);
    expect(of("b").choice("v", "a", "b")).toBe("b");
    expect(of("c").choice("v", "a", "b")).toBe("a");
  });

  it("knows what is there, and takes other values", () => {
    const set = new Settings({ a: 1, b: "x" });
    expect([set.has("a"), set.has("c")]).toEqual([true, false]);
    expect([set.is("b", "x"), set.is("b", "y")]).toEqual([true, false]);
    const other = set.with({ a: 9 });
    expect([other.whole("a", 0), other.is("b", "x")]).toEqual([9, true]);
    expect(set.whole("a", 0)).toBe(1);
  });

  it.each([
    ["224, 224,3", [224, 224, 3]],
    ["3,,x", [3, undefined]],
    [
      [1, null, "4"],
      [1, 0, 4],
    ],
    [5, []],
    ["1,2,3,4,5,6,7,8,9,10", [1, 2, 3, 4, 5, 6, 7, 8]],
  ])("reads the list %j", (v, out) => {
    expect(of(v).list("v")).toEqual(out);
  });

  it.each([
    ["valid", "valid"],
    ["same", "same"],
    ["full", "same"],
    [2, [2]],
    [
      [1, 0],
      [1, 0],
    ],
    [[], "same"],
    [-1, "same"],
    [1.5, "same"],
    [undefined, "same"],
    [null, "same"],
    [{ mode: "valid" }, "valid"],
    [{ mode: "explicit", value: 3 }, [3]],
    [{ mode: "explicit", value: [1, "2"] }, "same"],
  ])("reads the padding %j", (padding, out) => {
    expect(new Settings({ padding }).padding("same")).toEqual(out);
  });
});
