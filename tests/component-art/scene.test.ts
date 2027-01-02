import { expectTypeOf, it } from "vitest";

import type { Draw, Drawn, Scene } from "../../src/component-art/scene.js";

it("a drawing takes a scene, and has to say a note, even an empty one", () => {
  expectTypeOf<Draw>().parameter(0).toEqualTypeOf<Scene>();
  expectTypeOf<{ note: string }>().toExtend<Drawn>();
});
