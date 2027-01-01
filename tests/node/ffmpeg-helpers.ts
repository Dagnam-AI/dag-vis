import { spawnSync } from "node:child_process";

import { ffmpegPath } from "../../src/node/ffmpeg.js";
import { messageOf } from "../../src/node/util.js";

// For the tests that need a real ffmpeg: the only conditional skips in the
// repo. Locally they skip (with the reason printed) when ffmpeg is absent, and a
// format skips when this build lacks its encoder. On CI nothing ever skips: the
// workflow installs ffmpeg, so a missing binary or encoder there is a failure.

export const onCi =
  Boolean(process.env.CI) && !["false", "0"].includes(process.env.CI ?? "");
export let bin: string | undefined;
export let missing: string | undefined;
try {
  bin = ffmpegPath();
} catch (error) {
  missing = messageOf(error);
}
if (bin === undefined && !onCi)
  console.warn(
    `skipping the real-ffmpeg tests (CI always runs it): ${missing ?? ""}`,
  );

const encoders =
  bin === undefined
    ? ""
    : spawnSync(bin, ["-hide_banner", "-encoders"], { encoding: "utf8" })
        .stdout;
export const hasEncoder = (name: string): boolean =>
  onCi || encoders.includes(` ${name} `);
