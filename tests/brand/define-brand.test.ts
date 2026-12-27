import { describe, expect, it } from "vitest";

import { defineBrand, resolveBrand } from "../../src/brand/define-brand.js";
import type { BrandData } from "../../src/brand/presets.js";
import type { BrandSpec } from "../../src/brand/define-brand.js";
import { DAGNAM_BRAND, NEUTRAL_BRAND } from "../../src/brand/presets.js";
import type { Brand } from "../../src/brand/presets.js";
import { parseColor } from "../../src/core/color.js";
import { VisError } from "../../src/core/errors.js";
import { TEST_FACE } from "../helpers/dagnam.js";

const lum = (hex: string): number => {
  const { r, g, b } = parseColor(hex);
  const lin = (v: number): number =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const ratio = (a: string, b: string): number => {
  const [x, y] = [lum(a), lum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const logo = { path: "M0 0H10V10H0Z", viewBox: "0 0 10 10" };

describe("defineBrand", () => {
  it("is the neutral brand when nothing is said", () => {
    expect(defineBrand()).toEqual({ ...NEUTRAL_BRAND, shortName: "" });
    expect(defineBrand({ preset: "dagnam" })).toEqual(DAGNAM_BRAND);
  });

  it.each(["#ffee00", "#101040", "#0f8f7e", "#777777", "#ffffff", "#000000"])(
    "derives readable accents and a palette from %s",
    (accent) => {
      const brand = defineBrand({ accent }) as BrandData;
      expect(
        ratio(brand.accent.dark, brand.background.dark),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        ratio(brand.accent.light, brand.background.light),
      ).toBeGreaterThanOrEqual(4.5);
      expect(brand.mark).toBe(accent);
      expect(brand.palette).toHaveLength(6);
      expect(brand.signal).toHaveLength(4);
    },
  );

  it("takes what is given over what is derived", () => {
    const brand = defineBrand({
      name: " Zorblat ",
      suffix: ".ex",
      url: "zorblat.example/a/b",
      uppercase: true,
      accent: { dark: "#aabbcc", light: "#112233" },
      mark: "#445566",
      foreground: { dark: "#eeeeee" },
      background: { dark: "#101010", light: "#fefefe" },
      palette: "cobalt",
      logo: { ...logo, fillRule: "evenodd", iconWeight: 1 },
    });
    expect(brand).toMatchObject({
      name: "Zorblat",
      shortName: "Zorblat",
      suffix: ".ex",
      uppercase: true,
      accent: { dark: "#aabbcc", light: "#112233" },
      suffixColor: { dark: "#aabbcc", light: "#112233" },
      mark: "#445566",
      stage: "#101010",
      foreground: { dark: "#eeeeee", light: "#0a0a0a" },
      logo: { x: 0, y: 0, width: 10, height: 10, iconWeight: 1 },
    });
    expect(brand.palette).toHaveLength(6);
    expect(Object.isFrozen(brand)).toBe(true);
    expect(defineBrand({ name: "a", shortName: "b", url: "" })).toMatchObject({
      shortName: "b",
      url: "",
    });
    expect(
      defineBrand({ palette: ["#000000", "#ffffff"] }).palette,
    ).toHaveLength(6);
    expect(defineBrand({ accent: { dark: "#abcdef" } as never }).mark).toBe(
      NEUTRAL_BRAND.accent.light,
    );
  });

  it("keeps the preset's tone for the theme that is not given", () => {
    expect(
      defineBrand({ background: { light: "#fefefe" } }).background,
    ).toEqual({ dark: NEUTRAL_BRAND.background.dark, light: "#fefefe" });
  });

  it("takes faces, and names their files for the rasteriser", () => {
    const brand = defineBrand(
      {},
      { display: { ...TEST_FACE, file: "/a.ttf" }, text: TEST_FACE },
    );
    expect(brand.display.css).toBe("Testface, sans-serif");
    expect(brand.text.family).toBe("Testface");
    expect(brand.fontFiles).toEqual(["/a.ttf"]);
  });

  it.each<[string, object, RegExp]>([
    [
      "markup in the family",
      { ...TEST_FACE, family: "x}</style><script>alert(1)</script>" },
      /fonts\.display\.family/,
    ],
    ["no family", { ...TEST_FACE, family: 1 }, /family/],
    ["a weight out of range", { ...TEST_FACE, weight: 0 }, /weight/],
    ["a cap that is text", { ...TEST_FACE, cap: "0.7;}" }, /cap/],
    ["no metrics", { ...TEST_FACE, metrics: null }, /metrics/],
    ["no fields at all", null as never, /fonts\.display\./],
    [
      "no advances",
      { ...TEST_FACE, metrics: { ...TEST_FACE.metrics, advances: {} } },
      /advances/,
    ],
    [
      "an advance that is text",
      {
        ...TEST_FACE,
        metrics: { ...TEST_FACE.metrics, advances: new Map([[65, "1"]]) },
      },
      /advances/,
    ],
    [
      "a NaN ascent",
      { ...TEST_FACE, metrics: { ...TEST_FACE.metrics, ascent: NaN } },
      /ascent/,
    ],
    [
      "a tiny em",
      { ...TEST_FACE, metrics: { ...TEST_FACE.metrics, unitsPerEm: 0 } },
      /unitsPerEm/,
    ],
    ["a file that is not a path", { ...TEST_FACE, file: 3 }, /file/],
  ])("checks a face that has %s", (_why, display, message) => {
    expect(() => defineBrand({}, { display: display as never })).toThrow(
      VisError,
    );
    expect(() => defineBrand({}, { display: display as never })).toThrow(
      message,
    );
  });

  it("takes only the two roles, and only a face's own fields", () => {
    expect(() => defineBrand({}, { body: TEST_FACE } as never)).toThrow(
      "unknown key",
    );
    const brand = defineBrand(
      {},
      { display: { ...TEST_FACE, extra: 1 } as never },
    );
    expect(brand.display).not.toHaveProperty("extra");
  });

  it("gives another logo nothing drawn for the preset's own mark", () => {
    expect(
      (defineBrand({ preset: "dagnam", logo }) as BrandData).splashArt,
    ).toBeUndefined();
  });

  it.each<[unknown, RegExp]>([
    [null, /brand must be an object/],
    [[], /brand must be an object/],
    [{ colour: "#fff" }, /unknown key/],
    [{ preset: "acme" }, /preset/],
    [{ name: 1 }, /name/],
    [{ name: "x".repeat(41) }, /at most 40/],
    [{ name: "a\u{202e}b" }, /control characters/],
    [{ suffix: "x".repeat(13) }, /suffix/],
    [{ url: "https://zorblat.example" }, /url must be an address/],
    [{ url: 'a.example/"><script>' }, /url must be an address/],
    [{ uppercase: "yes" }, /uppercase/],
    [{ accent: 'red"/><x' }, /accent/],
    [{ accent: "#ffffff80" }, /opaque/],
    [{ accent: { blue: "#fff" } }, /unknown key/],
    [{ background: "#fff" }, /background must be an object/],
    [{ palette: "nope" }, /palette must be/],
    [{ palette: ["#fff"] }, /2 to 6 colours/],
    [{ logo: { ...logo, path: 'M0 0"/><script>' } }, /logo.path/],
    [{ logo: { ...logo, path: "M" + "0 ".repeat(20000) } }, /logo.path/],
    [{ logo: { ...logo, viewBox: "0 0 10" } }, /viewBox/],
    [{ logo: { ...logo, viewBox: "0 0 -1 10" } }, /viewBox/],
    [{ logo: { ...logo, viewBox: "0 0 1e9 10" } }, /viewBox/],
    [{ logo: { ...logo, viewBox: 4 } }, /viewBox/],
    [{ logo: { ...logo, fillRule: "x" } }, /fillRule/],
    [{ logo: { ...logo, iconWeight: 9 } }, /iconWeight/],
    [{ logo: { ...logo, href: "x" } }, /unknown key/],
  ])("rejects %j", (spec, message) => {
    expect(() => defineBrand(spec as BrandSpec)).toThrow(VisError);
    expect(() => defineBrand(spec as BrandSpec)).toThrow(message);
  });
});

describe("resolveBrand", () => {
  it("is neutral for none, a Brand for itself, and defines data", () => {
    const brand = defineBrand({ name: "Zorblat" });
    expect(resolveBrand(undefined)).toBe(NEUTRAL_BRAND);
    expect(resolveBrand(brand)).toBe(brand);
    expect(resolveBrand(DAGNAM_BRAND)).toBe(DAGNAM_BRAND);
    expect(resolveBrand({ name: "Zorblat" })).toEqual(brand);
    // A hand-made object is data, and is checked as data.
    expect(() => resolveBrand(3)).toThrow(VisError);
  });
});

describe("a Brand", () => {
  it("cannot be copied into another, by type or at run time", () => {
    const spread = { ...NEUTRAL_BRAND, name: "Ab" };
    const opaque: typeof spread extends Brand ? false : true = true;
    expect(opaque).toBe(true);
    for (const copy of [spread, structuredClone(NEUTRAL_BRAND)]) {
      expect(() => resolveBrand(copy)).toThrow(VisError);
      expect(() => resolveBrand(copy)).toThrow("copy of a Brand");
    }
  });

  it("does not publish what only the generators read", () => {
    type Internal = "suffixColor" | "stage" | "signal" | "hue" | "splashArt";
    const hidden: Extract<keyof Brand, Internal> extends never ? true : false =
      true;
    expect(hidden).toBe(true);
  });
});

describe("colours text could not be read on", () => {
  it.each<[BrandSpec, RegExp]>([
    [{ background: { dark: "#ffffff" } }, /background\.dark.*white text/],
    [{ background: { dark: "#888888" } }, /background\.dark.*white text/],
    [{ background: { light: "#101010" } }, /background\.light.*black text/],
    [{ foreground: { dark: "#444444" } }, /foreground\.dark.*4\.5:1/],
    [{ foreground: { light: "#bbbbbb" } }, /foreground\.light.*4\.5:1/],
    [{ accent: { dark: "#222222" } as never }, /accent\.dark.*4\.5:1/],
    [
      { preset: "dagnam", accent: { light: "#ffee00" } as never },
      /accent\.light.*4\.5:1/,
    ],
  ])("are refused by name: %j", (spec, message) => {
    expect(() => defineBrand(spec)).toThrow(VisError);
    expect(() => defineBrand(spec)).toThrow(message);
  });

  it.each(["neutral", "dagnam"] as const)(
    "%s: ink and accent that were not given are chosen to read on a given ground",
    (preset) => {
      for (const background of [
        { dark: "#1d3557", light: "#c9c9c9" },
        { dark: "#6b6b6b", light: "#888888" },
      ]) {
        const brand = defineBrand({ preset, background }) as BrandData;
        for (const theme of ["dark", "light"] as const)
          for (const ink of [
            brand.foreground[theme],
            brand.accent[theme],
            brand.suffixColor[theme],
          ])
            expect(ratio(ink, background[theme])).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
});

describe("names in other scripts", () => {
  it.each([
    "می\u200cخواهم",
    "👩\u200d💻 Labs",
    "🏴\u{e0067}\u{e0062}\u{e007f}",
  ])("keeps the joiners and tags that spell %j", (name) => {
    expect(defineBrand({ name }).name).toBe(name);
  });

  it.each([
    "A\ufffeB",
    "A\uffffB",
    "A\ufdd0",
    "A\ud800B",
    "a\u200bb",
    "a\u0007",
  ])("refuses %j", (name) => {
    expect(() => defineBrand({ name })).toThrow(/control characters/);
  });
});

it("takes black or white where the preset's ink no longer reads on a ground", () => {
  const brand = defineBrand({
    background: { dark: "#757575", light: "#767676" },
  });
  expect(brand.foreground).toEqual({ dark: "#ffffff", light: "#000000" });
});

it("types a copy of a brand as not a brand, as defineBrand refuses it", () => {
  // A mapped copy drops the private marker, as a spread does. `typecheck` fails if it stops doing so.
  const copyIsNotABrand: Omit<Brand, never> extends Brand ? false : true = true;
  expect(copyIsNotABrand).toBe(true);
});
