import { describe, expect, it } from "vitest";

import {
  componentArt,
  componentArtSvg,
  keyframes,
  type ComponentArtData,
  type Mover,
  type Part,
} from "../../src/component-art/index.js";
import { VisError } from "../../src/core/index.js";

const made = (
  parts: ComponentArtData["parts"],
  movers: Mover[] = [],
): ComponentArtData => ({
  ...componentArt({ id: "dropout" }),
  ms: 4000,
  still: 0.5,
  parts,
  movers,
});
const dot: Part = { tag: "circle", attrs: { r: 1 }, children: [], mover: 0 };

describe("componentArtSvg", () => {
  it("draws parts, groups and words", () => {
    const svg = componentArtSvg(
      made([
        {
          tag: "g",
          attrs: {},
          children: [{ tag: "rect", attrs: { x: 1 }, children: [] }],
        },
        { tag: "text", attrs: {}, children: [], words: "a < b & c" },
      ]),
      { font: 'Arial "x"' },
    );
    expect(svg).toContain('viewBox="0 0 256 128"');
    expect(svg).toMatch(/<g[^>]*><rect x="1"/);
    expect(svg).toContain("a &lt; b &amp; c");
    expect(svg).toContain("Arial &quot;x&quot;");
    expect(svg).not.toContain("data-move");
  });

  const mover: Mover = {
    origin: [10, 20],
    frames: [
      {
        at: 0,
        opacity: 0,
        x: 0,
        sx: 1,
        turn: 0,
        fill: "#000000",
        bright: 1,
        dash: 1,
      },
      {
        at: 0.5,
        opacity: 1,
        x: 5,
        sx: 2,
        turn: 90,
        fill: "#ffffff",
        bright: 1.5,
        dash: 0,
      },
      {
        at: 1,
        opacity: 0.5,
        x: 5,
        sx: 2,
        turn: 0,
        fill: "#ffffff",
        bright: 1,
        dash: 0,
      },
    ],
  };

  it("stands still at a moment, without the parts that cannot be seen", () => {
    const art = made([dot], [mover]);
    expect(componentArtSvg(art, { at: 0 })).not.toContain("<circle");
    const still = componentArtSvg(art);
    expect(still).toBe(componentArtSvg(art, { at: 0.5 }));
    expect(still).toContain(
      'transform="translate(15 20) rotate(90) scale(2 1) translate(-10 -20)"',
    );
    expect(still).toContain("filter:brightness(1.5)");
    expect(still).toContain('fill="#ffffff"');
    expect(still).not.toContain("opacity");
    const end = componentArtSvg(art, { at: 1 });
    expect(end).toContain('opacity="0.5"');
    expect(end).not.toMatch(/rotate|filter/);
  });

  it("marks what moves, and hides nothing of it", () => {
    const svg = componentArtSvg(made([dot], [mover]), { moving: true });
    expect(svg).toContain('data-move="0"');
    expect(svg).not.toMatch(/transform|<animate/);
  });

  it("animates a line that changes its way in the SVG itself", () => {
    const way: Mover = {
      origin: [0, 0],
      frames: [
        { at: 0, d: "M0 0H1" },
        { at: 0.25, d: "M0 0H2" },
        { at: 1, d: "M0 0H1" },
      ],
    };
    const art = made(
      [{ tag: "path", attrs: { d: "M0 0H1" }, children: [], mover: 0 }],
      [way],
    );
    const moving = componentArtSvg(art, { moving: true });
    expect(moving).toContain('values="M0 0H1;M0 0H2;M0 0H1"');
    expect(moving).toContain('keyTimes="0;0.25;1"');
    expect(moving).toContain('dur="4000ms"');
    expect(componentArtSvg(art, { at: 0.25 })).toContain('d="M0 0H2"');
  });

  it("leaves a part still whose mover is not there", () => {
    const svg = componentArtSvg(made([dot]));
    expect(svg).toContain("<circle");
  });

  it.each([-0.1, 1.1, NaN, "0"])("refuses the moment %j", (at) => {
    const draw = (): string => componentArtSvg(made([]), { at: at as number });
    expect(draw).toThrow(VisError);
    expect(draw).toThrow("at must be from 0 to 1");
  });

  it("refuses options that are no object", () => {
    expect(() => componentArtSvg(made([]), null as never)).toThrow(VisError);
  });
});

describe("keyframes", () => {
  it("has the looks as CSS, with the easing of each step", () => {
    const frames = keyframes({
      origin: [1, 2],
      frames: [
        { at: 0, opacity: 0, ease: "hold" },
        { at: 0.5, x: 3, sy: 2, ease: "smooth" },
        { at: 1, fill: "#fff", bright: 1.5, dash: 0.5 },
      ],
    });
    expect(frames).toEqual([
      { offset: 0, easing: "steps(1, end)", opacity: 0 },
      {
        offset: 0.5,
        easing: "cubic-bezier(0.65, 0, 0.35, 1)",
        transform:
          "translate(4px, 2px) rotate(0deg) scale(1, 2) translate(-1px, -2px)",
      },
      {
        offset: 1,
        easing: "linear",
        fill: "#fff",
        filter: "brightness(1.5)",
        strokeDashoffset: 0.5,
      },
    ]);
  });
});
