import { describe, expect, it } from "vitest";

import * as art from "../../src/scene/splash-art.js";
import type { SplashInk } from "../../src/scene/splash-types.js";

const ink: SplashInk = {
  bg: "#ffffff",
  fg: "#000001",
  line: "#dddddd",
  accent: "#ff0000",
  signal: ["#110000", "#220000", "#330000", "#440000"],
  font: "moonhouse",
};

describe.each(Object.entries(art))("%s", (_name, draw) => {
  const { layers, keyframes } = draw(ink);

  it("uses all four signal colours and the ink", () => {
    const all = layers.map((l) => l.body).join("");
    for (const c of [...ink.signal, ink.fg]) expect(all).toContain(c);
  });

  it("names the product", () => {
    const text = layers
      .map((l) => l.body)
      .join("")
      .replace(/<[^>]*>/g, "");
    expect(text).toBe("DAGNAM.AI");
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
