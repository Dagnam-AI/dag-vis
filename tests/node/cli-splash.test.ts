import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { SPLASH_COMMANDS } from "../../src/node/cli-splash.js";
import { USAGE, run } from "../../src/node/cli.js";
import { launchImages } from "../../src/node/splash.js";
import { splashHtml } from "../../src/scene/splash.js";
import { capture, useTempDir } from "./cli-helpers.js";

describe("dag-vis splash", () => {
  const dir = useTempDir();

  it("both commands are in the help", () => {
    for (const [name] of SPLASH_COMMANDS)
      expect(USAGE).toContain(`  dag-vis ${name} --`);
  });

  it("writes the set and names every file", async () => {
    const c = capture();
    const out = join(dir(), "s");
    const argv = `splash --name signal --out ${out} --font /f/m.ttf --href /b`;
    expect(await run(argv.split(" "), c.io)).toBe(0);
    expect(c.out.join("").trimEnd().split("\n")).toHaveLength(
      2 + launchImages().length,
    );
    expect(readFileSync(join(out, "splash.html"), "utf8")).toBe(
      splashHtml({ name: "signal", fontUrl: "/f/m.ttf" }),
    );
    expect(readFileSync(join(out, "launch-links.html"), "utf8")).toContain(
      'href="/b/launch-',
    );
  });

  it("needs a known name and an --out", async () => {
    const c = capture();
    expect(await run(["splash", "--out", dir()], c.io)).toBe(1);
    expect(await run(["splash", "--name", "signal"], c.io)).toBe(1);
    expect(await run(["splash", "--name", "zebra", "--out", dir()], c.io)).toBe(
      1,
    );
    expect(c.err.join("")).toMatch(
      /--name is required[\s\S]*--out is required[\s\S]*name must be one of/,
    );
  });

  it("splash-sheet writes one PNG and nothing else", async () => {
    const c = capture();
    const out = join(dir(), "sheet.PNG");
    expect(
      await run(["splash-sheet", "--out", out, "--palette", "prism"], c.io),
    ).toBe(0);
    expect(readFileSync(out).subarray(1, 4).toString()).toBe("PNG");
    const bad = join(dir(), "sheet.svg");
    expect(await run(["splash-sheet", "--out", bad], c.io)).toBe(1);
    expect(c.err.join("")).toContain("--out must end in .png");
    expect(existsSync(bad)).toBe(false);
  });
});
