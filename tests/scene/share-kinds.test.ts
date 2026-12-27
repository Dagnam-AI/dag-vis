import { describe, expect, it } from "vitest";

import { parseCoverChoices } from "../../src/scene/cover-parse.js";
import { SHARE_KINDS } from "../../src/scene/share-kinds.js";
import type { ShareKind } from "../../src/scene/share-kinds.js";

const kinds = Object.entries<ShareKind>(SHARE_KINDS);

describe("SHARE_KINDS", () => {
  it("pins only valid cover choices, and every kind but home has a label", () => {
    for (const [name, { label, ...choices }] of kinds) {
      expect(parseCoverChoices(choices), name).toEqual(choices);
      if (name !== "home") expect(label, name).toMatch(/^[A-Z][a-z ]+$/);
    }
  });

  it("leaves the art of a page of a series to its own cover", () => {
    for (const name of ["blog", "course", "lesson", "model"] as const)
      expect(Object.keys(SHARE_KINDS[name])).toEqual(["label"]);
  });

  it("is frozen", () => {
    expect(Object.isFrozen(SHARE_KINDS)).toBe(true);
    expect(Object.isFrozen(SHARE_KINDS.home)).toBe(true);
  });
});
