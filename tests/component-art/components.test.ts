import { describe, expect, it } from "vitest";

import { CATEGORIES } from "../../src/component-art/categories.js";
import {
  categoryOf,
  COMPONENTS,
  isComponentId,
} from "../../src/component-art/components.js";

describe("COMPONENTS", () => {
  it("has 54 components, each with words for what it shows and how it moves", () => {
    expect(Object.keys(COMPONENTS)).toHaveLength(54);
    for (const { name, category, shows, moves } of Object.values(COMPONENTS)) {
      expect(CATEGORIES).toHaveProperty(category);
      expect(name.length).toBeGreaterThan(1);
      expect(shows).toMatch(/^[A-Z].*[^.]$/);
      expect(moves).toMatch(/^[A-Z].*[^.]$/);
    }
  });

  it("uses every category", () => {
    const used = new Set(
      Object.values(COMPONENTS).map(({ category }) => category),
    );
    expect([...used].sort()).toEqual(Object.keys(CATEGORIES).sort());
  });

  it("knows its own ids, and takes any other for a block", () => {
    expect([
      isComponentId("rope"),
      isComponentId("constructor"),
      isComponentId(4),
    ]).toEqual([true, false, false]);
    expect([categoryOf("rope"), categoryOf("mine")]).toEqual([
      "embedding",
      "block",
    ]);
  });
});
