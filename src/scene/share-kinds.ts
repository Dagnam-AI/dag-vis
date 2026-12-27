import { deepFreeze } from "../brand/tokens.js";
import type { CoverChoices } from "./cover.js";

/**
 * One kind of page: the word on its share card, and the cover choices (`look`, `palette`, `hue`,
 * ...) that pin its art. What it leaves out comes from the page's own cover.
 */
export interface ShareKind extends CoverChoices {
  /** One or two words such as "Blog", at most 24 characters; `node` and `poster` show it. */
  label?: string;
}

/**
 * The kinds of page a share card is made for. A page that exists once has a look and a palette
 * of its own. A page of a series (a post, a lesson, a model) has neither, so its card is drawn
 * like its cover. A new kind is one more line here, or one entry under `kinds` in a set file.
 */
export const SHARE_KINDS = deepFreeze({
  home: { look: "layers", palette: "prism", hue: 0 },
  pricing: { label: "Pricing", look: "attention", palette: "citrus", hue: 0 },
  docs: { label: "Docs", look: "graph", palette: "cobalt", hue: 0 },
  blog: { label: "Blog" },
  course: { label: "Course" },
  lesson: { label: "Lesson" },
  model: { label: "Model" },
  design: { label: "Shared design", look: "graph" },
  about: { label: "About", look: "attention", palette: "reef", hue: 0 },
  changelog: { label: "Changelog", look: "layers", palette: "aurora", hue: 0 },
  roadmap: { label: "Roadmap", look: "tensor", palette: "sunset", hue: 0 },
} as const satisfies Record<string, ShareKind>);

export type ShareKindName = keyof typeof SHARE_KINDS;
