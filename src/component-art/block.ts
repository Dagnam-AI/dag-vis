/** A block, drawn from the nodes inside it: any number of them, in a row or side by side. */
import type { Category } from "./categories.js";
import { categoryOf } from "./components.js";
import { placesOf, type BlockGraph, type BlockNode } from "./graph.js";
import { ICONS } from "./icons.js";
import { during, run, trace } from "./motion.js";
import { full, many, pick, seq } from "./numbers.js";
import { n2, type Part, type Pen } from "./parts.js";
import type { Drawn } from "./scene.js";
import { Settings } from "./settings.js";
import { mergeOf } from "./shape-change.js";

/** One thing that is drawn: a place, or a stretch of many places. */
interface Slot {
  nodes: BlockNode[];
  /** At the start of a run that repeats: how often, and how many slots it has. */
  repeats?: { times: number; slots: number };
  /** A stretch: its first and last place. */
  stretch?: readonly [from: number, to: number];
}

/** The most places that are drawn one by one. */
const MOST = 13;
const STRETCHES = 8;

const MARKS = { add: "+", average: "+", multiply: "×", concatenate: "|" };

/** The mark of a node that joins others; the rest show their icon. */
const markOf = ({ component, settings = {} }: BlockNode): string =>
  component === "merge-node" ? MARKS[mergeOf(new Settings(settings))] : "";

const keyOf = (place: readonly BlockNode[]): string =>
  place.map((node) => node.component + markOf(node)).join("+");

/** A run of places that comes over and over is drawn once, with how many times. */
function folded(places: readonly BlockNode[][]): Slot[] {
  const keys = places.map(keyOf);
  const slots: Slot[] = [];
  for (let i = 0; i < places.length;) {
    let [period, times] = [1, 1];
    for (let p = 1; p < MOST && i + 2 * p <= places.length; p++) {
      const same = (k: number): boolean =>
        i + (k + 1) * p <= places.length &&
        seq(p, (j) => keys[i + k * p + j] === keys[i + j]).every(Boolean);
      let k = 1;
      while (same(k)) k++;
      if (k > 1 && p * k > period * times) [period, times] = [p, k];
    }
    const start = i;
    seq(period, (j) => {
      const nodes = pick(places, start + j);
      slots.push(
        times > 1 && j === 0
          ? { nodes, repeats: { times, slots: period } }
          : { nodes },
      );
    });
    i += period * times;
  }
  return slots;
}

/** Every place; or, when those are too many, repeats once; or else eight stretches. */
function slotsOf(places: BlockNode[][]): { slots: Slot[]; said: string } {
  if (places.length <= MOST)
    return { slots: places.map((nodes) => ({ nodes })), said: "" };
  const few = folded(places);
  if (few.length <= MOST) return { slots: few, said: ", repeats drawn once" };
  const size = places.length / STRETCHES;
  return {
    slots: seq(STRETCHES, (i) => {
      const [from, to] = [Math.round(i * size), Math.round((i + 1) * size)];
      return { nodes: places.slice(from, to).flat(), stretch: [from + 1, to] };
    }),
    said: `, ${full(places.length)} steps in ${STRETCHES} stretches`,
  };
}

/** How many nodes of each category there are, the most first. */
function mixOf(nodes: readonly BlockNode[]): [Category, number][] {
  const count = new Map<Category, number>();
  for (const { component } of nodes) {
    const category = categoryOf(component);
    count.set(category, (count.get(category) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]);
}

const nameOf = ({ nodes, stretch }: Slot): string => {
  if (stretch !== undefined)
    return `steps ${stretch.join(" to ")}, mostly ${pick(mixOf(nodes), 0)[0]}`;
  const { name, component } = pick(nodes, 0);
  return nodes.length > 1
    ? `${nodes.length} side by side`
    : (name ?? component).slice(0, 32);
};

/** The line that everything stands on. */
const Y = 76;

/** One node: its icon in the colours of its category, or the mark of what joins. */
function drawNode(
  pen: Pen,
  node: BlockNode,
  [x, y]: readonly [number, number],
  [w, h]: readonly [number, number],
  into: Part,
): void {
  const { ink } = pen;
  const mark = markOf(node);
  if (mark !== "") {
    const r = Math.min(9, w / 2 + 0.5);
    const ring = pen.circle(x, y, r, ink.ground, into);
    Object.assign(ring.attrs, { stroke: ink.text, "stroke-width": 1.5 });
    pen.text(x, y + r * 0.5, mark, { size: r * 1.6, weight: 600 }, into);
    return;
  }
  const category = categoryOf(node.component);
  const colour = ink.of(category);
  pen.rect({ x: x - w / 2, y: y - h / 2, w, h }, ink.ground, {}, into);
  pen.rect(
    { x: x - w / 2, y: y - h / 2, w, h },
    colour,
    { "fill-opacity": 0.28, stroke: colour, "stroke-width": 1.4 },
    into,
  );
  const size = Math.min(17, w - 5, h - 4);
  const scale = n2(size / 24);
  pen.path(
    ICONS[category],
    colour,
    2,
    {
      transform: `translate(${n2(x - size / 2)} ${n2(y - size / 2)}) scale(${scale})`,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    },
    into,
  );
}

/** Draws the nodes of a block as a chain that the signal runs through. */
export function drawBlock(pen: Pen, graph: BlockGraph): Drawn {
  const { ink } = pen;
  const places = placesOf(graph);
  if (places.length === 0) {
    const box = pen.frame({ x: 40, y: 50, w: 176, h: 52 }, ink.faint(0.6), 1);
    box.attrs["stroke-dasharray"] = "4 3";
    pen.text(128, 80, "nothing inside yet", { fill: ink.quiet });
    return { note: "no nodes" };
  }
  const { slots, said } = slotsOf(places);
  const n = slots.length;
  const gap = n > 9 ? 4 : n > 6 ? 6 : 8;
  const w = Math.min(34, (244 - gap * (n - 1)) / n);
  const left = 128 - (n * w + gap * (n - 1)) / 2;
  const x = (i: number): number =>
    i < 0 ? 2 : n2(left + i * (w + gap) + w / 2);
  const high = Math.min(44, w + 18);
  const thin = n > 9 ? 1.2 : 1.5;
  const where = new Map<string, number>();
  slots.forEach(({ nodes, stretch }, i) => {
    if (stretch === undefined) for (const { id } of nodes) where.set(id, i);
  });
  const line = (d: string, more = {}): Part =>
    pen.path(d, ink.faint(0.44), thin, more);
  line(`M0 ${Y}H256`);

  // The ways round: from the way in, and from one part to a later one. The longest three.
  const arcs = [
    ...(graph.skips ?? []).map((id) => [-1, where.get(id)] as const),
    ...graph.links.map(
      ({ from, to }) => [where.get(from), where.get(to)] as const,
    ),
  ]
    .filter(
      (arc): arc is readonly [number, number] =>
        arc[0] !== undefined && arc[1] !== undefined && arc[1] - arc[0] > 1,
    )
    .sort((p, q) => q[1] - q[0] - (p[1] - p[0]))
    .slice(0, 3)
    .map(([a, b], i) => ({ a, b, y: 18 + (i % 2) * 12 }));
  for (const { a, b, y } of arcs)
    line(`M${x(a)} ${Y}V${y}H${x(b)}V${n2(Y - Math.min(9, w / 2 + 0.5))}`);
  const sides = (graph.sides ?? [])
    .map((id) => where.get(id))
    .filter((i) => i !== undefined);
  for (const i of sides)
    line(`M${x(i)} 126V${Y}`, { "stroke-dasharray": "4 3" });

  const each = 0.86 / n;
  const at = (i: number): number => 0.05 + i * each;
  slots.forEach((slot, i) => {
    const part = pen.group();
    const { nodes, stretch } = slot;
    if (stretch !== undefined) {
      // A stretch of many: one bar, split by what is in it.
      let y = Y - 24;
      for (const [category, count] of mixOf(nodes)) {
        const h = (48 * count) / nodes.length;
        pen.rect(
          { x: x(i) - w / 2, y, w, h: Math.max(1, h - 0.8) },
          ink.of(category),
          {},
          part,
        );
        y += h;
      }
    } else {
      const lanes = nodes.slice(0, 3);
      const tall = lanes.length === 1 ? high : Math.min(high, 22);
      lanes.forEach((node, j) => {
        const y = Y + (j - (lanes.length - 1) / 2) * (tall + 3);
        drawNode(pen, node, [x(i), y], [w, tall], part);
      });
      if (nodes.length > 3)
        pen.text(x(i), Y + 48, `+${nodes.length - 3}`, {
          size: 9,
          fill: ink.quiet,
          mono: true,
        });
    }
    const lit = { opacity: 1, sx: 1.16, sy: 1.16, bright: ink.glow(1.5) };
    run(
      pen,
      part,
      [
        { at: at(i) - 0.02, opacity: 0.4 },
        { at: at(i) + each * 0.18, ...lit },
        { at: at(i) + each * 0.8, ...lit },
        { at: at(i) + each, opacity: 1 },
        { at: 0.95, opacity: 1 },
        { at: 0.99, opacity: 0.4 },
      ],
      [x(i), Y],
    );
    during(
      pen,
      pen.text(128, 11, nameOf(slot), { weight: 600 }),
      at(i),
      at(i + 1),
    );
  });

  // Repeats: a bracket under the run, with how many times it comes.
  slots.forEach(({ repeats }, i) => {
    if (repeats === undefined) return;
    const end = i + repeats.slots - 1;
    const [a, b] = [n2(x(i) - w / 2), n2(x(end) + w / 2)];
    pen.path(`M${a} 104v6H${b}v-6`, ink.text, thin);
    pen.text((a + b) / 2, 124, `× ${full(repeats.times)}`, {
      weight: 700,
      mono: true,
    });
  });
  for (const { a, b, y } of arcs)
    trace(
      pen,
      [
        [x(a), Y],
        [x(a), y],
        [x(b), y],
        [x(b), Y],
      ],
      a < 0 ? 0.03 : at(a) + each * 0.8,
      at(b) + each * 0.2,
      { r: 3 },
    );
  for (const i of sides)
    trace(
      pen,
      [
        [x(i), 126],
        [x(i), Y],
      ],
      Math.max(0.02, at(i) - each * 0.6),
      at(i) + each * 0.2,
      { r: 3.5, until: at(i) + each * 0.6 },
    );
  return {
    note: many(graph.nodes.length, "node") + said,
    ms: Math.min(9500, 1200 + n * 750),
    still: 0.94,
  };
}
