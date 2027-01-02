/** Pictures of the components a network is built from, drawn from their settings and inputs. */
export {
  CATEGORIES,
  NEUTRALS,
  VERDICTS,
  type Category,
  type CategoryColours,
  type CategoryToken,
  type Neutrals,
  type Theme,
} from "./categories.js";
export {
  COMPONENTS,
  categoryOf,
  isComponentId,
  type ComponentId,
  type ComponentInfo,
} from "./components.js";
export { blockGraph } from "./block-graphs.js";
export type { BlockGraph, BlockNode } from "./graph.js";
export type { Frame, Look, Mover, Part, Tag } from "./parts.js";
export {
  componentArt,
  type ComponentArtData,
  type ComponentArtOptions,
} from "./picture.js";
export type { SettingValues } from "./settings.js";
export type { Dim, Signal } from "./signal.js";
export {
  componentArtSvg,
  keyframes,
  type ArtKeyframe,
  type ComponentArtSvgOptions,
} from "./svg.js";
