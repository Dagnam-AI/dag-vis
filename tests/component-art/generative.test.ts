import { describe, expect, it } from "vitest";

import { art, row, maps, type Case } from "../helpers/component-art.js";

describe("pictures of what generative models are made of", () => {
  it.each<Case>([
    ["vae-reparameterization", {}, [], "[20]", "16 of 20 places"],
    ["vae-reparameterization", { latent_dim: 3 }, [], "[3]", ""],
    ["noise-scheduler", {}, [], "[10, 10, 1]", "linear, 1000 steps"],
    [
      "noise-scheduler",
      { schedule_type: "cosine", num_timesteps: 50 },
      [],
      "[10, 10, 1]",
      "cosine, 50 steps",
    ],
    [
      "noise-scheduler",
      { beta_start: 0, beta_end: 0 },
      [maps(4, 4, 1)],
      "[4, 4, 1]",
      "linear, 1000 steps",
    ],
    [
      "classifier-free-guidance",
      {},
      [],
      "[16]",
      "7.5 times the way from free to guided",
    ],
    [
      "classifier-free-guidance",
      { guidance_scale: 0 },
      [],
      "[16]",
      "0 times the way from free to guided",
    ],
    [
      "classifier-free-guidance",
      {},
      [row(5), row(5)],
      "[5]",
      "7.5 times the way from free to guided",
    ],
  ])("%s with %j", (id, settings, inputs, shape, note) => {
    const made = art(id, settings, inputs);
    expect([made.shape, made.note]).toEqual([shape, note]);
    if (made.wrong === undefined) expect(made.movers.length).toBeGreaterThan(0);
  });
});
