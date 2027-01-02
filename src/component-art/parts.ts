/** What a picture is made of: shapes as plain data, and the pen that lays them down. */
import type { Attrs } from "../core/index.js";
import { columnsOf, seq, type Matrix } from "./numbers.js";
import type { Ink } from "./palette.js";

/** The room of every picture. */
export const WIDTH = 256;
export const HEIGHT = 128;

export type Tag = "g" | "rect" | "circle" | "line" | "path" | "text";

/** One shape, or a group of shapes. */
export interface Part {
  tag: Tag;
  attrs: Attrs;
  /** The shapes of a group. */
  children: Part[];
  /** The words of a text. */
  words?: string;
  /** Which of the picture's movers moves it. */
  mover?: number;
}

/** What a part looks like at one moment. Only the named things change. */
export interface Look {
  opacity?: number;
  /** Moved by this much. */
  x?: number;
  y?: number;
  /** Stretched by this much from the mover's origin. */
  sx?: number;
  sy?: number;
  /** Turned by this many degrees around the mover's origin. */
  turn?: number;
  fill?: string;
  /** 1 is as drawn. */
  bright?: number;
  /** How much of a line with `pathLength` 1 is still to be drawn: 1 is all of it. */
  dash?: number;
  /** The way of a path. Every frame has the same commands. */
  d?: string;
}

/** A look at a moment of the loop, and how it goes on from there. */
export interface Frame extends Look {
  /** 0 is the start of the loop, 1 its end. */
  at: number;
  /** "smooth" starts and ends slowly; "hold" stays until the next frame. Without it: evenly. */
  ease?: "smooth" | "hold";
}

/** The movement of one part over one loop. */
export interface Mover {
  /** The point that stretching and turning leave in place. */
  origin: readonly [x: number, y: number];
  frames: Frame[];
}

/** A place and a size. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How words are set. */
export interface Words {
  size?: number;
  fill?: string;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  /** Numbers and shapes are set in the second family. */
  mono?: boolean;
}

/** Collects the parts of a picture and their movers. */
export class Pen {
  readonly parts: Part[] = [];
  readonly movers: Mover[] = [];

  constructor(readonly ink: Ink) {}

  add(tag: Tag, attrs: Attrs, into?: Part): Part {
    const made: Part = { tag, attrs, children: [] };
    (into?.children ?? this.parts).push(made);
    return made;
  }

  group(into?: Part): Part {
    return this.add("g", {}, into);
  }

  rect(box: Box, fill: string, more: Attrs = {}, into?: Part): Part {
    const { x, y, w, h } = box;
    return this.add(
      "rect",
      {
        x,
        y,
        width: Math.max(0, w),
        height: Math.max(0, h),
        fill,
        ...more,
      },
      into,
    );
  }

  /** An outline that is not filled. */
  frame(box: Box, stroke: string, width: number, into?: Part): Part {
    return this.rect(box, "none", { stroke, "stroke-width": width }, into);
  }

  circle(x: number, y: number, r: number, fill: string, into?: Part): Part {
    return this.add("circle", { cx: x, cy: y, r, fill }, into);
  }

  /** An open line along a path. */
  path(
    d: string,
    stroke: string,
    width: number,
    more: Attrs = {},
    into?: Part,
  ): Part {
    return this.add(
      "path",
      { d, fill: "none", stroke, "stroke-width": width, ...more },
      into,
    );
  }

  text(
    x: number,
    y: number,
    words: string,
    style: Words = {},
    into?: Part,
  ): Part {
    const {
      size = 11,
      fill = this.ink.text,
      anchor = "middle",
      weight = 500,
      mono = false,
    } = style;
    const made = this.add(
      "text",
      {
        x,
        y,
        fill,
        "font-size": size,
        "font-weight": weight,
        "text-anchor": anchor,
        "font-family": mono ? NUMBERS : undefined,
      },
      into,
    );
    made.words = words;
    return made;
  }

  /** The empty places behind cells that fill in, all in one path. */
  places(boxes: readonly Box[], into?: Part): Part {
    const d = boxes
      .map(({ x, y, w, h }) => `M${n2(x)} ${n2(y)}h${n2(w)}v${n2(h)}H${n2(x)}z`)
      .join("");
    return this.add("path", { d, fill: this.ink.off }, into);
  }

  /** Values from 0 to 1 as cells; `into` may give each cell a group of its own. */
  cells(
    values: Matrix,
    { x, y, w, h = w, gap = 1 }: Grid,
    into?: (row: number, column: number) => Part | undefined,
  ): Part[][] {
    return values.map((row, i) =>
      row.map((v, j) =>
        this.rect(
          { x: x + j * w, y: y + i * h, w: w - gap, h: h - gap },
          this.ink.value(v),
          {},
          into?.(i, j),
        ),
      ),
    );
  }

  arrow(x: number, y: number, length = 18): Part {
    return this.path(
      `M${x} ${y}h${length}m-6 -6l6 6l-6 6`,
      this.ink.faint(0.56),
      1.8,
    );
  }

  /** A mark between two pictures, such as "+". */
  sign(x: number, y: number, mark: string): Part {
    return this.text(x, y, mark, {
      size: 20,
      weight: 600,
      fill: this.ink.faint(0.7),
    });
  }
}

/** The second family: figures of one width. */
const NUMBERS = "ui-monospace, Menlo, monospace, Inter";

/** Cells of `w` by `h` (square without `h`) from a corner. */
export interface Grid {
  x: number;
  y: number;
  w: number;
  h?: number;
  gap?: number;
}

/** Two decimals are far below a pixel and keep a path short. */
export const n2 = (v: number): number => Number(v.toFixed(2));

/** The boxes of a grid's cells, row after row. */
export const boxesOf = (
  values: Matrix,
  { x, y, w, h = w, gap = 1 }: Grid,
): Box[] =>
  values.flatMap((row, i) =>
    row.map((_, j) => ({ x: x + j * w, y: y + i * h, w: w - gap, h: h - gap })),
  );

/** A smooth wire from one point down to another. */
export const bend = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): string => {
  const middle = n2((y1 + y2) / 2);
  return `M${n2(x1)} ${n2(y1)}C${n2(x1)} ${middle} ${n2(x2)} ${middle} ${n2(x2)} ${n2(y2)}`;
};

/** A line through points. */
export const through = (
  points: readonly (readonly [x: number, y: number])[],
): string => `M${points.map(([x, y]) => `${n2(x)} ${n2(y)}`).join("L")}`;

/** Where up to eight maps stand: one or two large ones, or rows of four. */
export function tiles(n: number): { size: number; at: [number, number][] } {
  if (n <= 2)
    return { size: 126, at: seq(n, (i) => [n === 1 ? 65 : 1 + i * 128, 1]) };
  const top = n <= 4 ? 34.5 : 1;
  return {
    size: 59,
    at: seq(n, (i) => [(i % 4) * 65.6 + 1, top + Math.floor(i / 4) * 66]),
  };
}

/** Square cells in the middle of a square room. */
export function centred(
  values: Matrix,
  [x, y]: readonly [number, number],
  size: number,
  gap: number,
): Required<Grid> {
  const [rows, columns] = [values.length, columnsOf(values)];
  const w = size / Math.max(rows, columns);
  return {
    x: x + (size - columns * w) / 2,
    y: y + (size - rows * w) / 2,
    w,
    h: w,
    gap,
  };
}
