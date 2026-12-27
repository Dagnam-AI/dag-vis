import { describe, expect, it } from "vitest";

import { defineBrand } from "../../src/brand/define-brand.js";
import { NEUTRAL_BRAND } from "../../src/brand/presets.js";
import * as shareText from "../../src/scene/share-text.js";
import { DAGNAM, TEST_FACE } from "../helpers/dagnam.js";
import { renderRgba } from "../../src/node/render-png.js";

const { lineAt, widthOf, brandRow } = shareText;
const DISPLAY = DAGNAM.display;
const SANS = DAGNAM.text;
const three = (): number => 3;
const fitTitle = (title: string, width: number, max: (s: number) => number) =>
  shareText.fitTitle(DAGNAM, title, width, max);

describe("fitTitle", () => {
  it("takes the largest size that fits, in capitals of the display face", () => {
    const short = fitTitle("Pricing", 900, three);
    expect(short).toEqual({ face: DISPLAY, size: 136, lines: ["PRICING"] });
    const long = fitTitle("Fine-tuning small language models", 900, three);
    expect(long.size).toBeLessThan(136);
    expect(long.lines.join(" ")).toBe("FINE-TUNING SMALL LANGUAGE MODELS");
    for (const line of long.lines)
      expect(widthOf(DISPLAY, line, long.size)).toBeLessThanOrEqual(900);
  });

  it("steps down rather than break a word", () => {
    for (const [width, least] of [
      [860, 58],
      [700, 36],
    ] as const) {
      const { size, lines } = fitTitle("Backpropagation", width, three);
      expect(lines).toEqual(["BACKPROPAGATION"]);
      expect(size).toBeLessThan(100);
      expect(size).toBeGreaterThanOrEqual(least);
    }
  });

  it("asks how many lines each size may take", () => {
    const words = "One two three four five six seven eight nine ten";
    const few = fitTitle(words, 700, (size) => (size > 80 ? 1 : 3));
    expect(few.size).toBeLessThanOrEqual(80);
  });

  it("cuts a title that never fits on a whole word, with ASCII dots the face has", () => {
    const { size, lines } = fitTitle("alpha, ".repeat(60), 700, three);
    expect(size).toBe(58);
    expect(lines).toHaveLength(3);
    expect(lines[2]).toMatch(/ALPHA\.\.\.$/);
    expect(lines.join("")).not.toContain("…");
  });

  it("cuts one endless word where the line ends", () => {
    const { lines } = fitTitle("x".repeat(400), 700, three);
    expect(lines).toHaveLength(3);
    expect(lines[2]).toMatch(/^X+\.\.\.$/);
  });

  it("keeps the last word when the cut falls right after it", () => {
    // Every width a word can end at, so the cut lands both inside words and between them.
    for (let width = 300; width < 700; width += 7) {
      const { lines } = fitTitle("ab ".repeat(200).trim(), width, three);
      expect(lines[2]).toMatch(/^AB( AB)*\.\.\.$/);
    }
  });

  it("sets a title the display face cannot in the text face, as written", () => {
    const { face, lines } = fitTitle("Обучение моделей", 900, three);
    expect(face).toBe(SANS);
    expect(lines.join(" ")).toBe("Обучение моделей");
    expect(fitTitle("да ".repeat(300).trim(), 700, three).lines[2]).toMatch(
      /да…$/,
    );
    // An ellipsis of the title's own is not a cut.
    expect(fitTitle("Да…", 900, three).lines).toEqual(["Да…"]);
    // Typographic punctuation has a stand-in, so it stays in the display face.
    expect(fitTitle("It’s “here”", 900, three).lines.join(" ")).toBe(
      'IT\'S "HERE"',
    );
  });
});

describe("titleWords", () => {
  it("swaps in ASCII only for a face that lacks the punctuation", () => {
    const words = (
      brand: Parameters<typeof shareText.titleWords>[0],
      title: string,
    ) => shareText.titleWords(brand, title).words;
    const plain = defineBrand({}, { display: TEST_FACE });
    expect(words(plain, "It\u2019s here")).toBe("It's here");
    expect(words(NEUTRAL_BRAND, "It\u2019s here")).toBe("It\u2019s here");
  });
});

describe("lineAt and brand", () => {
  const rows = async (svg: string): Promise<number[]> => {
    const { data, width, height } = await renderRgba(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="200" viewBox="0 0 600 200">${svg}</svg>`,
    );
    return Array.from({ length: height }, (_, y) => y).filter((y) =>
      Array.from({ length: width }, (_, x) => x).some(
        (x) => Number(data[(y * width + x) * 4 + 3]) > 128,
      ),
    );
  };

  it.each([
    ["Unbounded Bold", NEUTRAL_BRAND.display],
    ["Unbounded", NEUTRAL_BRAND.text],
  ] as const)("centres the capitals of %s on y", async (_name, face) => {
    const drawn = await rows(lineAt(face, 20, 100, 100, "#000", "HI"));
    expect(((drawn[0] ?? 0) + (drawn.at(-1) ?? 0)) / 2).toBeCloseTo(99.5, -0.5);
    expect(drawn.length).toBeCloseTo(face.cap * 100, -0.5);
  });

  it("draws the mark and the word on one centre and says how wide they are", () => {
    const { svg, width } = brandRow(DAGNAM, 10, 60, 40, "#000", "#f00");
    expect(svg).toContain("DAGNAM");
    expect(svg).toContain('<tspan fill="#f00">.AI</tspan>');
    expect(width).toBeGreaterThan(200);
    expect(width).toBeLessThan(400);
  });

  it("shows a name without a logo, a logo without a name, and nothing for neither", () => {
    const row = (spec: object) =>
      brandRow(defineBrand(spec), 10, 60, 40, "#000", "#f00");
    const logo = { path: "M0 0H10V10H0Z", viewBox: "0 0 10 10" };
    const name = row({ name: "A&B" });
    expect(name.svg).toContain('<text x="10"');
    expect(name.svg).toContain("A&amp;B");
    expect(name.svg).not.toContain("<path");
    const mark = row({ logo });
    expect(mark.svg).not.toContain("<text");
    expect(mark.width).toBe(60);
    expect(row({})).toEqual({ svg: "", width: 0 });
    // A very wide logo is capped at three times the mark's height.
    expect(row({ logo: { ...logo, viewBox: "0 0 1000 10" } }).width).toBe(180);
  });
});
