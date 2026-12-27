import { describe, expect, it } from "vitest";

import { VisError } from "../../src/core/errors.js";
import { MAX_SET, artSet, contactSheet } from "../../src/node/art-set.js";
import { renderPng } from "../../src/node/render-png.js";
import { coverSvg } from "../../src/scene/cover-svg.js";
import { shareCard } from "../../src/scene/share-card.js";
import { dims } from "./png-helpers.js";

const card = { name: "home", title: "Build AI Systems Visually" };

describe("artSet", () => {
  it("draws each card with shareCard, the file's layout and theme as defaults", () => {
    const [first, second] = artSet({
      layout: "node",
      theme: "light",
      cards: [card, { ...card, name: "two", layout: "poster", theme: "dark" }],
    });
    expect(first).toEqual({
      file: "card-home",
      size: { width: 1200, height: 630 },
      svg: shareCard({
        title: card.title,
        layout: "node",
        theme: "light",
        idPrefix: "s0",
      }),
    });
    expect(second?.svg).toBe(
      shareCard({
        title: card.title,
        layout: "poster",
        theme: "dark",
        idPrefix: "s1",
      }),
    );
  });

  it("a new kind of page is one entry of data, and may replace a built-in one", () => {
    const glossary = { label: "Glossary", look: "tensor", palette: "grape" };
    const [own, built] = artSet({
      layout: "node",
      kinds: { glossary, blog: { label: "Notes" } },
      cards: [
        { ...card, kind: "glossary" },
        { ...card, name: "b", kind: "blog" },
      ],
    });
    expect(own?.svg).toContain(">Glossary<");
    expect(built?.svg).toContain(">Notes<");
  });

  it("draws a family of covers in both themes, one file each", () => {
    const items = artSet({
      covers: [{ name: "course", look: "tensor", palette: "reef", count: 2 }],
    });
    expect(items.map((i) => i.file)).toEqual([
      "cover-course-1-light",
      "cover-course-1-dark",
      "cover-course-2-light",
      "cover-course-2-dark",
    ]);
    expect(items[3]?.svg).toBe(
      coverSvg(
        {
          item: "course-2",
          family: "course",
          index: 1,
          count: 2,
          look: "tensor",
          palette: "reef",
          theme: "dark",
          variant: "card",
        },
        { size: { width: 800, height: 450 }, idPrefix: "s3" },
      ),
    );
  });

  it("a single cover needs no number, and takes a variant, themes and a size", () => {
    const [banner, own] = artSet({
      covers: [
        { name: "a", variant: "banner", themes: ["dark"] },
        { name: "b", themes: ["light"], size: { width: 300, height: 200 } },
      ],
    });
    expect(banner?.file).toBe("cover-a-dark");
    expect(banner?.size).toEqual({ width: 1600, height: 512 });
    expect(own?.size).toEqual({ width: 300, height: 200 });
  });

  it("names what is wrong, and never takes a path for a name", () => {
    const names = ["../x", "a/b", "", "A", "-a", "a-", "x".repeat(81), 5];
    for (const name of names)
      expect(() => artSet({ cards: [{ ...card, name }] })).toThrow(
        "cards[0].name must be 1 to 80 lowercase letters",
      );
    for (const [data, message] of [
      [[], "set must be an object"],
      [{}, "a set must hold 1 to 100 pictures, got 0"],
      [{ card: [] }, 'set: unknown key "card"'],
      [{ cards: {} }, "cards must be an array"],
      [{ cards: [5] }, "cards[0] must be an object"],
      [{ kinds: [], cards: [card] }, "kinds must be an object"],
      [{ cards: [card, card] }, "two pictures are named card-home"],
      [
        { cards: [{ ...card, size: 1 }] },
        'card home: card: unknown key "size"',
      ],
      [
        { cards: [{ ...card, kind: "nope" }] },
        "card home: kind must be one of",
      ],
      [{ layout: "nope", cards: [card] }, "card home: layout must be one of"],
      [{ covers: [{ name: "a", themes: [] }] }, "cover a: themes must be"],
      [{ covers: [{ name: "a", themes: "dark" }] }, "cover a: themes must be"],
      [
        { covers: [{ name: "a", themes: ["dark", "dark"] }] },
        "cover a: themes must be",
      ],
      [{ covers: [{ name: "a", themes: ["blue"] }] }, "cover.theme: expected"],
      [{ covers: [{ name: "a", count: 0 }] }, "cover a: count must be"],
      [{ covers: [{ name: "a", count: MAX_SET }] }, "pictures, got 200"],
      [{ covers: [{ name: "a", look: "nope" }] }, "cover a: cover.look"],
      [{ covers: [{ name: "a", size: 5 }] }, "cover a: size must be"],
    ] as const) {
      expect(() => artSet(data), message).toThrow(VisError);
      expect(() => artSet(data)).toThrow(message);
    }
  });
});

describe("contactSheet", () => {
  it("lays four pictures to a row, each named, with no id used twice", async () => {
    const items = artSet({
      cards: [card],
      covers: [{ name: "c", look: "graph", count: 2 }],
    });
    const svg = contactSheet(items);
    for (const { file } of items) expect(svg).toContain(`>${file}</text>`);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    // 4 columns of 400 and 5 gaps of 24; rows of 225 and 225 with captions.
    expect(dims(await renderPng(svg))).toEqual([1720, 582]);
  });
});

it("counts a set before it draws any of it", () => {
  const covers = Array.from({ length: 20 }, (_, i) => ({
    name: `f${i}`,
    count: MAX_SET,
  }));
  // The card cannot be drawn: were it drawn first, its error would be the one.
  expect(() => artSet({ cards: [{ name: "a", title: "" }], covers })).toThrow(
    "a set must hold 1 to 100 pictures, got 4001",
  );
});
