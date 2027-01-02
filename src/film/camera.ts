import { VisError } from "../core/errors.js";

/** A place in the world: x to the right and y down on the ground, z up. */
export type Place = readonly [x: number, y: number, z?: number];

/** Where the camera stands: on the one way from above to lying over, or anywhere. */
export type CameraStand =
  | {
      /** 0 looks straight down. 1 is turned by 45 degrees and leans over by 60, so the ground goes 2 across for 1 down. */
      tilt: number;
    }
  | {
      /** Degrees round the upright axis, as many as you like: 360 is once round. */
      turn: number;
      /** Degrees from straight down, 0, to the horizon, 90. */
      lean: number;
    };

export type CameraView = CameraStand & {
  /** Picture units for one unit of the world. */
  scale: number;
  /** The place on the ground that `to` shows. */
  from: readonly [x: number, y: number];
  /** Where in the picture that place is: most often its middle. */
  to: readonly [x: number, y: number];
};

export interface Camera {
  /** How far it lies over, 0 to 1; 1 from a lean of 60 degrees on. */
  readonly tilt: number;
  /** The scale in this view: a little less half way down, so that the turning world stays in the picture. */
  readonly scale: number;
  /** Where a place is in the picture. */
  at(place: Place): [x: number, y: number];
  /** How far away a place is, in units of the world: draw what has the larger number first. */
  depth(place: Place): number;
  /**
   * The SVG `matrix(...)` that lays a flat drawing on a plane anywhere in the
   * world: its (0, 0) goes to `origin`, one unit across to `across` further and
   * one unit down to `down` further. Parallel lines stay parallel, so a drawing
   * keeps its shape wherever the camera stands.
   */
  plane(origin: Place, across?: Place, down?: Place): string;
}

/** How tall the world is drawn: at tilt 1 a cube's upright edges are 0.71 long and its others 0.79, so that what stands hides less of what lies behind it. */
const UPRIGHT = Math.sqrt(2 / 3);
/** How much smaller the world is half way down: 15 percent. */
const BACK_OFF = 0.6;

/** One camera for a whole film. It has no perspective: nothing gets smaller with distance, as on a plan. */
export function camera(view: CameraView): Camera {
  const { scale, from, to } = view;
  const free = "turn" in view;
  const [turned, leaned] = free
    ? [view.turn, view.lean]
    : [view.tilt * 45, view.tilt * 60];
  if (
    !Number.isFinite(turned) ||
    !(leaned >= 0 && leaned <= (free ? 90 : 60)) ||
    !(scale > 0)
  )
    throw new VisError(
      `a camera needs a tilt in 0..1, or a turn and a lean in 0..90, and a scale above 0; got ${JSON.stringify(view)}`,
    );
  const tilt = Math.min(1, leaned / 60);
  const s = free ? scale : scale * (1 - BACK_OFF * tilt * (1 - tilt));
  const turn = (turned * Math.PI) / 180;
  const up = ((90 - leaned) * Math.PI) / 180;
  const [c, q] = [Math.cos(turn), Math.sin(turn)];
  const [flat, tall] = [Math.sin(up), Math.cos(up) * UPRIGHT];
  const at = ([x, y, z = 0]: Place): [number, number] => {
    const [dx, dy] = [x - from[0], y - from[1]];
    return [
      to[0] + s * (dx * c - dy * q),
      to[1] + s * ((dx * q + dy * c) * flat - z * tall),
    ];
  };
  return {
    tilt,
    scale: s,
    at,
    depth: ([x, y, z = 0]) =>
      -((x - from[0]) * q + (y - from[1]) * c) * Math.cos(up) - z * flat,
    plane: (origin, across = [1, 0], down = [0, 1]) => {
      const o = at(origin);
      const go = (by: Place): [number, number] =>
        at([
          origin[0] + by[0],
          origin[1] + by[1],
          (origin[2] ?? 0) + (by[2] ?? 0),
        ]);
      const turns = [go(across), go(down)].flatMap((p) => [
        (p[0] - o[0]).toFixed(5),
        (p[1] - o[1]).toFixed(5),
      ]);
      return `matrix(${turns.join(" ")} ${o[0].toFixed(2)} ${o[1].toFixed(2)})`;
    },
  };
}
