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
    /&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,
    (_, ref: string) =>
      ref.startsWith("#")
        ? String.fromCodePoint(Number(`0${ref.slice(1)}`))
        : String(NAMED[ref]),
  );

/**
 * A comment, a CDATA section (group 1: its text), a tag whose quoted values may hold `>`,
 * or text. Linear on the well-formed XML resvg has parsed before this runs.
 */
const TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<(?:"[^"]*"|'[^']*'|[^<>"'])*>|[^<]+/g;
/** Elements whose text is never drawn, inside `<text>` too. */
const UNDRAWN = /^<\/?(?:title|desc|metadata)[\s/>]/;

/** The characters the `<text>` elements of parsed `svg` show. One pass over the markup. */
export function shown(svg: string): Set<string> {
  const found = new Set<string>();
  let depth = 0;
  let undrawn = 0;
  const add = (chars: string): void => {
    if (depth === 0 || undrawn > 0) return;
    for (const ch of chars) if (!UNSEEN.test(ch)) found.add(ch);
  };
  for (const [token, cdata] of svg.matchAll(TOKEN)) {
    if (cdata !== undefined) add(cdata);
    else if (!token.startsWith("<")) add(unescaped(token));
    else if (token.endsWith("/>")) continue;
    else if (UNDRAWN.test(token)) undrawn += token.startsWith("</") ? -1 : 1;
    else if (/^<text[\s>]/.test(token)) depth++;
    else if (/^<\/text[\s>]/.test(token)) depth--;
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
