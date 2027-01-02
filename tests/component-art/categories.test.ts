import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  CATEGORIES,
  NEUTRALS,
  VERDICTS,
} from "../../src/component-art/categories.js";
import { contrast } from "../../src/core/color.js";

const standard = JSON.parse(
  readFileSync(
    new URL("./fixtures/category-standard.json", import.meta.url),
    "utf8",
  ),
) as Record<"categories" | "reserved" | "neutrals", unknown>;

describe("category tokens", () => {
  it("are the standard, value for value", () => {
    expect(CATEGORIES).toEqual(standard.categories);
    expect(VERDICTS).toEqual(standard.reserved);
    expect(NEUTRALS).toEqual(standard.neutrals);
  });

  it("cover fourteen categories, each with its own colour", () => {
    const all = Object.values(CATEGORIES);
    expect(all).toHaveLength(14);
    for (const theme of ["dark", "light"] as const)
      expect(new Set(all.map((c) => c[theme].colour)).size).toBe(14);
  });

  it.each(Object.entries(CATEGORIES).filter(([, c]) => !c.dashed))(
    "%s: the words on its badge can be read",
    (_, token) => {
      for (const theme of ["dark", "light"] as const)
        expect(
          contrast(token[theme].fill, token[theme].ink),
        ).toBeGreaterThanOrEqual(4);
    },
  );
});
