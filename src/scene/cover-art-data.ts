import type { Brand } from "../brand/presets.js";
import { labHex } from "../core/color.js";
import type { Lab } from "../core/color.js";
import { createRng } from "../core/rng.js";
import type { GradientSpec } from "../gradient/index.js";
import { fnv1a32, paletteTurn, round } from "./cover.js";
import type { CoverParams, Parsed } from "./cover.js";
import type { CoverPalette } from "./cover-look-types.js";
import { palettePaint, withA } from "./cover-palette.js";
import { cycle, paletteLabs } from "./cover-palettes.js";
import type { CoverArt } from "./cover-paint.js";

/**
 * How far an ordered family steps along each drift axis per item: irrational, so
 * neighbours land far apart and a long series never repeats a place.
 */
const STEPS = [0.618034, 0.754878, 0.56984, 0.414214] as const;

/** The part of an axis an ordered item's own key moves it by: enough to tell two lesson ones apart. */
const OWN = 0.5;

const frac = (v: number): number => v - Math.floor(v);

/** `lab`'s hue at the given lightness and chroma, as hex. */
const at = ([, a, b]: Lab, l: number, c: number): string => {
  const k = c / Math.max(1e-6, Math.hypot(a, b));
  return labHex([l, a * k, b * k]);
};

/** The data a vector look is drawn from, and the look's colours by role. */
export function coverArt(
  params: CoverParams,
  parsed: Parsed,
  brand: Brand,
): { art: CoverArt; palette: CoverPalette; spec: GradientSpec } {
  const { theme, count, index, seed } = parsed;
  const labs = paletteLabs(
    params.colors ?? params.palette,
    paletteTurn(params),
    params.intensity,
  );
  const colors = labs.map(labHex);
  const deepest = cycle(labs, 0); // A palette starts with its deepest colour.
  const lightest = labs.reduce((a, b) => (b[0] > a[0] ? b : a));
  const page =
    theme === "dark" ? at(deepest, 0.14, 0.028) : at(lightest, 0.978, 0.01);
  // Never exactly the same picture twice, even at variation 0.
  // The curve gives the default (0.35) over half the reach: siblings must be told apart at a glance.
  const amount = 0.02 + 0.98 * params.variation ** 0.6;
  // An ordered family walks the axes by index, each item a little off the walk by its own key
  // (one family may hold many chapters); a shuffled item, or a post, draws its whole place.
  const ordered = count > 1 && seed === undefined;
  const places = (key: string) => createRng(fnv1a32(`drift:${key}`));
  const [family, item] = [places(params.familyKey), places(params.itemKey)];
  const step = Math.min(Math.max(index, 0), count - 1);
  const drift = STEPS.map((s) => {
    const place = ordered
      ? frac(family.next() + step * s + OWN * item.next())
      : item.next();
    return (2 * place - 1) * amount;
  }) as CoverArt["drift"];
  const palette = { ...palettePaint(labs, theme, brand), base: page };
  const [x, y] = params.anchor.map(round) as [number, number];
  return {
    art: {
      colors,
      ink: at(deepest, 0.17, 0.055),
      tint: at(lightest, 0.975, 0.02),
      page,
      seed: fnv1a32(params.familyKey),
      itemSeed: fnv1a32(params.itemKey),
      drift,
      amount,
    },
    palette,
    spec: {
      kind: "layers",
      layers: [
        {
          kind: "glows",
          base: page,
          glows: [
            {
              size: [70, 90],
              at: [100 - x, 100 - y],
              color: withA(palette.cool, 0.8),
            },
            {
              size: [60, 80],
              at: [x, 100 - y],
              color: withA(palette.ink, 0.6),
            },
            { size: [60, 90], at: [x, y], color: withA(palette.accent, 0.7) },
          ],
        },
      ],
      seed: fnv1a32(params.familyKey),
    },
  };
}
