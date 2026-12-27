import type { Size } from "../core/geometry.js";
import { blobs, paper, ribbons } from "./cover-art-flow.js";
import { bars, capsules, fan, petals, pills } from "./cover-art-shapes.js";
import { attention, graph } from "./cover-art-graph.js";
import { mesh, orb, reeded, sun } from "./cover-art-soft.js";
import { rings, tubes } from "./cover-art-solid.js";
import { layers, tensor } from "./cover-art-tensor.js";
import { paint } from "./cover-paint.js";
import type { Brush, CoverArt, Painted } from "./cover-paint.js";
import type { ArtLookName, CoverLook } from "./cover-look-types.js";

/** How each vector look is drawn. */
const DRAW: Record<ArtLookName, (b: Brush) => void> = {
  mesh,
  sun,
  reeded,
  orb,
  blobs,
  paper,
  ribbons,
  pills,
  capsules,
  petals,
  fan,
  bars,
  rings,
  tubes,
  graph,
  tensor,
  layers,
  attention,
};

/** The picture of a vector look at `size`: markup, and the darkest and lightest colour in it. */
export function paintArt(
  look: CoverLook & { art: CoverArt },
  size: Size,
  id: string,
): Painted {
  return paint(
    look.art,
    { theme: look.theme, variant: look.variant, at: look.params.anchor },
    size,
    id,
    DRAW[look.look as ArtLookName],
  );
}
