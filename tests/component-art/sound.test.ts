import { describe, expect, it } from "vitest";

import { spectrogram } from "../../src/component-art/sound.js";
import { art, type Case } from "../helpers/component-art.js";

describe("pictures of sound", () => {
  it.each<Case>([
    ["mel-spectrogram", {}, [], "[32, 64]", "20 of 64 bands"],
    ["mel-spectrogram", { n_mels: 12, n_fft: 256 }, [], "[32, 12]", ""],
    ["mfcc", {}, [], "[32, 13]", ""],
    ["mfcc", { n_mfcc: 40 }, [], "[32, 40]", "20 of 40 coefficients"],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});

describe("spectrogram", () => {
  it("is worked out once for each number of bands and length of window", () => {
    expect(spectrogram(4, 32)).toBe(spectrogram(4, 32));
    expect(spectrogram(4, 32)).not.toEqual(spectrogram(4, 64));
    expect(spectrogram(5, 32)).toHaveLength(5);
  });
});
