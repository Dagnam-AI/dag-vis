/** A picture as SVG: still at one moment, or with the hooks its movement needs. */
import { el, type Attrs, VisError } from "../core/index.js";
import { assertOptions, describeValue, orDefault } from "../core/validate.js";
import { lookAt, SMOOTH } from "./motion.js";
import { n2, type Look, type Mover, type Part } from "./parts.js";
import type { ComponentArtData } from "./picture.js";

/** How a picture becomes SVG. */
export interface ComponentArtSvgOptions {
  /** The moment of the loop, 0 to 1. Default: the moment the picture stands still at. */
  at?: number;
  /**
   * Keep every part and mark those that move with `data-move`, for `keyframes`. Lines that
   * change their way bring their own animation, which starts with the document. Default false.
   */
  moving?: boolean;
  /** The font of the words. Default "Inter, system-ui, sans-serif". */
  font?: string;
}

/** The transform of a look: stretched and turned around the mover's origin, then moved. */
function transformOf(
  { x = 0, y = 0, sx = 1, sy = 1, turn = 0 }: Look,
  [ox, oy]: readonly [number, number],
  unit: "" | "px" = "",
): string {
  const place = (a: number, b: number): string =>
    unit === "" ? `${n2(a)} ${n2(b)}` : `${n2(a)}px, ${n2(b)}px`;
  const scale = [sx, sy].map((v) => Number(v.toFixed(4)));
  const turned = Number(turn.toFixed(2));
  return [
    `translate(${place(ox + x, oy + y)})`,
    turned === 0 && unit === "" ? "" : `rotate(${turned}${unit && "deg"})`,
    `scale(${scale.join(unit === "" ? " " : ", ")})`,
    `translate(${place(-ox, -oy)})`,
  ]
    .filter((step) => step !== "")
    .join(" ");
}

const MOVES = ["x", "y", "sx", "sy", "turn"] as const;
const moves = (look: Look): boolean =>
  MOVES.some((key) => look[key] !== undefined);

/** The attributes of a part at one moment; `undefined` when nothing of it can be seen. */
function attrsAt(
  part: Part,
  look: Look,
  origin: Mover["origin"],
): Attrs | undefined {
  const { opacity, fill, bright, dash, d } = look;
  if (opacity !== undefined && opacity < 0.004) return undefined;
  return {
    ...part.attrs,
    ...(opacity === undefined
      ? {}
      : { opacity: opacity > 0.996 ? undefined : n2(opacity) }),
    ...(fill === undefined ? {} : { fill }),
    ...(d === undefined ? {} : { d }),
    ...(dash === undefined ? {} : { "stroke-dashoffset": n2(dash) }),
    ...(moves(look) ? { transform: transformOf(look, origin) } : {}),
    ...(bright === undefined || Math.abs(bright - 1) < 0.004
      ? {}
      : { style: `filter:brightness(${n2(bright)})` }),
  };
}

/** The animation of a line that changes its way: CSS cannot do that in every browser. */
function morph({ frames }: Mover, ms: number): string {
  const ways = frames.filter(({ d }) => d !== undefined);
  if (ways.length === 0) return "";
  return el("animate", {
    attributeName: "d",
    values: ways.map(({ d }) => d).join(";"),
    keyTimes: ways.map(({ at }) => Number(at.toFixed(4))).join(";"),
    dur: `${ms}ms`,
    repeatCount: "indefinite",
    calcMode: "spline",
    keySplines: ways
      .slice(1)
      .map(() => SMOOTH.join(" "))
      .join(";"),
  });
}

/** Draws a picture as an `<svg>` element. Parts may reach a little past its edges. */
export function componentArtSvg(
  art: ComponentArtData,
  options: ComponentArtSvgOptions = {},
): string {
  assertOptions(options);
  const at = orDefault<unknown>(options.at, art.still);
  if (typeof at !== "number" || !(at >= 0 && at <= 1))
    throw new VisError(`at must be from 0 to 1, got ${describeValue(at)}`);
  const moving = options.moving === true;
  const draw = (part: Part): string => {
    const mover = part.mover === undefined ? undefined : art.movers[part.mover];
    const attrs =
      mover === undefined || moving
        ? part.attrs
        : attrsAt(part, lookAt(mover, at), mover.origin);
    if (attrs === undefined) return "";
    return el(
      part.tag,
      moving ? { ...attrs, "data-move": part.mover } : attrs,
      moving && mover !== undefined ? morph(mover, art.ms) : "",
      part.words === undefined
        ? part.children.map(draw).join("")
        : part.words.replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    );
  };
  return el(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: `0 0 ${art.width} ${art.height}`,
      overflow: "visible",
      "font-family": options.font ?? "Inter, system-ui, sans-serif",
    },
    art.parts.map(draw).join(""),
  );
}

/** One keyframe for `element.animate()`. */
export interface ArtKeyframe {
  offset: number;
  easing: string;
  opacity?: number;
  transform?: string;
  fill?: string;
  filter?: string;
  strokeDashoffset?: number;
}

const EASES = {
  smooth: `cubic-bezier(${SMOOTH.join(", ")})`,
  hold: "steps(1, end)",
} as const;

/** The keyframes of a mover, for the element with its number in `data-move`. */
export const keyframes = ({ frames, origin }: Mover): ArtKeyframe[] =>
  frames.map((frame) => {
    const { at, ease, opacity, fill, bright, dash } = frame;
    return {
      offset: at,
      easing: ease === undefined ? "linear" : EASES[ease],
      ...(opacity === undefined ? {} : { opacity }),
      ...(fill === undefined ? {} : { fill }),
      ...(bright === undefined ? {} : { filter: `brightness(${n2(bright)})` }),
      ...(dash === undefined ? {} : { strokeDashoffset: dash }),
      ...(moves(frame) ? { transform: transformOf(frame, origin, "px") } : {}),
    };
  });
