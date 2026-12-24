import { describe, expect, it } from "vitest";

import { VisError } from "../../src/core/errors.js";
import { coverLook } from "../../src/scene/cover-look.js";
import { assertLook } from "../../src/scene/cover-validate.js";

const look = coverLook({
  item: "a",
  theme: "dark",
  variant: "banner",
  look: "halftone",
});

describe("assertLook", () => {
  it("accepts a built look and its scrim, and a look with neither", () => {
    expect(() => {
      assertLook(look, look.scrim);
    }).not.toThrow();
    expect(() => {
      assertLook({ ...look, texture: null }, null);
    }).not.toThrow();
  });

  it("names the field of a mask that is not an object or has a null at or radius", () => {
    const tx = look.texture;
    if (!tx) throw new Error("halftone has a texture");
    const withMask = (mask: unknown): never =>
      ({ ...look, texture: { ...tx, mask } }) as never;
    expect(() => {
      assertLook(withMask(null), null);
    }).toThrow(/^texture\.mask must be an object, got /);
    for (const field of ["at", "radius"])
      expect(() => {
        assertLook(withMask({ ...tx.mask, [field]: null }), null);
      }).toThrow(
        new RegExp(`^texture\\.mask\\.${field} must be an array of 2 numbers`),
      );
    expect(() => {
      assertLook(withMask({ ...tx.mask, floor: 3 }), null);
    }).toThrow(VisError);
  });

  describe("a vector look's art", () => {
    const vector = coverLook({
      item: "a",
      theme: "dark",
      variant: "card",
      look: "rings",
    });
    const { art } = vector;
    if (!art) throw new Error("rings has art");
    const check = (l: unknown) => (): void => {
      assertLook(l as never, null);
    };

    it("is accepted as built, and after a trip through JSON", () => {
      expect(check(vector)).not.toThrow();
      expect(check(JSON.parse(JSON.stringify(vector)))).not.toThrow();
    });

    it("belongs to a vector look and to no classic one", () => {
      expect(check({ ...vector, art: null })).toThrow(
        /^art must be an object for the look "rings", got null/,
      );
      expect(check({ ...look, art })).toThrow(
        /^art must be null for the look "halftone"/,
      );
      // A look stored by 0.2.0 has no `art` at all.
      expect(check({ ...look, art: undefined })).not.toThrow();
    });

    it.each([
      ["art.colors", { colors: art.colors.slice(1) }],
      ["art.colors", { colors: null }],
      ["art.colors[0]", { colors: ["x", ...art.colors.slice(1)] }],
      ["art.ink", { ink: "nope" }],
      ["art.tint", { tint: 1 }],
      ["art.page", { page: null }],
      ["art.seed", { seed: NaN }],
      ["art.itemSeed", { itemSeed: -1 }],
      ["art.amount", { amount: 2 }],
      ["art.drift", { drift: [0, 0, 0] }],
      ["art.drift[3]", { drift: [0, 0, 0, 9] }],
    ])("a bad %s is a VisError naming it", (field, patch) => {
      const run = check({ ...vector, art: { ...art, ...patch } });
      expect(run).toThrow(VisError);
      expect(run).toThrow(field);
    });

    it("needs the anchor it is drawn around", () => {
      const params = { ...vector.params, anchor: [0, 101] };
      expect(check({ ...vector, params })).toThrow(/^params\.anchor\[1\]/);
    });
  });
});
