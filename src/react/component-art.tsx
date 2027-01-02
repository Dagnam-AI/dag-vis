import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type RefObject,
} from "react";

import {
  componentArtSvg,
  keyframes,
  type ComponentArtData,
} from "../component-art/index.js";

export interface ComponentArtProps {
  /** The picture, from `componentArt()`; its `note` and `shape` are yours to place beside it. */
  art: ComponentArtData;
  /** Plays the movement, over and over, while this is true. Default false: a still picture. */
  playing?: boolean;
  /** The font of the words in the picture. */
  font?: string;
  /** Makes the picture meaningful: the wrapper becomes `role="img"` with this label. Omit it beside text that says the same (`aria-hidden`). */
  title?: string;
  className?: string;
  style?: CSSProperties;
}

const REDUCED = "(prefers-reduced-motion: reduce)";

const onReduced = (changed: () => void): (() => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", changed);
  return () => {
    query.removeEventListener("change", changed);
  };
};
/** A still picture has nothing to listen for. */
const never = (): (() => void) => () => undefined;

/**
 * The picture of a component as inline SVG, as wide as its wrapper. It stands still until
 * `playing`, and always under `prefers-reduced-motion: reduce`; the still picture is the end
 * of the movement, so nothing is missing from it. An equal `art` in a fresh object changes
 * nothing, and a changed one starts its movement anew. The server renders the still picture.
 */
export function ComponentArt({
  art,
  playing = false,
  font,
  title,
  className,
  style,
}: ComponentArtProps) {
  // Rendered before any effect runs, so `current` is set whenever an effect reads it.
  const wrapper = useRef<HTMLDivElement>(null) as RefObject<HTMLDivElement>;
  const moving = useSyncExternalStore(
    playing ? onReduced : never,
    () => playing && !window.matchMedia(REDUCED).matches,
    () => false,
  );
  const svg = componentArtSvg(art, {
    moving,
    ...(font === undefined ? {} : { font }),
  }).replace("<svg", '<svg style="display:block;width:100%;height:100%"');
  const movement = moving ? JSON.stringify([art.ms, art.movers]) : "";

  useEffect(() => {
    const frames = art.movers.map(keyframes);
    const running = Array.from(
      wrapper.current.querySelectorAll<SVGElement>("[data-move]"),
      (node) =>
        node.animate(
          (frames[Number(node.dataset.move)] ?? null) as Keyframe[] | null,
          { duration: art.ms, iterations: Infinity },
        ),
    );
    return () => {
      for (const animation of running) animation.cancel();
    };
  }, [svg, movement]);

  return (
    <div
      ref={wrapper}
      className={className}
      style={style}
      {...(title === undefined
        ? { "aria-hidden": true }
        : { role: "img", "aria-label": title })}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
