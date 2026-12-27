import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

// Type only: Playwright cannot load `src/brand/presets.ts`, the demo's Vite server does.
import type * as Splash from "../../src/scene/splash.js";

/** Tailwind v4's preflight and Bootstrap's reboot: what an app may bring that beats a plain id rule. */
const RESETS = `@layer base{[hidden]:where(:not([hidden='until-found'])){display:none!important}
img,svg,video{display:block;vertical-align:middle}img,video{max-width:100%;height:auto}}
[hidden]{display:none!important}`;

/** Every splash's block, built by the demo's server from the source. */
async function blocks(page: Page): Promise<[string, string][]> {
  await page.goto("/");
  return page.evaluate(
    async (path) => {
      const { SPLASH_NAMES, splashHtml } = (await import(
        path
      )) as typeof Splash;
      return SPLASH_NAMES.map((name): [string, string] => [
        name,
        splashHtml({ name, brand: { name: "Zorblat" } }),
      ]);
    },
    `/@fs${resolve("src/scene/splash.ts")}`,
  );
}

/** The size of the splash and of the largest thing it draws. */
const sizes = (): { block: number[]; drawn: number } => {
  const root = document.getElementById("app-splash")!;
  const box = root.getBoundingClientRect();
  const drawn = Array.from(root.querySelectorAll("svg:not(.d)"), (svg) => {
    const r = svg.getBoundingClientRect();
    return r.width * r.height;
  });
  return { block: [box.width, box.height], drawn: Math.max(...drawn) };
};

test("every splash fills the screen under an app's CSS reset", async ({
  page,
}) => {
  for (const [name, html] of await blocks(page)) {
    await page.setContent(`<!doctype html><style>${RESETS}</style>${html}`);
    const { block, drawn } = await page.evaluate(sizes);
    expect(block, name).toEqual([1280, 900]);
    expect(drawn, name).toBeGreaterThan(100_000);
  }
});

test("a splash whose style block is refused draws nothing", async ({
  page,
}) => {
  for (const [name, html] of await blocks(page)) {
    await page.goto("about:blank");
    await page.setContent(
      `<!doctype html><meta http-equiv="Content-Security-Policy" content="style-src 'none'">${html}`,
    );
    const { block, drawn } = await page.evaluate(sizes);
    expect([block[1], drawn], name).toEqual([0, 0]);
  }
});
