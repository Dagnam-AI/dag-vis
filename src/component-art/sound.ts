/** The two pictures of a sound: how loud each band of pitch is, and the shape of that. */
import {
  item,
  matrix,
  part,
  seq,
  sum,
  unitRow,
  type Matrix,
} from "./numbers.js";
import type { Draw, Scene } from "./scene.js";
import { sweepColumns } from "./sweep.js";

const RATE = 8000;
const FRAMES = 32;
const LENGTH = FRAMES * 240;

/** An example sound: a tone that climbs, with two overtones, 8000 samples a second. */
const heard = (n: number): number => {
  const t = n / RATE;
  const phase = 2 * Math.PI * (220 * t + 260 * t * t);
  const loudness = 0.35 + 0.65 * Math.abs(Math.sin(t * 7));
  return (
    loudness *
    (Math.sin(phase) + 0.6 * Math.sin(2 * phase) + 0.35 * Math.sin(4 * phase))
  );
};

const hertz = (mel: number): number => 700 * (10 ** (mel / 2595) - 1);
const melOf = (hz: number): number => 2595 * Math.log10(1 + hz / 700);

const made = new Map<string, Matrix>();

/** The same numbers of bands and lengths of window come over and over: at most 80 pairs of them. */
export function spectrogram(bands: number, window: number): Matrix {
  const key = `${bands}/${window}`;
  const loud = made.get(key) ?? analysed(bands, window);
  made.set(key, loud);
  return loud;
}

/**
 * How loud each band is in each frame, low notes first. The window is as long as the settings
 * say, against the 16000 samples a second of a usual sound.
 */
function analysed(bands: number, window: number): Matrix {
  const edges = seq(bands + 2, (i) =>
    hertz((melOf(RATE / 2) * i) / (bands + 1)),
  );
  const frames = seq(FRAMES, (frame) => {
    const start = (frame * LENGTH) / FRAMES;
    const signal = seq(
      window,
      (n) =>
        heard(start + n) * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / window)),
    );
    const spectrum = seq(window / 2 + 1, (k) => {
      let [real, imaginary] = [0, 0];
      signal.forEach((v, n) => {
        const angle = (2 * Math.PI * k * n) / window;
        real += v * Math.cos(angle);
        imaginary -= v * Math.sin(angle);
      });
      return real * real + imaginary * imaginary;
    });
    return seq(bands, (b) => {
      const [from, peak, to] = [0, 1, 2].map(
        (i) => (item(edges, b + i) * window) / RATE,
      ) as [number, number, number];
      const weigh = (k: number): number =>
        Math.max(
          0,
          Math.min((k - from) / (peak - from), (to - k) / (to - peak)),
        );
      return Math.log10(1e-3 + sum(spectrum.map((p, k) => p * weigh(k))));
    });
  });
  return matrix(bands, FRAMES, (b, f) => item(frames[f], b));
}

/** The window of the settings in samples of the example: a power of two from 32 to 256. */
const windowOf = ({ set }: Scene): number =>
  2 **
  Math.round(
    Math.log2(Math.min(256, Math.max(32, set.whole("n_fft", 1024) / 4))),
  );

const noteOf = ({ dims }: Scene, rows: number, word: string): string => {
  const [frames = null, total = null] = dims;
  return [
    part(rows, total ?? rows, word),
    frames !== null && frames !== FRAMES ? `${frames} frames` : "",
  ]
    .filter((v) => v !== "")
    .join(", ");
};

const picture = (scene: Scene, rows: Matrix, from: Matrix) => {
  sweepColumns(scene.pen, rows, {
    x: 0,
    y: 0,
    w: 8,
    h: 128 / rows.length,
    gap: 0.8,
  });
  return { maps: [matrix(16, rows.length, (t, b) => item(from[b], t * 2))] };
};

export const mel: Draw = (scene) => {
  const bands = scene.set.whole("n_mels", 64);
  const n = Math.min(bands, 20);
  const loud = spectrogram(n, windowOf(scene));
  const all = loud.flat();
  const [low, high] = [Math.min(...all), Math.max(...all)];
  const scaled = loud.map((row) => row.map((v) => (v - low) / (high - low)));
  return {
    ...picture(scene, [...scaled].reverse(), scaled),
    note: noteOf(scene, n, "bands"),
  };
};

export const mfcc: Draw = (scene) => {
  const count = scene.set.whole("n_mfcc", 13);
  const n = Math.min(count, 20);
  const loud = spectrogram(20, windowOf(scene));
  const shape = matrix(n, FRAMES, (k, f) =>
    sum(
      loud.map(
        (row, b) => item(row, f) * Math.cos((Math.PI * k * (b + 0.5)) / 20),
      ),
    ),
  ).map(unitRow);
  return {
    ...picture(scene, shape, shape),
    note: noteOf(scene, n, "coefficients"),
  };
};
