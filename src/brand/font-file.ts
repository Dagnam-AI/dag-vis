import { describeValue } from "../core/describe.js";
import { VisError } from "../core/errors.js";

/**
 * A small, bounded reader of the TrueType/OpenType tables that text layout needs (name, head,
 * hhea, hmtx, cmap formats 4 and 12, OS/2, and the outline box of "H"), so a brand's own font
 * is measured at run time. It reads no glyph outlines and draws nothing: the file itself goes
 * to the rasteriser.
 */

/** What layout needs of a font: hhea ascent/descent and advances, in font units. */
export interface FontMetrics {
  unitsPerEm: number;
  /** hhea ascender and (positive) descender. */
  ascent: number;
  descent: number;
  advances: ReadonlyMap<number, number>;
  /** Advance of a code point the table lacks: the font's .notdef. */
  fallback: number;
}

export interface FontInfo {
  /** The family name the file declares. */
  family: string;
  /** OS/2 weight class, 1..1000. */
  weight: number;
  /** Height of a capital, in ems. */
  cap: number;
  metrics: FontMetrics;
}

/** Largest font file read; a large CJK face is about 20 MB. */
export const MAX_FONT_BYTES = 32 * 1024 * 1024;
/** Most code points walked in a font's cmap, counting repeats: overlapping ranges are work too. */
const MAX_CODEPOINTS = 100_000;
/** A family name that is safe unquoted or quoted in SVG, CSS and HTML. */
const FAMILY = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,79}$/u;

/**
 * `v` as a `FontInfo`, holding only its own fields: a face a caller built is written into SVG
 * and CSS, so its family and numbers are held to what `readFont` returns.
 */
export function checkedFont(name: string, v: unknown): FontInfo {
  const fail = (field: string, got: unknown): never => {
    throw new VisError(
      `${name}.${field} is not what readFont returns, got ${describeValue(got)}`,
    );
  };
  const o = (v ?? {}) as Record<string, unknown>;
  const { family, weight, cap, metrics } = o;
  const number = (field: string, n: unknown, lo: number, hi: number): number =>
    typeof n === "number" && n >= lo && n <= hi ? n : fail(field, n);
  const m = (metrics ?? fail("metrics", metrics)) as Record<string, unknown>;
  const BIG = 1_000_000;
  const advances = m.advances;
  if (!(advances instanceof Map)) return fail("metrics.advances", advances);
  for (const units of (advances as Map<unknown, unknown>).values())
    number("metrics.advances", units, 0, BIG);
  return {
    family:
      typeof family === "string" && FAMILY.test(family)
        ? family
        : fail("family", family),
    weight: number("weight", weight, 1, 1000),
    cap: number("cap", cap, 0.2, 1.2),
    metrics: {
      unitsPerEm: number("metrics.unitsPerEm", m.unitsPerEm, 16, BIG),
      ascent: number("metrics.ascent", m.ascent, -BIG, BIG),
      descent: number("metrics.descent", m.descent, -BIG, BIG),
      advances: advances as FontMetrics["advances"],
      fallback: number("metrics.fallback", m.fallback, 0, BIG),
    },
  };
}

type Tables = ReadonlyMap<string, DataView>;

function tables(view: DataView): Tables {
  const found = new Map<string, DataView>();
  const count = view.getUint16(4);
  for (let i = 0; i < count; i++) {
    const at = 12 + 16 * i;
    const tag = String.fromCharCode(
      ...[0, 1, 2, 3].map((n) => view.getUint8(at + n)),
    );
    found.set(
      tag,
      new DataView(
        view.buffer,
        view.byteOffset + view.getUint32(at + 8),
        view.getUint32(at + 12),
      ),
    );
  }
  return found;
}

function table(all: Tables, tag: string): DataView {
  const t = all.get(tag);
  if (t === undefined) throw new VisError(`font has no ${tag} table`);
  return t;
}

/** code point -> glyph id from the best Unicode subtable (format 12, else format 4). */
function cmap(t: DataView): Map<number, number> {
  let chosen: { offset: number; format: number } | undefined;
  for (let i = 0; i < t.getUint16(2); i++) {
    const at = 4 + 8 * i;
    const platform = t.getUint16(at);
    const encoding = t.getUint16(at + 2);
    if (
      platform !== 0 &&
      !(platform === 3 && (encoding === 1 || encoding === 10))
    )
      continue;
    const offset = t.getUint32(at + 4);
    const format = t.getUint16(offset);
    if (format === 12 || (format === 4 && chosen === undefined))
      chosen = { offset, format };
  }
  if (chosen === undefined)
    throw new VisError("font has no Unicode cmap (format 4 or 12)");
  const glyphs = new Map<number, number>();
  let walked = 0;
  const add = (cp: number, gid: number): void => {
    if (++walked > MAX_CODEPOINTS)
      throw new VisError(
        `font maps more than ${MAX_CODEPOINTS} code points: use a subset`,
      );
    if (gid !== 0) glyphs.set(cp, gid);
  };
  const o = chosen.offset;
  if (chosen.format === 12) {
    const groups = t.getUint32(o + 12);
    for (let g = 0; g < groups; g++) {
      const at = o + 16 + 12 * g;
      const start = t.getUint32(at);
      const end = Math.min(t.getUint32(at + 4), 0x10ffff);
      for (let cp = start; cp <= end; cp++)
        add(cp, t.getUint32(at + 8) + cp - start);
    }
    return glyphs;
  }
  const segments = t.getUint16(o + 6) / 2;
  const ends = o + 14;
  const starts = ends + 2 * segments + 2;
  const deltas = starts + 2 * segments;
  const ranges = deltas + 2 * segments;
  for (let s = 0; s < segments; s++) {
    const start = t.getUint16(starts + 2 * s);
    const end = t.getUint16(ends + 2 * s);
    const delta = t.getUint16(deltas + 2 * s);
    const range = t.getUint16(ranges + 2 * s);
    for (let cp = start; cp <= end && cp !== 0xffff; cp++) {
      if (range === 0) add(cp, (cp + delta) & 0xffff);
      else {
        const gid = t.getUint16(ranges + 2 * s + range + 2 * (cp - start));
        add(cp, gid === 0 ? 0 : (gid + delta) & 0xffff);
      }
    }
  }
  return glyphs;
}

/** The family name: the typographic one (16), else the legacy one (1). */
function familyName(t: DataView): string {
  const strings = t.getUint16(4);
  const found = new Map<number, string>();
  for (let i = 0; i < t.getUint16(2); i++) {
    const at = 6 + 12 * i;
    const platform = t.getUint16(at);
    const id = t.getUint16(at + 6);
    if ((id !== 1 && id !== 16) || (platform !== 3 && found.has(id))) continue;
    const length = t.getUint16(at + 8);
    // No family name is this long, and thousands of records could each point at one.
    if (length > 512) continue;
    const start = strings + t.getUint16(at + 10);
    let name = "";
    // Windows and Unicode names are UTF-16; Macintosh ones are single bytes.
    const step = platform === 1 ? 1 : 2;
    for (let k = 0; k + step <= length; k += step)
      name += String.fromCharCode(
        step === 1 ? t.getUint8(start + k) : t.getUint16(start + k),
      );
    found.set(id, name);
  }
  return found.get(16) ?? found.get(1) ?? "";
}

/** The top of the glyph of "H" from `glyf`, for a TrueType font; else OS/2's cap height. */
function capHeight(
  all: Tables,
  glyph: number | undefined,
  unitsPerEm: number,
): number {
  const glyf = all.get("glyf");
  const loca = all.get("loca");
  if (glyf !== undefined && loca !== undefined && glyph !== undefined) {
    const long = table(all, "head").getInt16(50) === 1;
    const offset = long
      ? loca.getUint32(4 * glyph)
      : 2 * loca.getUint16(2 * glyph);
    const next = long
      ? loca.getUint32(4 * glyph + 4)
      : 2 * loca.getUint16(2 * glyph + 2);
    if (next > offset) return glyf.getInt16(offset + 8) / unitsPerEm;
  }
  const os2 = all.get("OS/2");
  if (os2 !== undefined && os2.getUint16(0) >= 2 && os2.getInt16(88) > 0)
    return os2.getInt16(88) / unitsPerEm;
  return 0.7;
}

function parse(view: DataView): FontInfo {
  const all = tables(view);
  const unitsPerEm = table(all, "head").getUint16(18);
  const hhea = table(all, "hhea");
  const hmtx = table(all, "hmtx");
  const count = hhea.getUint16(34);
  if (unitsPerEm < 16 || count < 1)
    throw new VisError("font has no usable metrics");
  const advanceOf = (gid: number): number =>
    hmtx.getUint16(4 * Math.min(gid, count - 1));
  const glyphs = cmap(table(all, "cmap"));
  const family = familyName(table(all, "name")).trim();
  if (!FAMILY.test(family))
    throw new VisError(
      "font family name must be 1 to 80 letters, digits, spaces, _ or -",
    );
  const os2 = all.get("OS/2");
  const weight = os2 === undefined ? 400 : os2.getUint16(4);
  const cap = capHeight(all, glyphs.get(0x48), unitsPerEm);
  return {
    family,
    weight: weight >= 1 && weight <= 1000 ? weight : 400,
    cap: cap > 0.2 && cap < 1.2 ? cap : 0.7,
    metrics: {
      unitsPerEm,
      ascent: hhea.getInt16(4),
      descent: -hhea.getInt16(6),
      advances: new Map(
        [...glyphs].map(([cp, gid]) => [cp, advanceOf(gid)] as const),
      ),
      fallback: advanceOf(0),
    },
  };
}

/** Reads a `.ttf` or `.otf` file's bytes. A damaged or unsupported file is a VisError. */
export function readFont(bytes: Uint8Array): FontInfo {
  if (!(bytes instanceof Uint8Array))
    throw new VisError("font must be the bytes of a .ttf or .otf file");
  if (bytes.byteLength < 12 || bytes.byteLength > MAX_FONT_BYTES)
    throw new VisError(
      `font must be 12 bytes to ${MAX_FONT_BYTES / 1024 / 1024} MB, got ${bytes.byteLength} bytes`,
    );
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0);
  // TrueType, "OTTO" (CFF) or "true"; not a collection and not a web font.
  if (magic !== 0x00010000 && magic !== 0x4f54544f && magic !== 0x74727565)
    throw new VisError("font must be a .ttf or .otf file (not .ttc or .woff)");
  try {
    return parse(view);
  } catch (error) {
    if (error instanceof VisError) throw error;
    // An offset past the end of a table: a truncated or damaged file.
    throw new VisError("font file is damaged or truncated");
  }
}
