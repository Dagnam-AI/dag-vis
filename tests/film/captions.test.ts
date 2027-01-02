import { describe, expect, it } from "vitest";

import {
  captionAt,
  captionCards,
  PORTRAIT,
  VisError,
  webVtt,
} from "./helpers.js";
import type { SpokenWord } from "./helpers.js";

/** One word a second, each 0.8 s long. */
const spoken = (text: string): SpokenWord[] =>
  text.split(" ").map((word, i) => ({ text: word, start: i, end: i + 0.8 }));
const written = (
  text: string,
  options?: Parameters<typeof captionCards>[1],
): string[][] =>
  captionCards(spoken(text), options).map(({ lines }) =>
    lines.map((line) => line.map((w) => w.text).join(" ")),
  );

describe("captionCards", () => {
  it("ends a card with its sentence, in quotation marks too", () => {
    expect(written('So draw it. "Is it done?" Yes, it is.')).toEqual([
      ["So draw it."],
      ['"Is it done?"'],
      ["Yes, it is."],
    ]);
  });

  it("sees the end of a sentence through more than one closing sign", () => {
    expect(written("(He said “why?”) Then he left.")).toEqual([
      ["(He said “why?”)"],
      ["Then he left."],
    ]);
  });

  it("breaks a card into two lines as even as they can be", () => {
    expect(written("How can a network tell that this is a five?")).toEqual([
      ["How can a network tell", "that this is a five?"],
    ]);
  });

  it("starts a new card when two lines are full, and says every word once", () => {
    const text =
      "Every answer gets its own cell in a new picture, and at the end of the row we go down and start again.";
    const cards = written(text);
    expect(cards.length).toBeGreaterThan(1);
    expect(cards.flat().join(" ")).toBe(text);
    expect(cards.flat().every((line) => line.length <= 42)).toBe(true);
  });

  it("keeps to a smaller room, one line and a few words, for a phone", () => {
    expect(
      written("slide it over the whole picture", { room: 16, lines: 1 }),
    ).toEqual([["slide it over"], ["the whole"], ["picture"]]);
    expect(written("one two three four five", { words: 2 })).toEqual([
      ["one two"],
      ["three four"],
      ["five"],
    ]);
  });

  it("measures a line the way it is asked to", () => {
    const wide = (line: string): number => line.length * 10;
    expect(written("a b c", { room: 30, lines: 1, measure: wide })).toEqual([
      ["a b"],
      ["c"],
    ]);
  });

  it("lets a word wider than the room stand alone", () => {
    expect(written("so incomprehensibilities end", { room: 8 })).toEqual([
      ["so"],
      ["incomprehensibilities"],
      ["end"],
    ]);
  });

  it("holds a card a little after its last word, but never over the next", () => {
    const [first, second] = captionCards(spoken("Yes. No."));
    expect(first).toMatchObject({ from: 0, to: 1 });
    expect(second!.from).toBe(1);
    expect(second!.to).toBeCloseTo(2.4, 9);
    expect(captionCards(spoken("Yes."), { stays: 0 })[0]!.to).toBe(0.8);
  });

  it("has no card for nothing, and refuses what is no option", () => {
    expect(captionCards([])).toEqual([]);
    for (const o of [
      { room: 0 },
      { lines: 3 },
      { words: 0 },
      { words: 2.5 },
      { stays: -1 },
    ])
      expect(() => captionCards(spoken("a"), o)).toThrow(VisError);
  });

  it("refuses words that are out of order or have no time", () => {
    const [a, b] = spoken("one two") as [SpokenWord, SpokenWord];
    expect(() => captionCards([b, a])).toThrow(/"one" starts at 0 s, before/);
    expect(() => captionCards([{ ...a, end: -1 }])).toThrow(/"one"/);
    expect(() => captionCards([{ ...a, start: NaN }])).toThrow(/"one"/);
  });
});

describe("captionAt", () => {
  const cards = captionCards([
    { text: "Yes.", start: 1, end: 1.5 },
    { text: "No.", start: 4, end: 4.5 },
  ]);
  it("is the card of a second, and nothing between two", () => {
    expect(captionAt(cards, 0.9)).toBeUndefined();
    expect(captionAt(cards, 1)).toBe(cards[0]);
    expect(captionAt(cards, 2.2)).toBeUndefined();
    expect(captionAt(cards, 4.9)).toBe(cards[1]);
  });
});

describe("webVtt", () => {
  it("writes the file a player reads, and a sign is no tag", () => {
    const words = spoken("So a<b --> c & d.").map((w) => ({
      ...w,
      start: w.start + 3600,
      end: w.end + 3600,
    }));
    expect(webVtt(captionCards(words))).toBe(
      "WEBVTT\n\n01:00:00.000 --> 01:00:06.400\nSo a&lt;b --&gt; c &amp; d.\n",
    );
  });
});

it("leaves room in an upright picture for what the apps lay over it", () => {
  const { width, height, safe } = PORTRAIT;
  expect(width / height).toBe(9 / 16);
  expect(safe.left).toBeGreaterThan(0);
  expect(safe.top).toBeGreaterThan(0);
  // the buttons are on the right, and the name and the text at the bottom
  expect(width - safe.right).toBeGreaterThan(safe.left);
  expect(height - safe.bottom).toBeGreaterThan(safe.top);
});
