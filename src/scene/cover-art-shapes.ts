import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, mixLab, r1 } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";
import { cycle } from "./cover-palettes.js";

/** The shape looks: crisp repeated forms. Each form is drawn once in `<defs>` and placed by `<use>`. */

const rad = (degrees: number): number => (degrees * Math.PI) / 180;

/** A group turned by `angle` degrees about the canvas's middle, whose origin is the focal point's shift. */
const turned = (b: Brush, angle: number, items: string[]): void => {
  b.add(
    el(
      "g",
      {
        transform: `translate(${r1(b.w / 2)} ${r1(b.h / 2)}) rotate(${r1(angle)})`,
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
  const pale = mixLab(colour, b.tint, b.dark ? 0.7 : 0.6);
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
  const gap = width * 0.26;
  const angle = b.f.pick([0, 30, -30, 38, -38]) + b.drift[1] * 14;
  const reach = Math.hypot(b.w, b.h) / 2 + width;
  const from = b.f.next() + b.drift[0] * 0.35;
  // Eight colourings, each a run of the palette, light end up or down.
  const paints = Array.from({ length: 8 }, (_, i) => {
    const a = from + i * 0.236;
    return b.grad([0, 0, 0, width * 3.2], 5, (t) =>
      b.hue(a + 0.26 * (i % 2 ? 1 - t : t)),
    );
  });
  const columns = Math.ceil(reach / (width + gap));
  const items: string[] = [];
  let drawn = 0;
  for (let i = -columns; i <= columns; i++) {
    const x = i * (width + gap) - width / 2;
    let y = -reach * 1.1 - b.f.range(0, width * 4) + b.jig(width * 1.3);
    while (y < reach) {
      const length = width * b.f.range(2.2, 4.6);
      if (
        visible(b, angle, x + width / 2, y + length / 2, length / 2 + width / 2)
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
  turned(b, angle, items);
}

/** Capsules sinking in steps towards one end, like wells seen from above. */
export function capsules(b: Brush): void {
  const width = b.f.range(108, 146);
  const length = width * b.f.range(2.4, 3.1);
  const gap = width * 0.06;
  const angle = b.f.pick([0, 90, 28, -28, 35]) + b.drift[1] * 12;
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
  const reach = Math.hypot(b.w, b.h) / 2 + length;
  const items: string[] = [];
  const [nx, ny] = [Math.ceil(reach / width), Math.ceil(reach / length)];
  for (let i = -nx; i <= nx; i++)
    for (let j = -ny; j <= ny; j++) {
      const x = i * (width + gap) + dx;
      const y = (j + (i % 2 ? 0.5 : 0)) * (length + gap) + dy;
      const kind = cycle(kinds, i * 2 + j * 3 + b.f.int(0, 1));
      if (visible(b, angle, x, y, length / 2))
        items.push(el("use", { href: `#${kind}`, x: r1(x), y: r1(y) }));
    }
  turned(b, angle, items);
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
  const row = b.f.range(150, 196);
  const r = row * 0.79;
  const length = r * b.f.range(2.4, 2.9);
  const angle = b.f.range(-30, 30) + b.drift[1] * 22;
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

/** Two wings of overlapping blades around the cover's focal point, the hue turning with them. */
export function fan(b: Brush): void {
  const blades = b.f.int(20, 24);
  const sweep = b.f.range(142, 168);
  const start = b.f.range(0, 360) + b.drift[1] * 70;
  const from = b.f.next() + b.drift[0] * 0.3;
  const step = sweep / blades;
  const length = Math.hypot(b.w, b.h) * b.f.range(0.52, 0.62);
  const r = length * Math.tan(rad(step * 1.9));
  const k = length - r;
  const blade = b.def((id) =>
    el("path", {
      id,
      d: `M0 0L${r1(k)} ${r1(-r)}A${r1(r)} ${r1(r)} 0 0 1 ${r1(k)} ${r1(r)}Z`,
    }),
  );
  const [x, y] = [
    b.w / 2 + (b.at[0] - b.w / 2) * 0.5,
    b.h / 2 + (b.at[1] - b.h / 2) * 0.5,
  ];
  for (let wing = 0; wing < 2; wing++)
    for (let i = 0; i < blades; i++) {
      const t = i / (blades - 1);
      const colour = b.hue(from + wing * 0.45 + t * 0.75);
      // Across a blade: shade where the next one lies on it, the colour, a pale edge.
      const paint = b.grad([k, r, k, -r], 4, (z) =>
        z < 0.55
          ? mixLab(deepen(colour, b.dark ? 0.75 : 0.45), colour, z / 0.55)
          : mixLab(colour, b.tint, ((z - 0.55) / 0.45) ** 1.6 * 0.7),
      );
      const size = 0.76 + 0.24 * Math.sin(Math.PI * t) ** 0.7;
      b.add(
        el("use", {
          href: `#${blade}`,
          fill: paint,
          transform: `translate(${r1(x)} ${r1(y)}) rotate(${r1(start + wing * 180 + i * step)}) scale(${Math.round(size * 1000) / 1000})`,
        }),
      );
    }
}

/** Tall light tubes changing colour along their length, glowing onto the ground. */
export function bars(b: Brush): void {
  const count = Math.round((b.w * 0.86) / b.f.range(74, 98));
  const width = (b.w * 0.86) / count;
  const [left, top, height] = [b.w * 0.07, b.h * 0.07, b.h * 0.86];
  const from = b.f.next() + b.drift[0] * 0.35;
  for (const [x, t] of [
    [0.15, 0.1],
    [0.5, 0.5],
    [0.85, 0.9],
  ] as const) {
    const glow = b.hue(from + t);
    b.fill(
      b.grad(
        [x * b.w, b.h / 2, b.w * 0.42],
        8,
        () => glow,
        (z) => (1 - z * z) ** 2 * (b.dark ? 0.6 : 0.45),
      ),
    );
  }
  // One cross-section shared by every tube.
  const sheen = b.def((id) =>
    el(
      "linearGradient",
      { id },
      ...(
        [
          [0, b.ink, b.dark ? 0.5 : 0.2],
          [0.22, b.ink, 0],
          [0.34, b.tint, 0.4],
          [0.52, b.tint, 0],
          [0.78, b.ink, 0],
          [1, b.ink, b.dark ? 0.55 : 0.24],
        ] as const
      ).map(([offset, colour, opacity]) =>
        el("stop", {
          offset,
          "stop-color": b.hex([...colour]),
          "stop-opacity": opacity,
        }),
      ),
    ),
  );
  for (let i = 0; i < count; i++) {
    let y = top - height * b.f.range(0, 0.3) + b.jig(height * 0.24);
    while (y < top + height) {
      const length = height * b.f.range(0.34, 0.66);
      const [y1, y2] = [Math.max(y, top), Math.min(y + length, top + height)];
      const a = from + b.f.next() + b.jig(0.2);
      const run = b.f.range(0.28, 0.5) * b.f.pick([1, -1]);
      const up = b.f.int(0, 1) === 1;
      y += length * 0.985 - width * 0.4;
      if (y2 - y1 < width * 1.25) continue;
      const paint = b.grad([0, y1, 0, y2], 7, (z) => {
        const e = up ? 1 - z : z;
        const lit = mixLab(
          b.hue(a + run * z),
          b.tint,
          0.8 * Math.max(0, 1 - e * 2.6) ** 1.5,
        );
        return deepen(
          lit,
          (b.dark ? 0.85 : 0.35) * Math.max(0, e * 1.9 - 0.9) ** 1.3,
        );
      });
      const box = {
        x: r1(left + i * width),
        y: r1(y1),
        width: r1(width),
        height: r1(y2 - y1),
        rx: r1(width / 2),
      };
      b.add(
        el("rect", { ...box, fill: paint }),
        el("rect", { ...box, fill: `url(#${sheen})` }),
      );
    }
  }
}
