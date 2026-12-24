import { describe, expect, it } from "vitest";

import { labHex, labOf } from "../../src/core/color.js";
import type { Lab } from "../../src/core/color.js";
import {
  deepen,
  dusk,
  mixLab,
  paint,
  r1,
  rampLab,
  smoothPath,
} from "../../src/scene/cover-paint.js";
import type { Brush } from "../../src/scene/cover-paint.js";
import { drawArt, sampleArt } from "../helpers/cover-art.js";

const hue = ([, a, b]: Lab): number => (Math.atan2(b, a) * 180) / Math.PI;
const near = (got: Lab, want: Lab): void => {
  got.forEach((v, i) => {
    expect(v).toBeCloseTo(want[i] ?? NaN, 9);
  });
};
/** Runs `use` with a brush and returns what it returned. */
function withBrush<T>(
  use: (b: Brush) => T,
  ...rest: Parameters<typeof drawArt> extends [unknown, ...infer R] ? R : never
): T {
  let out: { value: T } | undefined;
  drawArt(
    (b) => {
      out = { value: use(b) };
    },
    ...rest,
  );
  if (!out) throw new Error("never drawn");
  return out.value;
}

describe("mixLab and r1", () => {
  it("mixes channel by channel, and rounds to one decimal", () => {
    near(mixLab([0, 0, 0], [1, 0.2, -0.4], 0.25), [0.25, 0.05, -0.1]);
    expect(r1(1.26)).toBe(1.3);
  });
});

describe("rampLab", () => {
  const cols: Lab[] = [
    [0.2, 0.1, 0],
    [0.5, 0, 0.1],
    [0.9, -0.1, 0],
  ];
  it("passes through every colour and stays at the ends beyond them", () => {
    cols.forEach((c, i) => {
      near(rampLab(cols, i / 2), c);
    });
    near(rampLab(cols, -1), [0.2, 0.1, 0]);
    near(rampLab(cols, 2), [0.9, -0.1, 0]);
  });

  it("has no kink at a stop", () => {
    const slope = (t: number): number =>
      (rampLab(cols, t + 1e-4)[0] - rampLab(cols, t)[0]) / 1e-4;
    expect(slope(0.5 - 1e-4)).toBeCloseTo(slope(0.5), 2);
  });
});

describe("deepen", () => {
  it("does nothing at 0 and reaches the floor's lightness at 1", () => {
    const yellow = labOf("#ffd400");
    near(deepen(yellow, 0), yellow);
    expect(deepen(yellow, 1)[0]).toBeCloseTo(0.16, 9);
    expect(deepen(yellow, 1, 0.4)[0]).toBeCloseTo(0.4, 9);
  });

  it("turns a yellow towards red, and leaves a blue's and a green's hue alone", () => {
    const yellow = labOf("#ffd400");
    expect(hue(deepen(yellow, 0.8))).toBeLessThan(hue(yellow) - 30);
    for (const c of ["#2255ff", "#00c060"])
      expect(hue(deepen(labOf(c), 0.8))).toBeCloseTo(hue(labOf(c)), 6);
  });
});

describe("dusk", () => {
  it("goes as deep as deepen, and gives a pale colour chroma where deepen leaves it grey", () => {
    const chroma = ([, a, b]: Lab): number => Math.hypot(a, b);
    const cream = labOf("#ffe2c2");
    near(dusk(cream, 0), cream);
    expect(dusk(cream, 0.7)[0]).toBeCloseTo(deepen(cream, 0.7)[0], 9);
    expect(chroma(dusk(cream, 0.7))).toBeGreaterThan(
      3 * chroma(deepen(cream, 0.7)),
    );
    // A strong colour needs no help.
    const red = labOf("#ff0000");
    near(dusk(red, 0.2), deepen(red, 0.2));
  });
});

describe("smoothPath", () => {
  it("starts at the first point and curves through the rest", () => {
    const d = smoothPath([
      [0, 0],
      [10, 5],
      [20, 0],
    ]);
    expect(d).toMatch(/^M0 0C.* 10 5C.* 20 0$/);
  });
});

describe("paint", () => {
  it("lays out on a canvas of one area whatever the size, scaled to it", () => {
    const at = (width: number, height: number) => {
      let box = [0, 0];
      const { body } = paint(
        sampleArt(),
        { theme: "dark", variant: "card", at: [50, 50] },
        { width, height },
        "t",
        (b) => {
          box = [b.w, b.h];
          expect(b.at).toEqual([b.w / 2, b.h / 2]);
        },
      );
      return { box, body };
    };
    for (const [w, h] of [
      [400, 225],
      [1600, 512],
      [100, 300],
    ] as const) {
      const { box, body } = at(w, h);
      expect(Number(box[0]) * Number(box[1])).toBeCloseTo(640_000, 3);
      const scale = Number(/scale\(([\d.]+)\)/.exec(body)?.[1]);
      expect(scale * Number(box[0])).toBeCloseTo(w, 1);
    }
  });

  it("fills the page first and reports the darkest and lightest colour painted", () => {
    const { body, range } = drawArt((b) => {
      b.fill(b.hex(labOf("#ffffff")));
      b.fill(b.hex(labOf("#ff0000")));
      b.fill(b.hex(labOf("#000000")));
    });
    expect(range).toEqual(["#000000", "#ffffff"]);
    expect(body.indexOf(sampleArt().page)).toBeLessThan(
      body.indexOf("#ff0000"),
    );
    // With nothing drawn, the page is both.
    const { page } = sampleArt();
    expect(drawArt(() => undefined).range).toEqual([page, page]);
  });

  it("names every definition under its prefix, and writes linear and radial gradients", () => {
    const { defs } = drawArt((b) => {
      const flat = (): Lab => b.ink;
      expect(b.grad([0, 0, 10, 10], 2, flat)).toBe("url(#t-0)");
      expect(b.grad([5, 5, 3], 2, flat, (t) => t / 2)).toBe("url(#t-1)");
      expect(b.def((id) => `<g id="${id}"/>`)).toBe("t-2");
    });
    expect(defs).toMatch(
      /^<linearGradient id="t-0"[^>]* x1="0" y1="0" x2="10" y2="10">/,
    );
    expect(defs).toContain('<radialGradient id="t-1"');
    expect(defs).toContain('stop-opacity="0.25"');
    expect(defs).toContain('<g id="t-2"/>');
  });

  it("runs the palette back beyond its ends", () => {
    const [start, back, end, over, under] = withBrush((b) =>
      [0, 2, 1, 1.25, -0.75].map((t) => labHex(b.hue(t))),
    );
    expect(back).toBe(start);
    expect(end).toBe(sampleArt().colors[5]);
    expect(over).toBe(under);
  });

  it("jigs by the item, at most the amount of the reach", () => {
    const jigs = (itemSeed: number, amount: number): number[] =>
      withBrush((b) => Array.from({ length: 50 }, () => b.jig(10)), "dark", {
        itemSeed,
        amount,
      });
    expect(jigs(1, 0.5)).toEqual(jigs(1, 0.5));
    expect(jigs(1, 0.5)).not.toEqual(jigs(2, 0.5));
    expect(Math.max(...jigs(1, 0.5).map(Math.abs))).toBeLessThanOrEqual(5);
    expect(new Set(jigs(1, 0).map(Math.abs))).toEqual(new Set([0]));
  });

  it("keeps a banner's tones near its page: nothing bright on dark, nothing dark on light", () => {
    const hexes = (theme: "dark" | "light", variant: "card" | "banner") =>
      withBrush(
        (b) =>
          ["#ffffff", "#ffd400", "#3060ff", "#101010"].map((c) =>
            b.hex(labOf(c)),
          ),
        theme,
        {},
        variant,
      );
    expect(hexes("dark", "card")).toEqual([
      "#ffffff",
      "#ffd400",
      "#3060ff",
      "#101010",
    ]);
    for (const c of hexes("dark", "banner"))
      expect(labOf(c)[0]).toBeLessThan(0.64);
    for (const c of hexes("light", "banner"))
      expect(labOf(c)[0]).toBeGreaterThan(0.58);
    expect(hexes("dark", "banner")[3]).toBe("#101010");
    expect(hexes("light", "banner")[0]).toBe("#ffffff");
    // A yellow does not go olive on a dark banner: it keeps more red than green by far.
    const [, , b] = labOf(hexes("dark", "banner")[1] ?? "");
    expect(b).toBeGreaterThan(0.05);
    expect(hue(labOf(hexes("dark", "banner")[1] ?? ""))).toBeLessThan(75);
  });
});
