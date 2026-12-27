import { describe, expect, it } from "vitest";

import { VisError } from "../../src/core/errors.js";
import {
  ART_LOOKS,
  AUTO_LOOKS,
  COVER_LOOKS,
  COVER_LOOK_INFO,
  LOOK_EXPECTED,
  isClassicLook,
  isCoverLook,
  isLookName,
  parseLookName,
} from "../../src/scene/cover-look-types.js";
import { coverLook } from "../../src/scene/cover-look.js";
import { coverSpec } from "../../src/scene/cover.js";

describe("look names", () => {
  it("are the fourteen automatic looks, the four network ones, then the five classic ones", () => {
    // Never add to this list: `pickLook` draws from it, so every automatic cover would change.
    expect(AUTO_LOOKS).toEqual([
      "mesh",
      "sun",
      "reeded",
      "orb",
      "blobs",
      "paper",
      "ribbons",
      "pills",
      "capsules",
      "petals",
      "fan",
      "bars",
      "rings",
      "tubes",
    ]);
    expect(ART_LOOKS).toEqual([
      ...AUTO_LOOKS,
      "graph",
      "tensor",
      "layers",
      "attention",
    ]);
    expect(COVER_LOOKS).toEqual([
      ...ART_LOOKS,
      "ember",
      "aurora",
      "contour",
      "silk",
      "halftone",
    ]);
    expect(LOOK_EXPECTED).toBe(`one of ${COVER_LOOKS.join(", ")}`);
  });

  it("are listed for an editor with a unique label and a group", () => {
    expect(COVER_LOOK_INFO.map((l) => l.name)).toEqual(COVER_LOOKS);
    expect(new Set(COVER_LOOK_INFO.map((l) => l.label)).size).toBe(
      COVER_LOOKS.length,
    );
    expect(new Set(COVER_LOOK_INFO.map((l) => l.group))).toEqual(
      new Set(["soft", "flow", "shapes", "3d", "network", "classic"]),
    );
    for (const { name, group } of COVER_LOOK_INFO)
      expect(isClassicLook(name)).toBe(group === "classic");
  });

  it("isLookName accepts exactly those", () => {
    for (const name of COVER_LOOKS) expect(isLookName(name)).toBe(true);
    for (const v of ["Ember", "", "nope", 1, null, undefined, {}])
      expect(isLookName(v)).toBe(false);
  });

  it("parseLookName reads null and undefined as 'derive', and names cover.look otherwise", () => {
    expect(parseLookName(undefined)).toBeUndefined();
    expect(parseLookName(null)).toBeUndefined();
    expect(parseLookName("silk")).toBe("silk");
    for (const bad of ["nope", 1, "", {}]) {
      expect(() => parseLookName(bad)).toThrow(VisError);
      expect(() => parseLookName(bad)).toThrow(
        `cover.look: expected ${LOOK_EXPECTED}, got `,
      );
    }
  });
});

describe("isCoverLook", () => {
  it("tells a look from a gradient spec and from junk", () => {
    const input = { item: "a", theme: "dark", variant: "banner" } as const;
    expect(isCoverLook(coverLook(input))).toBe(true);
    expect(isCoverLook(coverSpec(input))).toBe(false);
    expect(isCoverLook({ look: "ember", spec: {} })).toBe(false);
    expect(isCoverLook({ look: "nope", spec: {}, palette: {} })).toBe(false);
    for (const v of [null, undefined, 1, "ember"])
      expect(isCoverLook(v)).toBe(false);
  });
});
