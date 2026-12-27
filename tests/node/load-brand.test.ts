import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { brandOption, loadBrand } from "../../src/node/load-brand.js";
import { FONTS } from "../helpers/ttf.js";

let tmp = "";
beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), "dag-vis-brand-"));
});
afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});
const dir = (): string => tmp;
const brandFile = (content: unknown): string => {
  const path = join(dir(), "brand.json");
  writeFileSync(path, JSON.stringify(content));
  return path;
};

describe("loadBrand", () => {
  it("reads the description and measures the fonts beside it", async () => {
    copyFileSync(join(FONTS, "Unbounded-Bold.ttf"), join(dir(), "d.ttf"));
    const brand = await loadBrand(
      brandFile({
        name: "Zorblat",
        fonts: { display: "d.ttf", text: join(FONTS, "Inter-Regular.ttf") },
      }),
    );
    expect(brand.name).toBe("Zorblat");
    expect(brand.display.family).toBe("Unbounded");
    expect(brand.text.family).toBe("Inter");
    expect(brand.fontFiles).toEqual([
      join(dir(), "d.ttf"),
      join(FONTS, "Inter-Regular.ttf"),
    ]);
    expect((await loadBrand(brandFile({}))).fontFiles).toEqual([]);
  });

  it.each<[unknown, RegExp]>([
    [{ fonts: "a.ttf" }, /fonts must be an object/],
    [{ fonts: { body: "a.ttf" } }, /unknown key/],
    [{ fonts: { display: "a.woff2" } }, /\.ttf or \.otf/],
    [{ fonts: { display: 4 } }, /\.ttf or \.otf/],
    [{ fonts: { display: "gone.ttf" } }, /could not read/],
    [{ fonts: { display: "folder.ttf" } }, /not a regular file/],
    [{ fonts: { display: "huge.ttf" } }, /larger than 32 MB/],
    [{ fonts: { display: "junk.ttf" } }, /fonts\.display/],
    [{ colour: "#fff" }, /unknown key/],
  ])("refuses %j", async (content, message) => {
    mkdirSync(join(dir(), "folder.ttf"), { recursive: true });
    writeFileSync(join(dir(), "huge.ttf"), "");
    truncateSync(join(dir(), "huge.ttf"), 33 * 1024 * 1024);
    writeFileSync(join(dir(), "junk.ttf"), "not a font at all");
    await expect(loadBrand(brandFile(content))).rejects.toThrow(message);
  });
});

describe("brandOption", () => {
  it("loads --brand, and is nothing without it", async () => {
    expect(await brandOption(new Map())).toBeUndefined();
    const path = brandFile({ name: "Zorblat" });
    expect((await brandOption(new Map([["brand", path]])))?.name).toBe(
      "Zorblat",
    );
  });
});
