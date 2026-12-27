import { el } from "../core/svg.js";
import type { Lab } from "../core/color.js";
import { deepen, dusk, mixLab, r1 } from "./cover-paint.js";
import type { Brush } from "./cover-paint.js";

/** The looks drawn from graphs: what flows between nodes, and who attends to whom. */

/** A calm ground: the page, tinted towards one corner. */
function ground(b: Brush, colour: Lab): void {
  b.fill(
    b.grad([0, 0, b.w * 0.5, b.h], 4, (t) =>
      b.dark
        ? mixLab(b.page, deepen(colour, 0.75), 0.5 * (1 - t))
        : mixLab(b.page, colour, 0.14 * (1 - t)),
    ),
  );
}

interface Node {
  y: number;
  h: number;
  colour: Lab;
}

/** Where the `i`th of `sizes` starts when they are stacked. */
const before = (sizes: readonly number[], i: number): number =>
  sizes.slice(0, i).reduce((a, v) => a + v, 0);

/**
 * A graph read as a flow: layers of nodes, each passing all it receives on to two nodes of
 * the next layer, in broad bands that cross, and that turn from the colour of the node they
 * leave into that of the node they reach.
 */
export function graph(b: Brush): void {
  const from = b.f.next() + b.drift[0] * 0.4;
  const pitch = b.h * b.f.range(0.74, 0.88) * (1 + b.drift[3] * 0.15);
  const start = -pitch * b.f.range(0.35, 0.75) + b.drift[1] * pitch * 0.5;
  const total = b.h * 0.8;
  const bar = 14;
  const page = b.hex(b.page);
  ground(b, b.hue(from + 0.5));
  const stack = (sizes: readonly number[], layer: number): Node[] => {
    const gap = (b.h * 1.16 - total) / sizes.length;
    return sizes.map((h, k) => {
      const y = b.h * -0.08 + gap / 2 + before(sizes, k) + k * gap;
      return { y, h, colour: b.hue(from + layer * 0.21 + (k * 0.8) / 3) };
    });
  };
  const nodes = 3;
  let last = stack(
    [0, 1, 2].map((k) => (total / 3) * (1 + 0.5 * b.drift[2] * (k - 1))),
    0,
  );
  const bands: string[] = [];
  const bars: string[] = [];
  for (let i = 1; (i - 1) * pitch + start < b.w; i++) {
    const x1 = start + i * pitch;
    const x0 = x1 - pitch + bar;
    // Every node sends the larger part of its flow straight across the graph, the rest to its neighbour.
    const hop = b.f.int(1, 2);
    const parts = last.map((node, k) => {
      const share = Math.min(
        0.8,
        Math.max(0.35, b.f.range(0.45, 0.7) + b.jig(0.3)),
      );
      const flow = Array.from({ length: nodes }, () => 0);
      flow[(k + hop) % nodes] = node.h * share;
      flow[(k + hop + 1) % nodes] = node.h * (1 - share);
      return { a: node, flow };
    });
    /** What node `m` of the next layer receives from each node of this one. */
    const into = (m: number): number[] =>
      parts.map(({ flow }) => Number(flow[m]));
    const next = stack(
      last.map((_, m) => before(into(m), nodes)),
      i,
    );
    parts.forEach(({ a, flow: sent }, k) => {
      next.forEach((z, m) => {
        const flow = Number(sent[m]);
        if (flow === 0) return;
        const mid = (x0 + x1) / 2;
        const ya = a.y + before(sent, m);
        const yz = z.y + before(into(m), k);
        const [l, c, r, t0, t1, b0, b1] = [
          x0,
          mid,
          x1,
          ya,
          yz,
          ya + flow,
          yz + flow,
        ].map((v) => String(r1(v)));
        bands.push(
          el("path", {
            d: `M${l} ${t0}C${c} ${t0} ${c} ${t1} ${r} ${t1}V${b1}C${c} ${b1} ${c} ${b0} ${l} ${b0}Z`,
            fill: b.grad([x0, 0, x1, 0], 5, (t) => {
              const colour = mixLab(a.colour, z.colour, t);
              // Lit where it meets a node, in shade where it crosses the others.
              return b.dark
                ? dusk(colour, 0.12 + 0.5 * Math.sin(t * Math.PI))
                : deepen(colour, 0.1 * Math.sin(t * Math.PI));
            }),
          }),
        );
      });
    });
    for (const n of next)
      bars.push(
        el("rect", {
          x: r1(x1),
          y: r1(n.y - 4),
          width: bar,
          height: r1(n.h + 8),
          fill: b.hex(b.dark ? mixLab(n.colour, b.tint, 0.75) : b.ink),
        }),
      );
    last = next;
  }
  // The page-coloured edge keeps two bands apart where one passes over the other.
  b.add(el("g", { stroke: page, "stroke-width": 3 }, ...bands), ...bars);
}

/**
 * Attention drawn as arcs: tokens on a line, and between the ones that look at each other
 * broad half rings, nested where they share an end.
 */
export function attention(b: Brush): void {
  const from = b.f.next() + b.drift[0] * 0.4;
  const line = b.h * (0.5 + b.drift[1] * 0.16);
  const band = b.f.range(34, 42) * (1 + b.drift[3] * 0.25);
  ground(b, b.hue(from + 0.4));
  // Fans of nested arcs, above and below the line in turn, wide enough to run off the canvas.
  let x = -b.w * 0.16 + b.drift[2] * 90;
  for (let i = 0; x < b.w * 1.06; i++) {
    const rings = Math.max(3, Math.round(b.f.range(5, 8.5) + b.jig(1.6)));
    const r = rings * band;
    const up = i % 2 === 0;
    const cx = x + r;
    for (let k = rings; k > 0; k--) {
      const colour = b.hue(from + i * 0.23 + (k / rings) * 0.55);
      const q = r1(k * band);
      b.add(
        el("path", {
          d: `M${r1(cx - q)} ${r1(line)}a${q} ${q} 0 0 ${up ? 1 : 0} ${r1(2 * q)} 0Z`,
          fill: b.grad([cx - q, 0, cx + q, 0], 4, (t) =>
            b.dark
              ? dusk(colour, 0.08 + 0.66 * (up ? t : 1 - t))
              : mixLab(colour, b.tint, 0.5 * (up ? t : 1 - t)),
          ),
        }),
      );
    }
    x += r * 1.02;
  }
  b.add(
    el("rect", {
      y: r1(line - 2.5),
      width: r1(b.w),
      height: 5,
      fill: b.hex(b.dark ? b.tint : b.ink),
    }),
  );
}
