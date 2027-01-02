// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { componentArt } from "../../src/component-art/index.js";
import { ComponentArt } from "../../src/react/index.js";

const art = componentArt({ id: "dense-layer" });

describe("<ComponentArt>", () => {
  /** The running animations: the element, its keyframes, and whether it was cancelled. */
  let running: {
    node: Element;
    frames: unknown;
    ms: unknown;
    cancelled: boolean;
  }[];
  let reduced: boolean;
  let listeners: Set<() => void>;

  beforeEach(() => {
    running = [];
    reduced = false;
    listeners = new Set();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("reduce") && reduced,
      addEventListener: (_: string, f: () => void) => listeners.add(f),
      removeEventListener: (_: string, f: () => void) => listeners.delete(f),
    }));
    // jsdom has no Web Animations.
    Element.prototype.animate = function (this: Element, frames, options) {
      const one = {
        node: this,
        frames,
        ms: (options as KeyframeAnimationOptions).duration,
        cancelled: false,
      };
      running.push(one);
      return { cancel: () => (one.cancelled = true) } as unknown as Animation;
    };
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "animate");
  });
  const live = (): number =>
    running.filter(({ cancelled }) => !cancelled).length;

  it("stands still, filling its wrapper, and is hidden from screen readers", () => {
    vi.unstubAllGlobals(); // a still picture asks for nothing
    const { container } = render(
      <ComponentArt
        art={art}
        className="art"
        style={{ width: 200 }}
        font="Arial"
      />,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.className).toBe("art");
    expect(wrapper.style.width).toBe("200px");
    expect(wrapper.getAttribute("aria-hidden")).toBe("true");
    const svg = wrapper.querySelector("svg")!;
    expect(svg.style.width).toBe("100%");
    expect(svg.getAttribute("font-family")).toBe("Arial");
    expect(wrapper.querySelector("[data-move]")).toBeNull();
    expect(running).toEqual([]);
  });

  it("is an image with a title", () => {
    const { getByRole } = render(
      <ComponentArt art={art} title="A dense layer" />,
    );
    expect(getByRole("img").getAttribute("aria-label")).toBe("A dense layer");
  });

  it("moves while it plays, and stops", () => {
    const { container, rerender, unmount } = render(
      <ComponentArt art={art} playing />,
    );
    expect(running).toHaveLength(
      container.querySelectorAll("[data-move]").length,
    );
    expect(running.length).toBeGreaterThan(5);
    expect(running[0]?.ms).toBe(art.ms);
    expect(running[0]?.frames).toEqual(
      expect.arrayContaining([expect.objectContaining({ offset: 0 })]),
    );
    rerender(<ComponentArt art={art} />);
    expect(live()).toBe(0);
    expect(container.querySelector("[data-move]")).toBeNull();
    rerender(<ComponentArt art={art} playing />);
    expect(live()).toBeGreaterThan(5);
    unmount();
    expect(live()).toBe(0);
    expect(listeners.size).toBe(0);
  });

  it("starts anew for another picture, not for an equal one", () => {
    const { rerender } = render(<ComponentArt art={art} playing />);
    const before = running.length;
    rerender(
      <ComponentArt art={componentArt({ id: "dense-layer" })} playing />,
    );
    expect(running).toHaveLength(before);
    rerender(
      <ComponentArt
        art={componentArt({ id: "dense-layer", settings: { units: 2 } })}
        playing
      />,
    );
    expect(running.length).toBeGreaterThan(before);
    expect(running.slice(0, before).every(({ cancelled }) => cancelled)).toBe(
      true,
    );
  });

  it("never moves under reduced motion, also when that changes", () => {
    reduced = true;
    render(<ComponentArt art={art} playing />);
    expect(running).toEqual([]);
    const change = (to: boolean): void => {
      act(() => {
        reduced = to;
        for (const changed of listeners) changed();
      });
    };
    change(false);
    expect(live()).toBeGreaterThan(5);
    change(true);
    expect(live()).toBe(0);
  });

  it("leaves a part still whose mover is not there", () => {
    render(<ComponentArt art={{ ...art, movers: [] }} playing />);
    expect(running.every(({ frames }) => frames === null)).toBe(true);
  });

  it("renders the still picture on the server", () => {
    const html = renderToString(<ComponentArt art={art} playing />);
    expect(html).toContain("<svg");
    expect(html).not.toContain("data-move");
  });
});
