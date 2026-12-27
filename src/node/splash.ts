import { resolve } from "node:path";

import { resolveBrand } from "../brand/define-brand.js";
import type { BrandSpec } from "../brand/define-brand.js";
import type { Brand } from "../brand/presets.js";
import { VisError } from "../core/errors.js";
import { fmt } from "../core/format.js";
import { el, svgDoc } from "../core/svg.js";
import { assertOptions, describeValue } from "../core/validate.js";
import { attentionTokens } from "../scene/splash-art.js";
import { SPLASH_NAMES, splashHtml, splashSvg } from "../scene/splash.js";
import type {
  SplashHtmlOptions,
  SplashOptions,
  SplashTheme,
} from "../scene/splash.js";
import { defined } from "./cli-args.js";
import { writeOut } from "./cli-support.js";
import { renderPng } from "./render-png.js";

/** One screen an installed web app can launch on: points in portrait, pixels per point. */
export interface LaunchScreen {
  width: number;
  height: number;
  scale: 2 | 3;
  /** Also launched on its side: iPads and the unfolded iPhone Duo. */
  landscape: boolean;
  /** The devices with this screen. */
  devices: string;
}

const phone = (
  width: number,
  height: number,
  scale: 2 | 3,
  devices: string,
): LaunchScreen => ({ width, height, scale, landscape: false, devices });
const wide = (
  width: number,
  height: number,
  scale: 2 | 3,
  devices: string,
): LaunchScreen => ({ width, height, scale, landscape: true, devices });

/**
 * Every iPhone and iPad screen that can run a current iOS, read from the
 * simulator device profiles of Xcode 27.3 (December 2026):
 * `/Library/Developer/CoreSimulator/Profiles/DeviceTypes/<device>.simdevicetype/Contents/Resources/capabilities.plist`,
 * keeping the devices whose `profile.plist` names no `maxRuntimeVersion`. A new
 * device means one more line here: iOS shows a launch image only on an exact match.
 */
export const LAUNCH_SCREENS: readonly LaunchScreen[] = [
  phone(375, 667, 2, "iPhone SE (2nd and 3rd generation)"),
  phone(414, 896, 2, "iPhone 11"),
  phone(360, 780, 3, "iPhone 12 and 13 mini"),
  phone(375, 812, 3, "iPhone 11 Pro"),
  phone(390, 844, 3, "iPhone 12, 12 Pro, 13, 13 Pro, 14, 16e, 17e"),
  phone(393, 852, 3, "iPhone 14 Pro, 15, 15 Pro, 16"),
  phone(402, 874, 3, "iPhone 16 Pro, 17, 17 Pro, 18 Pro"),
  phone(414, 896, 3, "iPhone 11 Pro Max"),
  phone(420, 912, 3, "iPhone Air"),
  phone(428, 926, 3, "iPhone 12 and 13 Pro Max, 14 Plus"),
  phone(430, 932, 3, "iPhone 14 and 15 Pro Max, 15 and 16 Plus"),
  phone(440, 956, 3, "iPhone 16, 17 and 18 Pro Max"),
  phone(466, 678, 3, "iPhone Duo, folded"),
  wide(669, 951, 3, "iPhone Duo, open"),
  wide(744, 1133, 2, "iPad mini (6th generation, A17 Pro)"),
  wide(756, 1158, 2, "iPad mini (A20 Pro)"),
  wide(810, 1080, 2, "iPad (9th generation)"),
  wide(820, 1180, 2, "iPad (10th generation, A16), iPad Air 11-inch"),
  wide(834, 1194, 2, "iPad Pro 11-inch (2nd to 4th generation)"),
  wide(834, 1210, 2, "iPad Pro 11-inch (M4, M5)"),
  wide(1024, 1366, 2, "iPad Air 13-inch, iPad Pro 12.9-inch"),
  wide(1032, 1376, 2, "iPad Pro 13-inch (M4, M5)"),
];

const THEMES: readonly SplashTheme[] = ["light", "dark"];

/** One launch image: its file name, its size in points and pixels per point, and when iOS picks it. */
export interface LaunchImage {
  file: string;
  width: number;
  height: number;
  scale: number;
  theme: SplashTheme;
  media: string;
}

/** Every launch image, light and dark: 31 pictures of 22 screens in each theme. */
export function launchImages(): LaunchImage[] {
  return LAUNCH_SCREENS.flatMap((s) =>
    (s.landscape ? ["portrait", "landscape"] : ["portrait"]).flatMap((side) => {
      const [width, height] =
        side === "portrait" ? [s.width, s.height] : [s.height, s.width];
      return THEMES.map((theme) => ({
        file: `launch-${width * s.scale}x${height * s.scale}-${theme}.png`,
        width,
        height,
        scale: s.scale,
        theme,
        // device-width and device-height stay those of portrait when the device turns.
        media: `screen and (device-width: ${s.width}px) and (device-height: ${s.height}px) and (-webkit-device-pixel-ratio: ${s.scale}) and (orientation: ${side}) and (prefers-color-scheme: ${theme})`,
      }));
    }),
  );
}

/** The `<head>` tags for the launch images served from `href` (a root-absolute folder, default `/splash`). */
export function launchLinks(href = "/splash"): string {
  const base: unknown = href;
  if (typeof base !== "string" || !/^(?:\/[\w.~-]+)+$/.test(base))
    throw new VisError(
      `href must be a root-absolute folder such as /splash, got ${describeValue(base)}`,
    );
  // iOS reads the images only for a page that says it is an app, whatever its manifest says.
  const capable = el("meta", {
    name: "apple-mobile-web-app-capable",
    content: "yes",
  });
  const links = launchImages().map(({ file, media }) =>
    el("link", {
      rel: "apple-touch-startup-image",
      media,
      href: `${base}/${file}`,
    }),
  );
  return `${[capable, ...links].join("\n")}\n`;
}

export interface SplashFilesOptions extends SplashHtmlOptions {
  /** Folder the files go to; created when missing. */
  outDir: string;
  /** Root-absolute folder the launch images will be served from. Default `/splash`. */
  href?: string;
}

/**
 * Writes one splash whole: `splash.html` (the block for index.html),
 * `launch-links.html` (the tags for its head) and the launch images as PNG.
 * Returns the absolute paths written.
 */
export async function splashFiles(opts: SplashFilesOptions): Promise<string[]> {
  assertOptions(opts);
  const outDir: unknown = opts.outDir;
  if (typeof outDir !== "string" || outDir === "")
    throw new VisError(
      `outDir must be a folder path, got ${describeValue(outDir)}`,
    );
  const brand = resolveBrand(opts.brand);
  const look: SplashOptions = {
    name: opts.name,
    brand,
    ...defined({ palette: opts.palette }),
  };
  // Every option is checked, by the two texts, before the first file is written.
  const texts: [string, string][] = [
    ["splash.html", splashHtml({ ...opts, brand })],
    ["launch-links.html", launchLinks(opts.href)],
  ];
  const written: string[] = [];
  const write = async (file: string, data: string | Buffer): Promise<void> => {
    const path = resolve(outDir, file);
    await writeOut(path, data);
    written.push(path);
  };
  for (const [file, text] of texts) await write(file, text);
  for (const { file, width, height, scale, theme } of launchImages())
    await write(
      file,
      await renderPng(splashSvg({ ...look, width, height, theme }), {
        width: width * scale,
        fontFiles: brand.fontFiles,
      }),
    );
  return written;
}

export interface SplashSheetOptions {
  /** See `SplashOptions.palette`. */
  palette?: string;
  /** See `SplashOptions.brand`. */
  brand?: Brand | BrandSpec;
}

/** The contact sheet: each splash the brand can draw in a row, on a desktop and a phone, light then dark, as one SVG. */
export function splashSheetSvg(opts: SplashSheetOptions = {}): string {
  assertOptions(opts);
  const views = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ];
  const tall = 300;
  const gap = 24;
  const label = 36;
  let width = 0;
  // `attention` spells the name, so a brand without one has no such row.
  const spells = attentionTokens(resolveBrand(opts.brand)).length > 1;
  const names = SPLASH_NAMES.filter((name) => name !== "attention" || spells);
  const rows = names.map((name, row) => {
    const y = gap + row * (tall + label + gap);
    let x = gap;
    const cells = THEMES.flatMap((theme) =>
      views.map((size) => {
        const k = tall / size.height;
        const svg = splashSvg({
          name,
          theme,
          ...size,
          ...defined({ palette: opts.palette, brand: opts.brand }),
        });
        const cell = el(
          "g",
          { transform: `translate(${fmt(x)} ${y + label}) scale(${fmt(k)})` },
          // Nested documents share one id space: number the clip shapes apart.
          svg.replace(
            /(?<=id="|url\(#)s-w\d+/g,
            (id) => `${name}-${theme}-${size.width}-${id}`,
          ),
        );
        x += size.width * k + gap;
        return cell;
      }),
    );
    width = Math.ceil(x);
    const title = el(
      "text",
      {
        x: gap,
        y: y + 22,
        "font-family": "Unbounded",
        "font-size": 18,
        fill: "#fafafa",
      },
      name,
    );
    return title + cells.join("");
  });
  const height = gap + rows.length * (tall + label + gap);
  return svgDoc(
    { width, height },
    el("rect", { width, height, fill: "#3a3a3a" }),
    ...rows,
  );
}
