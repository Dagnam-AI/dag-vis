import { describe, expect, it } from "vitest";

import { COVER_PALETTES } from "../../src/brand/cover-colors.js";
import { parseColor } from "../../src/core/color.js";

describe("COVER_PALETTES", () => {
  it("are six colours each, under unique names", () => {
    for (const { name, colors } of COVER_PALETTES) {
      expect(colors, name).toHaveLength(6);
      for (const c of colors) expect(() => parseColor(c)).not.toThrow();
    }
    expect(new Set(COVER_PALETTES.map((p) => p.name)).size).toBe(
      COVER_PALETTES.length,
    );
  });
});
