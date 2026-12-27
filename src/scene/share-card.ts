import { describeValue } from "../core/describe.js";
import { VisError } from "../core/errors.js";
import { el, svgDoc } from "../core/svg.js";
import { assertOptions, orDefault, parseId } from "../core/validate.js";
import { OG_SIZE } from "./cover-contrast.js";
import { coverLook } from "./cover-look.js";
import type { CoverLookInput } from "./cover-look-types.js";
import { parseCoverInput } from "./cover-parse.js";
import { SHARE_KINDS } from "./share-kinds.js";
import type { ShareKind, ShareKindName } from "./share-kinds.js";
import { node, poster, steps } from "./share-layouts.js";
import type { Card, Parts } from "./share-layouts.js";
import { cleanText, optionalText } from "./text.js";

const LAYOUTS = { steps, node, poster } satisfies Record<
  string,
  (card: Card) => Parts
>;
export type ShareLayout = keyof typeof LAYOUTS;
/** The layouts of `shareCard`, the default first. */
export const SHARE_LAYOUTS = Object.keys(LAYOUTS) as readonly ShareLayout[];

/** The cover of the page being shared: what `coverLook` takes, less what the card decides. */
export type ShareCover = Partial<Omit<CoverLookInput, "theme" | "variant">>;

export interface ShareCardOptions {
  /** Required. The largest size that fits, in Moonhouse capitals; cut with an ellipsis after 4 lines. */
  title: string;
  /** One or two lines under the title. The `poster` layout has no room for it and leaves it out. */
  subtitle?: string;
  /** The kind of page: a name in `SHARE_KINDS` or a kind of your own. Default "home". */
  kind?: ShareKindName | ShareKind;
  /** Default "steps". */
  layout?: ShareLayout;
  /** Default "dark". */
  theme?: "dark" | "light";
  /**
   * The page's own cover (`item`, `family`, `index`, `count` and the editor's choices), so the
   * card's art is the cover's. What it pins wins over the kind. `item` defaults to the title.
   */
  cover?: ShareCover;
  /** `<defs>` id namespace, as `coverSvg`'s. Default "share". */
  idPrefix?: string;
}

/** Longest `item` of a cover. */
const MAX_ITEM = 200;
/** Longest label, so it always fits beside the brand. */
const MAX_LABEL = 24;

/** The kind an option names, or the one it is. */
function kindOf(v: unknown): ShareKind {
  if (typeof v === "object" && v !== null && !Array.isArray(v)) return v;
  // hasOwn: "constructor" and friends are not kinds.
  if (typeof v !== "string" || !Object.hasOwn(SHARE_KINDS, v))
    throw new VisError(
      `kind must be one of ${Object.keys(SHARE_KINDS).join(", ")}, or an object, got ${describeValue(v)}`,
    );
  return SHARE_KINDS[v as ShareKindName];
}

function oneOf<T extends string>(
  name: string,
  v: unknown,
  allowed: readonly T[],
): T {
  if (!allowed.includes(v as T))
    throw new VisError(
      `${name} must be one of ${allowed.join(", ")}, got ${describeValue(v)}`,
    );
  return v as T;
}

/**
 * The link preview (og:image) of a page as a 1200x630 SVG: its title, the brand and generated
 * art. All text stands on a solid ground, so it reads whatever the art; the art comes from the
 * page's cover, so a post, its cover and its card are one family.
 */
export function shareCard(opts: ShareCardOptions): string {
  assertOptions(opts);
  const title = cleanText("title", opts.title);
  if (title === "") throw new VisError("title must not be empty");
  const subtitle = optionalText("subtitle", opts.subtitle);
  const { label: word, ...choices } = kindOf(
    orDefault<unknown>(opts.kind, "home"),
  );
  const label = optionalText("kind.label", word);
  if (label !== undefined && label.length > MAX_LABEL)
    throw new VisError(
      `kind.label must be at most ${MAX_LABEL} characters, got ${label.length}`,
    );
  const layout = oneOf(
    "layout",
    orDefault(opts.layout, "steps"),
    SHARE_LAYOUTS,
  );
  const theme = oneOf("theme", orDefault(opts.theme, "dark"), [
    "dark",
    "light",
  ] as const);
  const idPrefix = parseId("idPrefix", orDefault(opts.idPrefix, "share"), 50);
  const input = parseCoverInput({
    item: title.slice(0, MAX_ITEM),
    ...choices,
    ...opts.cover,
    theme,
    variant: "card",
  });
  const cover = coverLook(input);
  // Every vector look has the same drawing data for one input, so any of them stands in for a classic look.
  const { art } = coverLook({
    ...input,
    look: "graph",
    palette: cover.params.palette,
  }) as { art: Card["art"] };
  const { defs, body } = LAYOUTS[layout]({
    title,
    subtitle,
    label,
    theme,
    cover,
    art,
    idPrefix,
  });
  return svgDoc(OG_SIZE, el("defs", {}, defs), body);
}
