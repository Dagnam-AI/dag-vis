import { expect, it } from "vitest";

import * as componentArt from "../../src/component-art/index.js";

it("the component-art barrel exports pictures, tokens and the catalog", () => {
  expect(Object.keys(componentArt).sort()).toEqual([
    "CATEGORIES",
    "COMPONENTS",
    "NEUTRALS",
    "VERDICTS",
    "blockGraph",
    "categoryOf",
    "componentArt",
    "componentArtSvg",
    "isComponentId",
    "keyframes",
  ]);
});
