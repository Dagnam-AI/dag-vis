# A tour of `@dagnam/vis`

This page shows what the package makes, with the commands that made it. Every command below was run in this repo and every image is its real output, stored in [`docs/demo/`](docs/demo/). The images are small on purpose (240 px fields, 400 px covers), so a real export at 1200 x 630 is sharper than what you see here. Without a brand file the pictures are neutral; the cards and icons here pass [an invented company's](demo/brands/zorblat.json) with `--brand`.

The CLI runs as `npx dag-vis ...` once the package is installed. In this repo it was run as `node bin/dag-vis.mjs ...` after `npm run build`; the output is the same. The paths are the ones used for these images, so use your own.

## Install

```sh
npm i @dagnam/vis            # the browser-safe root entry, nothing native
npm i @resvg/resvg-js        # only to render PNGs: the CLI, favicons, renderPng
```

Node 22 or newer. Text in PNGs uses the fonts bundled in the package (Inter, Unbounded) and any your brand file names, so output does not depend on the machine's fonts.

## What you get

| kind of output     | command                                          | file                                                     |
| ------------------ | ------------------------------------------------ | -------------------------------------------------------- |
| social (OG) card   | `dag-vis og --title ... --out f.png`             | [og.png](docs/demo/og.png)                               |
| brand background   | `dag-vis background --palette ocean --out f.png` | [background.png](docs/demo/background.png)               |
| gradient from JSON | `dag-vis gradient --spec s.json --out f.png`     | [gradient.png](docs/demo/gradient.png)                   |
| pattern tile       | `dag-vis pattern --spec s.json --out f.svg`      | [pattern.svg](docs/demo/pattern.svg)                     |
| field still        | `dag-vis export lunar --out f.png`               | [field-lunar.png](docs/demo/field-lunar.png)             |
| field animation    | `dag-vis export fluid-dawn --out f.gif --loop`   | [field-fluid-dawn.gif](docs/demo/field-fluid-dawn.gif)   |
| contact sheet      | `dag-vis sheet --out f.png`                      | [sheet.png](docs/demo/sheet.png)                         |
| favicon set        | `dag-vis favicons --out DIR`                     | [favicon-icon-512.png](docs/demo/favicon-icon-512.png)   |
| macOS app icon     | `dag-vis app-icon --out DIR`                     | [app-icon-256.png](docs/demo/app-icon-256.png)           |
| cover, every look  | `coverSvg({ look })` (library)                   | [cover-mesh.svg](docs/demo/cover-mesh.svg) and 22 more   |
| chapter of lessons | `coverSvg({ family, index, count })` (library)   | [lesson-1.svg](docs/demo/lesson-1.svg) to `lesson-4.svg` |
| social card, cover | `ogCard({ cover: coverLook(...) })` (library)    | [og-cover.png](docs/demo/og-cover.png)                   |
| ribbon             | `ribbon({ ... })` (library)                      | [ribbon.svg](docs/demo/ribbon.svg)                       |

## The CLI

```sh
npx dag-vis --help
```

```text
Brand visuals from the command line (dag-vis <command> [options])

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
  dag-vis splash --name signal|layers|graph|bands|activations|attention --out DIR
                 [--palette stripes|<cover palette>] [--font URL] [--href /splash] [--brand F]
  dag-vis splash-sheet --out f.png [--palette P] [--brand F]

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
splash writes a web app's boot screen into the folder --out: splash.html (the
<style> and #app-splash block for index.html, light and dark, no script),
launch-links.html (the head tags) and one launch-<w>x<h>-<theme>.png for every
current iPhone and iPad screen. --font is the URL the page loads the brand's
display font from; without it (and without a preset's own) the page uses a font
it already has. --href is the folder the images will be
served from. splash-sheet draws every splash on a desktop and a phone, in both
themes, as one PNG. attention spells the brand's name, so it needs one of two
characters or more; without it the sheet leaves that row out.
Warnings (a GIF wider than 800 px or faster than 50 fps) go to stderr and the
exit status stays 0.
Exit status 0 on success, 1 on any error (one line on stderr).
```

There is no `cover` subcommand: covers are a library call, shown further down.

### An OG card

```sh
npx dag-vis og --brand demo/brands/zorblat.json --title "Build AI Systems Visually" \
  --subtitle "Made with dag-vis" --eyebrow "Open source" --w 800 --h 420 --out docs/demo/og.png
npx dag-vis og --brand demo/brands/zorblat.json --title "Build AI Systems Visually" \
  --subtitle "Made with dag-vis" --theme light --w 800 --h 420 --out docs/demo/og-light.png
```

![Dark OG card](docs/demo/og.png)
![Light OG card](docs/demo/og-light.png)

### A background, a gradient and a pattern

```sh
npx dag-vis background --w 900 --h 300 --focus 0.8,0.5 --palette ocean --out docs/demo/background.png
npx dag-vis gradient --spec docs/demo/gradient-spec.json --w 600 --h 315 --out docs/demo/gradient.png
npx dag-vis pattern --spec docs/demo/pattern-spec.json --out docs/demo/pattern.svg
```

The two specs are [gradient-spec.json](docs/demo/gradient-spec.json) (`{ "kind": "linear", "angle": 135, "stops": [...] }`) and [pattern-spec.json](docs/demo/pattern-spec.json) (`{ "kind": "dagMesh", "density": 12 }`).

![Ocean background](docs/demo/background.png)
![Linear gradient](docs/demo/gradient.png)
![DAG mesh pattern tile](docs/demo/pattern.svg)

### Field presets

`dag-vis presets` lists 19 presets, one `name<TAB>kind` per line: `violet-dusk`, `lunar`, `lagoon`, `bronze`, `sunset-ring`, `citrus-mist`, `orchid`, `lilac-wave`, `forest-glow`, `rose`, `emerald`, `glacier`, `rainbow-band`, `cobalt`, `crimson`, `pine`, `brand` (all `flow`), then `fluid-dawn` (`fluid`) and `fluted-ember` (`fluted`).

```sh
npx dag-vis export lunar --out docs/demo/field-lunar.png --w 240 --h 126
npx dag-vis export fluted-ember --out docs/demo/field-fluted-ember.png --w 240 --h 126
npx dag-vis export fluid-dawn --out docs/demo/field-fluid-dawn.png --w 240 --h 126
npx dag-vis export docs/demo/my-field.json --out docs/demo/field-custom.png --w 240 --h 126
npx dag-vis export fluid-dawn --out docs/demo/field-fluid-dawn.gif --w 160 --h 84 --fps 8 --duration 2 --loop
```

Left to right: `lunar` (flow), `fluted-ember` (fluted), `fluid-dawn` (fluid) and your own spec, [my-field.json](docs/demo/my-field.json) (a flow field in blues).

![lunar](docs/demo/field-lunar.png)
![fluted-ember](docs/demo/field-fluted-ember.png)
![fluid-dawn](docs/demo/field-fluid-dawn.png)
![custom spec](docs/demo/field-custom.png)

A seamless two second loop of `fluid-dawn` (a GIF, built in; mp4, webm, apng, jpg, webp and avif need ffmpeg on the PATH, which this machine did not have, so they are not shown):

![fluid-dawn loop](docs/demo/field-fluid-dawn.gif)

Sizes have names too: `--size og|square|story|wallpaper|4k|header`.

### A contact sheet of every preset

```sh
npx dag-vis sheet --out docs/demo/sheet.png --tile 64x36 --gap 6 --columns 5
```

![All 19 presets](docs/demo/sheet.png)

### Favicons and the app icon

```sh
npx dag-vis favicons --brand demo/brands/zorblat.json --out public
npx dag-vis app-icon --brand demo/brands/zorblat.json --out build/icons
```

`favicons` wrote `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `site.webmanifest`. `app-icon` wrote `app-icon.svg`, `app-icon-16.png` up to `app-icon-1024.png` (16, 32, 64, 128, 256, 512, 1024) and `app-icon.icns`. Two of them:

![icon-512.png from favicons](docs/demo/favicon-icon-512.png)
![app-icon-256.png, a squircle plate](docs/demo/app-icon-256.png)

## The library

The root entry is pure and browser-safe: every generator returns a string. The numbers below come from running these calls.

### Gradients and the brand background

```ts
import {
  brandBackground,
  freeformPalette,
  gradient,
  gradientSvg,
} from "@dagnam/vis";

gradient({ kind: "linear", angle: 90, stops: ["#2f55c4", "#2bb3a3"] }).css;
// "background: linear-gradient(90deg, #2f55c4 0%, #2bb3a3 100%);"

gradient({ kind: "freeform", points: freeformPalette("dawn") }).css;
// "background: radial-gradient(circle 604.8px at 85% 90%, rgba(59, 130, 246, 0.749) 0%, ..."

gradientSvg({ kind: "radial", stops: ["#2f55c4", "#2bb3a3"] }).length; // 341 characters of SVG
brandBackground({ width: 1200, height: 630 }); // an SVG string, 2674 characters
```

Gradient kinds: `linear`, `radial`, `conic`, `mesh`, `aurora`, `banded`, `layers`, `freeform`, `glows` and `fluted`.

### Cards and covers

```ts
import { ogCard, ribbon } from "@dagnam/vis";

ogCard({ title: "Build AI Systems Visually", subtitle: "Made with dag-vis" }); // 1200 x 630 SVG, 3026 characters
ribbon({ width: 800, height: 300, lines: 24, mesh: true }); // the wave-mesh ribbon
```

![ribbon](docs/demo/ribbon.svg)

A cover is one input, `{ family, item, theme, variant }`, and a `look`. `COVER_LOOKS` lists the twenty-three looks (`COVER_LOOK_INFO` adds a label and a group for a picker), and `palette` picks one of the `COVER_PALETTES`; leave either out and the family decides. The last five below are the classic looks. This is [demo-images.mjs](scripts/demo-images.mjs) in miniature:

```ts
import { COVER_LOOKS, coverSvg } from "@dagnam/vis";

for (const look of COVER_LOOKS) {
  const svg = coverSvg({
    family: "tag:ai",
    item: "my-post",
    theme: "dark",
    variant: "card",
    look,
  });
  // write `svg` to cover-<look>.svg
}
```

The five looks, in order: `ember` (a glow with fine lines), `aurora` (wide glows), `contour` (topographic rings), `silk` (fluted glass) and `halftone` (a dot grid).

![mesh](docs/demo/cover-mesh.svg)
![sun](docs/demo/cover-sun.svg)
![reeded](docs/demo/cover-reeded.svg)
![orb](docs/demo/cover-orb.svg)
![blobs](docs/demo/cover-blobs.svg)
![paper](docs/demo/cover-paper.svg)
![ribbons](docs/demo/cover-ribbons.svg)
![pills](docs/demo/cover-pills.svg)
![capsules](docs/demo/cover-capsules.svg)
![petals](docs/demo/cover-petals.svg)
![fan](docs/demo/cover-fan.svg)
![bars](docs/demo/cover-bars.svg)
![rings](docs/demo/cover-rings.svg)
![tubes](docs/demo/cover-tubes.svg)
![graph](docs/demo/cover-graph.svg)
![tensor](docs/demo/cover-tensor.svg)
![layers](docs/demo/cover-layers.svg)
![attention](docs/demo/cover-attention.svg)
![ember](docs/demo/cover-ember.svg)
![aurora](docs/demo/cover-aurora.svg)
![contour](docs/demo/cover-contour.svg)
![silk](docs/demo/cover-silk.svg)
![halftone](docs/demo/cover-halftone.svg)

The light theme, here with `silk` (the glow is nested and the texture stays inside it):

![silk on light](docs/demo/cover-light.svg)

A chapter or lesson set: give every lesson the chapter's `family` and `count`, and its own `index`. The lessons of one family share a look and a palette, and each lesson takes its own composition and a shift of the colours; `variation` (0..1, default 0.35) says how far. Pin `look` or `palette` once per chapter if you want a chosen one, and do not pass `region` per lesson.

```ts
for (let index = 0; index < 4; index++) {
  coverSvg({
    family: "course:intro",
    item: `lesson-${index + 1}`,
    index,
    count: 4,
    theme: "dark",
    variant: "card",
  });
}
```

![lesson 1](docs/demo/lesson-1.svg)
![lesson 2](docs/demo/lesson-2.svg)
![lesson 3](docs/demo/lesson-3.svg)
![lesson 4](docs/demo/lesson-4.svg)

`coverLook` returns the parts of a look (its gradient spec, texture, title scrim and contrast), and `ogCard` takes one as its `cover` for the social card, with the title in the brand's display font and the excerpt in its text font:

```ts
import { coverLook, ogCard } from "@dagnam/vis";
import { renderPng } from "@dagnam/vis/node";

const look = coverLook({
  family: "tag:ai",
  item: "my-post",
  theme: "dark",
  variant: "banner",
  look: "aurora",
});
look.look; // "aurora"; `spec`, `texture`, `scrim` and `contrast` come with it
const card = ogCard({
  title: "Building a reasoning model",
  excerpt: "Data, architecture and training on one GPU.",
  cover: look,
});
const png = await renderPng(card, { width: 440 }); // a Buffer
```

![social card with an aurora cover](docs/demo/og-cover.png)

### Strict parsers

Stored or typed data should go through a parser first. It throws a `VisError` that names the field, and never clamps:

```ts
import { parseCoverInput, parseFieldPreset } from "@dagnam/vis";

parseFieldPreset("lunar"); // "lunar"
parseCoverInput({ item: "x", theme: "dark", variant: "card", hue: 200 });
// VisError: cover.hue: expected a number in -180..180, got 200
parseFieldPreset("lunarr");
// VisError: field preset: expected one of the known presets, got "lunarr"
//   (known: violet-dusk, lunar, lagoon, bronze, sunset-ring, citrus-mist, orchid,
//    lilac-wave, forest-glow, rose, emerald, glacier, rainbow-band, cobalt, crimson,
//    pine, brand, fluid-dawn, fluted-ember)
```

### Fields on the CPU, and exports from Node

```ts
import { fieldPresets, fieldPresetCatalog, renderField } from "@dagnam/vis";
import { exportAnimation, exportStatic, renderSheet } from "@dagnam/vis/node";

fieldPresetCatalog[0]; // { name: "violet-dusk", label: "Violet dusk", kind: "flow" }
const frame = renderField(fieldPresets["violet-dusk"], {
  width: 1200,
  height: 630,
  t: 0,
  loop: 6,
}); // 1200 x 630 RGBA, a Uint8ClampedArray of 3024000 bytes

await exportStatic(fieldPresets.lunar, {
  width: 240,
  height: 126,
  format: "png",
  out: "lunar.png",
  t: 1.5,
}); // wrote a 71 KB PNG of the frame at 1.5 s

await exportAnimation(fieldPresets["fluid-dawn"], {
  width: 160,
  height: 84,
  format: "gif",
  out: "fluid-dawn.gif",
  fps: 8,
  duration: 2,
  loop: true,
}); // wrote a 119 KB GIF

await exportAnimation(fieldPresets["fluid-dawn"], {
  width: 64,
  height: 36,
  format: "png-seq",
  out: "seq",
  fps: 4,
  duration: 1,
}); // made seq/frame-00000.png to seq/frame-00003.png

renderSheet({ tile: { width: 64, height: 36 }, gap: 6, columns: 5 }); // { data, width: 356, height: 174 }
```

### Animated effects (browser only)

`@dagnam/vis/animate` has WebGL2 and Canvas2D effects (`createDither`, `createPixelBlast`, `createTerminal`, `createGlitch`, `createRibbon`) and `createField`. They need a canvas, so they were not run in this tour. `npm run demo` serves a gallery of them from this repo.

```ts
import { createField, exportCanvas } from "@dagnam/vis/animate";

const handle = createField(canvas, fieldPresets.lunar, {
  loop: { duration: 6 },
});
handle.start(); // draws and animates
handle.renderAt(2); // a deterministic frame at t = 2 s, no clock read
handle.stop(); // pause before exporting
const mp4 = await exportCanvas(handle, { format: "mp4", fps: 30, duration: 6 }); // a Blob
handle.destroy();
```

### React

`@dagnam/vis/react` has `<Gradient>`, `<VisBackground>` and `<FieldPresetPicker>`. `<Gradient>` renders on the server; this is its real output:

```tsx
import { Gradient, VisBackground } from "@dagnam/vis/react";

<Gradient
  spec={{
    kind: "linear",
    angle: 135,
    stops: ["#0f172a", "#2bb3a3"],
    idPrefix: "hero",
  }}
  width={120}
  height={60}
/>;
// <div aria-hidden="true"><svg preserveAspectRatio="xMidYMid slice" style="display:block;width:100%;height:100%"
//   xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60"><defs>
//   <linearGradient id="hero-g" gradientUnits="userSpaceOnUse" x1="15" y1="-15" x2="105" y2="75">
//   <stop offset="0" stop-color="#0f172a"/><stop offset="1" stop-color="#2bb3a3"/></linearGradient></defs>
//   <rect width="120" height="60" fill="url(#hero-g)"/></svg></div>

<VisBackground effect="dither" options={{ colors: ["#2bb3a3"] }} />;
// on the server: <div style="overflow:hidden"></div> (the canvas is made in an effect, in the browser)
```

`<FieldPresetPicker>` is a browsable list of the 19 presets, drawn with the CPU renderer. See the README for its props.

## Determinism

Same options and seed give the same bytes. SHA-256 of two separate runs of each command, all on this machine:

```sh
for i in 1 2; do npx dag-vis og --title "Build AI Systems Visually" --out a$i.svg; done
for i in 1 2; do npx dag-vis og --title "Build AI Systems Visually" --out a$i.png; done
for i in 1 2; do npx dag-vis export lunar --out l$i.png --w 240 --h 126; done
shasum -a 256 a1.svg a2.svg a1.png a2.png l1.png l2.png
```

```text
9f04c1c17429f3aa9b78d60f06ffa61174a075abf659d8069bbd484ff4bc538c  a1.svg
9f04c1c17429f3aa9b78d60f06ffa61174a075abf659d8069bbd484ff4bc538c  a2.svg
4b28c0dd71e662b3322e25f38af8013a17473518b770ffcdc057be76eeddd4b3  a1.png
4b28c0dd71e662b3322e25f38af8013a17473518b770ffcdc057be76eeddd4b3  a2.png
d9332e5cbe7b6c7ff6987d60546e19f352e6d2a75ae392a27a7e06bfc834733f  l1.png
d9332e5cbe7b6c7ff6987d60546e19f352e6d2a75ae392a27a7e06bfc834733f  l2.png
```

In the library the seed is an option. The first 16 hex digits of the SHA-256 of `ogCard({ title: "Hi", seed })`:

```text
seed 5, first run   0d6a55d23de86311
seed 5, second run  0d6a55d23de86311
seed 6              c964f6f5b82a8d19
```

The PNGs are repeatable for a given `@resvg/resvg-js` build (here 2.6.2, one platform), so pin that version if you need byte-identical PNGs across upgrades. SVG and CSS do not depend on it.

## Rebuild these images

```sh
npm ci && npm run build
node scripts/demo-images.mjs   # the library images (covers, lessons, social card, ribbon) and the cover hash check
```

The CLI commands above make the rest. `demo.md` and `docs/demo/` are not part of the npm package (`files` in `package.json` lists only `dist`, `bin` and `NOTICE`), and the images use only the bundled fonts and the invented brand.
