import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, mixLab, r1 } from "./cover-paint.js";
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
      (x + b.f.range(-0.12, 0.12) + b.jig(0.22) + b.drift[1] * 0.12) * b.w,
      (y + b.f.range(-0.12, 0.12) + b.jig(0.22) + b.drift[2] * 0.12) * b.h,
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
  const x = ax + (b.w / 2 - ax) * 0.35;
  const y = b.h * (0.5 + (ay / b.h - 0.5) * 1.3 + b.drift[1] * 0.12);
  const from = b.f.range(0, 0.25) + b.drift[0] * 0.25;
  const reach = Math.hypot(Math.max(x, b.w - x), Math.max(y, b.h - y));
  const radius = reach * (b.f.range(0.82, 1) + b.drift[2] * 0.16);
  b.fill(
    b.grad([x, y, radius], 24, (t) => {
      const k = t ** 0.9;
      const colour = b.hue(from + (b.dark ? 1 - k : k));
      if (b.dark)
        return k < 0.16
          ? mixLab(b.tint, colour, 0.3 + (0.7 * k) / 0.16)
          : k > 0.72
            ? mixLab(
                deepen(colour, (k - 0.72) / 0.28),
                b.page,
                ((k - 0.72) / 0.28) ** 2,
              )
            : colour;
      return k > 0.78 ? mixLab(colour, b.page, (k - 0.78) / 0.22) : colour;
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

/** Glowing discs of colour hanging over a calm ground. */
export function orb(b: Brush): void {
  const side = Math.min(b.w, b.h);
  const start = b.f.next() + b.drift[0] * 0.3;
  const [ax, ay] = b.at;
  const disc = (x: number, y: number, r: number, from: number): void => {
    b.fill(
      b.grad(
        [x, y, r * 2.1],
        9,
        () => b.hue(from + 0.2),
        (t) => fade(t) * (b.dark ? 0.75 : 0.55),
      ),
    );
    const clip = b.def((id) =>
      el("clipPath", { id }, el("circle", { cx: r1(x), cy: r1(y), r: r1(r) })),
    );
    const turn = b.f.range(0, 6.28) + b.drift[1] * 1.6;
    const base = b.grad([x, y - r, x, y + r], 6, (t) =>
      b.dark
        ? b.hue(from + t * 0.4)
        : mixLab(b.hue(from + t * 0.4), b.tint, 0.15),
    );
    const lights = [0, 1, 2].map((i) => {
      const a = turn + i * 2.1;
      const colour = b.hue(from + 0.3 + i * 0.24);
      return b.grad(
        [x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 1.15],
        7,
        () => colour,
        fade,
      );
    });
    // A sphere's light: a sheen up and to the left, and shade gathering on the far rim.
    const shade = deepen(b.hue(from + 0.3), 0.7);
    lights.push(
      b.grad(
        [x - r * 0.25, y - r * 0.3, r * 1.4],
        8,
        () => shade,
        (t) => Math.max(0, (t - 0.45) / 0.55) ** 2 * 0.75,
      ),
      b.grad(
        [x - r * 0.38, y - r * 0.44, r * 0.75],
        8,
        () => b.tint,
        (t) => fade(t) * 0.8,
      ),
    );
    b.add(
      el(
        "g",
        { "clip-path": `url(#${clip})` },
        ...[base, ...lights].map((fill) =>
          el("rect", {
            x: r1(x - r),
            y: r1(y - r),
            width: r1(2 * r),
            height: r1(2 * r),
            fill,
          }),
        ),
      ),
    );
  };
  const r = side * (b.f.range(0.34, 0.42) + b.drift[2] * 0.08);
  const [x, y] = [ax + (b.w / 2 - ax) * 0.3, ay + (b.h / 2 - ay) * 0.45];
  // The small one sits opposite the large one, on the far side of the canvas.
  disc(
    b.w - x + b.jig(b.w * 0.12),
    b.h - y + b.jig(b.h * 0.2),
    side * b.f.range(0.1, 0.2),
    start + 0.5,
  );
  disc(x, y, r, start);
}
