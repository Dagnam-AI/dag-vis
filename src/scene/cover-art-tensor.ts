import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, dusk, mixLab, r1 } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";
import { shiftLab } from "./cover-palettes.js";

/** The looks drawn from what a network holds: blocks of numbers and layers. */

/** A smooth surface, about -1..1, that the family shapes and the item slides and swells. */
function surface(b: Brush, waves: number): (x: number, y: number) => number {
  const p = [0, 1, 2].map(() => b.f.range(0, 6.28));
  const turn = b.f.range(0, 3.14);
  const [dx, dy] = [b.drift[1] * 1.9 + b.jig(0.5), b.drift[2] * 1.9];
  return (x, y) => {
    const u = (x * Math.cos(turn) - y * Math.sin(turn)) * waves + dx;
    const v = (x * Math.sin(turn) + y * Math.cos(turn)) * waves + dy;
    return (
      0.5 * Math.sin(u * 2.1 + Number(p[0])) +
      0.35 * Math.sin(v * 2.7 + Number(p[1])) +
      0.25 * Math.sin((u + v) * 3.3 + Number(p[2]))
    );
  };
}

/**
 * `c` for a block that glows on a dark page: a yellow turns to the orange or the green beside
 * it, whichever is nearer, because in the shade of its sides, and on a banner, it goes olive;
 * and a pale colour gets a full one, or it would stand there as plain cream.
 */
function glow(c: Lab): Lab {
  const hue = (Math.atan2(c[2], c[1]) * 180) / Math.PI;
  const turn = hue < 45 || hue > 145 ? 0 : (hue < 100 ? 45 : 145) - hue;
  const chroma = Math.max(0.001, Math.hypot(c[1], c[2]));
  return shiftLab(
    c,
    turn * 0.8,
    Math.max(1, 0.18 / chroma),
    Math.min(0, (0.68 - c[0]) * 0.6),
  );
}

/** A tensor as a field of blocks seen from a corner: each value is a height and a colour. */
export function tensor(b: Brush): void {
  const side = b.f.range(43, 50) * (1 + b.drift[3] * 0.22);
  const [dx, dy] = [side * 0.866, side * 0.5];
  const from = b.f.next() + b.drift[0] * 0.35;
  const height = surface(b, 0.17);
  const lift = side * 1.9;
  const steps = 7;
  // The bluest colour of the palette tints the dark ground: a warm one would make it brown.
  const cool = [0, 0.2, 0.4, 0.6, 0.8, 1]
    .map(b.hue)
    .reduce((a, c) => (c[2] < a[2] ? c : a));
  const cols = Math.ceil(b.w / (2 * dx)) + 1;
  const rows = Math.ceil((b.h + 3 * lift) / dy) + 1;
  const blocks = new Map<number, string>();
  const out: string[] = [];
  for (let row = 0; row < rows; row++)
    for (let i = 0; i <= cols; i++) {
      const x = i * 2 * dx + (row % 2 ? dx : 0) - dx;
      const [gx, gy] = [(x / dx + row) / 2, (row - x / dx) / 2];
      // Whole steps of height, as a stack of blocks has.
      const z = Math.round((height(gx, gy) * 0.5 + 0.5) * steps) / steps;
      const y = row * dy - z * lift;
      if (y > b.h + dy) continue;
      let block = blocks.get(z);
      if (block === undefined) {
        const colour = b.hue(from + z * 0.85);
        const lit = b.dark ? glow(colour) : colour;
        // On a dark page the low blocks are the ground, and the high ones glow on it.
        const low = b.dark && z < 0.5;
        const top = low ? mixLab(b.page, cool, 0.1 + z * 0.4) : lit;
        const paints = [
          b.dark ? top : mixLab(lit, b.tint, 0.16),
          deepen(top, b.dark ? 0.5 : 0.24, low ? 0.08 : 0.16),
          deepen(top, b.dark ? 0.76 : 0.46, low ? 0.08 : 0.16),
        ].map(b.hex) as [string, string, string];
        const [X, Y, Z] = [dx, dy, lift * 1.5].map(r1);
        const drawn = [
          `M0 ${r1(-dy)}l${X} ${Y}l${-Number(X)} ${Y}l${-Number(X)} ${-Number(Y)}z`,
          `M0 ${Y}v${Z}l${-Number(X)} ${-Number(Y)}v${-Number(Z)}z`,
          `M0 ${Y}v${Z}l${X} ${-Number(Y)}v${-Number(Z)}z`,
        ].map((d, k) => el("path", { d, fill: paints[k] }));
        block = b.def((id) => el("g", { id }, ...drawn));
        blocks.set(z, block);
      }
      out.push(el("use", { href: `#${block}`, x: r1(x), y: r1(y) }));
    }
  b.add(...out);
}

/** A network's layers standing in a row, seen from the side: tall sheets, their size its width. */
export function layers(b: Brush): void {
  const count = b.f.int(17, 21);
  const from = b.f.next() + b.drift[0] * 0.4;
  const skew = b.f.range(0.42, 0.55) + b.drift[1] * 0.16;
  const depth = b.f.range(118, 150) * (1 + b.drift[3] * 0.3);
  const p = b.f.range(0, 6.28) + b.drift[2] * 3;
  const pitch = (b.w + depth * 1.6) / count;
  b.fill(
    b.grad([0, 0, b.w * 0.3, b.h], 4, (t) =>
      b.dark
        ? mixLab(b.page, deepen(b.hue(from + 0.4), 0.75), 0.55 * t)
        : mixLab(b.page, b.hue(from + 0.4), 0.2 * t),
    ),
  );
  const shade = b.hex(b.dark ? b.ink : deepen(b.hue(from), 0.7));
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    // Narrow in the middle of a pass and wide at its ends, like an encoder and its decoder.
    const tall =
      b.h * (0.55 + 0.27 * Math.sin(t * 7.5 + p) + 0.06 * (i % 2 ? 1 : -1));
    const x = -depth * 1.1 + i * pitch;
    const mid = b.h * 0.5 + depth * skew * 0.5;
    const colour = b.hue(from + t * 0.95);
    const [x0, x1, y0, h, rise] = [
      x,
      x + depth,
      mid - tall / 2,
      tall,
      depth * skew,
    ].map(r1) as [number, number, number, number, number];
    const sheet = (dx: number): string =>
      `M${r1(x0 + dx)} ${y0}L${r1(x1 + dx)} ${r1(y0 - rise)}v${h}L${r1(x0 + dx)} ${r1(y0 + h)}z`;
    const lit = (z: number): Lab =>
      b.dark
        ? dusk(colour, 0.08 + 0.62 * z)
        : mixLab(colour, b.tint, 0.42 * (1 - z));
    b.add(
      ...[16, 9].map((dx) =>
        el("path", {
          d: sheet(dx),
          fill: shade,
          "fill-opacity": b.dark ? 0.3 : 0.08,
        }),
      ),
      el("path", {
        d: sheet(0),
        fill: b.grad([x0, y0, x0 + depth * 0.5, y0 + h], 5, lit),
      }),
      // The sheet's thickness: the edge nearest the eye, brighter than its face.
      el("path", {
        d: `M${x0} ${y0}h5v${h}h-5z`,
        fill: b.hex(
          b.dark ? mixLab(colour, b.tint, 0.55) : deepen(colour, 0.32),
        ),
      }),
    );
  }
}
