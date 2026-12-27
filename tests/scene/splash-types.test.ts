import { expect, it } from "vitest";

import { BACK, FRONT } from "../../src/scene/splash-types.js";

it("the front box is 6:5 and the back square covers it", () => {
  expect(FRONT.width / FRONT.height).toBe(1.2);
  expect(FRONT.width).toBeLessThan(BACK);
});
