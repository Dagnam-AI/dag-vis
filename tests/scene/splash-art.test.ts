import { describe, expect, it } from "vitest";

import * as art from "../../src/scene/splash-art.js";
import { defineBrand } from "../../src/brand/define-brand.js";
import { DAGNAM } from "../helpers/dagnam.js";
import type { SplashInk } from "../../src/scene/splash-types.js";

const ink: SplashInk = {
  bg: "#ffffff",
  fg: "#000001",
  line: "#dddddd",
  accent: "#ff0000",
  signal: ["#110000", "#220000", "#330000", "#440000"],
  font: "Testface",
  brand: DAGNAM,
};

const drawings = Object.fromEntries(
  Object.entries(art).filter(([name]) => name.endsWith("Art")),
) as Record<string, (i: SplashInk) => ReturnType<typeof art.signalArt>>;
const textOf = (layers: readonly { body: string }[]): string =>
  layers
    .map((l) => l.body)
    .join("")
    .replace(/<[^>]*>/g, "");

const LOGO = { path: "M0 0H40V20H0Z", viewBox: "0 0 40 20" };
const BRANDS = {
  "no name, no logo": defineBrand({}),
  "a name only": defineBrand({ name: "Ox" }),
  "a logo and a long name": defineBrand({
    name: "Quillfeather Widget Works",
    suffix: ".io",
    logo: LOGO,
  }),
  "one letter": defineBrand({ name: "Q", logo: LOGO }),
};

describe.each(Object.entries(BRANDS))("any brand: %s", (_label, brand) => {
  it.each(Object.entries(drawings))(
    "draws %s without Dagnam",
    (_name, draw) => {
      const { layers, keyframes } = draw({ ...ink, brand });
      const all = JSON.stringify(layers);
      expect(all).not.toMatch(/dagnam|NaN|undefined|Infinity/i);
      expect(layers.some((l) => l.animation !== undefined)).toBe(true);
      expect(keyframes).toMatch(/^@keyframes s-/);
      if (brand.name === "") expect(textOf(layers)).toBe("");
      else expect(textOf(layers).length).toBeGreaterThan(0);
    },
  );
});

it("cuts a name into tokens", () => {
  expect(art.tokensOf("Acme")).toEqual(["A", "c", "m", "e"]);
  expect(art.tokensOf("Quillfeather Widgets")).toEqual([
    "Quil",
    "lfea",
    "ther",
    "Widg",
    "ets",
  ]);
  expect(art.tokensOf("a".repeat(40))).toHaveLength(7);
  expect(art.tokensOf("")).toEqual([]);
});

describe.each(Object.entries(drawings))("%s", (_name, draw) => {
  const { layers, keyframes } = draw(ink);

  it("uses all four signal colours and the ink", () => {
    const all = layers.map((l) => l.body).join("");
    for (const c of [...ink.signal, ink.fg]) expect(all).toContain(c);
  });

  it("names the product", () => {
    expect(textOf(layers)).toBe("DAGNAM.AI");
  });

  it("moves with its own keyframes, which touch only transform and opacity and rest at both ends", () => {
    const name = /^@keyframes (s-\w+)\{/.exec(keyframes)![1]!;
    const moving = layers.filter((l) => l.animation !== undefined);
    expect(moving.length).toBeGreaterThan(0);
    for (const l of moving) expect(l.animation).toContain(name);
    const props = [...keyframes.matchAll(/[{;]([a-z-]+):/g)].map((m) => m[1]);
    expect(props.length).toBeGreaterThan(0);
    for (const p of props) expect(["transform", "opacity"]).toContain(p);
    // `run` loops by one whole period instead: its end looks like its start.
    if (name !== "s-run")
      expect(keyframes).toMatch(/0%,\d+%,to\{(?:transform:none|opacity:1)\}/);
  });

  it("is the same every time and holds no broken number", () => {
    expect(draw(ink)).toEqual({ layers, keyframes });
    expect(JSON.stringify(layers)).not.toMatch(/NaN|undefined|Infinity/);
  });
});
