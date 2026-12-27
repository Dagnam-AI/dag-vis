/** The smallest sfnt `readFont` accepts, built in memory, for its branches. */
/** The char codes of an ASCII string. */
const ascii = (s: string): number[] =>
  Array.from({ length: s.length }, (_, i) => s.charCodeAt(i));
const u16 = (...n: number[]): number[] =>
  n.flatMap((v) => [(v >> 8) & 255, v & 255]);
const u32 = (...n: number[]): number[] =>
  n.flatMap((v) => u16(Math.floor(v / 65536), v % 65536));

export interface MakeTtf {
  family?: string;
  /** Platform of the name record: 1 is Macintosh (one byte a letter). */
  platform?: 1 | 3;
  format?: 4 | 12 | 6;
  /** OS/2 cap height; no OS/2 table when undefined. */
  osCap?: number;
  weight?: number;
  /** The top of "H" in glyf; no glyf table when undefined. */
  glyfTop?: number;
  unitsPerEm?: number;
  drop?: string;
  /** The cmap record's platform; 3 is Windows. */
  cmapPlatform?: number;
  /** The last code point of the format 12 group, which starts at "H". */
  last?: number;
  /** Map "H" through format 4's glyph array, to this glyph. */
  arrayGlyph?: number;
  nameId?: number;
  emptyH?: boolean;
  /** Times the one mapping group or segment is written: overlapping ranges. */
  repeat?: number;
}

export function makeTtf({
  family = "Tiny",
  platform = 3,
  format = 4,
  osCap,
  weight = 400,
  glyfTop,
  unitsPerEm = 1000,
  drop,
  cmapPlatform = 3,
  last = 0x48,
  arrayGlyph,
  nameId = 1,
  emptyH = false,
  repeat = 1,
}: MakeTtf = {}): Uint8Array {
  const head = new Array<number>(54).fill(0);
  head.splice(18, 2, ...u16(unitsPerEm));
  const hhea = new Array<number>(36).fill(0);
  hhea.splice(4, 4, ...u16(800, 65536 - 200));
  hhea.splice(34, 2, ...u16(2));
  const hmtx = u16(500, 0, 600, 0);
  // "H" is glyph 1.
  const each = <T>(of: T): T[] => new Array<T>(repeat).fill(of);
  const sub =
    format === 12
      ? [
          ...u16(12, 0),
          ...u32(16 + 12 * repeat, 0, repeat),
          ...each(u32(0x48, last, 1)).flat(),
        ]
      : [
          ...u16(format, 16 + 8 * (repeat + 1), 0, 2 * (repeat + 1), 0, 0, 0),
          ...u16(...each(format === 4 && repeat > 1 ? last : 0x48), 0xffff, 0),
          ...u16(...each(0x48), 0xffff),
          ...(arrayGlyph === undefined
            ? u16(...each((1 - 0x48 + 65536) % 65536), 1, ...each(0), 0)
            : u16(0, 1, 4, 0, arrayGlyph)),
        ];
  const cmap = [
    ...u16(0, 1),
    ...u16(cmapPlatform, format === 12 ? 10 : 1),
    ...u32(12),
    ...sub,
  ];
  const letters = ascii(family).flatMap((c) => (platform === 1 ? [c] : u16(c)));
  const name = [
    ...u16(0, 1, 18),
    ...u16(platform, 0, 0, nameId, letters.length, 0),
    ...letters,
  ];
  const all: Record<string, number[]> = { head, hhea, hmtx, cmap, name };
  if (osCap !== undefined) {
    const os2 = new Array<number>(96).fill(0);
    os2.splice(0, 2, ...u16(2));
    os2.splice(4, 2, ...u16(weight));
    os2.splice(88, 2, ...u16(osCap));
    all["OS/2"] = os2;
  }
  if (glyfTop !== undefined) {
    all.loca = u16(0, 0, emptyH ? 0 : 5);
    all.glyf = u16(1, 0, 0, 100, glyfTop);
  }
  const tags = Object.keys(all).filter((tag) => tag !== drop);
  let at = 12 + 16 * tags.length;
  const records: number[] = [];
  const data: number[] = [];
  for (const tag of tags) {
    const bytes = all[tag] ?? [];
    records.push(...ascii(tag));
    records.push(...u32(0, at, bytes.length));
    data.push(...bytes);
    at += bytes.length;
  }
  return new Uint8Array([
    ...u32(0x00010000),
    ...u16(tags.length, 0, 0, 0),
    ...records,
    ...data,
  ]);
}
