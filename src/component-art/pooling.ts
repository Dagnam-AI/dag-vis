/** Pooling: one number for each window, or one for all places. */
import { fly, shown } from "./motion.js";
import {
  clamp,
  columnsOf,
  matrix,
  part,
  pick,
  remarks,
  seq,
  sum,
  transpose,
  weights,
  unit,
  type Matrix,
} from "./numbers.js";
import { boxesOf, centred, tiles, type Box } from "./parts.js";
import { MAPS, slide } from "./sample.js";
import type { Draw, Drawn, Scene } from "./scene.js";
import type { Settings } from "./settings.js";
import { globally, spanOf } from "./shape-window.js";
import { picturesOf, stepsOf } from "./signal.js";
import { outlines, stepAt, sweepMaps, sweepRows } from "./sweep.js";

/** What a window keeps of the values in it. */
const keeps =
  (set: Settings) =>
  (values: readonly number[]): number =>
    set
      .choice("poolingType", "max", "average", "global_max", "global_average")
      .endsWith("max")
      ? Math.max(...values)
      : sum(values) / values.length;

/** A map or a sequence under the window of the settings. */
function pooled(set: Settings, map: Matrix, flat: boolean): Matrix {
  const size = set.whole("poolSize", 2);
  const stride = set.whole("stride", size);
  const padding = set.padding("valid");
  const keep = keeps(set);
  // Every window keeps at least one place of the map.
  const lead = typeof padding === "string" ? 0 : Math.min(...padding, size - 1);
  const places = (n: number): number =>
    clamp(
      spanOf(n, Math.min(size, n), stride, padding),
      1,
      Math.ceil((n + Math.min(lead, n - 1)) / stride),
    );
  const [down, across] = [map.length, columnsOf(map)];
  const reach = flat ? 1 : Math.min(size, across);
  return slide(
    map,
    {
      stride,
      top: Math.min(lead, down - 1),
      left: flat ? 0 : Math.min(lead, across - 1),
      down: places(down),
      across: flat ? 1 : places(across),
    },
    (read) =>
      keep(
        seq(Math.min(size, down) * reach, (i) =>
          read(Math.floor(i / reach), i % reach),
        ).filter((v) => v !== undefined),
      ),
  );
}

export const pooling: Draw = (scene) => {
  const { given, set } = scene;
  return pick(given, 0).length === 2
    ? overSteps(scene)
    : globally(set)
      ? overMaps(scene)
      : windows(scene);
};

const channelsOf = ({ given }: Scene, shownChannels: number): number =>
  pick(given, 0).at(-1) ?? shownChannels;

/** The maps after pooling. */
function windows(scene: Scene): Drawn {
  const { pen, ink, set, inputs } = scene;
  const before = picturesOf(inputs[0], 10, MAPS);
  const maps = before.map((map) => pooled(set, map, false));
  const note = part(maps.length, channelsOf(scene, maps.length), "maps");
  const map = pick(maps, 0);
  const count = map.length * columnsOf(map);
  if (count * maps.length > 200) {
    sweepMaps(pen, maps);
    return { note, maps, before };
  }
  // Few enough to see each window close on the value it takes.
  const room = tiles(maps.length);
  const grids = maps.map((m, i) =>
    centred(m, pick(room.at, i), room.size, 1.2),
  );
  const boxes = maps.map((m, i) => boxesOf(m, pick(grids, i)));
  pen.places(boxes.flat());
  maps.forEach((m, i) => {
    m.flat().forEach((v, p) => {
      const box = pick(pick(boxes, i), p);
      const { x, y, w, h } = box;
      const wide: Box = { x: x - w / 2, y: y - h / 2, w: w * 2, h: h * 2 };
      const a = stepAt(p, count, 0.05, 0.85);
      fly(pen, pen.rect(box, ink.value(v)), wide, a + 0.012, a + 0.05, a);
    });
  });
  const head = pick(boxes, 0);
  const start = pick(head, 0);
  outlines(
    pen,
    grids.map(({ x, y, w }) => ({ x: x - 0.6, y: y - 0.6, w, h: w })),
    head.map(({ x, y }) => [x - start.x, y - start.y]),
    0.05,
    0.85,
  );
  return { note, maps, before };
}

/** Each map, and the one number it becomes. */
function overMaps(scene: Scene): Drawn {
  const { pen, ink, set, inputs } = scene;
  const maps = picturesOf(inputs[0], 10, MAPS);
  const n = maps.length;
  const values = maps.map((map) => keeps(set)(map.flat()));
  const each = Math.min(60, 256 / n);
  const left = 128 - (n * each) / 2;
  const size = each - 3;
  const top = 76 - size;
  const bars = seq(n, (i): Box => ({
    x: left + i * each + 1.5,
    y: 90,
    w: size,
    h: 34,
  }));
  pen.places(bars);
  maps.forEach((map, i) => {
    pen.cells(map, centred(map, [left + i * each + 1.5, top], size, 0.4));
    const a = stepAt(i, n, 0.05, 0.85);
    fly(
      pen,
      pen.rect(pick(bars, i), ink.value(pick(values, i))),
      { x: left + i * each + 1.5, y: top, w: size, h: size },
      a,
      a + 0.07,
    );
  });
  outlines(
    pen,
    [{ x: left + 0.5, y: top - 1, w: each - 1, h: size + 2 }],
    seq(n, (i) => [i * each, 0]),
    0.05,
    0.85,
  );
  return {
    note: remarks(
      "one number for each map",
      part(n, channelsOf(scene, n), "maps"),
    ),
    maps: [[values]],
  };
}

/** The steps of a sequence above, and what is kept of them below. */
function overSteps(scene: Scene): Drawn {
  const { pen, ink, set, inputs } = scene;
  const steps = unit(stepsOf(inputs[0], 8, 16, () => weights(8, 16, 34)));
  const width = columnsOf(steps);
  const w = Math.min(28, 256 / width);
  const x = 128 - (width * w) / 2;
  const above = { x, y: 1, w, h: 9 };
  const channels = channelsOf(scene, width);
  const note = part(width, channels, "channels");
  pen.cells(steps, above);
  const columns = transpose(steps);
  if (globally(set)) {
    const values = columns.map((column) => keeps(set)(column));
    const bars = values.map((_, c): Box => ({
      x: x + c * w,
      y: 90,
      w: w - 1.5,
      h: 34,
    }));
    pen.places(bars);
    values.forEach((v, c) => {
      pen.rect(pick(bars, c), ink.value(v), {}, shown(pen, stepAt(c, width)));
    });
    outlines(
      pen,
      [{ x: x - 0.5, y: 0, w, h: steps.length * 9 + 1 }],
      seq(width, (c) => [c * w, 0]),
    );
    return {
      note: remarks("one number for each channel", note),
      maps: [[values]],
    };
  }
  const kept = transpose(
    columns.map((column) =>
      pooled(
        set,
        column.map((v) => [v]),
        true,
      ).flat(),
    ),
  );
  const rows = Math.min(kept.length, 8);
  const h = Math.min(12, 48 / rows);
  sweepRows(pen, kept.slice(0, rows), { x, y: 78, w, h });
  const size = Math.min(set.whole("poolSize", 2), steps.length);
  const stride = set.whole("stride", size);
  outlines(
    pen,
    [{ x: x - 0.5, y: 0.5, w: width * w, h: size * 9 }],
    seq(rows, (r) => [0, Math.min(r * stride, steps.length - size) * 9]),
  );
  return {
    note,
    maps: [matrix(rows, width, (r, c) => pick(pick(kept, r), c))],
    before: [steps],
  };
}
