/**
 * The whole set for an invented company, from the README's example brand file: nothing of
 * Dagnam's may be in any of it, neither the name nor the reds.
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Brand } from "../../src/brand/presets.js";
import { appIconSvg } from "../../src/brand/app-icon.js";
import { logoSvg } from "../../src/brand/mark.js";
import { appIcon } from "../../src/node/app-icon.js";
import { artSet } from "../../src/node/art-set.js";
import { run } from "../../src/node/cli.js";
import { favicons } from "../../src/node/favicons.js";
import { loadBrand } from "../../src/node/load-brand.js";
import { splashSheetSvg } from "../../src/node/splash.js";
import { brandBackground } from "../../src/scene/brand-background.js";
import { COVER_LOOKS } from "../../src/scene/cover-look-types.js";
import { coverSpec } from "../../src/scene/cover.js";
import { coverSvg } from "../../src/scene/cover-svg.js";
import { ogCard } from "../../src/scene/og-card.js";
import { SHARE_LAYOUTS, shareCard } from "../../src/scene/share-card.js";
import { SHARE_KINDS } from "../../src/scene/share-kinds.js";
import { SPLASH_NAMES, splashHtml, splashSvg } from "../../src/scene/splash.js";
import { DAGNAM_REDS } from "../helpers/dagnam.js";
import { rasterize } from "../helpers/render.js";
import { ROOT } from "../helpers/ttf.js";

const FILE = join(ROOT, "demo", "brands", "zorblat.json");
const THEMES = ["dark", "light"] as const;
let brand: Brand;
let out = "";

beforeAll(async () => {
  brand = await loadBrand(FILE);
  out = mkdtempSync(join(tmpdir(), "dag-vis-zorblat-"));
});
afterAll(() => {
  rmSync(out, { recursive: true, force: true });
});

function clean(what: string, output: string): void {
  const lower = output.toLowerCase();
  for (const word of [
    "dagnam",
    "moonhouse",
    ...DAGNAM_REDS,
    "#7f1d1d",
    "oklch(67.517%",
  ])
    expect(lower.includes(word), `${what} contains ${word}`).toBe(false);
}

describe("an invented company's whole set", () => {
  it("share cards, in every layout, theme and kind", () => {
    for (const layout of SHARE_LAYOUTS)
      for (const theme of THEMES)
        for (const kind of Object.keys(SHARE_KINDS))
          clean(
            `${layout} ${theme} ${kind}`,
            shareCard({
              title: "Fewer meetings, better tools",
              subtitle: "What we learned",
              layout,
              theme,
              kind: kind as keyof typeof SHARE_KINDS,
              brand,
            }),
          );
    expect(shareCard({ title: "Hi", brand })).toContain("Zorblat");
  });

  it("OG cards and the social card", () => {
    for (const theme of THEMES)
      clean(
        `og ${theme}`,
        ogCard({ title: "Hi", subtitle: "s", footer: "a • b", theme, brand }),
      );
    const social = ogCard({
      title: "A long read about small tools",
      excerpt: "An excerpt.",
      cover: coverSpec(
        { item: "a-post", theme: "dark", variant: "banner" },
        { brand },
      ),
      brand,
    });
    clean("social", social);
    expect(social).toContain("zorblat.example/notes");
  });

  it("covers in every look", () => {
    for (const look of [undefined, ...COVER_LOOKS])
      for (const theme of THEMES)
        clean(
          `cover ${String(look)} ${theme}`,
          coverSvg(
            { item: "a-post", theme, variant: "banner", ...(look && { look }) },
            { brand },
          ),
        );
  });

  it("splash screens and the sheet", () => {
    for (const name of SPLASH_NAMES) {
      clean(`splash ${name}`, splashHtml({ name, brand }));
      for (const theme of THEMES)
        clean(
          `splash ${name} ${theme}`,
          splashSvg({ name, theme, width: 390, height: 844, brand }),
        );
    }
    clean("sheet", splashSheetSvg({ brand }));
  });

  it("icons, favicons and the brand background", async () => {
    clean("logo", logoSvg({ brand }));
    clean("icon", appIconSvg({ brand }));
    clean("background", brandBackground({ width: 400, height: 300, brand }));
    const written = [
      ...(await favicons({ outDir: join(out, "favicons"), brand })),
      ...(await appIcon({ outDir: join(out, "icons"), brand })),
    ];
    for (const path of written.filter((p) => !p.endsWith(".png")))
      clean(path.slice(out.length), readFileSync(path, "latin1"));
    expect(
      readFileSync(join(out, "favicons", "site.webmanifest"), "utf8"),
    ).toContain('"Zorblat.ex"');
  });

  it("a set, and the command line with --brand", async () => {
    for (const item of artSet(
      {
        cards: [{ name: "home", title: "Home" }],
        covers: [{ name: "notes", count: 2 }],
      },
      brand,
    ))
      clean(item.file, item.svg);
    const logs: string[] = [];
    const io = {
      stdout: (s: string) => {
        logs.push(s);
      },
      stderr: (s: string) => {
        logs.push(s);
      },
    };
    const card = join(out, "card.svg");
    for (const args of [
      ["og", "--title", "Hi", "--out", card],
      ["splash", "--name", "signal", "--out", join(out, "splash")],
      ["splash-sheet", "--out", join(out, "sheet.png")],
    ])
      expect(await run([...args, "--brand", FILE], io), logs.join("")).toBe(0);
    clean("cli og", readFileSync(card, "utf8"));
    expect(readFileSync(card, "utf8")).toContain("Zorblat");
    clean(
      "cli splash",
      readFileSync(join(out, "splash", "splash.html"), "utf8"),
    );
  }, 60_000);
});

describe("with no brand at all", () => {
  it("the set is neutral and names nobody", () => {
    const social = ogCard({
      title: "Hello",
      cover: coverSpec({ item: "a", theme: "dark", variant: "banner" }),
    });
    clean("social", social);
    expect(social.match(/<text/g)).toHaveLength(1);
    clean("share", shareCard({ title: "Hello" }));
    clean("og", ogCard({ title: "Hello" }));
    clean("logo", logoSvg());
    clean("icon", appIconSvg());
    for (const name of SPLASH_NAMES)
      if (name !== "attention") clean(name, splashHtml({ name }));
    for (const item of ["a", "b", "c", "d", "e", "f", "g", "h"])
      clean(item, coverSvg({ item, theme: "dark", variant: "card" }));
  });
});

describe("a name and no logo", () => {
  it("has icons whose master is paths, so no browser needs the font", async () => {
    const named = { name: "Zorblat" };
    for (const path of [
      ...(await favicons({ outDir: join(out, "named"), brand: named })),
      ...(await appIcon({ outDir: join(out, "named-icons"), brand: named })),
    ].filter((p) => p.endsWith(".svg"))) {
      const svg = readFileSync(path, "utf8");
      expect(svg).toContain("<path");
      expect(svg).not.toContain("<text");
    }
  }, 60_000);

  it("escapes what the name holds, in SVG and HTML", () => {
    const hostile = { name: `<b a="1">&'`, suffix: "</text>" };
    const all = [
      shareCard({ title: "Hi", brand: hostile }),
      ogCard({ title: "Hi", brand: hostile }),
      splashHtml({ name: "attention", brand: hostile }),
    ].join("");
    expect(all).not.toContain("<b");
    expect(all).toContain("&lt;b");
    // Still well-formed: the rasteriser parses it.
    expect(() =>
      rasterize(shareCard({ title: "Hi", brand: hostile })),
    ).not.toThrow();
  });
});
