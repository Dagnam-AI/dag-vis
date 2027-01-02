/** What a drawing is given, and what it gives back besides its parts. */
import type { Matrix } from "./numbers.js";
import type { Ink } from "./palette.js";
import type { Pen } from "./parts.js";
import type { Settings } from "./settings.js";
import type { Dim, Input } from "./signal.js";

export interface Scene {
  pen: Pen;
  ink: Ink;
  set: Settings;
  /** What is linked to the component. Empty when nothing is. */
  inputs: readonly Input[];
  /** The shapes that come in, or an example of them. */
  given: readonly Dim[][];
  /** The shape that goes out. */
  dims: readonly Dim[];
}

export interface Drawn {
  /** What the picture leaves out or has made up, such as "8 of 32 maps". */
  note: string;
  /** The numbers before pooling. */
  before?: readonly Matrix[];
  /** Example numbers of what goes out. */
  maps?: Matrix[];
  /** How long one loop of the movement takes, in milliseconds. */
  ms?: number;
  /** The moment the picture stands still at, when that is not the usual one. */
  still?: number;
}

export type Draw = (scene: Scene) => Drawn;
