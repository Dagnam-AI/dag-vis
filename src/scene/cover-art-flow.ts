import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, dusk, mixLab, r1, smoothPath } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";
import { shiftLab } from "./cover-palettes.js";

/** The flowing looks: waves, layers and ribbons across the whole canvas. */

/** Big wavy shapes entering from the edges, each with the same few colours run its own way. */
export function blobs(b: Brush): void {
  const d = Math.hypot(b.w, b.h);
  const from = b.f.range(0, 0.55) + b.drift[0] * 0.25;
  const span = b.f.range(0.4, 0.55);
  const colour = (t: number): Lab => {
    const c = b.hue(from + span * t);
    return shiftLab(mixLab(c, b.tint, 0.1), 0, 1.04, 0.02);
  };
  // On a dark page every shape is a fold lit along its edge that falls into shadow behind it.
  const fold = (t: number, z: number): Lab =>
    dusk(b.hue(from + span * t + z * 0.3), Math.min(1, z * 1.35));
  b.fill(
    b.grad([0, 0, b.w, b.h], 7, (t) => (b.dark ? fold(t, 0.45) : colour(t))),
  );
  const turn = b.f.range(0, 360);
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a =
      ((turn + i * 137.5 + b.f.range(-20, 20) + b.jig(34) + b.drift[1] * 70) *
        Math.PI) /
      180;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    // A wavy half plane whose edge crosses the canvas `off` from its centre.
    const off = d * (0.17 - i * 0.018 + b.f.range(0.02, 0.15) + b.jig(0.08));
    const amp = d * b.f.range(0.07, 0.13);
    const wave = d * b.f.range(0.5, 0.75);
    const phase = b.f.range(0, 6.28) + b.drift[2] * 3;
    const at = (out: number, along: number): [number, number] => [
      b.w / 2 + cos * out - sin * along,
      b.h / 2 + sin * out + cos * along,
    ];
    const edge = Array.from({ length: 13 }, (_, q) => {
      const u = ((q - 6) / 6) * d * 0.85;
      return at(
        off +
          amp * Math.sin((u / wave) * 6.283 + phase) +
          amp * 0.45 * Math.sin((u / wave) * 3.4 + phase * 2.1),
        u,
      );
    });
    const far = [at(d * 1.3, d * 0.85), at(d * 1.3, -d * 0.85)]
      .map((p) => p.map(r1).join(" "))
      .join("L");
    const run = a + b.f.range(-0.9, 0.9) + (i % 2 ? Math.PI : 0);
    const [cx, cy] = at(d * 0.28, 0);
    const [dx, dy] = [Math.cos(run) * d * 0.24, Math.sin(run) * d * 0.24];
    b.add(
      el("path", {
        d: `${smoothPath(edge)}L${far}Z`,
        fill: b.dark
          ? b.grad(
              [
                ...at(off - amp * 1.4, -d * 0.1),
                ...at(off + d * 0.34, d * 0.1),
              ],
              8,
              (z) => fold(i / (count - 1), z),
            )
          : b.grad([cx - dx, cy - dy, cx + dx, cy + dy], 7, colour),
      }),
    );
  }
}

/** Cut-paper waves stepping through the palette, each casting a soft shadow on the next. */
export function paper(b: Brush): void {
  const count = b.f.int(6, 8);
  const from = b.f.range(0, 0.2) + b.drift[0] * 0.2;
  const tilt = b.f.range(-0.2, 0.2) + b.drift[1] * 0.45;
  const p1 = b.f.range(0, 6.28) + b.drift[2] * 3.2;
  const p2 = b.f.range(0, 6.28) + b.drift[3] * 2.6;
  const layer = (t: number): Lab => {
    const c = b.hue(from + (1 - t) * 0.95);
    return b.dark ? c : mixLab(c, b.tint, 0.45 * (1 - t) ** 1.2);
  };
  b.fill(
    b.grad([0, 0, b.w * 0.4, b.h], 4, (t) =>
      b.dark
        ? dusk(layer(0), 0.9 - t * 0.3)
        : shiftLab(layer(0), 0, 1, 0.03 - t * 0.05),
    ),
  );
  const shade = b.hex(b.dark ? b.ink : deepen(layer(0.5), 0.7));
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const y0 = b.h * (0.02 + 0.9 * t ** 0.95);
    const amp = b.h * (0.07 + 0.09 * Math.sin(t * 2.6 + p2));
    const edge = Array.from({ length: 11 }, (_, q): [number, number] => {
      const x = (q - 1) / 8;
      return [
        x * b.w,
        y0 +
          tilt * b.h * (x - 0.5) +
          amp * Math.sin(x * 5.2 + p1 + t * 2.4) +
          amp * 0.55 * Math.sin(x * 9.1 + p2 - t * 3.1),
      ];
    });
    const id = b.def((name) =>
      el("path", {
        id: name,
        d: `${smoothPath(edge)}V${r1(b.h * 1.4)}H${r1(-b.w * 0.2)}Z`,
      }),
    );
    // Four faint copies climbing off the edge read as a blurred shadow, with no filter.
    b.add(
      ...[13, 9, 5.5, 2.5].map((y) =>
        el("use", {
          href: `#${id}`,
          y: -y,
          fill: shade,
          "fill-opacity": b.dark ? 0.17 : 0.08,
        }),
      ),
      el("use", {
        href: `#${id}`,
        // On a dark page the sheets are lit from behind: bright at the edge, dark below it.
        fill: b.grad(
          b.dark
            ? [0, y0 - amp, b.w * 0.05, y0 + b.h * 0.24]
            : [0, y0 - amp, b.w * 0.3, y0 + b.h * 0.32],
          b.dark ? 7 : 4,
          (z) =>
            b.dark
              ? dusk(layer(t), 0.05 + 0.68 * z ** 0.9)
              : shiftLab(layer(t), 0, 1.04, 0.035 - 0.1 * z),
        ),
        ...(b.dark && {
          stroke: b.hex(mixLab(layer(t), b.tint, 0.35)),
          "stroke-width": 2,
          "stroke-opacity": 0.7,
        }),
      }),
    );
  }
}

/** Bands that turn over as they cross: many strokes between two edges that swap places. */
export function ribbons(b: Brush): void {
  const strands = 22;
  const from = b.f.next() + b.drift[0] * 0.3;
  const waves = b.f.range(0.95, 1.35) * (1 + b.drift[3] * 0.4);
  const p = b.f.range(0, 6.28) + b.drift[1] * 4;
  const apart = b.f.range(1.5, 2.3) + b.drift[2] * 0.8;
  const amp = b.f.range(78, 104);
  const edge = (x: number, side: number): number =>
    amp * (1 - side * 0.35) * Math.sin(x * waves * 6.283 + p + side * apart) +
    side * 46;
  const xs = Array.from({ length: 12 }, (_, i) => (i - 1) / 9);
  const gap = Math.max(...xs.map((x) => Math.abs(edge(x, 1) - edge(x, 0))));
  const width = r1((gap / strands) * 1.5 + 1.5);
  const paths = Array.from({ length: strands }, (_, i) => {
    const s = i / (strands - 1);
    const d = smoothPath(
      xs.map((x) => [x * b.w, edge(x, 0) * (1 - s) + edge(x, 1) * s]),
    );
    const stroke = b.grad([0, 0, b.w, 0], 9, (x) => {
      // Which face shows, -1..1, from which edge is on top; it is thin where it turns.
      const face = (edge(x, 1) - edge(x, 0)) / gap;
      const base = b.hue(from + x * 0.8 + s * 0.3 + (face < 0 ? 0.35 : 0));
      const lit =
        face < 0 ? -0.2 : 0.75 * Math.sin(s * 3.14) * Math.min(1, face * 1.6);
      const shaded = deepen(
        base,
        Math.max(0, 0.42 - Math.abs(face) * 0.9) +
          (face < 0 ? 0.18 : 0) +
          (b.dark ? 0.2 : 0),
      );
      return lit > 0
        ? mixLab(shaded, b.tint, lit * (b.dark ? 0.32 : 0.62))
        : shaded;
    });
    return el("path", { d, stroke });
  });
  const band = b.def((id) =>
    el("g", { id, fill: "none", "stroke-width": width }, ...paths),
  );
  const under = b.def((id) =>
    el("path", {
      id,
      d: smoothPath(xs.map((x) => [x * b.w, (edge(x, 0) + edge(x, 1)) / 2])),
      fill: "none",
      stroke: b.hex(b.dark ? b.ink : deepen(b.hue(from), 0.6)),
    }),
  );
  b.fill(
    b.grad([0, 0, b.w * 0.3, b.h], 4, (t) =>
      b.dark
        ? mixLab(b.page, deepen(b.hue(from + 0.3), 0.8), 0.6 * (1 - t))
        : mixLab(b.page, b.hue(from + 0.3 + t * 0.3), 0.16),
    ),
  );
  const pitch = b.f.range(128, 160);
  const angle = b.f.range(-8, 8) + b.drift[2] * 26;
  // Tilted, the bands have to reach past the canvas's corners.
  const over = (b.w / 2) * Math.abs(Math.sin((angle * Math.PI) / 180)) + 110;
  const top = b.f.range(-60, 0) + b.drift[3] * 90 - over;
  const rows = Math.ceil((b.h + over - top) / pitch) + 1;
  const items: string[] = [];
  for (let i = 0; i < rows; i++) {
    const at = {
      x: r1((i % 2 ? 1 : -1) * b.jig(b.w * 0.02)),
      y: r1(top + i * pitch),
    };
    items.push(
      ...[98, 84, 70, 56, 42, 28].map((w) =>
        el("use", {
          href: `#${under}`,
          ...at,
          y: at.y + 26,
          "stroke-width": w,
          "stroke-opacity": b.dark ? 0.11 : 0.035,
        }),
      ),
      el("use", { href: `#${band}`, ...at }),
    );
  }
  b.add(
    el(
      "g",
      { transform: `rotate(${r1(angle)} ${r1(b.w / 2)} ${r1(b.h / 2)})` },
      ...items,
    ),
  );
}
