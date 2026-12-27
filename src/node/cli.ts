import { resolve } from "node:path";

import type { AppIconPreset, AppIconShape } from "../brand/app-icon-options.js";
import { palette } from "../brand/tokens.js";
import { VisError } from "../core/errors.js";
import { describeValue } from "../core/validate.js";
import { gradientSvg } from "../gradient/index.js";
import type { GradientSpec } from "../gradient/index.js";
import { pattern } from "../pattern/index.js";
import type { PatternSpec } from "../pattern/index.js";
import { brandBackground } from "../scene/brand-background.js";
import { ogCard } from "../scene/og-card.js";
import {
  defined,
  oneLine,
  parseArguments,
  parseFocus,
  parseNumber,
  wantsHelp,
} from "./cli-args.js";
import { EXPORT_COMMANDS } from "./cli-export.js";
import { SET_COMMANDS } from "./cli-set.js";
import { SPLASH_COMMANDS, SPLASH_NOTES, SPLASH_USAGE } from "./cli-splash.js";
import {
  numeric,
  readSpec,
  required,
  requiredNumeric,
  writeOut,
} from "./cli-support.js";
import type { CliIo, Command, Options } from "./cli-support.js";
import { appIcon } from "./app-icon.js";
import { favicons } from "./favicons.js";
import { brandOption } from "./load-brand.js";
import { renderPng } from "./render-png.js";
import { messageOf } from "./util.js";

export type { CliIo } from "./cli-support.js";

export const USAGE = `Brand visuals from the command line (dag-vis <command> [options])

  dag-vis og --title T [--subtitle S --eyebrow E --footer F --theme dark|light --w 1200 --h 630]
             [--brand F] --out f.(svg|png)
  dag-vis background --w W --h H [--focus x,y --scale N --palette red|mono|stripes|ocean|ember]
                     [--brand F] --out f.(svg|png)
  dag-vis gradient --spec spec.json [--w W --h H] --out f.(svg|png)
  dag-vis pattern --spec spec.json --out f.(svg|png)
  dag-vis favicons --out DIR [--background C --color C] [--brand F]
  dag-vis app-icon --out DIR [--preset macos|store|maskable|round] [--shape squircle|rounded|circle|square]
                   [--corner-radius N] [--margin N] [--mark-scale N] [--flat] [--opaque]
                   [--sizes 120,512] [--background C --color C] [--brand F]
  dag-vis export <preset|spec.json> --out FILE [--format F] [--w N --h N | --size NAME]
                 [--fps N --duration S --loop] [--quality Q] [--t S] [--alpha] [--poster FILE]
  dag-vis presets
  dag-vis sheet --out f.png [--tile 300x170 --gap 32 --columns 4]
  dag-vis set --spec set.json --out DIR [--format png|svg] [--brand F]
${SPLASH_USAGE}

--brand F is a brand.json file: your name, address, colours, logo and fonts
(the README shows one). Without it the pictures are neutral, with no name.
{"preset":"dagnam"} in that file is Dagnam's own look.

For og, background, gradient and pattern an --out must end in .svg or .png (any
case), or the command exits 1 and writes nothing; .png is rasterised with the
bundled fonts (needs @resvg/resvg-js), .svg is written as is. favicons and
app-icon take a directory as --out: favicons writes favicon.ico, favicon.svg,
apple-touch-icon.png, icon-192.png, icon-512.png, icon-maskable-512.png and
site.webmanifest; app-icon writes the app icon as app-icon.svg,
app-icon-<16|32|64|128|256|512|1024>.png (or the --sizes you list: whole pixels
16..1024; at most 16) and, for the macos preset only and when all seven of those sizes
are written, app-icon.icns. The
default is the macOS dock icon (a squircle plate on a transparent 1024 canvas).
--preset picks a look: macos (default), store (opaque full-bleed square, flat:
Google and GitHub logos, app stores), maskable (the same with the mark inside
the PWA safe zone) or round (a circle with a small margin, for avatars); the
other options override it. --shape is squircle, rounded (--corner-radius 0..0.5
of the plate side, default 0.22; an error with any other shape), circle or
square; --margin is the transparent border as a fraction of the canvas (0..0.4,
0 puts the plate on the edge); --mark-scale is the mark's box as a fraction of
the plate side (0.2..0.9); --flat drops the sheen and the hairline; --opaque
asserts that no pixel is transparent and needs --shape square, --margin 0 and an
opaque --background; a preset's own opaque just stops applying when you change its
shape or margin (--preset store --shape circle is a plain circle).
Both draw the mark in the brand's mark colour unless --color is
given; --background (opaque) is the tile, or the plate. These commands and sheet
write atomically (a temp file renamed over the target, so an existing file is
replaced even if read-only, and the new one gets the default mode) and create
missing parent directories.
Numbers are plain decimals (600, 0.5); --focus is x,y in 0..1.
Options take "--name value" or "--name=value" (use the second form for a value
that starts with "--"). A spec is a JSON object in a file of at most 1 MiB. To
rasterise a gradient spec whose overlay has an image, give the image as a
raster data: URI (data:image/png, jpeg, gif or webp; a URL, a path or an SVG
data: URI cannot be rendered to PNG; SVG output keeps it as is).

export renders a preset (dag-vis presets lists them) or a spec file ending in
.json: a field (flow, fluid, fluted over either), gradient or ribbon spec.
The format is the --out extension (png jpg jpeg webp avif svg gif apng mp4
webm) or --format, which also takes png-seq (then --out is the folder that
receives frame-00000.png and so on). The size is --size og|square|story|
wallpaper|4k|header or --w and --h in whole pixels (default og, 1200x630).
Animations take --fps (1..60, default 30), --duration in seconds (default 6),
--loop (a seamless loop), --alpha (webm and apng) and --poster FILE (frame 0 as
a PNG). Stills take --t, the second to draw; --loop with --duration picks the
frame an animation of that length shows. --quality is 0..1 (default 0.8) and
applies to jpeg, webp, avif, mp4 and webm only. jpg, webp and avif stills and
apng, mp4 and webm animations need ffmpeg on the PATH (or its path in
DAG_VIS_FFMPEG); png, svg, gif and png-seq do not. An option that does not apply
to the chosen format is an error. export writes through a temp file and a
rename and does not create the folder of --out (png-seq creates its own
folder); sheet --out must end in .png and creates missing folders like the
commands above. presets prints one name and kind per line, in the order of the
sheet, which draws every preset in a grid.
set draws every share card and cover that a JSON file lists, and a contact
sheet of them all, into the folder --out (created when missing); the README
shows the file.
${SPLASH_NOTES}
Warnings (a GIF wider than 800 px or faster than 50 fps) go to stderr and the
exit status stays 0.
Exit status 0 on success, 1 on any error (one line on stderr).
`;

/** The file `--out` of a command that writes one: required, and .svg or .png in any case. */
function outFile(opts: Options): string {
  const out = required(opts, "out");
  if (!/\.(?:svg|png)$/i.test(out))
    throw new VisError(
      `--out must end in .svg or .png, got ${describeValue(out)}`,
    );
  return out;
}

function themeOption(opts: Options): "dark" | "light" | undefined {
  const v = opts.get("theme");
  if (v === undefined || v === "dark" || v === "light") return v;
  throw new VisError(`--theme must be dark or light, got ${describeValue(v)}`);
}

/** Rasterises SVG that one of this package's generators produced (never a user's file). */
async function toPng(
  svg: string,
  fontFiles: readonly string[],
): Promise<Buffer> {
  try {
    return await renderPng(svg, { fontFiles });
  } catch (error) {
    throw new VisError(`cannot render PNG: ${messageOf(error)}`);
  }
}

/** Renders (PNG when `out` ends in .png, any case; else the SVG as is) and writes. `out` is already checked by `outFile`. */
async function emit(
  svg: string,
  out: string,
  io: CliIo,
  fontFiles: readonly string[] = [],
): Promise<void> {
  const path = resolve(out);
  await writeOut(
    path,
    path.toLowerCase().endsWith(".png") ? await toPng(svg, fontFiles) : svg,
  );
  io.stdout(`wrote ${path}\n`);
}

// A Map, not an object: `constructor`, `__proto__` and friends must be unknown commands.
const COMMANDS = new Map<string, Command>([
  ...EXPORT_COMMANDS,
  ...SET_COMMANDS,
  ...SPLASH_COMMANDS,
  [
    "og",
    {
      options: [
        "title",
        "subtitle",
        "eyebrow",
        "footer",
        "theme",
        "w",
        "h",
        "out",
        "brand",
      ],
      async run(opts, io) {
        const theme = themeOption(opts);
        const out = outFile(opts);
        const brand = await brandOption(opts);
        const svg = ogCard({
          title: required(opts, "title"),
          ...defined({
            subtitle: opts.get("subtitle"),
            eyebrow: opts.get("eyebrow"),
            footer: opts.get("footer"),
            theme,
            width: numeric(opts, "w"),
            height: numeric(opts, "h"),
            brand,
          }),
        });
        await emit(svg, out, io, brand?.fontFiles);
      },
    },
  ],
  [
    "background",
    {
      options: ["w", "h", "focus", "scale", "palette", "out", "brand"],
      async run(opts, io) {
        const out = outFile(opts);
        const brand = await brandOption(opts);
        const focus = opts.get("focus");
        const paletteName = opts.get("palette");
        const svg = brandBackground({
          width: requiredNumeric(opts, "w"),
          height: requiredNumeric(opts, "h"),
          ...defined({
            focus: focus === undefined ? undefined : parseFocus(focus),
            scale: numeric(opts, "scale"),
            palette:
              paletteName === undefined ? undefined : palette(paletteName),
            brand,
          }),
        });
        await emit(svg, out, io);
      },
    },
  ],
  [
    "gradient",
    {
      options: ["spec", "w", "h", "out"],
      async run(opts, io) {
        const out = outFile(opts);
        const specPath = required(opts, "spec");
        const w = numeric(opts, "w");
        const h = numeric(opts, "h");
        if ((w === undefined) !== (h === undefined))
          throw new VisError("--w and --h must be given together");
        const spec = (await readSpec(specPath)) as GradientSpec;
        const size =
          w === undefined || h === undefined
            ? undefined
            : { width: w, height: h };
        await emit(gradientSvg(spec, size), out, io);
      },
    },
  ],
  [
    "pattern",
    {
      options: ["spec", "out"],
      async run(opts, io) {
        const out = outFile(opts);
        const spec = (await readSpec(required(opts, "spec"))) as PatternSpec;
        await emit(pattern(spec).svg, out, io);
      },
    },
  ],
  [
    "favicons",
    {
      options: ["out", "background", "color", "brand"],
      async run(opts, io) {
        const written = await favicons({
          outDir: required(opts, "out"),
          ...defined({
            background: opts.get("background"),
            color: opts.get("color"),
            brand: await brandOption(opts),
          }),
        });
        io.stdout(written.map((p) => `wrote ${p}\n`).join(""));
      },
    },
  ],
  [
    "app-icon",
    {
      options: [
        "out",
        "background",
        "color",
        "preset",
        "shape",
        "corner-radius",
        "margin",
        "mark-scale",
        "sizes",
        "brand",
      ],
      flags: ["flat", "opaque"],
      async run(opts, io, parsed) {
        const sizes = opts.get("sizes");
        // preset and shape are plain strings here: appIcon checks them against the allowed names.
        const written = await appIcon({
          outDir: required(opts, "out"),
          ...defined({
            background: opts.get("background"),
            color: opts.get("color"),
            preset: opts.get("preset") as AppIconPreset | undefined,
            shape: opts.get("shape") as AppIconShape | undefined,
            cornerRadius: numeric(opts, "corner-radius"),
            margin: numeric(opts, "margin"),
            markScale: numeric(opts, "mark-scale"),
            flat: parsed.flags.has("flat") || undefined,
            opaque: parsed.flags.has("opaque") || undefined,
            sizes: sizes?.split(",").map((n) => parseNumber("sizes", n)),
            brand: await brandOption(opts),
          }),
        });
        io.stdout(written.map((p) => `wrote ${p}\n`).join(""));
      },
    },
  ],
]);

/**
 * Entry point behind bin/dag-vis.mjs. Returns the exit code (0, or 1 after one
 * line on stderr) and never throws or exits the process. Every argument and
 * spec file is user input: specs go straight into the generators, which throw
 * VisError naming the bad parameter; anything else is reported as an
 * unexpected error (message only, no stack).
 */
export async function run(argv: readonly string[], io: CliIo): Promise<number> {
  const input: unknown = argv;
  if (!Array.isArray(input) || input.some((a) => typeof a !== "string")) {
    io.stderr(
      `dag-vis: argv must be an array of strings, got ${describeValue(input)}\n`,
    );
    return 1;
  }
  const [name, ...rest] = argv;
  if (name === undefined) {
    io.stderr(USAGE);
    return 1;
  }
  if (name === "help" || wantsHelp(argv, COMMANDS.get(name)?.flags)) {
    io.stdout(USAGE);
    return 0;
  }
  try {
    const command = COMMANDS.get(name);
    if (command === undefined)
      throw new VisError(`unknown command: ${name.slice(0, 80)}`);
    const parsed = parseArguments(rest, {
      values: command.options,
      ...defined({ flags: command.flags, positionals: command.positionals }),
    });
    await command.run(parsed.values, io, parsed);
    return 0;
  } catch (error) {
    const message =
      error instanceof VisError
        ? error.message
        : `unexpected error: ${messageOf(error)}`;
    io.stderr(`dag-vis: ${oneLine(message)}\n`);
    return 1;
  }
}
