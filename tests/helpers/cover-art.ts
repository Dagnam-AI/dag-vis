import { coverLook } from "../../src/scene/cover-look.js";
import { paint } from "../../src/scene/cover-paint.js";
import type { Brush, CoverArt, Painted } from "../../src/scene/cover-paint.js";

/** The drawing data of one cover, for tests of the drawing kit and of single looks. */
export function sampleArt(
  theme: "light" | "dark" = "dark",
  palette = "prism",
  item = "a",
): CoverArt {
  const { art } = coverLook({
    item,
    theme,
    variant: "card",
    look: "mesh",
    palette,
    hue: 0,
  });
  if (!art) throw new Error("mesh has art");
  return art;
}

/** Runs one look's drawing at a card's size. */
export const drawArt = (
  draw: (b: Brush) => void,
  theme: "light" | "dark" = "dark",
  art: Partial<CoverArt> = {},
  variant: "card" | "banner" = "card",
): Painted =>
  paint(
    { ...sampleArt(theme), ...art },
    { theme, variant, at: [30, 40] },
    { width: 400, height: 225 },
    "t",
    draw,
  );

/** Everything a picture draws in both themes over `n` families. */
export const overSeeds = (
  draw: (b: Brush) => void,
  n: number,
  variant: "card" | "banner" = "card",
): Painted[] =>
  (["dark", "light"] as const).flatMap((theme) =>
    Array.from({ length: n }, (_, seed) =>
      drawArt(draw, theme, { seed, itemSeed: seed + 1000 }, variant),
    ),
  );

/** How many times `tag` is opened in the markup. */
export const countTag = (markup: string, tag: string): number =>
  markup.split(`<${tag} `).length - 1;
