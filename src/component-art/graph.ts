/** The nodes inside a block: what they are, in which order they work, and what comes out. */
import { VisError } from "../core/index.js";
import { describeValue } from "../core/validate.js";
import { blockGraph } from "./block-graphs.js";
import { isComponentId } from "./components.js";
import { pick } from "./numbers.js";
import type { SettingValues } from "./settings.js";
import type { Shape } from "./dims.js";
import { shapeOf } from "./shape.js";
import type { Dim } from "./signal.js";

/** A node inside a block. */
export interface BlockNode {
  id: string;
  /** The id of its component. One that is not known is drawn as a block. */
  component: string;
  name?: string;
  settings?: SettingValues;
}

/** The nodes of a block and the links between them. */
export interface BlockGraph {
  nodes: readonly BlockNode[];
  links: readonly { from: string; to: string }[];
  /** Ids of nodes that what comes into the block also reaches directly. */
  skips?: readonly string[];
  /** Ids of nodes that take a second input from outside the block. */
  sides?: readonly string[];
}

/** The most nodes that are read. */
const MOST_NODES = 10000;

const isList = (v: unknown): v is readonly unknown[] => Array.isArray(v);
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const isSettings = (v: unknown): boolean => isObject(v) && !isList(v);

/** JS callers can pass anything, so the parts of a graph are checked. */
export function assertGraph(v: unknown): asserts v is BlockGraph {
  const bad = (what: string, got: unknown): never => {
    throw new VisError(`graph ${what}, got ${describeValue(got)}`);
  };
  if (!isObject(v)) return bad("must be an object { nodes, links }", v);
  const { nodes, links, skips = [], sides = [] } = v;
  if (!isList(nodes) || nodes.length > MOST_NODES)
    return bad(`needs a list of at most ${MOST_NODES} nodes`, nodes);
  if (!isList(links)) return bad("needs a list of links", links);
  for (const node of nodes) {
    if (
      !isObject(node) ||
      typeof node.id !== "string" ||
      typeof node.component !== "string"
    )
      return bad("nodes must have an id and a component", node);
    const { name = "", settings = {} } = node;
    if (typeof name !== "string")
      bad("nodes must have words as their name", name);
    if (!isSettings(settings))
      bad("nodes must have an object as their settings", settings);
  }
  for (const link of links)
    if (
      !isObject(link) ||
      typeof link.from !== "string" ||
      typeof link.to !== "string"
    )
      bad("links must be { from, to }", link);
  for (const ids of [skips, sides])
    if (!isList(ids)) bad("skips and sides must be lists of node ids", ids);
}

/** A node with the nodes before and after it. */
interface Step {
  node: BlockNode;
  from: Step[];
  to: Step[];
  /** How many of those before it have no place yet. */
  open: number;
}

/** The nodes as steps, each with its inputs in the order of the links. */
function stepsOf({ nodes, links }: BlockGraph): Step[] {
  const steps = new Map(
    nodes.map((node): [string, Step] => [
      node.id,
      { node, from: [], to: [], open: 0 },
    ]),
  );
  for (const link of links) {
    const [from, to] = [steps.get(link.from), steps.get(link.to)];
    if (from === undefined || to?.from.includes(from) !== false) continue;
    to.from.push(from);
    to.open++;
    from.to.push(to);
  }
  return [...steps.values()];
}

/** Steps by how far they are from the way in. Those in a circle, which no order fits, come last. */
function placed(graph: BlockGraph): Step[][] {
  const steps = stepsOf(graph);
  const places: Step[][] = [];
  let now = steps.filter(({ open }) => open === 0);
  while (now.length > 0) {
    places.push(now);
    now = now.flatMap(({ to }) => to.filter((goal) => --goal.open === 0));
  }
  const rest = steps.filter(({ open }) => open > 0);
  return rest.length > 0 ? [...places, rest] : places;
}

/** The nodes of a block in the order they work; those side by side share a place. */
export const placesOf = (graph: BlockGraph): BlockNode[][] =>
  placed(graph).map((steps) => steps.map(({ node }) => node));

/**
 * What comes out of a block: every node's shape from those before it. `inputs` are what comes
 * into the block; the first goes to the nodes with no link and to `skips`, the second to `sides`.
 * It is empty, which is a shape that is not known, behind a component that is not known.
 */
export function blockShape(
  graph: BlockGraph,
  inputs: readonly (readonly Dim[])[],
): Shape {
  const own = [...(inputs[0] ?? [])];
  const shapes = new Map<Step, Dim[]>();
  let last = own;
  for (const step of placed(graph).flat()) {
    const { node, from } = step;
    const { id, component, name, settings = {} } = node;
    // In a circle a step comes before one of its inputs; what comes in stands for that.
    const into = from.map((source) => shapes.get(source) ?? own);
    if (from.length === 0 || graph.skips?.includes(id) === true) into.push(own);
    if (graph.sides?.includes(id) === true)
      into.push([...(inputs[1] ?? pick(into, 0))]);
    const inside = blockGraph(component, pick(into, 0));
    const shape = !isComponentId(component)
      ? []
      : inside === undefined
        ? shapeOf(component, settings, into)
        : blockShape(inside, into);
    if (typeof shape === "string") return `${name ?? component}: ${shape}`;
    shapes.set(step, shape);
    last = shape;
  }
  return [...last];
}
