import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { artSet } from "../../src/node/art-set.js";
import { run } from "../../src/node/cli.js";
import { ROOT } from "../helpers/structure.js";
import { capture, useTempDir } from "./cli-helpers.js";
import { PNG_SIG } from "./png-helpers.js";

const SET = {
  cards: [{ name: "home", title: "Build AI Systems Visually" }],
  covers: [{ name: "c", look: "layers", themes: ["dark"] }],
};

describe("dag-vis set", () => {
  const tmp = useTempDir();
  const spec = (data: unknown): string => {
    const path = join(tmp(), "set.json");
    writeFileSync(path, JSON.stringify(data));
    return path;
  };

  it("writes every picture and the contact sheet as PNG, into a new folder", async () => {
    const t = capture();
    const out = join(tmp(), "a", "b");
    expect(await run(["set", "--spec", spec(SET), "--out", out], t.io)).toBe(0);
    const files = ["card-home.png", "contact-sheet.png", "cover-c-dark.png"];
    expect(readdirSync(out).sort()).toEqual(files);
    for (const file of files)
      expect(readFileSync(join(out, file)).subarray(0, 8)).toEqual(PNG_SIG);
    expect(t.out).toHaveLength(3);
  });

  it("--format svg writes the markup as it is", async () => {
    const t = capture();
    const argv = ["set", "--spec", spec(SET), "--out", tmp(), "--format=svg"];
    expect(await run(argv, t.io)).toBe(0);
    expect(readFileSync(join(tmp(), "card-home.svg"), "utf8")).toBe(
      artSet(SET)[0]?.svg,
    );
  });

  it("writes nothing when a later picture cannot be rendered", async () => {
    const t = capture();
    const out = join(tmp(), "partial");
    const cards = [...SET.cards, { name: "later", title: "株式会社" }];
    expect(
      await run(["set", "--spec", spec({ cards }), "--out", out], t.io),
    ).toBe(1);
    expect(t.err.join("")).toContain("cannot draw");
    expect(existsSync(out)).toBe(false);
  });

  it("writes nothing when the data or the format is wrong", async () => {
    const out = join(tmp(), "none");
    for (const [argv, message] of [
      [["--spec", spec(SET), "--out", out, "--format", "gif"], "--format must"],
      [["--spec", spec({ cards: [{}] }), "--out", out], "cards[0].name"],
      [["--out", out], "--spec is required"],
    ] as const) {
      const t = capture();
      expect(await run(["set", ...argv], t.io)).toBe(1);
      expect(t.err.join("")).toContain(message);
    }
    expect(readdirSync(tmp())).not.toContain("none");
  });

  it("the example file in demo/ is a valid set", () => {
    const text = readFileSync(join(ROOT, "demo", "brand-set.json"), "utf8");
    expect(artSet(JSON.parse(text)).length).toBeGreaterThan(20);
  });

  // The example is any company's: no Dagnam words, and no pinned palette over the brand's colours.
  it("the example file names no company and pins no colours", () => {
    const text = readFileSync(join(ROOT, "demo", "brand-set.json"), "utf8");
    expect(text).not.toMatch(/dagnam|studio|"palette"/i);
  });
});
