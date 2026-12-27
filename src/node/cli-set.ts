import { join, resolve } from "node:path";

import { VisError } from "../core/errors.js";
import { describeValue } from "../core/validate.js";
import { artSet, contactSheet } from "./art-set.js";
import { readSpec, required, writeOut } from "./cli-support.js";
import type { Command } from "./cli-support.js";
import { brandOption } from "./load-brand.js";
import { renderPng } from "./render-png.js";

/** `dag-vis set`: a whole set of share cards and covers, and their contact sheet, from one file. */
export const SET_COMMANDS: readonly (readonly [string, Command])[] = [
  [
    "set",
    {
      options: ["spec", "out", "format", "brand"],
      async run(opts, io) {
        const out = resolve(required(opts, "out"));
        const format = opts.get("format") ?? "png";
        if (format !== "png" && format !== "svg")
          throw new VisError(
            `--format must be png or svg, got ${describeValue(format)}`,
          );
        const brand = await brandOption(opts);
        const items = artSet(await readSpec(required(opts, "spec")), brand);
        for (const { file, svg } of [
          ...items,
          { file: "contact-sheet", svg: contactSheet(items) },
        ]) {
          const path = join(out, `${file}.${format}`);
          await writeOut(
            path,
            format === "png"
              ? await renderPng(svg, { fontFiles: brand?.fontFiles ?? [] })
              : svg,
          );
          io.stdout(`wrote ${path}\n`);
        }
      },
    },
  ],
];
