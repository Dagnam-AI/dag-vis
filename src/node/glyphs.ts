import { readFileSync } from "node:fs";

import { readFont } from "../brand/font-file.js";
import { VisError } from "../core/errors.js";

/** What no font has to draw. */
const UNSEEN = /[\s\p{Cc}\p{Default_Ignorable_Code_Point}]/u;
const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

const unescaped = (text: string): string =>
  text.replace(
    /&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi,
    (whole, ref: string) =>
      ref.startsWith("#")
        ? String.fromCodePoint(Number(`0${ref.slice(1)}`))
        : (NAMED[ref] ?? whole),
  );

/** The characters the `<text>` elements of parsed `svg` show. One pass over the markup. */
function shown(svg: string): Set<string> {
  const found = new Set<string>();
  let depth = 0;
  for (const [token] of svg.matchAll(/<[^<>]*>|[^<]+/g)) {
    if (!token.startsWith("<")) {
      if (depth > 0)
        for (const ch of unescaped(token)) if (!UNSEEN.test(ch)) found.add(ch);
    } else if (/^<text[\s>]/.test(token) && !token.endsWith("/>")) depth++;
    else if (token.startsWith("</text")) depth--;
  }
  return found;
}

/** The code points of a font file; undefined for one this package cannot read. */
function codePoints(file: string): ReadonlyMap<number, number> | undefined {
  try {
    return readFont(readFileSync(file)).metrics.advances;
  } catch {
    return undefined;
  }
}

/**
 * Refuses text no loaded font has, which would be drawn as empty boxes or as nothing. The
 * bundled fonts are asked first; a caller's are read only for what those lack, and one that
 * cannot be read is trusted.
 */
export function checkGlyphs(
  svg: string,
  bundled: readonly string[],
  own: readonly string[],
): void {
  let missing = [...shown(svg)];
  for (const file of [...bundled, ...own]) {
    if (missing.length === 0) return;
    const has = codePoints(file);
    if (has === undefined) return;
    missing = missing.filter((ch) => !has.has(Number(ch.codePointAt(0))));
  }
  if (missing.length > 0)
    throw new VisError(
      `the loaded fonts cannot draw "${missing.slice(0, 8).join("")}": pass a .ttf or .otf that has these characters in fontFiles (with a brand, as its fonts.display or fonts.text)`,
    );
}
