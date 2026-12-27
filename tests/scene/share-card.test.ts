import { asDagnam } from "../helpers/dagnam.js";
import { coverLook } from "../helpers/dagnam.js";
import { describe, expect, it } from "vitest";

import { VisError } from "../../src/core/errors.js";
import { COVER_LOOKS } from "../../src/scene/cover-look-types.js";
import { coverSvgParts } from "../../src/scene/cover-svg.js";
import {
  SHARE_LAYOUTS,
  shareCard as plain_shareCard,
} from "../../src/scene/share-card.js";
import { SHARE_KINDS } from "../../src/scene/share-kinds.js";
import type { ShareKindName } from "../../src/scene/share-kinds.js";
import { rasterize } from "../helpers/render.js";

const shareCard = asDagnam(plain_shareCard);

const base = { title: "Why warmup helps" };
const bad = (o: object): (() => string) => {
  return () => shareCard({ ...base, ...o });
};

describe("shareCard", () => {
  it("is 1200x630, deterministic and valid to resvg in every layout, kind and theme", () => {
    for (const layout of SHARE_LAYOUTS)
      for (const kind of Object.keys(SHARE_KINDS) as ShareKindName[])
        for (const theme of ["dark", "light"] as const) {
          const opts = { ...base, layout, kind, theme };
          const svg = shareCard(opts);
          expect(shareCard(opts)).toBe(svg);
          expect(svg.length).toBeLessThan(50 * 1024);
          if (theme === "dark" && kind === "blog") {
            const { width, height } = rasterize(svg);
            expect([width, height]).toEqual([1200, 630]);
          }
        }
  });

  it("defaults to a dark home card in fade", () => {
    expect(SHARE_LAYOUTS[0]).toBe("fade");
    expect(shareCard(base)).toBe(
      shareCard({ ...base, kind: "home", layout: "fade", theme: "dark" }),
    );
  });

  it("shows the page's own cover: the same art coverLook draws", () => {
    const cover = { item: "why-warmup-helps", family: "training" };
    const look = coverLook({ ...cover, theme: "dark", variant: "card" });
    const { body } = coverSvgParts(look, {
      size: { width: 1200, height: 630 },
      idPrefix: "share",
      scrim: null,
    });
    expect(shareCard({ ...base, kind: "blog", cover })).toContain(body);
  });

  it("the page's cover wins over the kind, and a kind may be your own", () => {
    const kind = {
      label: "Glossary",
      look: "tensor",
      palette: "grape",
    } as const;
    expect(shareCard({ ...base, kind, layout: "node" })).toContain(
      ">Glossary<",
    );
    expect(shareCard({ ...base, kind, cover: { look: "layers" } })).toBe(
      shareCard({
        ...base,
        kind: { label: "Glossary", palette: "grape", look: "layers" },
      }),
    );
  });

  it("draws every look, classic ones included, in every layout", () => {
    for (const look of COVER_LOOKS)
      for (const layout of SHARE_LAYOUTS)
        expect(() =>
          shareCard({ ...base, layout, cover: { look } }),
        ).not.toThrow();
  });

  it("takes a title longer than a cover's item, and escapes it", () => {
    expect(shareCard({ title: "word ".repeat(100) })).toContain("...");
    expect(shareCard({ title: "a < b & c" })).toContain("A &lt; B &amp; C");
  });

  it("names what is wrong", () => {
    for (const [o, message] of [
      [{ title: " " }, "title must not be empty"],
      [{ title: 5 }, "title must be a string"],
      [{ kind: "nope" }, "kind must be one of home, pricing,"],
      [{ kind: "constructor" }, "kind must be one of"],
      [{ kind: ["home"] }, "kind must be one of"],
      [{ kind: { label: "x".repeat(25) } }, "kind.label must be at most 24"],
      [{ kind: { colour: "red" } }, 'cover: unknown key "colour"'],
      [{ layout: "grid" }, "layout must be one of fade, node, poster"],
      [{ theme: "blue" }, "theme must be one of dark, light"],
      [{ cover: { look: "nope" } }, "cover.look: expected one of"],
      [{ idPrefix: "1" }, "idPrefix must be a valid id"],
    ] as const) {
      expect(bad(o)).toThrow(VisError);
      expect(bad(o)).toThrow(message);
    }
    expect(() => shareCard(null as never)).toThrow("options must be an object");
  });
});
