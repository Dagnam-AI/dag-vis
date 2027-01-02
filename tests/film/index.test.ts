import { expect, it } from "vitest";

import * as film from "../../src/film/index.js";

// API surface of the `./film` subpath: adding or removing a name must show up here.
it("exports exactly the documented runtime names", () => {
  expect(Object.keys(film).sort()).toEqual([
    "EASE",
    "PORTRAIT",
    "RATE",
    "addInto",
    "assertSound",
    "automate",
    "bezier",
    "camera",
    "captionAt",
    "captionCards",
    "checkFilm",
    "checkSound",
    "convolve",
    "cut",
    "dbOf",
    "during",
    "eachSide",
    "effects",
    "fade",
    "filter",
    "frameOf",
    "framesOf",
    "gainOf",
    "glide",
    "highCut",
    "keyframes",
    "loudness",
    "lowCut",
    "master",
    "momentOf",
    "mono",
    "offsetOf",
    "progress",
    "retune",
    "room",
    "samplesIn",
    "silence",
    "together",
    "truePeak",
    "webVtt",
  ]);
});
