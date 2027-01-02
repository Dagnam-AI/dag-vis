/** The five normalizations. They differ only in which numbers they take their average over. */
import { run } from "./motion.js";
import {
  cell,
  columnsOf,
  item,
  many,
  matrix,
  normal,
  pick,
  rng,
  seq,
  sum,
  unit,
  type Matrix,
} from "./numbers.js";
import { n2 } from "./parts.js";
import type { Draw } from "./scene.js";

const SAMPLES = 6;
const CHANNELS = 8;
const PLACES = 12;

/** Example numbers: 6 samples, 8 channels, 12 places. */
const RAW: readonly Matrix[] = (() => {
  const gauss = normal(rng(111));
  const ofSample = seq(SAMPLES, () => 0.5 + 0.5 * Math.abs(gauss()));
  const ofChannel = seq(CHANNELS, () => 0.9 * gauss());
  return seq(SAMPLES, (n) =>
    matrix(
      CHANNELS,
      PLACES,
      (c) =>
        item(ofSample, n) * (item(ofChannel, c) * 0.6 + 1.1 + 0.8 * gauss()),
    ),
  );
})();

/** Which numbers share one average: how many samples and channels at a time. */
interface Kind {
  samples: number;
  channels: number;
  /** Dividing by the root mean square takes no average away. */
  centred: boolean;
  said: string;
}

/** The numbers after every group got the average 0 and the spread 1. */
function normalised(
  { samples, channels, centred }: Kind,
  raw: readonly Matrix[],
): Matrix[] {
  const out = raw.map((row) => row.map((values) => [...values]));
  const rows = pick(raw, 0).length;
  for (let n = 0; n < raw.length; n += samples)
    for (let c = 0; c < rows; c += channels) {
      const group = raw
        .slice(n, n + samples)
        .flatMap((row) => row.slice(c, c + channels));
      const all = group.flat();
      const mean = centred ? sum(all) / all.length : 0;
      const spread =
        Math.sqrt(sum(all.map((v) => (v - mean) ** 2)) / all.length) || 1;
      out.slice(n, n + samples).forEach((row) => {
        row.slice(c, c + channels).forEach((values) => {
          values.forEach((v, i) => (values[i] = (v - mean) / spread));
        });
      });
    }
  return out;
}

/** The incoming maps as one sample of channels; without any, the example. */
const rawOf = (maps: readonly Matrix[] | undefined): readonly Matrix[] => {
  if (maps === undefined || maps.length === 0) return RAW;
  const channels =
    maps.length > 1
      ? maps.map((map) => map.flat())
      : seq(columnsOf(pick(maps, 0)), (c) =>
          pick(maps, 0).map((row) => item(row, c)),
        );
  return [channels];
};

/** Left: the averages, with one group framed. Right: how all numbers lie afterwards. */
const picture =
  (kindOf: (groupWidth: number) => Kind): Draw =>
  ({ pen, ink, set, inputs, given }) => {
    const channels = pick(given, 0).at(-1) ?? 64;
    const asked = set.whole("numGroups", 32);
    // The eight drawn channels are the first of all: a group is as wide as it really is.
    const wideAs = Math.round(channels / asked);
    const kind = kindOf(Math.min(CHANNELS, Math.max(1, wideAs)));
    const size = 15;
    const averages = unit(
      RAW.map((row) => row.map((values) => sum(values) / PLACES)),
    );
    const grid = { x: 0, y: 13, w: size };
    pen.cells(averages, grid);
    const [high, wide] = [kind.samples, kind.channels];
    const places = seq(SAMPLES / high, (r) =>
      seq(Math.floor(CHANNELS / wide), (c): [number, number] => [
        c * wide * size,
        r * high * size,
      ]),
    ).flat();
    // At most a dozen stops, over all of them; the picture stands still on a group in the middle.
    const stops = Math.min(places.length, 12);
    const still = Math.floor(0.9 * stops);
    const own = pick(places, Math.floor(places.length * 0.4));
    const frame = pen.frame(
      { x: -1.5, y: 11.5, w: wide * size + 2, h: high * size + 2 },
      ink.line,
      2,
    );
    run(
      pen,
      frame,
      seq(stops, (i) => {
        const [x, y] =
          i === still
            ? own
            : pick(places, Math.floor((i * places.length) / stops));
        return { at: i / stops, x, y, ease: "hold" };
      }),
    );

    const after = normalised(kind, RAW).flat(2);
    const counts = seq(
      19,
      (i) => after.filter((v) => Math.round(v / 0.3) + 9 === i).length,
    );
    const most = Math.max(...counts);
    const mean = sum(after) / after.length;
    const x = (v: number): number => 139 + (v / 0.3 + 9.5) * 6.1;
    const spread = pen.group();
    counts.forEach((count, i) => {
      const h = Math.max(1.5, (count / most) * 88);
      pen.rect(
        { x: 139 + i * 6.1, y: 104 - h, w: 5.1, h },
        ink.over(0.45 + (0.55 * count) / most),
        {},
        spread,
      );
    });
    const middle = n2(x(mean));
    pen.path("M137 105.5H256", ink.faint(0.31), 1);
    pen.path(
      `M${middle} 8V105`,
      ink.line,
      1.6,
      { "stroke-dasharray": "4 3" },
      kind.centred ? spread : undefined,
    );
    pen.text(n2(x(0)), 122, "0", { size: 13, mono: true });
    const before = { sx: 1.25, x: kind.centred ? -18 : 0 };
    run(
      pen,
      spread,
      [
        { at: 0, ...before },
        { at: 0.2, ...before, ease: "smooth" },
        { at: 0.6 },
        { at: 0.94, ease: "smooth" },
        { at: 1, ...before },
      ],
      [middle, 104],
    );
    const came = inputs[0]?.maps;
    const done = pick(normalised(kind, rawOf(came)), 0);
    const maps =
      came === undefined || came.length === 0
        ? {}
        : {
            maps:
              came.length > 1
                ? came.map((map, c) =>
                    map.map((row, i) =>
                      row.map((_, j) => cell(done, c, i * row.length + j)),
                    ),
                  )
                : [
                    matrix(pick(came, 0).length, done.length, (i, j) =>
                      cell(done, j, i),
                    ),
                  ],
          };
    return {
      note:
        kind.said === ""
          ? `${many(asked, "group")} of ${many(Math.max(1, wideAs), "channel")}, each on its own`
          : kind.said,
      ...maps,
    };
  };

export const batch = picture(() => ({
  samples: SAMPLES,
  channels: 1,
  centred: true,
  said: "one channel, over all samples",
}));
export const layer = picture(() => ({
  samples: 1,
  channels: CHANNELS,
  centred: true,
  said: "one sample, over all channels",
}));
export const rms = picture(() => ({
  samples: 1,
  channels: CHANNELS,
  centred: false,
  said: "one sample; the middle is not moved",
}));
export const instance = picture(() => ({
  samples: 1,
  channels: 1,
  centred: true,
  said: "one channel of one sample",
}));
export const group = picture((channels) => ({
  samples: 1,
  channels,
  centred: true,
  said: "",
}));
