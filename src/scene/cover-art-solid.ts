import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, mixLab, r1 } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";
import { cycle } from "./cover-palettes.js";

/** The looks with volume: round bodies shaded by nested strokes, with no filter. */

/** A calm ground in the palette's colours under a solid. */
function ground(b: Brush, from: number): void {
  b.fill(
    b.grad([0, 0, b.w * 0.6, b.h], 5, (t) => {
      const colour = b.hue(from + t * 0.35);
      return b.dark
        ? mixLab(b.page, deepen(colour, 0.8), 0.55 * (1 - t))
        : mixLab(b.page, colour, 0.22);
    }),
  );
}

/**
 * The layers of a tube seen from above, widest first: `[share of the width, light]`, light
 * -1 (the shaded rim) to 1 (the highlight). Each is drawn a little nearer the light.
 */
const LAYERS: readonly (readonly [number, number])[] = [
  [1.12, -0.75],
  [0.86, -0.38],
  [0.7, -0.08],
  [0.52, 0.12],
  [0.35, 0.34],
  [0.2, 0.58],
  [0.08, 0.8],
];

/** `colour` in `light` (-1..1). */
const lit = (b: Brush, colour: Lab, light: number): Lab =>
  light < 0
    ? deepen(colour, -light * (b.dark ? 0.78 : 0.55))
    : mixLab(colour, b.tint, light);

/** The halves of a ring overlap by this much, so no hairline shows where they meet. */
const SEAM = 4;

/** Chains of thick linked rings, a colour sweep on every one. */
export function rings(b: Brush): void {
  const r = b.f.range(142, 190) * (1 + b.drift[3] * 0.25);
  const thick = r * 0.6;
  const [pitch, row] = [r * 1.36, r * 1.62];
  const angle = b.f.range(0, 180) + b.drift[1] * 80;
  const from = b.f.next() + b.drift[0] * 0.35;
  const turn = (angle * Math.PI) / 180;
  // The light stays at the canvas's upper left however the chain is turned.
  const light = [
    -0.7 * Math.cos(turn) - 0.7 * Math.sin(turn),
    0.7 * Math.sin(turn) - 0.7 * Math.cos(turn),
  ] as const;
  const shade = b.dark ? b.ink : deepen(b.hue(from), 0.75);
  // Each half of a ring is its own clip: the links go over on one side and under on the other.
  const halves = [-1, 1].map((side) =>
    b.def((id) =>
      el(
        "clipPath",
        { id },
        el("rect", {
          x: r1(-2 * r),
          y: r1(side < 0 ? -2 * r : -SEAM),
          width: r1(4 * r),
          height: r1(2 * r + SEAM),
        }),
      ),
    ),
  );
  // The shadow fades out towards the axis, where its half ends beside the next link.
  const cast = b.grad(
    [0, -r, 0, r],
    10,
    () => shade,
    (t) => Math.min(1, Math.abs(2 * t - 1) / 0.6) * (b.dark ? 0.2 : 0.09),
  );
  const shadows = [1.5, 1.4, 1.3, 1.2, 1.1].map((share) =>
    el("circle", {
      cx: r1(-light[0] * thick * 0.14),
      cy: r1(-light[1] * thick * 0.14),
      r: r1(r),
      stroke: cast,
      "stroke-width": r1(thick * share),
    }),
  );
  // A round body from three strokes: the colour, the shade of its two rims, and a highlight
  // that sits nearer the light, so outside on one side of the ring and inside on the other.
  const outer = r + thick / 2;
  const across =
    (peak: (x: number) => number) =>
    (t: number): number => {
      const x = ((t * outer * 1.2 - r) / thick) * 2;
      return Math.abs(x) > 1.35 ? 0 : peak(x);
    };
  const [lx, ly] = [light[0] * thick * 0.2, light[1] * thick * 0.2];
  const highlight = b.grad(
    [lx, ly, outer * 1.2],
    40,
    () => b.tint,
    across((x) => 0.8 * Math.exp(-((x * 2.6) ** 2))),
  );
  const kinds = Array.from({ length: 5 }, (_, k) => {
    const a = from + k * 0.37;
    const dim = deepen(b.hue(a + 0.15), b.dark ? 0.85 : 0.6);
    const strokes = [
      b.grad([-r, -r, r, r], 6, (t) =>
        deepen(b.hue(a + t * 0.34), b.dark ? 0.42 : 0),
      ),
      b.grad(
        [lx * 0.5, ly * 0.5, outer * 1.2],
        26,
        () => dim,
        across((x) => Math.min(0.92, Math.abs(x) ** 2.6 * 0.85)),
      ),
      highlight,
    ];
    const ring = b.def((id) =>
      el(
        "g",
        { id, fill: "none" },
        ...shadows,
        ...strokes.map((stroke) =>
          el("circle", { r: r1(r), stroke, "stroke-width": r1(thick) }),
        ),
      ),
    );
    return halves.map((clip) =>
      b.def((id) =>
        el(
          "g",
          { id, "clip-path": `url(#${clip})` },
          el("use", { href: `#${ring}` }),
        ),
      ),
    );
  });
  ground(b, from + 0.4);
  const reach = Math.hypot(b.w, b.h) / 2 + r * 1.5;
  const [nx, ny] = [Math.ceil(reach / pitch), Math.ceil(reach / row)];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const slide = b.drift[2] * pitch * 0.5;
  const items: string[] = [];
  for (let j = -ny; j <= ny; j++) {
    const offset = b.f.next() * pitch + slide;
    const cells = Array.from({ length: 2 * nx + 1 }, (_, i) => ({
      x: (i - nx) * pitch + offset,
      kind: cycle(kinds, i * 2 + j * 3),
    })).filter(
      ({ x }) =>
        Math.abs(x * cos - j * row * sin) < b.w / 2 + r * 1.45 &&
        Math.abs(x * sin + j * row * cos) < b.h / 2 + r * 1.45,
    );
    const place = (half: 0 | 1, list: typeof cells): void => {
      for (const { x, kind } of list)
        items.push(
          el("use", {
            href: `#${cycle(kind, half)}`,
            x: r1(x),
            y: r1(j * row),
          }),
        );
    };
    place(1, cells);
    place(0, [...cells].reverse());
  }
  b.add(
    el(
      "g",
      {
        transform: `translate(${r1(b.w / 2)} ${r1(b.h / 2)}) rotate(${r1(angle)})`,
      },
      ...items,
    ),
  );
}

/** A bundle of tubes running through one S-shaped bend, the colour stepping from tube to tube. */
export function tubes(b: Brush): void {
  const count = b.f.int(5, 7);
  const bend = b.f.range(104, 122) * (1 + b.drift[3] * 0.3);
  const thick = (bend * 1.5) / count;
  const half = b.f.range(60, 150) + b.drift[2] * 130;
  const flip = b.f.pick([1, -1]);
  const angle = b.f.range(-34, 34) + b.drift[1] * 75;
  const from = b.f.next() + b.drift[0] * 0.3;
  const far = 1400;
  // Straight in, half a turn, straight, half a turn the other way, straight out.
  const route = (k: number): string => {
    const [outer, inner] = [r1(bend + k), r1(bend - k)];
    return `M${far} ${r1(-2 * bend - k)}H${r1(-half)}A${outer} ${outer} 0 0 0 ${r1(-half)} ${r1(k)}H${r1(half)}A${inner} ${inner} 0 0 1 ${r1(half)} ${r1(2 * bend - k)}H${-far}`;
  };
  ground(b, from + 0.5);
  const turn = (angle * Math.PI) / 180;
  // Towards the light, in the turned and maybe mirrored group.
  const light = [
    flip * (-0.6 * Math.cos(turn) - 0.8 * Math.sin(turn)),
    0.6 * Math.sin(turn) - 0.8 * Math.cos(turn),
  ] as const;
  const shade = b.hex(b.dark ? b.ink : deepen(b.hue(from), 0.7));
  const whole = route(0);
  const items = [1.5, 1.42, 1.34, 1.26, 1.18, 1.1, 1.02].map((share) =>
    el("path", {
      d: whole,
      stroke: shade,
      "stroke-width": r1(bend * 1.5 * share),
      "stroke-opacity": b.dark ? 0.14 : 0.045,
      transform: `translate(${r1(-light[0] * 26)} ${r1(-light[1] * 26)})`,
    }),
  );
  for (let q = 0; q < count; q++) {
    const k = (q - (count - 1) / 2) * thick;
    const path = b.def((id) => el("path", { id, d: route(k) }));
    LAYERS.forEach(([share, glow], i) => {
      const near = i * thick * 0.03;
      items.push(
        el("use", {
          href: `#${path}`,
          x: r1(light[0] * near),
          y: r1(light[1] * near),
          stroke: b.grad([0, -2.4 * bend, bend, 2.4 * bend], 6, (t) =>
            lit(b, b.hue(from + t * 1.05 + (q / count) * 0.34), glow * 0.9),
          ),
          "stroke-width": r1(thick * share),
        }),
      );
    });
  }
  const [x, y] = [
    b.w / 2 + (b.at[0] - b.w / 2) * 0.35,
    b.h / 2 + (b.at[1] - b.h / 2) * 0.35,
  ];
  b.add(
    el(
      "g",
      {
        fill: "none",
        transform: `translate(${r1(x)} ${r1(y)}) rotate(${r1(angle)}) scale(${flip} 1)`,
      },
      ...items,
    ),
  );
}
