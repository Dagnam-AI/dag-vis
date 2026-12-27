import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";

import { describe, expect, it } from "vitest";

import { renderPng } from "../../src/node/render-png.js";
import {
  LAUNCH_SCREENS,
  launchImages,
  launchLinks,
  splashFiles,
  splashSheetSvg,
} from "../../src/node/splash.js";
import { SPLASH_NAMES, splashHtml } from "../../src/scene/splash.js";
import { useTempDir } from "./cli-helpers.js";

/** Width and height in a PNG's IHDR. */
const pngSize = (png: Buffer): [number, number] => [
  png.readUInt32BE(16),
  png.readUInt32BE(20),
];

describe("launch images", () => {
  it("lists each screen once, in portrait points", () => {
    const keys = LAUNCH_SCREENS.map((s) => `${s.width}x${s.height}@${s.scale}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of LAUNCH_SCREENS) expect(s.width).toBeLessThan(s.height);
  });

  it("has two themes of every screen, and both ways up where the device turns", () => {
    const images = launchImages();
    const turning = LAUNCH_SCREENS.filter((s) => s.landscape).length;
    expect(images).toHaveLength(2 * (LAUNCH_SCREENS.length + turning));
    expect(new Set(images.map((i) => i.file)).size).toBe(images.length);
    // No two queries can match one device at once, or iOS would have to pick.
    expect(new Set(images.map((i) => i.media)).size).toBe(images.length);
  });

  it("names pixels in the file and points in the query, portrait points on either side", () => {
    const side = launchImages().find(
      (i) => i.file === "launch-2360x1640-dark.png",
    )!;
    expect(side.media).toBe(
      "screen and (device-width: 820px) and (device-height: 1180px) and (-webkit-device-pixel-ratio: 2) and (orientation: landscape) and (prefers-color-scheme: dark)",
    );
    expect([side.width, side.height]).toEqual([1180, 820]);
  });

  it("links them all from a folder, after the tag that makes iOS read them", () => {
    const [first, ...links] = launchLinks().trimEnd().split("\n");
    expect(first).toBe(
      '<meta name="apple-mobile-web-app-capable" content="yes"/>',
    );
    expect(links).toHaveLength(launchImages().length);
    expect(links[0]).toMatch(
      /^<link rel="apple-touch-startup-image" media="[^"]+" href="\/splash\/launch-750x1334-light\.png"\/>$/,
    );
    expect(launchLinks("/brand/boot")).toContain('href="/brand/boot/launch-');
    for (const href of ["splash", "/a/", "/a b", '/"', 4])
      expect(() => launchLinks(href as string)).toThrow("href must be");
  });
});

describe("splashFiles", () => {
  const dir = useTempDir();

  it("writes the block, the links and every image at its exact size", async () => {
    const out = join(dir(), "new", "splash");
    const written = await splashFiles({
      name: "layers",
      outDir: out,
      palette: "prism",
      href: "/x",
    });
    const names = ["splash.html", "launch-links.html"].concat(
      launchImages().map((i) => i.file),
    );
    expect(written.map((p) => basename(p))).toEqual(names);
    expect(readdirSync(out).sort()).toEqual([...names].sort());
    expect(readFileSync(join(out, "splash.html"), "utf8")).toBe(
      splashHtml({ name: "layers", palette: "prism" }),
    );
    expect(readFileSync(join(out, "launch-links.html"), "utf8")).toBe(
      launchLinks("/x"),
    );
    for (const i of launchImages())
      expect(pngSize(readFileSync(join(out, i.file))), i.file).toEqual([
        i.width * i.scale,
        i.height * i.scale,
      ]);
  });

  it("checks every option before it writes", async () => {
    const out = join(dir(), "none");
    await expect(
      splashFiles({ name: "layers", outDir: out, href: "nope" }),
    ).rejects.toThrow("href must be");
    await expect(
      splashFiles({ name: "x" as "layers", outDir: out }),
    ).rejects.toThrow("name must be");
    for (const outDir of ["", undefined])
      await expect(
        splashFiles({ name: "layers", outDir: outDir! }),
      ).rejects.toThrow("outDir must be");
    expect(existsSync(out)).toBe(false);
  });
});

describe("splashSheetSvg", () => {
  it("draws every splash four times with ids of their own, and renders", async () => {
    const svg = splashSheetSvg({ brand: { preset: "dagnam" } });
    for (const name of SPLASH_NAMES) expect(svg).toContain(`>${name}</text>`);
    expect(svg.match(/<svg /g)).toHaveLength(1 + 4 * SPLASH_NAMES.length);
    const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    const [width] = pngSize(await renderPng(svg, { width: 600 }));
    expect(width).toBe(600);
  });

  it("renames its clip shapes only, never a name that looks like one", () => {
    const svg = splashSheetSvg({ brand: { name: "Glas-w3" } });
    expect(svg).toContain("as-w3");
    expect(svg).not.toContain("-s-w3");
    expect(svg).toMatch(/url\(#signal-light-1440-s-w0\)/);
  });

  it("leaves out the row a nameless brand cannot spell", () => {
    const svg = splashSheetSvg();
    expect(svg).not.toContain(">attention</text>");
    expect(svg.match(/<svg /g)).toHaveLength(1 + 4 * (SPLASH_NAMES.length - 1));
  });

  it("takes a palette", () => {
    expect(splashSheetSvg({ palette: "prism" })).toContain("#3a1cff");
    expect(() => splashSheetSvg({ palette: "x" })).toThrow("palette must be");
  });
});
