import { DAGNAM_TOKENS, DAGNAM_BRAND, DAGNAM_LOGO, logoSvg } from "@dagnam/vis";

import { svgDataUrl } from "../lib/svg.ts";

/**
 * Every colour and font a composition uses comes from here, never a literal.
 * `display` is Moonhouse (headlines, wordmark), `text` Inter, `ui` Unbounded.
 * Moonhouse lacks curly quotes, dashes and the ellipsis: set fontFamily to
 * `${THEME.display}, ${THEME.text}` so a missing glyph falls back to Inter
 * instead of a system face.
 */
export const THEME = {
  background: DAGNAM_TOKENS.background.dark,
  foreground: DAGNAM_TOKENS.foreground.dark,
  accent: DAGNAM_TOKENS.red,
  stripes: DAGNAM_TOKENS.stripes,
  display: "moonhouse",
  text: "Inter",
  ui: "Unbounded",
} as const;

export const LOGO_ASPECT = DAGNAM_LOGO.width / DAGNAM_LOGO.height;

export function logoDataUrl(
  color: string = DAGNAM_TOKENS.red,
  size = 512,
): string {
  return svgDataUrl(logoSvg({ brand: DAGNAM_BRAND, color, size }));
}
