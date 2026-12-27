import { NEUTRAL_BRAND } from "../../src/brand/presets.js";
import { DAGNAM, TEST_FACE } from "../helpers/dagnam.js";
import { defineBrand } from "../../src/brand/define-brand.js";
import { coverLook as plainLook } from "../../src/scene/cover-look.js";
import { coverLook } from "../helpers/dagnam.js";
import { describe, expect, it } from "vitest";

import { COVER_LOOKS } from "../../src/scene/cover-look-types.js";
import { COVER_PALETTES } from "../../src/scene/cover-palettes.js";
import { coverSvgParts } from "../../src/scene/cover-svg.js";
import { shareCard } from "../../src/scene/share-card.js";
import { fade, node, poster } from "../../src/scene/share-layouts.js";
import type { Card } from "../../src/scene/share-layouts.js";
import { widthOf } from "../../src/scene/share-text.js";
import { rasterize } from "../helpers/render.js";

const card = (o: Partial<Card> = {}, palette = "prism"): Card => {
  const theme = o.theme ?? "dark";
  const cover = coverLook({
    item: "a",
    theme,
    variant: "card",
    look: "graph",
    palette,
  });
  if (!cover.art) throw new Error("graph has art");
  return {
    title: "Why warmup helps",
    subtitle: "What the first thousand steps really do.",
    label: "Blog",
    theme,
    cover,
    art: cover.art,
    brand: DAGNAM,
    idPrefix: "t",
    ...o,
  };
};
const LAYOUTS = { fade, node, poster };
const { display: DISPLAY, text: SANS } = DAGNAM;
const TITLES = [
  "Pricing",
  "Build AI Systems Visually",
  "Fine-tuning small language models on one small GPU",
  "Measuring the effect of extra peak-hour pay for delivery drivers in one city, and what it says about causal inference",
];
const THEMES = ["dark", "light"] as const;
/** The baselines of every line of text. */
const baselines = (body: string): number[] =>
  [...body.matchAll(/<text x="[\d.]+" y="([-\d.]+)"/g)].map((m) =>
    Number(m[1]),
  );
const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe.each(Object.entries(LAYOUTS))("%s", (_name, layout) => {
  it("keeps every line on the card, for short, long and very long titles", () => {
    for (const theme of THEMES)
      for (const title of TITLES)
        for (const subtitle of [undefined, "One. ".repeat(40).trim()]) {
          const { defs, body } = layout(card({ title, subtitle, theme }));
          expect(defs + body).not.toMatch(/NaN|Infinity|undefined/);
          const lines = baselines(body);
          expect(Math.min(...lines), title).toBeGreaterThan(40);
          expect(Math.max(...lines), title).toBeLessThan(615);
        }
  });
});

it("fade shows no label, the others only when there is one", () => {
  expect(fade(card()).body).not.toContain(">Blog<");
  for (const layout of [node, poster]) {
    expect(layout(card()).body).toContain(">Blog<");
    expect(layout(card({ label: undefined })).body).not.toContain(">Blog<");
  }
});

it("fade sets capitals close and gives mixed case room", () => {
  const pitch = (brand: Card["brand"]): number => {
    const [a = 0, b = 0] = baselines(
      fade(card({ brand, title: "Alpha beta gamma delta epsilon zeta eta" }))
        .body,
    );
    const size = Number(
      /font-size="([\d.]+)"/.exec(
        fade(card({ brand, title: "Alpha beta gamma delta epsilon zeta eta" }))
          .body,
      )?.[1],
    );
    return (b - a) / size;
  };
  expect(pitch(DAGNAM)).toBeCloseTo(0.88, 1);
  expect(pitch(NEUTRAL_BRAND)).toBeGreaterThan(1.05);
});

describe("fade: words straight on the picture", () => {
  /** The lowest ratio of any word to the pixels behind it, words and shadow taken off. */
  const lowestOf = (svg: string): number => {
    const at = svg.lastIndexOf('<g filter="');
    const { pixels, width } = rasterize(`${svg.slice(0, at)}</svg>`);
    const behind = (x: number, y: number): string => {
      const i = (y * width + x) * 4;
      return `#${[0, 1, 2]
        .map((k) =>
          Number(pixels[i + k])
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`;
    };
    let min = Infinity;
    for (const [, x, y, family, size, fill, content = ""] of svg
      .slice(at)
      .matchAll(
        /<text x="([\d.]+)" y="([\d.]+)" font-family="([^"]+)" font-size="([\d.]+)"[^>]*? fill="(#\w{6})"[^>]*>(.*?)<\/text>/g,
      )) {
      const face = String(family).includes("Testface") ? DISPLAY : SANS;
      const accent = /<tspan fill="(#\w{6})"/.exec(content)?.[1];
      const words = content.replace(/<[^>]+>/g, "").replace(/&\w+;/g, "&");
      // The mark is drawn left of its word, from the margin.
      const right = Number(x) + widthOf(face, words, Number(size));
      const bottom = Number(y);
      for (let py = bottom - face.cap * Number(size); py <= bottom; py += 5)
        for (let px = 64; px <= right; px += 7)
          for (const colour of [String(fill), accent ?? String(fill)])
            min = Math.min(
              min,
              ratio(colour, behind(Math.round(px), Math.round(py))),
            );
    }
    return min;
  };

  const lowest = (c: Card): number => {
    const { defs, body } = fade(c);
    return lowestOf(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><defs>${defs}</defs>${body}</svg>`,
    );
  };

  // One test per look and theme: all of them in one passed the time limit on a slow machine.
  it.each(
    COVER_LOOKS.flatMap((look) => THEMES.map((theme) => ({ look, theme }))),
  )(
    "reads at 4.5:1 on $look, $theme, short titles and long",
    ({ look, theme }) => {
      for (const [i, title] of TITLES.entries()) {
        const cover = coverLook({
          item: title,
          family: `${look}-${i}`,
          theme,
          variant: "card",
          look,
        });
        const subtitle = i % 2 ? "One. ".repeat(40).trim() : undefined;
        expect(
          lowest(card({ title, subtitle, theme, cover })),
          `${look} ${theme} ${title}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  // A short title fades little by itself: the subtitle's lines must be under the fade too.
  it("reads at 4.5:1 with a short title over a long subtitle, on every look", () => {
    const subtitle =
      "Guides and reference for building, training and serving your own models, from the first graph to the last request.";
    for (const look of COVER_LOOKS)
      for (const theme of THEMES) {
        const cover = coverLook({
          item: "Docs",
          family: look,
          theme,
          variant: "card",
          look,
        });
        expect(
          lowest(card({ title: "Docs", subtitle, theme, cover })),
          `${look} ${theme}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
  });

  it.each(["#1d3557", "#334155", "#6b6b6b", "#c9c9c9"])(
    "reads at 4.5:1 on a given ground of %s",
    (ground) => {
      const theme = ground === "#c9c9c9" ? "light" : "dark";
      const brand = defineBrand(
        { name: "Zorblat", suffix: ".ex", background: { [theme]: ground } },
        { display: TEST_FACE },
      );
      const title = String(TITLES[2]);
      for (const look of COVER_LOOKS) {
        const cover = plainLook(
          { item: title, family: look, theme, variant: "card", look },
          { brand },
        );
        expect(
          lowest(card({ title, theme, cover, brand })),
          look,
        ).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  // Colours `defineBrand` accepts whose words the picture, or the veiled ground, could swallow.
  it.each<[string, "dark" | "light", object]>([
    ["a grey foreground", "dark", { foreground: { dark: "#a0a0a0" } }],
    ["a darker grey foreground", "dark", { foreground: { dark: "#7a7a7a" } }],
    ["a grey foreground", "light", { foreground: { light: "#767676" } }],
    ["a red accent", "dark", { accent: "#e63946" }],
    ["a red accent", "light", { accent: "#e63946" }],
    ["a middling ground", "dark", { background: { dark: "#767676" } }],
    ["a middling ground", "light", { background: { light: "#757575" } }],
    ["a white palette", "dark", { palette: ["#ffffff", "#ffffff"] }],
    ["a black palette", "light", { palette: ["#000000", "#000000"] }],
    ["a black palette", "dark", { palette: ["#000000", "#000000"] }],
    ["a long name", "dark", { name: "Zorblat Interplanetary Widget Works" }],
  ])(
    "reads at 4.5:1 with %s, %s",
    (_what, theme, spec) => {
      const brand = defineBrand(
        { name: "Zorblat", suffix: ".ex", ...spec },
        { display: TEST_FACE },
      );
      for (const look of [
        "tubes",
        "rings",
        "pills",
        "sun",
        "capsules",
      ] as const)
        for (const [i, title] of [TITLES[0], TITLES[3]].entries()) {
          const svg = shareCard({
            title: String(title),
            ...(i > 0 && { subtitle: "One. ".repeat(40).trim() }),
            theme,
            cover: { item: String(title), family: look, look },
            brand,
          });
          expect(lowestOf(svg), `${look} ${title}`).toBeGreaterThanOrEqual(4.5);
        }
    },
    60_000,
  );

  it("has no block behind a word: over the picture lie two fades and the words", () => {
    const c = card();
    const picture = coverSvgParts(c.cover, {
      size: { width: 1200, height: 630 },
      idPrefix: c.idPrefix,
      scrim: null,
    }).body;
    const { body } = fade(c);
    expect(body.startsWith(picture)).toBe(true);
    const own = body.slice(picture.length);
    expect(
      [...own.matchAll(/<rect [^>]*fill="([^"]+)"/g)].map((m) => m[1]),
    ).toEqual(["url(#t-foot)", "url(#t-fade)"]);
  });
});

describe("text on a flat ground", () => {
  it("poster picks ink or white for 4.5:1 on every palette, in both themes", () => {
    for (const { name } of COVER_PALETTES)
      for (const theme of THEMES) {
        const { body } = poster(card({ theme }, name));
        // The first rect is the page, the second the poster's own colour.
        const ground = [...body.matchAll(/<rect [^>]*fill="(#\w{6})"/g)][1];
        const text = /<text [^>]*fill="(#\w{6})"/.exec(body);
        expect(
          ratio(String(ground?.[1]), String(text?.[1])),
          `${name} ${theme}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
  });
});
