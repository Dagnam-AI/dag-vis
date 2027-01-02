import { describe, expect, it } from "vitest";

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
