import { resolve } from "node:path";

import { VisError } from "../core/errors.js";
import { describeValue } from "../core/validate.js";
import type { SplashName } from "../scene/splash.js";
import { defined } from "./cli-args.js";
import { required, writeOut } from "./cli-support.js";
import type { Command } from "./cli-support.js";
import { brandOption } from "./load-brand.js";
import { renderPng } from "./render-png.js";
import { splashFiles, splashSheetSvg } from "./splash.js";

/** The lines of the two commands in `dag-vis --help`. */
export const SPLASH_USAGE = `  dag-vis splash --name signal|layers|graph|bands|activations|attention --out DIR
                 [--palette stripes|<cover palette>] [--font URL] [--href /splash] [--brand F]
  dag-vis splash-sheet --out f.png [--palette P] [--brand F]`;

/** What they do, for the notes below the list. */
export const SPLASH_NOTES = `splash writes a web app's boot screen into the folder --out: splash.html (the
<style> and #app-splash block for index.html, light and dark, no script),
launch-links.html (the head tags) and one launch-<w>x<h>-<theme>.png for every
current iPhone and iPad screen. --font is the URL the page loads the brand's
display font from; without it (and without a preset's own) the page uses a font
it already has. --href is the folder the images will be
served from. splash-sheet draws every splash on a desktop and a phone, in both
themes, as one PNG. attention spells the brand's name, so it needs one of two
characters or more; without it the sheet leaves that row out.`;

export const SPLASH_COMMANDS: readonly [string, Command][] = [
  [
    "splash",
    {
      options: ["name", "out", "palette", "font", "href", "brand"],
      async run(opts, io) {
        const written = await splashFiles({
          outDir: required(opts, "out"),
          name: required(opts, "name") as SplashName, // checked by splashHtml
          ...defined({
            palette: opts.get("palette"),
            fontUrl: opts.get("font"),
            href: opts.get("href"),
            brand: await brandOption(opts),
          }),
        });
        io.stdout(written.map((p) => `wrote ${p}\n`).join(""));
      },
    },
  ],
  [
    "splash-sheet",
    {
      options: ["out", "palette", "brand"],
      async run(opts, io) {
        const out = required(opts, "out");
        if (!/\.png$/i.test(out))
          throw new VisError(
            `--out must end in .png, got ${describeValue(out)}`,
          );
        const brand = await brandOption(opts);
        const svg = splashSheetSvg(
          defined({ palette: opts.get("palette"), brand }),
        );
        const path = resolve(out);
        await writeOut(
          path,
          await renderPng(svg, { fontFiles: brand?.fontFiles ?? [] }),
        );
        io.stdout(`wrote ${path}\n`);
      },
    },
  ],
];
