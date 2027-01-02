import { describe, expect, it } from "vitest";

import { convolve, fft, powerOfTwo } from "../../src/film/fft.js";
import { VisError } from "./helpers.js";

describe("fft", () => {
  it("finds the one wave there is, and undoes itself", () => {
    const re = Float64Array.from({ length: 64 }, (_, i) =>
      Math.cos((2 * Math.PI * 5 * i) / 64),
    );
    const im = new Float64Array(64);
    const before = re.slice();
    fft(re, im);
    expect(re[5]).toBeCloseTo(32, 9);
    expect(re[6]).toBeCloseTo(0, 9);
    fft(re, im, true);
    re.forEach((v, i) => {
      expect(v).toBeCloseTo(before[i]!, 9);
    });
  });

  it("is as right at a size whose turns are not kept", () => {
    const re = new Float64Array(2 ** 19);
    re[1] = 1;
    const im = new Float64Array(2 ** 19);
    fft(re, im);
    // one late impulse is one turn around the circle
    expect(re[2 ** 17]).toBeCloseTo(0, 12);
    expect(im[2 ** 17]).toBeCloseTo(-1, 12);
  });

  it("refuses a length it cannot halve", () => {
    for (const [a, b] of [
      [3, 3],
      [1, 1],
      [4, 8],
    ] as const)
      expect(() => {
        fft(new Float64Array(a), new Float64Array(b));
      }).toThrow(VisError);
    expect([1, 2, 3, 1024, 1025].map(powerOfTwo)).toEqual([
      2, 2, 4, 1024, 2048,
    ]);
  });

  it("convolve repeats a sound for every echo", () => {
    const out = convolve(
      Float32Array.of(1, 2, 3),
      Float32Array.of(1, 0, 0, 0.5),
    );
    [1, 2, 3, 0.5, 1, 1.5].forEach((v, i) => {
      expect(out[i]).toBeCloseTo(v, 6);
    });
    expect(out).toHaveLength(6);
  });

  it("nothing in, or no room, gives nothing", () => {
    const some = Float32Array.of(1, 2);
    const none = new Float32Array(0);
    expect(convolve(some, none)).toHaveLength(0);
    expect(convolve(none, some)).toHaveLength(0);
  });
});
