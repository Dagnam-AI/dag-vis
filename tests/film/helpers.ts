import { createRng } from "../../src/core/index.js";
import { RATE, samplesIn, silence } from "../../src/film/index.js";
import type { Film, Sound } from "../../src/film/index.js";

export { VisError } from "../../src/core/index.js";
export * from "../../src/film/index.js";

/** A tone on both sides, `amp` high. */
export const tone = (hz: number, seconds: number, amp = 0.5): Sound => {
  const side = Float32Array.from(
    { length: samplesIn(seconds) },
    (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE),
  );
  return { left: side, right: side.slice() };
};

export const noise = (seconds: number, amp = 0.3, seed = 5): Sound => {
  const rng = createRng(seed);
  const side = (): Float32Array =>
    Float32Array.from(
      { length: samplesIn(seconds) },
      () => amp * (rng.next() * 2 - 1),
    );
  return { left: side(), right: side() };
};

/** A click: nothing for `before` seconds, then a tone that falls away. */
export const click = (before: number, hz = 1500, amp = 0.5): Sound => {
  const s = silence(samplesIn(before + 0.3));
  const from = samplesIn(before);
  for (let i = from; i < s.left.length; i++) {
    const t = (i - from) / RATE;
    const v = amp * Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / 0.03);
    s.left[i] = v;
    s.right[i] = v;
  }
  return s;
};

/** A square that goes round once: the smallest film there is. */
export const film = (change: Partial<Film> = {}): Film => ({
  id: "a-square",
  width: 64,
  height: 40,
  seconds: 1,
  loops: true,
  draw: (t) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 40"><rect width="64" height="40" fill="#101010"/><rect x="${(24 + 12 * Math.sin(2 * Math.PI * t)).toFixed(2)}" y="12" width="16" height="16" fill="#f02fc2"/></svg>`,
  ...change,
});
