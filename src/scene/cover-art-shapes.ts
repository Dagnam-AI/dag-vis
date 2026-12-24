import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, dusk, mixLab, r1 } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";
import { cycle } from "./cover-palettes.js";

/** The shape looks: crisp repeated forms. Each form is drawn once in `<defs>` and placed by `<use>`. */

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** A group turned by `angle` degrees and sized by `zoom` about the canvas's middle. */
const turned = (b: Brush, angle: number, items: string[], zoom = 1): void => {
  b.add(
    el(
      "g",
      {
        transform: `translate(${r1(b.w / 2)} ${r1(b.h / 2)}) rotate(${r1(angle)})${zoom === 1 ? "" : ` scale(${Math.round(zoom * 1000) / 1000})`}`,
      },
      ...items,
    ),
  );
};

/** Whether a form of half-length `reach` centred at (x, y) in the turned group can touch the canvas. */
const visible = (
  b: Brush,
  angle: number,
  x: number,
  y: number,
  reach: number,
): boolean => {
  const [cos, sin] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  return (
    Math.abs(x * cos - y * sin) < b.w / 2 + reach &&
    Math.abs(x * sin + y * cos) < b.h / 2 + reach
  );
};

/** Step `t` of a nest, 0 the rim and 1 the heart: pale, then the colour, then deep. */
function nested(b: Brush, colour: Lab, t: number): Lab {
  // On a dark page the nest is lit from inside: a deep rim, then the colour, then a bright heart.
  if (b.dark)
    return t < 0.55
      ? mixLab(dusk(colour, 0.75), colour, (t / 0.55) ** 1.2)
      : mixLab(colour, b.tint, ((t - 0.55) / 0.45) ** 1.3 * 0.75);
  const pale = mixLab(colour, b.tint, 0.6);
  return t < 0.42
    ? mixLab(pale, colour, t / 0.42)
    : mixLab(
        deepen(colour, ((t - 0.42) / 0.58) ** 1.2 * 0.8),
        b.ink,
        ((t - 0.42) / 0.58) ** 2 * 0.6,
      );
}

/** Two-tone pills of different lengths, packed on a slant and cropped by the frame. */
export function pills(b: Brush): void {
  const width = b.f.range(92, 124);
  // Sizing the finished pack keeps its layout the family's: another width would deal it afresh.
  const zoom = 1 + b.drift[3] * 0.3;
  const gap = width * 0.26;
  const angle = b.f.pick([0, 30, -30, 38, -38]) + b.drift[1] * 50;
  const reach = Math.hypot(b.w, b.h) / 2 / 0.7 + width;
  const from = b.f.next() + b.drift[0] * 0.35;
  // Eight colourings, each a run of the palette, light end up or down.
  const paints = Array.from({ length: 8 }, (_, i) => {
    const a = from + i * 0.236;
    return b.grad([0, 0, 0, width * 3.2], 5, (t) => {
      const e = i % 2 ? 1 - t : t;
      const colour = b.hue(a + 0.26 * e);
      // On a dark page a pill is a light trail: bright at one end, gone at the other.
      return b.dark ? dusk(colour, e ** 1.3 * 0.85) : colour;
    });
  });
  const columns = Math.ceil(reach / (width + gap));
  const items: string[] = [];
  let drawn = 0;
  for (let i = -columns; i <= columns; i++) {
    const x = i * (width + gap) - width / 2;
    let y = -reach * 1.1 - b.f.range(0, width * 4) + b.jig(width * 3);
    while (y < reach) {
      const length = width * b.f.range(2.2, 4.6);
      if (
        visible(
          b,
          angle,
          (x + width / 2) * zoom,
          (y + length / 2) * zoom,
          ((length + width) / 2) * zoom,
        )
      )
        items.push(
          el("rect", {
            x: 0,
            width: r1(width),
            height: r1(length),
            rx: r1(width / 2),
            fill: cycle(paints, drawn),
            transform: `translate(${r1(x)} ${r1(y)})`,
          }),
        );
      drawn += 3;
      y += length + gap;
    }
  }
  turned(b, angle, items, zoom);
}

/** Capsules sinking in steps towards one end, like wells seen from above. */
export function capsules(b: Brush): void {
  const width = b.f.range(108, 146);
  const zoom = 1 + b.drift[3] * 0.35;
  const length = width * b.f.range(2.4, 3.1);
  const gap = width * 0.06;
  const angle = b.f.pick([0, 90, 28, -28, 35]) + b.drift[1] * 55;
  const from = b.f.next() + b.drift[0] * 0.35;
  const steps = 9;
  const kinds = Array.from({ length: 6 }, (_, k) =>
    b.def((id) => {
      const [side, end] = [b.f.range(-0.5, 0.5), k % 2 ? 1 : -1];
      const nest = Array.from({ length: steps }, (_, s) => {
        const t = s / (steps - 1);
        const [w, l] = [width * (1 - 0.84 * t), length * (1 - 0.74 * t)];
        return el("rect", {
          x: r1(-w / 2 + (side * (width - w)) / 2),
          y: r1(-l / 2 + (end * 0.86 * (length - l)) / 2),
          width: r1(w),
          height: r1(l),
          rx: r1(w / 2),
          fill: b.hex(nested(b, b.hue(from + k * 0.29 + t * 0.3), t)),
        });
      });
      return el("g", { id }, ...nest);
    }),
  );
  const dx = (b.at[0] - b.w / 2) * 0.3;
  const dy = (b.at[1] - b.h / 2 + b.drift[2] * length * 0.5) * 0.5;
  const reach = Math.hypot(b.w, b.h) / 2 / 0.65 + length;
  const items: string[] = [];
  const [nx, ny] = [Math.ceil(reach / width), Math.ceil(reach / length)];
  for (let i = -nx; i <= nx; i++)
    for (let j = -ny; j <= ny; j++) {
      const x = i * (width + gap) + dx;
      const y = (j + (i % 2 ? 0.5 : 0)) * (length + gap) + dy;
      const kind = cycle(kinds, i * 2 + j * 3 + b.f.int(0, 1));
      if (visible(b, angle, x * zoom, y * zoom, (length / 2) * zoom))
        items.push(el("use", { href: `#${kind}`, x: r1(x), y: r1(y) }));
    }
  turned(b, angle, items, zoom);
}

/** The outline of a drop: a circle of radius `r` at the origin drawn out to a round tip at `length`. */
function drop(r: number, tip: number, length: number): string {
  const s = (r - tip) / length;
  const c = Math.sqrt(1 - s * s);
  const xy = (x: number, y: number): string => `${r1(x)} ${r1(y)}`;
  return `M${xy(r * s, -r * c)}L${xy(length + tip * s, -tip * c)}A${r1(tip)} ${r1(tip)} 0 0 1 ${xy(length + tip * s, tip * c)}L${xy(r * s, r * c)}A${r1(r)} ${r1(r)} 0 1 1 ${xy(r * s, -r * c)}Z`;
}

/** Drops locked together head to tail, each a nest of steps closing on its tip. */
export function petals(b: Brush): void {
  const row = b.f.range(150, 196) * (1 + b.drift[3] * 0.3);
  const r = row * 0.79;
  const length = r * b.f.range(2.4, 2.9);
  const angle = b.f.range(-30, 30) + b.drift[1] * 60;
  const from = b.f.next() + b.drift[0] * 0.35;
  const steps = 9;
  const kinds = Array.from({ length: 6 }, (_, k) =>
    b.def((id) => {
      const nest = Array.from({ length: steps }, (_, s) => {
        const t = s / (steps - 1);
        const head = r * (1 - 0.82 * t);
        const end = length * (1 - 0.03 * t) - r * 0.05 * t;
        const x = (end - head * 1.3) * t;
        const tip = Math.min(r * 0.1 * (1 - 0.5 * t), head * 0.9);
        return el("path", {
          transform: `translate(${r1(x)})`,
          d: drop(head, tip, Math.max(end - x, head * 1.05)),
          fill: b.hex(
            nested(b, b.hue(from + k * 0.23 + (k % 2 ? 0.3 : -0.3) * t), t),
          ),
        });
      });
      return el("g", { id }, ...nest);
    }),
  );
  const pitch = length + r * 1.12;
  const phase = b.f.range(-0.5, 0.5) + b.drift[2] * 0.4;
  const reach = Math.hypot(b.w, b.h) / 2 + length;
  const [nx, ny] = [Math.ceil(reach / pitch) + 1, Math.ceil(reach / row)];
  const items: string[] = [];
  for (let i = -nx; i <= nx; i++)
    for (let j = -ny; j <= ny; j++) {
      const flip = j % 2 !== 0;
      const x = (i + phase) * pitch + (flip ? length * 0.98 : 0);
      const y = j * row;
      const middle = x + (flip ? -length / 2 : length / 2);
      if (visible(b, angle, middle, y, length / 2 + r))
        items.push(
          el("use", {
            href: `#${cycle(kinds, j + i * 2)}`,
            transform: `translate(${r1(x)} ${r1(y)})${flip ? " scale(-1 1)" : ""}`,
          }),
        );
    }
  turned(b, angle, items);
}

/** A rosette of overlapping blades around the cover's focal point, the hue turning with them. */
export function fan(b: Brush): void {
  const blades = b.f.int(26, 32);
  const step = 360 / blades;
  const start = b.f.range(0, 360) + b.drift[1] * 160;
  const from = b.f.next() + b.drift[0] * 0.3;
  const lobes = b.f.int(2, 3);
  const length =
    Math.hypot(b.w, b.h) * (b.f.range(0.46, 0.56) + b.drift[3] * 0.14);
  const spread = 1.9;
  // The round end sits at `k`; its radius is the blade's half width there.
  const k = length / (1 + Math.tan(rad(step * spread)));
  const r = length - k;
  const outline = b.def((id) =>
    el("path", {
      id,
      d: `M0 0L${r1(k)} ${r1(-r)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(k)} ${r1(r)}Z`,
    }),
  );
  const items = Array.from({ length: blades }, (_, i) => {
    const t = i / blades;
    // Once out along the palette and back, so the last blade meets the first.
    const colour = b.hue(from + t * 2);
    // Across a blade: shade where the next one lies on it, the colour, a lit edge.
    const paint = b.grad([k, r, k, -r], 5, (z) =>
      b.dark
        ? z < 0.7
          ? dusk(colour, 0.95 - z * 0.5)
          : mixLab(
              dusk(colour, 0.6 * (1 - (z - 0.7) / 0.3)),
              b.tint,
              ((z - 0.7) / 0.3) ** 2 * 0.3,
            )
        : z < 0.55
          ? mixLab(deepen(colour, 0.45), colour, z / 0.55)
          : mixLab(colour, b.tint, ((z - 0.55) / 0.45) ** 1.6 * 0.7),
    );
    const size = 0.86 + 0.14 * Math.sin(2 * Math.PI * t * lobes);
    return el("use", {
      href: `#${outline}`,
      fill: paint,
      transform: `rotate(${r1(i * step)}) scale(${Math.round(size * 1000) / 1000})`,
    });
  });
  // Every blade lies on the one before it, the first on the last too: the first three are
  // drawn again over the last, up to where the fourth begins. The third goes a little
  // further than the others, so their cut edges never show.
  const upTo = (angle: number, ...content: string[]): string => {
    const clip = b.def((id) =>
      el(
        "clipPath",
        { id },
        el("rect", {
          x: r1(-2 * length),
          y: r1(-2 * length),
          width: r1(4 * length),
          height: r1(2 * length),
          transform: `rotate(${r1(angle)})`,
        }),
      ),
    );
    return el("g", { "clip-path": `url(#${clip})` }, ...content);
  };
  const [x, y] = [
    b.w / 2 + (b.at[0] - b.w / 2) * 0.6 + b.drift[2] * b.w * 0.16,
    b.h / 2 + (b.at[1] - b.h / 2) * 0.6,
  ];
  b.add(
    el(
      "g",
      { transform: `translate(${r1(x)} ${r1(y)}) rotate(${r1(start)})` },
      ...items,
      upTo(step * 0.95, ...items.slice(0, 2)),
      upTo(step * 1.03, ...items.slice(2, 3)),
    ),
  );
}

/** A row of tall light tubes rising and falling in a wave, each one run of colour. */
export function bars(b: Brush): void {
  const pitch = b.f.range(84, 112) * (1 + b.drift[3] * 0.3);
  const width = pitch * 0.72;
  const half = Math.ceil(b.w / pitch / 2);
  const from = b.f.next() + b.drift[0] * 0.35;
  const phase = b.f.range(0, 6.28) + b.drift[1] * 5;
  const waves = b.f.range(3, 6) * (1 + b.drift[2] * 0.4);
  const sheen = b.def((id) =>
    el(
      "linearGradient",
      { id },
      ...(
        [
          [0, 0],
          [0.3, b.dark ? 0.35 : 0.5],
          [0.55, 0],
        ] as const
      ).map(([offset, opacity]) =>
        el("stop", {
          offset,
          "stop-color": b.hex(b.tint),
          "stop-opacity": opacity,
        }),
      ),
    ),
  );
  for (let i = -half; i <= half; i++) {
    const u = 0.5 + (i * pitch) / b.w;
    const wave = Math.sin(u * waves + phase) + 0.5 * Math.sin(u * 9 - phase);
    const tall = b.h * (0.56 + 0.2 * wave + b.jig(0.06));
    const middle = b.h * (0.5 + 0.12 * Math.sin(u * 5 + phase * 0.7));
    const [y1, y2] = [middle - tall / 2, middle + tall / 2];
    const a = from + u * 0.9;
    // Lit at the top; on a dark page it burns down into the ground, on a light one it deepens.
    const colour = (z: number): Lab => {
      const c = b.hue(a + z * 0.4);
      return b.dark
        ? mixLab(
            dusk(c, z ** 1.4 * 0.95),
            b.tint,
            Math.max(0, 1 - z * 4) ** 1.5 * 0.7,
          )
        : mixLab(c, b.tint, Math.max(0, 1 - z * 2) ** 1.5 * 0.6);
    };
    const box = {
      x: r1(b.w / 2 + i * pitch - width / 2),
      y: r1(y1),
      width: r1(width),
      height: r1(tall),
      rx: r1(width / 2),
    };
    b.add(
      el("circle", {
        cx: r1(box.x + width / 2),
        cy: r1(y1 + width / 2),
        r: r1(width * 1.9),
        fill: b.grad(
          [box.x + width / 2, y1 + width / 2, width * 1.9],
          6,
          () => b.hue(a),
          (z) => (1 - z * z) ** 2 * (b.dark ? 0.4 : 0.22),
        ),
      }),
      el("rect", { ...box, fill: b.grad([0, y1, 0, y2], 8, colour) }),
      el("rect", { ...box, fill: `url(#${sheen})` }),
    );
  }
}
