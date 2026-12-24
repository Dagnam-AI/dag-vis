import { parseColor } from "../core/color.js";
import { VisError } from "../core/errors.js";
import { bounded, describeValue, parseRgba } from "../core/validate.js";
import { isClassicLook } from "./cover-look-types.js";
import type { CoverLook, CoverScrim } from "./cover-look-types.js";

/**
 * A look is code-built, but a hand-made or stored one reaches the renderers as plain data:
 * check the numbers it draws or measures with, so a bad one is a `VisError` naming the
 * field, never a `TypeError` from a missing array or object.
 */
export function assertLook(look: CoverLook, scrim: CoverScrim | null): void {
  const list = (name: string, v: unknown, n: number, of: string): unknown[] => {
    if (!Array.isArray(v) || v.length !== n)
      throw new VisError(
        `${name} must be an array of ${n} ${of}, got ${describeValue(v)}`,
      );
    return v;
  };
  const numbers = (
    name: string,
    v: unknown,
    n: number,
    min: number,
    max: number,
  ): void => {
    list(name, v, n, "numbers").forEach((x, i) =>
      bounded(`${name}[${i}]`, x, min, max),
    );
  };
  const pair = (name: string, v: unknown, min: number, max: number): void => {
    numbers(name, v, 2, min, max);
  };
  const { art } = look;
  if (isClassicLook(look.look) ? art : !art)
    throw new VisError(
      `art must be ${art ? "null" : "an object"} for the look "${look.look}", got ${describeValue(art)}`,
    );
  if (art) {
    list("art.colors", art.colors, 6, "colours").forEach((c, i) =>
      parseRgba(`art.colors[${i}]`, c),
    );
    parseRgba("art.ink", art.ink);
    parseRgba("art.tint", art.tint);
    parseRgba("art.page", art.page);
    bounded("art.seed", art.seed, 0, 0xffffffff);
    bounded("art.itemSeed", art.itemSeed, 0, 0xffffffff);
    bounded("art.amount", art.amount, 0, 1);
    numbers("art.drift", art.drift, 4, -1, 1);
    pair("params.anchor", look.params.anchor, 0, 100);
  }
  const tx = look.texture;
  if (tx) {
    bounded("texture.opacity", tx.opacity, 0, 1);
    const mask: unknown = tx.mask;
    if (typeof mask !== "object" || mask === null)
      throw new VisError(
        `texture.mask must be an object, got ${describeValue(mask)}`,
      );
    bounded("texture.mask.floor", tx.mask.floor, 0, 1);
    pair("texture.mask.at", tx.mask.at, -1000, 1000);
    pair("texture.mask.radius", tx.mask.radius, 0, 1000);
  }
  if (scrim) {
    bounded("scrim.alpha", scrim.alpha, 0, 1);
    pair("scrim.at", scrim.at, -1000, 1000);
    pair("scrim.radius", scrim.radius, 0, 1000);
    parseColor(scrim.color);
  }
}
