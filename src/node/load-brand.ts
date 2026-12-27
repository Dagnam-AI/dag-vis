import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import { defineBrand } from "../brand/define-brand.js";
import type { BrandFonts } from "../brand/define-brand.js";
import { MAX_FONT_BYTES, readFont } from "../brand/font-file.js";
import type { Brand } from "../brand/presets.js";
import { VisError } from "../core/errors.js";
import { describeValue, within } from "../core/validate.js";
import { readSpec, required } from "./cli-support.js";
import type { Options } from "./cli-support.js";
import { messageOf } from "./util.js";

/** The bytes of a regular file of at most `MAX_FONT_BYTES`: never a FIFO or a device. */
async function readBytes(path: string): Promise<Uint8Array> {
  const fail = (error: unknown): never => {
    throw new VisError(`could not read ${path}: ${messageOf(error)}`);
  };
  const handle = await open(
    path,
    constants.O_RDONLY | constants.O_NONBLOCK,
  ).catch(fail);
  try {
    const info = await handle.stat().catch(fail);
    if (!info.isFile()) throw new VisError(`${path} is not a regular file`);
    if (info.size > MAX_FONT_BYTES)
      throw new VisError(
        `${path} is larger than ${MAX_FONT_BYTES / 1024 / 1024} MB`,
      );
    return await handle.readFile().catch(fail);
  } finally {
    await handle.close();
  }
}

/**
 * The brand a `brand.json` describes (`BrandSpec`), plus its optional
 * `"fonts": { "display": "a.ttf", "text": "b.otf" }`: paths beside the file or absolute. The
 * fonts are measured here and named in `fontFiles` for the rasteriser.
 */
export async function loadBrand(path: string): Promise<Brand> {
  const { fonts: named = {}, ...spec } = (await readSpec(path)) as Record<
    string,
    unknown
  >;
  if (typeof named !== "object" || named === null || Array.isArray(named))
    throw new VisError(`fonts must be an object, got ${describeValue(named)}`);
  const fonts: BrandFonts = {};
  for (const [role, file] of Object.entries(named)) {
    if (role !== "display" && role !== "text")
      throw new VisError(
        `fonts: unknown key ${describeValue(role)} (allowed: display, text)`,
      );
    if (typeof file !== "string" || !/\.(?:ttf|otf)$/i.test(file))
      throw new VisError(
        `fonts.${role} must be a path to a .ttf or .otf file, got ${describeValue(file)}`,
      );
    const full = resolve(dirname(path), file);
    const bytes = await readBytes(full);
    fonts[role] = {
      ...within(`fonts.${role}`, () => readFont(bytes)),
      file: full,
    };
  }
  return defineBrand(spec, fonts);
}

/** The brand of `--brand FILE`, or none. */
export async function brandOption(opts: Options): Promise<Brand | undefined> {
  return opts.has("brand") ? loadBrand(required(opts, "brand")) : undefined;
}
