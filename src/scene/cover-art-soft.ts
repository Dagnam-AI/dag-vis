import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, dusk, mixLab, r1 } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";
import { cycle } from "./cover-palettes.js";

/** The soft looks: colour with no hard edges, or one. */

type Blob = [x: number, y: number, radius: number, colour: Lab];

/** Opaque in the middle, gone at the rim, with no visible edge. */
const fade = (t: number): number => (1 - t * t) ** 2;

/** Where the pools of colour of a mesh sit, as fractions of the canvas. */
const CELLS: readonly [number, number][] = [
  [0.08, 0.12],
  [0.55, 0.05],
  [0.98, 0.22],
  [0.3, 0.55],
  [0.72, 0.62],
  [0.05, 0.95],
  [0.55, 1.02],
  [1, 0.95],
];

/** Pools of the palette's colours over the canvas: the family places them, the item moves them. */
function pools(b: Brush): Blob[] {
  const start = b.f.next() + b.drift[0] * 0.3;
  const step = b.f.pick([0.31, 0.38, 0.46]);
  return CELLS.map(([x, y], i) => {
    const colour = b.hue(start + i * step);
    const pale = b.dark ? 0 : cycle([0.12, 0.42, 0], i);
    return [
      (x + b.f.range(-0.12, 0.12) + b.jig(0.34) + b.drift[1] * 0.24) * b.w,
      (y + b.f.range(-0.12, 0.12) + b.jig(0.34) + b.drift[2] * 0.24) * b.h,
      Math.max(b.w, b.h) * b.f.range(0.34, 0.52),
      b.dark && i % 3 === 1
        ? mixLab(deepen(colour, 0.75), b.ink, 0.6)
        : mixLab(colour, b.tint, pale),
    ];
  });
}

/** Full-strength colours melting into each other. */
export function mesh(b: Brush): void {
  const list = pools(b);
  b.fill(
    b.hex(b.dark ? deepen(b.hue(0), 0.7) : mixLab(b.hue(0.6), b.tint, 0.5)),
  );
  for (const [x, y, r, colour] of list)
    b.fill(b.grad([x, y, r], 9, () => colour, fade));
}

/** A low sun of nested colours around the cover's focal point. */
export function sun(b: Brush): void {
  const [ax, ay] = b.at;
  const x = ax + (b.w / 2 - ax) * 0.35 + b.drift[3] * b.w * 0.36;
  const y = b.h * (0.5 + (ay / b.h - 0.5) * 1.3 + b.drift[1] * 0.4);
  const from = b.f.range(0, 0.25) + b.drift[0] * 0.25;
  const reach = Math.hypot(Math.max(x, b.w - x), Math.max(y, b.h - y));
  const radius =
    reach * ((b.dark ? 0.74 : 1) * b.f.range(0.82, 1) + b.drift[2] * 0.3);
  b.fill(
    b.grad([x, y, radius], 24, (t) => {
      if (!b.dark) {
        const k = t ** 0.9;
        const colour = b.hue(from + k);
        return k > 0.78 ? mixLab(colour, b.page, (k - 0.78) / 0.22) : colour;
      }
      // At night: a white-hot heart, a glow through the palette, and most of the sky dark.
      const colour = b.hue(from + 1 - t);
      const hot = Math.max(0, 1 - t / 0.2) ** 1.4;
      const shade = Math.max(0, (t - 0.2) / 0.8) ** 0.9;
      return mixLab(
        mixLab(dusk(colour, shade), b.tint, hot * 0.9),
        b.page,
        Math.max(0, (t - 0.55) / 0.45),
      );
    }),
  );
}

/** A mesh seen through ribbed glass: every reed shows a bent slice of it. */
export function reeded(b: Brush): void {
  const list = pools(b);
  const ground = b.dark
    ? deepen(b.hue(0), 0.75)
    : mixLab(b.hue(0.6), b.tint, 0.5);
  const colourAt = (x: number, y: number): Lab =>
    list.reduce<Lab>((under, [px, py, r, colour]) => {
      const d = Math.hypot(x - px, y - py) / r;
      return d < 1 ? mixLab(under, colour, fade(d)) : under;
    }, ground);
  const reeds = Math.round(b.w / b.f.range(34, 58));
  const width = b.w / reeds;
  const bend = b.w * (b.f.range(0.08, 0.16) + b.drift[3] * 0.05);
  const slope = b.f.range(-0.5, 0.5) + b.drift[1] * 0.4;
  const strips = Array.from({ length: reeds }, (_, i) => {
    // Neighbouring reeds look a little further apart than they are: that jump is the glass.
    const x = (i + 0.5) * width + (i % 2 ? bend : -bend) * 0.5;
    const paint = b.grad([0, 0, 0, b.h], 7, (t) =>
      colourAt(x + slope * (t - 0.5) * b.w, t * b.h),
    );
    return el("rect", {
      x: r1(i * width),
      width: r1(width + 0.6),
      height: r1(b.h),
      fill: paint,
    });
  });
  // One reed's sheen, repeated: bright on its left shoulder, shaded into the groove.
  const light = b.hex(b.tint);
  const dark = b.hex(b.ink);
  const sheen = b.def((id) =>
    el(
      "linearGradient",
      {
        id,
        gradientUnits: "userSpaceOnUse",
        x2: width,
        spreadMethod: "repeat",
      },
      ...(
        [
          [0, dark, b.dark ? 0.42 : 0.16],
          [0.1, light, b.dark ? 0.2 : 0.42],
          [0.45, light, 0],
          [0.6, dark, 0],
          [1, dark, b.dark ? 0.42 : 0.16],
        ] as const
      ).map(([offset, colour, opacity]) =>
        el("stop", {
          offset,
          "stop-color": colour,
          "stop-opacity": opacity,
        }),
      ),
    ),
  );
  b.add(...strips);
  b.fill(`url(#${sheen})`);
}

/** Balls of many sizes floating in a cluster, lit from the upper left. */
export function orb(b: Brush): void {
  const from = b.f.next() + b.drift[0] * 0.3;
  const unit = 100;
  const rect = (fill: string): string =>
    el("rect", { x: -unit, y: -unit, width: 2 * unit, height: 2 * unit, fill });
  const clip = b.def((id) => el("clipPath", { id }, el("circle", { r: unit })));
  // Four colourings, each a ball of radius `unit` at the origin over its own halo.
  const kinds = [0, 1, 2, 3].map((k) => {
    const a = from + k * 0.27;
    const halo = b.grad(
      [0, 0, unit * 1.7],
      8,
      () => b.hue(a + 0.2),
      (t) => fade(t) * (b.dark ? 0.85 : 0.45),
    );
    const shade = deepen(b.hue(a + 0.3), b.dark ? 0.9 : 0.6);
    const layers = [
      b.grad([-60, -80, 60, 90], 6, (t) => b.hue(a + t * 0.45)),
      b.grad([50, 70, 110], 7, () => b.hue(a + 0.55), fade),
      b.grad(
        [-30, -36, 142],
        8,
        () => shade,
        (t) => Math.max(0, (t - 0.35) / 0.65) ** (b.dark ? 1 : 1.7) * 0.9,
      ),
      b.grad(
        [-36, -42, 72],
        8,
        () => b.tint,
        (t) => fade(t) * 0.85,
      ),
    ];
    return b.def((id) =>
      el(
        "g",
        { id },
        el("circle", { r: unit * 1.7, fill: halo }),
        el("g", { "clip-path": `url(#${clip})` }, ...layers.map(rect)),
      ),
    );
  });
  // The family throws balls at the canvas, large ones first, keeping those that find room.
  const reach = Math.hypot(b.w, b.h) / 2;
  const balls: [x: number, y: number, r: number][] = [];
  for (let i = 0; i < 260; i++) {
    const r = Math.max(48, 175 * 0.986 ** i);
    const [x, y] = [b.f.range(-reach, reach), b.f.range(-reach, reach)];
    if (balls.every(([u, v, q]) => Math.hypot(x - u, y - v) > (r + q) * 1.12))
      balls.push([x, y, r]);
  }
  // The item turns, slides and sizes the cluster as one.
  const turn = b.drift[1] * 1.1;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const zoom = 1 + b.drift[3] * 0.3;
  balls.forEach(([u, v, q], i) => {
    const r = q * zoom;
    const x = b.w / 2 + (u * cos - v * sin) * zoom + b.drift[2] * b.w * 0.12;
    const y = b.h / 2 + (u * sin + v * cos) * zoom;
    if (x > -r && x < b.w + r && y > -r && y < b.h + r)
      b.add(
        el("use", {
          href: `#${cycle(kinds, i)}`,
          transform: `translate(${r1(x)} ${r1(y)}) scale(${Math.round(r * 10) / 1000})`,
        }),
      );
  });
}
