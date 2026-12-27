import type { Brand } from "../brand/presets.js";
import { VisError } from "../core/errors.js";
import type { Size } from "../core/geometry.js";
import { el, svgDoc, text } from "../core/svg.js";
import {
  describeValue,
  integerIn,
  orDefault,
  parseSize,
  within,
} from "../core/validate.js";
import { OG_SIZE } from "../scene/cover-contrast.js";
import { parseCoverInput } from "../scene/cover-parse.js";
import { coverSvg } from "../scene/cover-svg.js";
import { shareCard } from "../scene/share-card.js";
import type { ShareCardOptions } from "../scene/share-card.js";
import type { ShareKind } from "../scene/share-kinds.js";
import { FONT_FAMILY } from "../scene/text.js";

/**
 * A set of share cards and covers described by one short JSON file. `cardSet` turns the file's
 * data into named SVGs and a contact sheet; the command writes them.
 */

type Json = Record<string, unknown>;
type Theme = "light" | "dark";

/** One picture of a set: its file name without the extension, and its markup. */
export interface ArtItem {
  file: string;
  svg: string;
  size: Size;
}

/** Most pictures in one set: the contact sheet is a single SVG that holds them all. */
export const MAX_SET = 100;
const COVER_SIZES = {
  card: { width: 800, height: 450 },
  banner: { width: 1600, height: 512 },
} as const;
/** File names come from the data, so they are plain words: never a path. */
const NAME = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

function record(name: string, v: unknown): Json {
  if (typeof v !== "object" || v === null || Array.isArray(v))
    throw new VisError(`${name} must be an object, got ${describeValue(v)}`);
  return v as Json;
}

function onlyKeys(name: string, v: Json, allowed: readonly string[]): void {
  for (const key of Object.keys(v))
    if (!allowed.includes(key))
      throw new VisError(
        `${name}: unknown key ${describeValue(key)} (allowed: ${allowed.join(", ")})`,
      );
}

/** `v` as a list of records, each with its own `name`; none when it is left out. */
function entries(key: string, v: unknown): (Json & { name: string })[] {
  const list = orDefault<unknown>(v, []);
  if (!Array.isArray(list))
    throw new VisError(`${key} must be an array, got ${describeValue(list)}`);
  return list.map((entry: unknown, i) => {
    const item = record(`${key}[${i}]`, entry);
    if (typeof item.name !== "string" || !NAME.test(item.name))
      throw new VisError(
        `${key}[${i}].name must be 1 to 80 lowercase letters, digits or "-", got ${describeValue(item.name)}`,
      );
    return { ...item, name: item.name };
  });
}

const CARD_KEYS = [
  "title",
  "subtitle",
  "kind",
  "layout",
  "theme",
  "cover",
] as const;

/** A picture that is named and counted, and drawn only once the whole set is known to fit. */
interface Planned {
  file: string;
  draw: () => ArtItem;
}

/** The cards: every entry is `shareCard` options, its `kind` one of the file's own first. */
function cards(set: Json, id: () => string, brand?: Brand): Planned[] {
  const kinds = record("kinds", orDefault<unknown>(set.kinds, {}));
  return entries("cards", set.cards).map(({ name, ...card }) => {
    const file = `card-${name}`;
    const draw = (): ArtItem => {
      onlyKeys("card", card, CARD_KEYS);
      const own =
        typeof card.kind === "string" && Object.hasOwn(kinds, card.kind)
          ? { kind: kinds[card.kind] as ShareKind }
          : {};
      const { layout, theme } = set;
      return {
        file,
        size: OG_SIZE,
        // Every field is checked by `shareCard`; the cast only says the keys are its own.
        svg: shareCard({
          ...(layout !== undefined && { layout }),
          ...(theme !== undefined && { theme }),
          ...card,
          ...own,
          ...(brand !== undefined && { brand }),
          idPrefix: id(),
        } as ShareCardOptions),
      };
    };
    return { file, draw: () => within(`card ${name}`, draw) };
  });
}

/** The covers: every entry is a family, `count` items long, drawn in each of its `themes`. */
function covers(set: Json, id: () => string, brand?: Brand): Planned[] {
  return entries("covers", set.covers).flatMap(({ name, ...entry }) =>
    within(`cover ${name}`, () => {
      const { themes, size, ...choices } = entry;
      const list = orDefault<unknown>(themes, ["light", "dark"]);
      if (
        !Array.isArray(list) ||
        list.length === 0 ||
        new Set(list).size !== list.length
      )
        throw new VisError(
          `themes must be an array of "light" and "dark", each at most once, got ${describeValue(themes)}`,
        );
      const count = integerIn(
        "count",
        orDefault<unknown>(choices.count, 1),
        1,
        MAX_SET,
      );
      return Array.from({ length: count }, (_, index) =>
        (list as Theme[]).map((theme): Planned => {
          const place = count > 1 ? `-${index + 1}` : "";
          const file = `cover-${name}${place}-${theme}`;
          const draw = (): ArtItem => {
            const input = parseCoverInput({
              variant: "card",
              family: name,
              item: `${name}${place}`,
              ...choices,
              ...(count > 1 && { index, count }),
              theme,
            });
            const box = parseSize(
              "size",
              orDefault<unknown>(size, COVER_SIZES[input.variant]),
            );
            return {
              file,
              size: box,
              svg: coverSvg(input, {
                size: box,
                idPrefix: id(),
                ...(brand !== undefined && { brand }),
              }),
            };
          };
          return { file, draw: () => within(`cover ${name}`, draw) };
        }),
      ).flat();
    }),
  );
}

/** Every picture of a set file's data, cards first, in the file's order. */
export function artSet(data: unknown, brand?: Brand): ArtItem[] {
  const set = record("set", data);
  onlyKeys("set", set, ["layout", "theme", "kinds", "cards", "covers"]);
  let n = 0;
  const id = (): string => `s${(n++).toString(36)}`;
  const planned = [...cards(set, id, brand), ...covers(set, id, brand)];
  if (planned.length === 0 || planned.length > MAX_SET)
    throw new VisError(
      `a set must hold 1 to ${MAX_SET} pictures, got ${planned.length}`,
    );
  const seen = new Set<string>();
  for (const { file } of planned) {
    if (seen.has(file)) throw new VisError(`two pictures are named ${file}`);
    seen.add(file);
  }
  return planned.map(({ draw }) => draw());
}

const SHEET = { columns: 4, tile: 400, gap: 24, caption: 30 };

/** The set on one page: every picture 400 px wide, four to a row, with its file name under it. */
export function contactSheet(items: readonly ArtItem[]): string {
  const { columns, tile, gap, caption } = SHEET;
  const body: string[] = [];
  let y = gap;
  for (let i = 0; i < items.length; i += columns) {
    const row = items.slice(i, i + columns);
    row.forEach(({ svg, size, file }, k) => {
      const x = gap + k * (tile + gap);
      const height = (size.height * tile) / size.width;
      body.push(
        el(
          "g",
          {
            transform: `translate(${x} ${y}) scale(${tile / size.width})`,
          },
          svg,
        ),
        el(
          "text",
          {
            x,
            y: y + height + 20,
            "font-family": FONT_FAMILY,
            "font-size": 14,
            fill: "#e5e5e5",
          },
          text(file),
        ),
      );
    });
    y +=
      Math.max(...row.map(({ size }) => (size.height * tile) / size.width)) +
      caption +
      gap;
  }
  const page = {
    width: gap + columns * (tile + gap),
    height: Math.ceil(y),
  };
  return svgDoc(page, el("rect", { ...page, fill: "#1c1c1c" }), ...body);
}
