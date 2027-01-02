# Changelog

All notable changes to `@dagnam/vis` are documented here. The format is based
on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
follows [Semantic Versioning](https://semver.org/). A release is the tag
`vis/vX.Y.Z` on `main`; `package.json` is the single source of the version.

## [Unreleased]

## [0.7.0] - 2027-01-02

### Added

- Captions for films, in `@dagnam/vis/film`: `captionCards(words, { room, measure, lines, words, stays })` cuts words with their times into cards to be read while they are heard, `webVtt` writes them as a file, and `captionAt` finds the card of a second, to draw it into the picture of an upright film. `PORTRAIT` is such a picture, 1080 x 1920, with the part that the apps leave free.
- A film's camera can stand anywhere: `camera({ turn, lean, scale, from, to })`, in degrees round the upright axis and down from above, beside the one way of `tilt`. `depth` says what is further away, to draw it first. `glide(t, points)` moves through its points without stopping at each, for a camera that keeps going.

### Changed

- `checkFilm` no longer keeps the pictures of a film while it looks at them, so a film of ten minutes needs megabytes, not gigabytes.

### Fixed

- The sound of a film is encoded without AAC's temporal noise shaping: ffmpeg could put a spike before a sharp sound with it, up to 6 dB over the loudest place of the film.

## [0.6.0] - 2027-01-02

### Added

- Component art: `@dagnam/vis/component-art`, a new entry. `componentArt({ id, settings, inputs })` draws any of 54 neural network components from its settings and what comes into it, gives its output shape and the numbers for the next one, and moves; with a `graph` it draws a block from its own nodes. `isComponentId` says whether an id can be drawn; any other throws. `componentArtSvg` writes it as SVG, `CATEGORIES` has the category colours.
- React: `<ComponentArt>`, still until `playing` and under reduced motion.

## [0.5.0] - 2027-01-01

### Added

- Films: `@dagnam/vis/film`, a new entry. A `Film` is its picture at every second; `EASE`, `progress`, `during`, `keyframes` and `camera` move it, and `checkFilm` names a seam, a picture that depends on the order of the frames and a broken number.
- Node: `renderFilm(film, { out, codec, sound })` writes an mp4 (H.264, or AV1 with 10 bits a colour) without a browser, on all processors.
- Sound for films: `effects`, `automate`, `together`, `master`, `room`, `loudness` (ITU-R BS.1770), `momentOf`, `offsetOf` and `checkSound` in `@dagnam/vis/film`; `decodeSound` and `encodeWav` in `@dagnam/vis/node`. No sound comes with the package.

### Fixed

- MP4 and WebM files say their colours in full. With a current ffmpeg the files were tagged with the BT.709 matrix only, and their primaries and transfer curve as unknown; the conversion also rounds once now, so a colour comes back within 1 or 2 of 255.

## [0.4.0] - 2026-12-27

The package draws any brand. Dagnam's is now a preset you ask for.

### Breaking changes, and how to get the old look

- **The default brand is neutral.** `shareCard`, `ogCard`, covers, splashes, `brandBackground`, `logoSvg`, `appIconSvg`, `favicons` and `appIcon` draw no Dagnam name, address, logo or red unless asked. Old look: pass `brand: { preset: "dagnam" }` (or `--brand` with a file holding it).
- **Moonhouse is no longer in the package**, neither the font nor its metrics table. The Dagnam preset is set in the bundled Unbounded until you name your own copy: `{ "preset": "dagnam", "fonts": { "display": "moonhouse.ttf" } }` with `loadBrand`, or `defineBrand({ preset: "dagnam" }, { display: { ...readFont(bytes), file } })`. With it, the pictures match what 0.3.0 and the unreleased work before this drew. In a browser, without the font's bytes, share and social cards cannot be laid out as before.
- `renderPng` no longer bundles Moonhouse: pass `fontFiles: brand.fontFiles`.
- `logoSvg()` draws the neutral ring in the neutral blue.
- What is Dagnam's says so: `BRAND` is now `DAGNAM_TOKENS`, `LOGO` is `DAGNAM_LOGO`, `LOGO_ICON_WEIGHT` is `DAGNAM_LOGO_ICON_WEIGHT` (values unchanged), `@dagnam/vis/tokens.json` is `@dagnam/vis/dagnam-tokens.json`, `freeformPalette("brand")` is `freeformPalette("dagnam")` and the field preset `brand` is `dagnam` (`flowPresets.dagnam`). The theme's `font-display` is `var(--font-sans)`: name your own display face over it.
- Default colours of `pattern` and of the first stop of `ribbon` and `createRibbon` are `#3b63d8`, were `#ef4444`: pass the old colour. The `stripes` pattern's default colours are the neutral four: pass `DAGNAM_TOKENS.stripes` for the old ones.
- `favicons` names the app after the brand ("App" without a name), was "Dagnam.AI".
- `splashHtml` preloads no font by default, whatever the preset: pass `fontUrl` (`--font`), for Dagnam `/fonts/moonhouse.ttf` with the file given as `fonts.display`.
- The CLI's help is titled "Brand visuals".
- Unchanged: with the Dagnam preset, every cover look, `coverSpec`, `coverParams` and `coverField` give the bytes of 0.3.0; none depends on a font. Without the preset their hues and palettes follow the neutral blue.

### Fixed

- `splashHtml` works under a Content-Security-Policy: no `style` attributes, a `nonce` option, and a blocked block shows nothing instead of black shapes in the page.
- A faded splash lets clicks through; the splash follows a dark system when `<html>` says neither `light` nor `dark`, as its launch images do; it styles `<html>` only while it is in the page; an app's `animation: none !important` no longer disables the 12 s failsafe; `fontUrl` refuses a protocol-relative address; a splash sheet leaves names containing `s-w3` alone.
- A set over 100 pictures is refused before any of them is drawn.
- A long name is set smaller instead of running into the address on the social card, or into the label on a share card.
- `renderPng`, and every file made through it, refuses text no loaded font can draw (Japanese or Arabic with the bundled fonts) with a `VisError`, instead of writing empty boxes or blank icons.
- Names keep the joiners and emoji tags they are spelled with (Persian, joined emoji) and refuse lone surrogates and noncharacters, which broke PNG rendering.
- Words read at 4.5:1 or more with a brand's own colours. `defineBrand` refuses a `background.dark` white text cannot be read on (and a `light` one for black), and a `foreground` or `accent` pair under 4.5:1; the preset's ink and accent move to read on a background you give. The `poster` ink falls back to black or white, the grey subtitle to the ink, and `fade` fades into a darker (or lighter) shade of a middling background, chooses its inks against that shade with the picture showing through (white or black where the brand's would not read) and adjusts the suffix colour to suit. With the Dagnam preset the only change is the `poster` ink on the few cover colours where it was at 4.36:1.

### Added

- `Brand`: `defineBrand`, `DAGNAM_BRAND`, `NEUTRAL_BRAND`, `readFont` and, in Node, `loadBrand`; a `brand` option on every generator that draws an identity (`coverSpec`, `coverLayers`, `coverLook` and `coverField` take `(input, { brand })`), and `--brand brand.json` on the CLI. A `Brand` is opaque: it cannot be spread, cloned or edited.

- Scenes: `shareCard({ title, subtitle?, kind?, layout?, theme?, cover? })`, the `og:image` of any public page, in three layouts (`SHARE_LAYOUTS`: `fade`, `node`, `poster`). `SHARE_KINDS` holds eleven kinds of page as data (a label and the cover choices it pins); a kind of your own is an object in place of a name. Types `ShareCardOptions`, `ShareCover`, `ShareLayout`, `ShareKind` and `ShareKindName`.
- Scenes: four cover looks in a new group, `network`: `graph`, `tensor`, `layers` and `attention`. They are drawn only when pinned: a cover with no `look` is picked from the same fourteen as in 0.3.0, so every existing cover keeps its bytes.
- CLI: `dag-vis set --spec set.json --out DIR` draws a whole set of share cards and covers from one JSON file, and a contact sheet of them. `demo/brand-set.json` is an example.
- Splash screens: `splashHtml` and `splashSvg` (`SPLASH_NAMES`: `signal`, `layers`, `graph`, `bands`, `activations`, `attention`) draw the boot screen of a web app, light and dark, as one block of inline HTML and CSS with no script, and the same picture as an SVG. `palette` recolours them with any of the `COVER_PALETTES`. `activations` is made of cells in the four signal colours only. `attention` spells the name and refuses a brand without one (two characters or more), rather than drawing blank tokens.
- Node: `splashFiles` writes a splash with its iPhone and iPad launch images and their `<link>` tags; `launchImages`, `launchLinks`, `LAUNCH_SCREENS` and `splashSheetSvg` are its parts.
- CLI: `dag-vis splash` and `dag-vis splash-sheet`.

## [0.3.0] - 2026-12-24

### Added

- Brand: the theme as data. `npm run build` writes `dist/tokens.json` (both themes, radius, fonts, shadows and layers), exported as `@dagnam/vis/tokens.json`.
- Scenes: fourteen vector cover looks: `mesh`, `sun`, `reeded`, `orb`, `blobs`, `paper`, `ribbons`, `pills`, `capsules`, `petals`, `fan`, `bars`, `rings` and `tubes`. They are plain SVG with no filters, under 40 KB each, and draw alike in browsers and resvg. `COVER_LOOK_INFO` lists every look with its label and group (`soft`, `flow`, `shapes`, `3d`, `classic`). Each has a rendering made for a dark page (dark ground, lit edges, deeper colour) beside its light one. A look's drawing data is `CoverLook.art` (`null` for the five classic looks).
- Scenes: `palette` on every cover input, one of the thirteen `COVER_PALETTES` (`{ name, label, colors }`). It recolours the classic looks and `coverSpec` too.
- Scenes: `variation` (0..1, default 0.35) on every cover input: how far the items of a family differ in composition and colour. The items of a family always share a look and a palette; 0 gives almost one picture, the default moves, turns and sizes the drawing enough to tell siblings apart. An ordered item moves by its `index` and by its own `item` key, so two items at one index differ.
- Scenes: `coverSvg` takes a `CoverLook` in place of its input: `const look = coverLook(input); coverSvg(look, { size })` gives the same bytes and builds the look once. A card's `contrast` is measured when first read, so a card paints its art once.
- Scenes: `parseCoverInput`, `parseCoverChoices` and `CoverChoices` take `palette` and `variation`. The types `CoverLookInfo`, `CoverLookGroup`, `CoverPaletteInfo` and `CoverArt` are exported.
- Brand: `appIconSvg` options `preset`, `shape` (`squircle` default, `rounded`, `circle`, `square`), `cornerRadius` (0..0.5 of the plate side, `rounded` only, default 0.22; any other shape throws), `margin` (0..0.4 of the canvas, default 100/1024), `markScale` (0.2..0.9 of the plate side, default 480/824), `flat` (no sheen, no hairline) and `opaque` (declares no transparent pixel: needs `shape: "square"`, `margin: 0` and an opaque background when set explicitly; a preset's own `opaque` just stops applying when its shape or margin is overridden, so `{ preset: "store", shape: "circle" }` is a plain circle). `APP_ICON_PRESETS` is the one table of presets (deep-frozen, with `APP_ICON_SHAPES`): `macos` (today's icon and still the default, byte-identical), `store` (full-bleed opaque flat square for Google and GitHub logos and app-store uploads), `maskable` (the same with the mark inside the 80% PWA safe zone) and `round` (a flat circle for avatars). Explicit options override the preset. Also exported: `APP_ICON_SHAPES` and the `AppIconPreset`, `AppIconShape`, `AppIconLook` and `AppIconLookOptions` types.
- Node: `appIcon` takes the same options plus `sizes` (PNG sides, integers 16..1024, written ascending; default the seven it always wrote). `sizes` takes at most 16 entries. `app-icon.icns` is written only for the `macos` look (the default preset) and only when the sizes include all seven default ones. `appIcon` rejects a `size` option (the master is always 1024 units). `appIconFiles({ sizes?, preset? })` lists the files for given sizes and preset; `APP_ICON_FILES` stays the default list.
- CLI: `dag-vis app-icon` takes `--preset`, `--shape`, `--corner-radius`, `--margin`, `--mark-scale`, `--flat`, `--opaque` and `--sizes 120,512`.

### Changed

- Scenes: a cover with no pinned `look` now gets one of the vector looks, and one with no pinned `palette` a palette from its family, so automatic covers (`coverLook`, `coverSvg`, `coverField`, and the colours of `coverSpec` and `coverLayers`) look different from 0.2.0. Pin `look` to a classic one, or `palette: "ember"` for `coverSpec`, to keep the old picture: those are byte-identical.
- Scenes: `hue` runs over -180..180 degrees (was -15..15). A value inside the old range gives a classic look the same picture as before; one that used to be clamped now turns further.
- Scenes: on `ogCard`, a vector look stops above the footer bar, which stands on the look's page colour so the red ".AI" reads over any art. Cards with a classic look or a gradient `cover` are unchanged.
- Scenes: `COVER_LOOKS` lists the vector looks first and the classic five last.
- Brand: the `store` app-icon preset draws the mark at 0.78 of the tile (was 0.6): the mark spans about 76% of the width, in line with the apple-touch and PWA icons (75% to 80%), and still sits inside a circular crop.

## [0.2.0] - 2026-11-02

### Added

- Scenes: five cover looks, `ember`, `aurora`, `contour`, `silk` and `halftone` (`COVER_LOOKS`), each a deep red on near black or white with a masked texture and grain. `coverLook(input)` returns the look (`spec`, `palette`, `texture`, `scrim`, `contrast`), `coverSvg(input, { size?, idPrefix? })` the standalone SVG, `coverContrast(look, zone?, size?)` its minimum text contrast, and `coverField(input)` an animated `FlowFieldSpec` twin. The look is picked from the `family` (so a course shares one) unless `look` is given. `CoverLook`, `CoverLookInput`, `CoverLookName`, `CoverPalette`, `CoverScrim`, `CoverTexture` and `CoverSvgOptions` and `CoverZone` (the title zone `coverContrast` takes) are exported. Covers sit between 32 and 54 degrees of hue, about 7 to 29 degrees warmer than brand red (25.3), deliberately: closer to it, light covers turn crimson or raspberry. A post takes its hue from the family's drift and its own nudge (the editor's `hue` moves a standalone post at every step; a tag post whose own nudge is cool is held at the 32 degree floor over the coolest editor steps, so neighbouring steps can give it one colour); the lessons of an ordered family spread over 18 degrees of that band in index order, the span sliding 4 degrees with the family's drift, and lesson `index` walks its glow round the family's region by golden angles (neighbours at least 20 points apart; no two of up to about 25 lessons alike), so siblings differ in colour and light placement. Do not pass `region` per lesson: pass the chapter's `family`, the lesson's `index` and the chapter's `count`. Light looks are nested red glows with a ruby core on white (no white core, no teal, no reed shading outside the glow). The scrim is solved to 4.7:1 (WCAG's 4.5 plus a margin for the grain).
- Scenes: `parseCoverInput` and `parseCoverChoices` accept `look` (a look name, or `null`); `CoverChoices` gains `look`. The unknown-key message lists it.
- Gradients: `grainBlend` (`"overlay"` default, `"multiply"`, `"soft-light"`) on every gradient spec, for grain that shows on white.
- Scenes: `ogCard` accepts a dark `coverLook(...)` as `cover`. It draws the look with a scrim fitted to the title block and ignores the card's `seed` (the look has its own); a light look or a card-variant look throws, and a look's texture and scrim numbers are validated (`texture.opacity must be a number in 0..1`). A gradient-spec `cover` is byte-identical to before; only the error text for a bad `cover` now reads "a gradient spec object or a cover look object".

### Fixed

- Scenes: `coverContrast` and `ogCard` with a cover look whose texture mask has a null or missing `at`, `radius` or the mask itself now throw a `VisError` naming the field (`texture.mask.at must be an array of 2 numbers`), not a `TypeError`.

### Changed

- Repository: the eslint layer rules let `scene` import `field` (types, for `coverField`).

## [0.1.3] - 2026-10-25

### Changed

- Scenes: the light `ogCard`'s footer bullets are drawn at full red instead of inside the footer's 60% opacity (3.3:1 on white, now 6.0:1: the footer text is dimmed with `fill-opacity` and each bullet restores its own), and its right-edge glow is a small, bright bloom (`glow` 0.5 at `glowRadius` 0.09, was 0.35 at 0.22) instead of a soft smudge; the pale-pink area drops from 7.9% to 6.2% of the card. The dark card is byte-identical; the SVG of the light `ogCard` differs from 0.1.2.
- Fonts: the notices for Moonhouse no longer say its redistribution permission is unconfirmed; they record the package owner's confirmation of 2026-10-25 (the grant itself is not kept in the repository). The font file is unchanged.

## [0.1.2] - 2026-10-25

### Added

- Repository: `motion/` (a Remotion motion-graphics project with its own dependencies, gated by `check:motion`) is repository tooling and is not part of the published package.
- Node: `renderPng` and `FONT_FILES` now also bundle Unbounded Medium (500) and Bold (700), static instances of the variable font (SIL OFL 1.1), so SVG text with `font-family="Unbounded"` is drawn in the matching face instead of the 400 one: weight 500 in Medium, 600 and above (and `bold`) in Bold, 400 and below in Regular. `scripts/gen-font-metrics.mjs` also generates their advance tables (`src/brand/unbounded-500-metrics.ts`, `unbounded-700-metrics.ts`, not exported); `src/node/fonts/UNBOUNDED-SOURCE.txt` records the upstream commit and the instancing recipe. The fonts add about 58 kB packed (99 kB unpacked) to the package; the whole release adds about 64 kB packed and 121 kB unpacked.
- Scenes: `parseCoverInput(value)` and `parseCoverChoices(value)` and the `CoverChoices` type: strict, DOM-free parsers for cover input from outside the program. Unlike `coverSpec`, which clamps, they throw a `VisError` naming the field (`cover.hue: expected a number in -15..15, got 20`) for an unknown key, a wrong type, a non-plain object, `NaN`/`Infinity`, an out-of-range `hue`, `region` or `intensity`, or a string over 200 characters, and return a new object with only the keys given. `count` is at most 10000 and `index` below `count` (default 1). `coverSpec(parseCoverInput(x))` equals `coverSpec(x)` and never throws.
- Fields: `parseFieldPreset(value)` returns a `FieldPresetName` or throws a `VisError` listing the known names (case matters; `"constructor"` is rejected), and `fieldPresetNames` lists them in `fieldPresets` order.
- Fields: `fieldPresetCatalog`, a deep-frozen list of `{ name, label, kind }` for every preset in `fieldPresetNames` order (`label` is the name with hyphens as spaces and a capital first letter, `"Violet dusk"`; `kind` is read from the spec, `"flow" | "fluid" | "fluted"`), and the `FieldPresetInfo` type: what a browsable list of presets needs.
- React: `<FieldPresetPicker>` (`@dagnam/vis/react`), a controlled `radiogroup` of every field preset, each name under a thumbnail (`value`, `onChange`, `thumbSize` default 160x90, `t`, `className`, `style`, `aria-label`). Arrow keys, Home and End move focus and selection with wrap-around; one tab stop. The thumbnails are CPU `renderField` frames (no WebGL context), drawn one per task after mount, cancelled on unmount and on a `thumbSize` or `t` change, and cached (newest 128) by name, size and `t`. A bad `thumbSize`, `t` or `value` throws a `VisError` while rendering; Alt, Ctrl and Cmd shortcuts are left to the browser.
- Brand: `BRAND.mark`, the one named colour of every icon surface (the dark theme's primary, `BRAND.accent.dark`), and `LOGO_ICON_WEIGHT` (48): `logoSvg({ weight })` adds a same-colour round-joined stroke (the fitted box grows by it, so `padding` still bounds the ink). The plain `LOGO` and the default `logoSvg()` are unchanged.
- Brand: `appIconSvg()`, the desktop app icon master: an 824 px superellipse plate (`#0a0a0a`) on a transparent 1024 canvas (Apple's icon grid) carrying the heavy deep-red mark.
- Node: `appIcon({ outDir, background?, color? })` and `APP_ICON_FILES` write `app-icon.svg`, `app-icon-{16,32,64,128,256,512,1024}.png` and `app-icon.icns`; `icnsFromPngs(pngs)` builds the ICNS container with no dependency (PNG chunks `icp4 icp5 ic07 ic08 ic09 ic10 ic11 ic12 ic13 ic14`, the codes macOS's `iconutil` writes for ic07 to ic14 and reads for icp4 and icp5; it writes ARGB for 16 and 32 px). CLI: `dag-vis app-icon --out DIR [--background C --color C]`.
- Scenes: `brandBackground` option `edge` (0..1, default 1): the motif's own outline as a crisp stroke with a faint two-step glow.

### Changed

- Favicons: every icon (favicon.ico/svg, apple-touch, PWA 192/512/maskable) now draws the mark in `BRAND.mark` (deep red `#ca0303`) instead of the bright `BRAND.red`, at `LOGO_ICON_WEIGHT`, so the strands stay legible from 16 px. `favicons` default `color` is `BRAND.mark`.
- Favicons: `site.webmanifest` now carries `id`, `start_url` and `scope` `"/"`, and its icon `src` values are root-absolute (`/icon-192.png`, not `icon-192.png`); serve the set from the site root.
- Scenes: the brand card and `brandBackground` return to deep reds and clean edges. Defaults: accent `[BRAND.accent.dark]` (was the bright `#ef4444`, which washed pink), `band` 0.12 (was 0.35), `hairlines` 3 (was 4), `hairlineWidth` 1.8 (was 1.5), `glow` 0.85 (was 0.55) pooled at `glowAt` [0.98, 0.52] (was the focus) and eased to zero at its radius, hairline fade mid-stop 0.45 (was 0.3). The SVG of `brandBackground` and `ogCard` differs from 0.1.1.
- Scenes: the light `ogCard` is crisp instead of a pink wash: `band` 0.04 (was 0.18), `glow` 0.35 (was 0.25) tightened to `glowRadius` 0.22 (was 0.6), `hairlineWidth` 2.4 (was 1.5) and no vignette (was 0.12, which greyed the page), so the pale-pink area drops from about 20% of the card to about 8%. The logo, eyebrow, accent rule, `.AI` and footer bullets use the deep `BRAND.mark` red (6.0:1 on white; the bright `#ef4444` was 3.8:1). The dark card is unchanged; the SVG of the light `ogCard` differs from 0.1.1.
- Scenes: `ogCard` (without `cover`) is set entirely in the site's fonts: title, subtitle, eyebrow and footer in Unbounded 400, the wordmark in Moonhouse (`DAGNAM` + red `.AI`), lines wrapped by those fonts' advances and balanced so a short last line borrows words from the one above; a `•` in the footer is drawn in the brand red. Layout numbers changed (title 0.09 of the card, subtitle 0.04). Previously Inter bold/regular.

### Fixed

- React: `<VisBackground>` now loses the WebGL context of the canvas it removes (on unmount, on a switch of `effect` or a changed field spec, and when creation fails after the context was made). Each mount has its own canvas that is never reused, but the removed canvas kept its context until garbage collection, so a page that mounted and unmounted many backgrounds hit the browser's cap on live contexts (16 in Chrome) and got "Too many active WebGL contexts" with the oldest context force-lost. Canvas2D effects (`glitch`, `ribbon`) are untouched.

## [0.1.1] - 2026-10-24

### Changed

- Fields: reworked rainbow-band, sunset-ring, lilac-wave and cobalt; the other 15 presets are byte for byte unchanged. `rainbow-band` is now a broad, smooth spectral band flowing diagonally, red through amber, green, cyan and blue to violet at even OKLab chroma (no grey mid-tones). `sunset-ring` is now a luminous ember-orange ring with a dark plum core, fading through magenta and violet to an indigo edge. `lilac-wave` keeps its lilac but gains depth: dark plum troughs and mid-lilac crests in flowing diagonal waves. `cobalt` is now folded silk: a deep ultramarine base with navy creases and a sky-blue sheen. These four are tuned for use behind text: in a test, at most about 10% of the central area of any frame in the loop is lighter than 3 to 1 against white. A dark scrim or overlay is still recommended behind body copy. Frames drawn from these four names differ from 0.1.0; the CPU/GPU parity tolerance is unchanged.

## [0.1.0] - 2026-10-24

### Added

- Core: `createRng` (mulberry32), `fmt`, the colour helpers `parseColor`/`toHex`/`toCss`/`mix`/`ramp`/`withAlpha`/`toVec3`, `VisError`.
- Brand: `BRAND` tokens, `PALETTES`/`palette`, `LOGO` path, `logoSvg`.
- Gradients: linear, radial, conic (with `repeat`/`reverse`/per-stop opacity), mesh, aurora, banded, layers (blend modes), freeform (+ palettes, seeded scatter), fluted glass, grain and image overlays, `animatedGradientCss`, `BLENDS`.
- Patterns: dots, grid, lines, stripes, dagMesh, contours, noise.
- Scenes: `brandBackground` (the og-default look) and `brandBackgroundLayers`, `ogCard`, `ribbon` (+ pure `ribbonCurves`), `measureText`/`wrapText`/`FONT_FAMILY`.
- Node: `renderPng` (resvg, bundled Inter), `icoFromPngs`, `favicons` (the icon `src` values in `site.webmanifest` are relative to the manifest, so they resolve at the site root and under any sub-path), the `dag-vis` CLI (`--out` of `og`, `background`, `gradient` and `pattern` must end in `.svg` or `.png`, any case; any other value exits 1 with one line naming it and writes nothing).
- `renderPng` href guard: `<image>` and `<feImage>` accept raster `data:` URIs only (`data:image/png`, `jpeg`, `jpg`, `gif`, `webp`, with a comma), so a `gradient` overlay image must be one to render to PNG. The guard cuts the markup in one linear pass (comments, CDATA and processing instructions are skipped as units but still searched for tag-like text) and refuses markup it cannot classify. An independent differential fuzz (about 139,000 documents against bare resvg-js) found, and this release fixes: a quote opened in a comment, CDATA section or processing instruction hiding a following `<image href>` from the guard; an SVG inside a `data:` URL whose nested `<feImage>` read a file; `<feImage href="data:,">` (any comma-bearing non-image data URL) aborting the process; and a quadratic scan (80 KB of `<a xxxx` took 3 s). A small seeded differential test now runs in the suite. This is defence in depth, not a sandbox.
- Tooling: CI (lint, format, types, tests at 100% coverage, and a packed-tarball smoke test that installs the package in an empty directory, checks both entries and the types, and runs the CLI) and a tag-triggered npm release with provenance, published from the protected `npm` GitHub Environment (limited to `vis/v*` tags).
- Gradients: the `glows` kind (`GlowsSpec`, `GlowPoint`): elliptical glows sized and placed in percent of the box, fading to transparent at 70%, over a base colour; later glows paint over earlier ones, at most 64; CSS and SVG agree (a radius is at least half a pixel in both; in the CSS that is exact only when the box it is applied to has the spec's `size`, because the clamp is computed in px).
- Covers: `coverSpec` and `coverLayers` (plus the `CoverInput`, `CoverLayers` and `CoverGlow` types): deterministic generated covers, one look per family, nudged per item.
- Scenes: the social card. `ogCard({ title, excerpt?, cover })` (new `cover` and `excerpt` options) draws the 1200×630 per-post `og:image`: the `cover` gradient spec as background, the title uppercase in Moonhouse (92 px stepping down to 52 to fit three lines, then `...`), the excerpt in Unbounded (30 px, two lines) and a Dagnam.AI bar. `subtitle`, `eyebrow`, `footer`, `background`, a light theme and any other size throw a `VisError` with `cover`; `excerpt` without `cover` throws; the brand card is unchanged.
- Node: `renderPng` and `FONT_FILES` now bundle Unbounded (static wght 400, SIL OFL 1.1) and Moonhouse (NimaVisual; bundled unmodified at the package owner's instruction, its terms require written permission for redistribution: confirm or replace it before relying on it). New `NOTICE` lists the bundled fonts; `scripts/gen-font-metrics.mjs` generates their advance tables.
- Animate: framework-free WebGL2 / Canvas2D effects, exported from the `@dagnam/vis/animate` entry (not the root: their types name `HTMLCanvasElement`, and the root stays DOM-free so a Node-only project type-checks without the DOM lib): `createDither`, `createPixelBlast`, `createTerminal` and `createGlitch` (ports of the landing-page card backgrounds) and `createRibbon` (the animated `scene.ribbon`). Each returns an `EffectHandle`: `start`, `stop`, `update(patch)`, `renderAt(t)` and `destroy()`, plus the read-only `canvas`, `running` and `duration` (the loop duration). The package also exports `COMMON_DEFAULTS`, a `*_DEFAULTS` per effect, `loopTime(t, loop)` (the wrap applied to `t`: modulo `loop.duration`, unchanged without a loop) and the option types. Importing the entry creates no context and touches no DOM global. `renderAt(t)` is deterministic and rejects a non-finite `t`, `loop: { duration }` makes the motion periodic (exact for the ribbon and the glitch, which are seamless across the wrap), `prefers-reduced-motion` renders one static frame, and an invalid option throws a `VisError` naming it.
- React: the `@dagnam/vis/react` entry (now built; `react` >= 18 is an optional peer) with `<VisBackground effect options onError>`, which owns one canvas per mount, applies option changes with `update()` and contains failures (invalid options, no WebGL2) instead of unmounting the page, and `<Gradient spec>`, an inline SVG gradient with its own `<defs>` ids and a `fit` of `slice`, `meet` or `none`. The server renders an empty wrapper.
- Dependencies: the package has one exact-pinned regular dependency, used only by animation export code, which the root entry never loads: `gifenc` 1.0.3 (GIF encoding). The video containers `mp4-muxer` 5.2.2 and `webm-muxer` 5.1.4 are bundled into `dist/export/vendor/` at build time (`scripts/vendor-muxers.mjs`) instead of being dependencies, so their `@types/dom-webcodecs` and `@types/wicg-file-system-access` dependencies never reach a consumer's `node_modules/@types` (they would otherwise break a DOM-free TypeScript consumer with no `types` field). Both muxers are deprecated upstream in favour of Mediabunny but frozen, and replacing them is an internal change. The root entry still loads no third-party code. All three are MIT licensed and listed in `NOTICE`. The CI package job checks this by walking the built import graphs, by type-checking a DOM-free consumer that has no `types` field, and by encoding one GIF from the packed tarball in plain Node.
- Fields: `flow`, `fluid` and `fluted` grainy colour fields from one definition of the maths, drawn on the CPU by `renderField` (root entry, DOM-free, with `fieldPresets`, `flowPresets`, `FieldPresetName` (the keys of `fieldPresets`), `FLOW_PRESET_NAMES`, `FLOW_SHAPES`, `randomFlow` and the `*FieldSpec`, `FieldFrame` and `RenderFieldOptions` types) and on the GPU by `createField` (`@dagnam/vis/animate`). 19 frozen presets (17 flow, `fluid-dawn`, `fluted-ember`); `loop` makes the CPU frame at `t` and `t + loop` byte-identical. The CPU is the reference: a Playwright test in headless Chromium on SwiftShader keeps 64 points per preset within 2/255 of the GPU (the broader replay measured at most 1/255; extreme warp settings can reach about 4/255). Not verified on a real GPU, Safari or Firefox.
- Exports: `exportCanvas` (`@dagnam/vis/animate`: png, jpeg and webp where the browser supports them, gif, png-seq as a zip, WebCodecs mp4 and webm); `exportStatic`, `exportAnimation`, `renderSheet`, `encodePng`, `ffmpegPath` and the supported-format lists `STATIC_FORMATS` and `ANIMATION_FORMATS` (`@dagnam/vis/node`: png, svg, gif and png-seq built in; jpeg, webp, avif, apng, mp4 and webm through ffmpeg, which is not bundled and is found on `PATH` or in `DAG_VIS_FFMPEG`). fps is at most 60, duration at most 60 s, mp4 and webm need even sizes, alpha is rejected for mp4, gif and jpeg, a GIF over 800 px wide warns and a GIF over 50 fps plays at 50, and `png-seq` refuses a folder that already holds frames. The CLI is stricter than the library on `--alpha`: it accepts it only for webm and apng, while `exportAnimation` and `exportCanvas` also take `alpha: true` for png-seq (png-seq always keeps transparency, so it changes nothing) and refuse it for mp4, gif and, in the browser, jpeg.
- CLI: `dag-vis export <preset|spec.json>` (format from the extension or `--format`; `--size og|square|story|wallpaper|4k|header` or `--w` and `--h`; `--fps`, `--duration`, `--loop`, `--quality`, `--t`, `--alpha`, `--poster`; an option that does not apply to the format is an error), `dag-vis presets` and `dag-vis sheet`. The CLI parser now takes boolean flags and positional arguments; the older commands still reject both.
- Node: `renderRgba(svg, options?)` (and the `RgbaImage` type): `renderPng`'s render as raw RGBA bytes, row 0 on top, straight alpha, with the same checks, limits and fonts.
- Scenes: `ribbon(opts, phase?)` takes a phase in radians (any finite number, default 0) that moves the ribbon exactly as `ribbonCurves` does, with period 2*pi; a ribbon spec exported with `exportStatic` or `exportAnimation` also takes `drift` (radians per second without a loop; a loop advances one turn per period).
- React: `<VisBackground effect="field" options={{ spec }}>` draws any field live (`createField`). `options.spec` is a required `FieldSpec`; the field's `seed` and `colors` live in it, so the shared `seed` and `colors` options do not exist for this effect. A spec that changes by value recreates the effect (new canvas, one frame of flash possible), an equal spec in a fresh object does nothing, and other option changes still use `update()`.
- Demo: the Flow page (`/flow.html`) with every field preset live and export buttons.
- Tooling: `npm run demo`, a gallery of the five effects (`?effect=`, `?t=`, `?seed=`, `?w=`, `?h=`; an invalid parameter shows an error); `npm run test:e2e`, Playwright tests in headless Chromium (the gallery, the Flow page and the CPU/GPU field parity) that also run in CI; and `npm run fidelity`, which captures each effect beside the landing-page card it was ported from and writes a pixel-difference report. None of the three is published.

### Notes

- The root entry exports an explicit list of 33 names (pinned by `tests/index.test.ts`). The SVG builder, validators, stop pipeline, geometry helpers (`fitAspect`, `focalScale`, `focalTransform`), text caps and Inter metrics are internal; names can be added after 0.1.0 but never removed.
- First release.
- `@resvg/resvg-js` is an optional peer dependency, needed only for PNG output (`@dagnam/vis/node`, the CLI).
- Contributing needs Node 22.12 or newer; the package itself needs Node 22 or newer (Node 20 is end-of-life, and CI only tests 22).
- Releases support plain `vis/vX.Y.Z` tags only: a prerelease suffix would publish to the `latest` dist-tag, so the release workflow rejects any other tag format. It also refuses (as a guard against accidental tags, not an attacker) a tagged commit that is not on `main`; a tag ruleset on `vis/v*` and the protected `npm` Environment (the publish job runs in it) provide the actual protection, and npm's trusted publisher must name workflow `release.yml` and environment `npm`, see the README.
- `mesh` and `freeform` throw a `VisError` naming the entry for a sparse point list (a hole) instead of skipping it silently, so lists passed to them must be dense.
