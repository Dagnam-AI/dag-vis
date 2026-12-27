import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { readFont } from "../../src/brand/font-file.js";
import { VisError } from "../../src/core/errors.js";
import { makeTtf } from "../helpers/make-ttf.js";
import { FONTS, readTtf } from "../helpers/ttf.js";

describe("readFont", () => {
  it.each([
    ["Inter-Regular.ttf", "Inter", 400],
    ["Unbounded-Bold.ttf", "Unbounded", 700],
  ])("measures %s as the font file says", (file, family, weight) => {
    const path = join(FONTS, file);
    const info = readFont(readFileSync(path));
    const ttf = readTtf(path);
    expect(info).toMatchObject({ family, weight });
    expect(info.cap).toBeGreaterThan(0.6);
    expect(info.metrics).toMatchObject({
      unitsPerEm: ttf.unitsPerEm,
      ascent: ttf.ascent,
      descent: ttf.descent,
      fallback: ttf.notdef,
    });
    for (const cp of [32, 65, 72, 103, 0xe9])
      expect(info.metrics.advances.get(cp), String(cp)).toBe(ttf.advance(cp));
  });

  it.each([4, 12] as const)("reads a format %i cmap", (format) => {
    const { metrics } = readFont(makeTtf({ format }));
    expect(metrics.advances.get(0x48)).toBe(600);
    expect(metrics.fallback).toBe(500);
  });

  it("takes the cap height from the H, else OS/2, else 0.7", () => {
    expect(readFont(makeTtf({ glyfTop: 650, osCap: 700 })).cap).toBe(0.65);
    expect(readFont(makeTtf({ osCap: 720, weight: 900 }))).toMatchObject({
      cap: 0.72,
      weight: 900,
    });
    expect(readFont(makeTtf())).toMatchObject({ cap: 0.7, weight: 400 });
    expect(readFont(makeTtf({ osCap: 5000, weight: 0 }))).toMatchObject({
      cap: 0.7,
      weight: 400,
    });
  });

  it("follows format 4's glyph array, and maps nothing to glyph 0", () => {
    const at = (arrayGlyph: number) =>
      readFont(makeTtf({ arrayGlyph })).metrics.advances.get(0x48);
    expect(at(1)).toBe(600);
    expect(at(0)).toBeUndefined();
  });

  it("falls back to OS/2 for an empty H", () => {
    expect(
      readFont(makeTtf({ glyfTop: 0, osCap: 720, emptyH: true })).cap,
    ).toBe(0.72);
  });

  it("reads a Macintosh name record", () => {
    expect(readFont(makeTtf({ platform: 1 })).family).toBe("Tiny");
  });

  it.each([4, 12] as const)(
    "counts every code point a format %i cmap walks, repeats included",
    (format) => {
      // 1000 code points written 101 times: a small file that would be walked for hours.
      const bytes = makeTtf({ format, last: 0x48 + 999, repeat: 101 });
      expect(() => readFont(bytes)).toThrow("use a subset");
    },
  );

  it("refuses an over-long name record without building it", () => {
    expect(() => readFont(makeTtf({ family: "x".repeat(300) }))).toThrow(
      "family name",
    );
  });

  it.each<[string, unknown, RegExp]>([
    ["not bytes", "font.ttf", /bytes of/],
    ["too short", new Uint8Array(4), /12 bytes/],
    [
      "a web font",
      new TextEncoder().encode("wOFF" + "0".repeat(40)),
      /not .ttc/,
    ],
    ["truncated", makeTtf().slice(0, 60), /damaged/],
    ["no hmtx", makeTtf({ drop: "hmtx" }), /no hmtx table/],
    ["no units", makeTtf({ unitsPerEm: 0 }), /usable metrics/],
    ["no unicode cmap", makeTtf({ format: 6 }), /no Unicode cmap/],
    ["only a Macintosh cmap", makeTtf({ cmapPlatform: 1 }), /no Unicode cmap/],
    [
      "too large a cmap",
      makeTtf({ format: 12, last: 200_000 }),
      /use a subset/,
    ],
    ["nameless", makeTtf({ nameId: 4 }), /family name/],
    ["markup in its name", makeTtf({ family: '"><svg' }), /family name/],
  ])("refuses a file that is %s", (_why, bytes, message) => {
    expect(() => readFont(bytes as Uint8Array)).toThrow(VisError);
    expect(() => readFont(bytes as Uint8Array)).toThrow(message);
  });
});
