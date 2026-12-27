import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, describe, expect, it } from "vitest";

import { VisError } from "../../src/core/errors.js";
import { renderPng } from "../../src/node/render-png.js";
import { makeTtf } from "../helpers/make-ttf.js";
import { NS } from "./png-helpers.js";

const dir = mkdtempSync(join(tmpdir(), "dag-vis-glyphs-"));
afterAll(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("renderPng and characters no loaded font has", () => {
  const svg = (words: string): string =>
    `<svg ${NS} width="200" height="80"><text x="4" y="40" font-family="Inter">${words}</text></svg>`;

  it.each([
    ["Japanese", "株式会社ゾーブ"],
    ["Arabic", "مرحبا"],
    ["an emoji in a tspan", '<tspan fill="#f00">ok 🚀</tspan>'],
    ["a character reference", "&#x682a;"],
    ["a decimal reference", "&#26666;"],
    ["a CDATA section", "<![CDATA[株]]>"],
    ["a CDATA section holding a tag", "<![CDATA[<b>株]]>"],
    ["text after a tag with > in a value", '<tspan data-a=">">株</tspan>'],
    ["text after a title", "<title>ok</title>株"],
  ])("refuses %s by name, not as boxes", async (_name, words) => {
    await expect(renderPng(svg(words))).rejects.toThrow(VisError);
    await expect(renderPng(svg(words))).rejects.toThrow(
      /cannot draw.*fontFiles/s,
    );
  });

  it("draws what the bundled fonts have, and needs no glyph for what is not seen", async () => {
    const words =
      "Zażółć Ωμέγα Обучение &amp; &lt;a&gt; &quot;q&quot; &apos;\n\u200c\u200d\ufe0f";
    await expect(renderPng(svg(words))).resolves.toBeInstanceOf(Buffer);
    await expect(
      renderPng(
        `<svg ${NS} width="8" height="8"><title>株</title><text/></svg>`,
      ),
    ).resolves.toBeInstanceOf(Buffer);
  });

  it.each([
    ["a title inside the text", "<title>株</title>ok"],
    ["a desc inside a tspan", "<tspan><desc>株</desc>ok</tspan>"],
    ["an empty title", "<title/>ok"],
    ["a comment", "<!-- it's > 株 -->ok"],
    ["a value holding >", `<tspan data-a="a>株" data-b='>株'>ok</tspan>`],
  ])("does not ask a font for %s", async (_name, words) => {
    await expect(renderPng(svg(words))).resolves.toBeInstanceOf(Buffer);
  });

  it("accepts a character a caller's font has, and trusts a font it cannot read", async () => {
    const cjk = join(dir, "cjk.ttf");
    writeFileSync(cjk, makeTtf({ format: 12, last: 0x9fff }));
    await expect(
      renderPng(svg("株"), { fontFiles: [cjk] }),
    ).resolves.toBeInstanceOf(Buffer);
    await expect(renderPng(svg("안"), { fontFiles: [cjk] })).rejects.toThrow(
      /cannot draw/,
    );
    const odd = join(dir, "odd.ttf");
    writeFileSync(odd, "not a font");
    await expect(
      renderPng(svg("株"), { fontFiles: [odd] }),
    ).resolves.toBeInstanceOf(Buffer);
  });
});
