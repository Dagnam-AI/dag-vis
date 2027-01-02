import { describe, expect, it } from "vitest";

import { CATEGORIES } from "../../src/component-art/categories.js";
import { ICONS } from "../../src/component-art/icons.js";

describe("ICONS", () => {
  it("has one path for each category", () => {
    expect(Object.keys(ICONS).sort()).toEqual(Object.keys(CATEGORIES).sort());
    for (const d of Object.values(ICONS)) {
      expect(d).toMatch(/^M[-\d.MmLlHhVvAaCcSsQqZz ,]+$/);
      expect(new Set(Object.values(ICONS)).size).toBe(14);
    }
  });
});
