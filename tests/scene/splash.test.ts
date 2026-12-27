import { DAGNAM_BRAND, asDagnam } from "../helpers/dagnam.js";
import { describe, expect, it } from "vitest";

import { VisError } from "../../src/core/errors.js";
import { COVER_PALETTES } from "../../src/scene/cover-palettes.js";
import {
  SPLASH_NAMES,
  splashHtml as plain_splashHtml,
  splashSvg as plain_splashSvg,
} from "../../src/scene/splash.js";
import type { SplashName } from "../../src/scene/splash.js";

const splashHtml = asDagnam(plain_splashHtml);
const splashSvg = asDagnam(plain_splashSvg);

describe("splashHtml", () => {
  it.each(SPLASH_NAMES)("%s is a self-contained block of a few KB", (name) => {
    const html = splashHtml({ name });
    expect(new TextEncoder().encode(html).length).toBeLessThan(9000);
    expect(html).not.toContain("<script");
    // No request at all until the caller names a font file.
    expect(html.match(/url\((?!#)[^)]*\)/g)).toBeNull();
    expect(splashHtml({ name, fontUrl: "/f.ttf" })).toContain('url("/f.ttf")');
    expect(html).not.toMatch(/https?:|<image|<use/);
    expect(html).not.toMatch(/NaN|undefined/);
  });

  it.each(SPLASH_NAMES)("%s keeps the contract of the page", (name) => {
    const html = splashHtml({ name });
    // No `hidden`: a CSS reset's `[hidden]{display:none!important}` would beat the block.
    expect(html).toContain(
      '<div id="app-splash" aria-hidden="true" role="presentation">',
    );
    expect(html).toContain("#app-splash{display:block;");
    // Faded out, it must not eat the clicks meant for the app.
    expect(html).toContain(
      "#app-splash.is-hidden{opacity:0;pointer-events:none}",
    );
    expect(html).toContain("html.dark #app-splash{");
    expect(html).toContain(
      // An app's `animation: none !important` reset must not reach it.
      "animation:app-splash-failsafe 0s linear 12s forwards !important}",
    );
    // Reduced motion stills the children only: the failsafe sits on the element itself.
    expect(html).toContain(
      "@media (prefers-reduced-motion:reduce){#app-splash{transition:none}#app-splash *{animation:none!important}}",
    );
  });

  it("scales a clip shape to the box and defines each only once", () => {
    const html = splashHtml({ name: "signal" });
    expect(html.match(/<clipPath/g)).toHaveLength(1);
    expect(html).toContain("#app-splash .c0{clip-path:url(#s-w0)}");
    expect(html.match(/<div class="f c0">/g)).toHaveLength(2);
    expect(html).toContain(
      'transform="scale(0.00208333 0.00250000) translate(',
    );
    expect(splashHtml({ name: "layers" })).not.toContain("<clipPath");
  });

  it("takes a font URL and refuses one that could leave the string", () => {
    expect(
      splashHtml({ name: "bands", fontUrl: "https://a.example/m-1.ttf" }),
    ).toContain('src:url("https://a.example/m-1.ttf")');
    for (const fontUrl of [
      '/a.ttf")',
      "a.ttf",
      "http://a/b.ttf",
      "//evil.example/x.ttf",
      "",
      5,
    ])
      expect(() =>
        splashHtml({ name: "bands", fontUrl: fontUrl as string }),
      ).toThrow(VisError);
  });
});

describe("splashHtml under a Content-Security-Policy", () => {
  it.each(SPLASH_NAMES)("%s draws nothing with its block refused", (name) => {
    const html = splashHtml({ name });
    for (const [tag] of html.matchAll(/<svg [^>]*>/g))
      // Block, not inline: an empty inline box would still take a line of the page.
      for (const attr of ['width="0"', 'height="0"', 'display="block"'])
        expect(tag).toContain(attr);
    // The block gives back the height the attribute took.
    expect(html).toMatch(/#app-splash \.f\{[^}]*height:auto/);
  });

  it.each(SPLASH_NAMES)(
    "%s needs no style attribute, only its block",
    (name) => {
      const html = splashHtml({ name, nonce: "R4nd0m+/=_-" });
      expect(html).not.toMatch(/ style=|<script/);
      expect(html.startsWith('<style nonce="R4nd0m+/=_-">')).toBe(true);
      expect(splashHtml({ name }).startsWith("<style>")).toBe(true);
      // Every animated layer has its rule.
      const used = [...html.matchAll(/class="[fbw] (a\d+)"/g)].map((m) => m[1]);
      for (const cls of used)
        expect(html).toContain(`#app-splash .${cls}{animation:s-`);
    },
  );

  it("refuses a nonce that could leave the attribute", () => {
    for (const nonce of ['a"b', "a b", "", "<", 7])
      expect(() =>
        splashHtml({ name: "bands", nonce: nonce as string }),
      ).toThrow("nonce must be");
  });
});

describe("splashHtml and the page's theme", () => {
  const html = splashHtml({ name: "bands" });

  it("follows the system when the page says neither light nor dark", () => {
    expect(html).toMatch(
      /@media \(prefers-color-scheme:dark\)\{html:not\(\.light\):has\(#app-splash\)\{background:#\w{6};color-scheme:dark\}\s*html:not\(\.light\) #app-splash\{--s-bg:/,
    );
  });

  it("styles the page only while the splash is in it", () => {
    const rules = html.match(/(?:^|[{}\n])html[^{ ]*\{/g) ?? [];
    expect(rules.length).toBeGreaterThanOrEqual(3);
    for (const rule of rules) expect(rule).toContain(":has(#app-splash)");
  });
});

describe("where the wordmark stands", () => {
  const word = (svg: string): string => /<text[^>]*>DAGNAM/.exec(svg)![0];
  const phone = { theme: "dark", width: 390, height: 844 } as const;

  it("is computed when the face was supplied and the page or picture loads it", () => {
    for (const drawn of [
      splashHtml({ name: "layers", fontUrl: "/f.ttf" }),
      splashSvg({ name: "layers", ...phone }),
    ])
      expect(word(drawn)).not.toContain("text-anchor");
  });

  it("is left to the renderer when it may draw another face", () => {
    for (const drawn of [
      splashHtml({ name: "layers" }),
      splashHtml({ name: "layers", fontUrl: "/f.ttf", brand: DAGNAM_BRAND }),
      splashSvg({ name: "layers", ...phone, brand: DAGNAM_BRAND }),
    ])
      expect(word(drawn)).toContain('text-anchor="middle"');
  });
});

describe("splashSvg", () => {
  const phone = { width: 390, height: 844 };

  it.each(SPLASH_NAMES)("%s draws both themes with plain colours", (name) => {
    for (const [theme, bg] of [
      ["light", "#ffffff"],
      ["dark", "#0a0a0a"],
    ] as const) {
      const svg = splashSvg({ name, theme, ...phone });
      expect(svg).toContain(`<rect width="390" height="844" fill="${bg}"/>`);
      expect(svg).not.toMatch(/var\(|oklch|NaN|undefined/);
    }
  });

  it("turns the covering layers on a portrait screen only", () => {
    const at = (width: number, height: number): string =>
      splashSvg({ name: "graph", theme: "light", width, height });
    expect(at(390, 844)).toContain("rotate(90) scale(0.844)");
    expect(at(844, 390)).not.toContain("rotate(");
  });

  it("fits the front box by width, by its largest size and by height", () => {
    const scale = (width: number, height: number): number =>
      Number(
        /translate\([\d. ]+\) scale\(([\d.]+)\)/.exec(
          splashSvg({ name: "attention", theme: "dark", width, height }),
        )![1],
      );
    expect(scale(400, 900)).toBeCloseTo((0.9 * 400) / 480, 3);
    expect(scale(1440, 900)).toBeCloseTo(640 / 480, 3);
    expect(scale(844, 390)).toBeCloseTo((1.08 * 390) / 480, 3);
  });

  it("clips only the layers that have a window", () => {
    const svg = splashSvg({ name: "signal", theme: "light", ...phone });
    expect(svg.match(/<clipPath/g)).toHaveLength(2);
    expect(svg.match(/clip-path="url\(#s-w[01]\)"/g)).toHaveLength(2);
  });

  it("refuses a bad theme or size", () => {
    expect(() =>
      splashSvg({ name: "graph", theme: "sepia" as "dark", ...phone }),
    ).toThrow('theme must be "light" or "dark"');
    expect(() =>
      splashSvg({ name: "graph", theme: "dark", width: 0, height: 9 }),
    ).toThrow("size.width");
  });
});

describe("options of both", () => {
  it("recolours with any cover palette and keeps the brand's stripes by default", () => {
    const svg = (palette?: string): string =>
      splashSvg({
        name: "bands",
        theme: "light",
        width: 100,
        height: 100,
        ...(palette === undefined ? {} : { palette }),
      });
    expect(svg()).toBe(svg("stripes"));
    expect(svg()).toContain("#d42762");
    for (const p of COVER_PALETTES) {
      for (const i of [0, 2, 3, 5]) expect(svg(p.name)).toContain(p.colors[i]);
      expect(splashHtml({ name: "bands", palette: p.name })).toContain(
        p.colors[0],
      );
    }
    expect(() => svg("beige")).toThrow("palette must be stripes or one of");
  });

  it("refuses an unknown name, inherited members included", () => {
    for (const name of ["constructor", "x", undefined])
      expect(() => splashHtml({ name: name as SplashName })).toThrow(
        "name must be one of signal, layers, graph",
      );
    expect(() => splashHtml(null as never)).toThrow(VisError);
    expect(() => splashSvg(undefined as never)).toThrow(VisError);
  });
});
