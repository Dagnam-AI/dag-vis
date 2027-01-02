import { VisError } from "../core/errors.js";
import { bounded, integerIn } from "../core/validate.js";

/** A word that is said in a film, and when, in seconds. */
export interface SpokenWord {
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

/** What is read at one time: one line or two, with the times of their words. */
export interface CaptionCard {
  /** From the second its first word starts. */
  readonly from: number;
  readonly to: number;
  readonly lines: readonly (readonly SpokenWord[])[];
}

export interface CaptionOptions {
  /** What a line may measure; default 42, the letters of a line of subtitles. */
  readonly room?: number;
  /** How a line is measured; default its number of letters. Give the width of your font for words drawn into the picture. */
  readonly measure?: (line: string) => number;
  /** Lines on a card, 1 or 2; default 2. */
  readonly lines?: number;
  /** The most words on a card; default as many as fit. */
  readonly words?: number;
  /** Seconds a card stays after its last word when nothing follows; default 0.6. */
  readonly stays?: number;
}

/**
 * An upright picture for a phone, and the part of it that the apps leave free:
 * their name, text and buttons lie over the rest. They publish templates, not
 * numbers, and move things: these are on the safe side of what guides said at
 * the end of 2026. Look at a post on a phone before you trust them.
 */
export const PORTRAIT = {
  width: 1080,
  height: 1920,
  safe: { left: 72, top: 250, right: 960, bottom: 1536 },
} as const;

const textOf = (line: readonly SpokenWord[]): string =>
  line.map((w) => w.text).join(" ");

/** Whether a sentence ends with this word. */
const ENDS = /[.!?]["'”’)]*$/u;

function checkWords(words: readonly SpokenWord[]): void {
  let before = -Infinity;
  for (const { text, start, end } of words) {
    if (!(Number.isFinite(start) && Number.isFinite(end) && end >= start))
      throw new VisError(`"${text}" has no time: ${start} to ${end} s`);
    if (start < before)
      throw new VisError(
        `"${text}" starts at ${start} s, before the word in front of it`,
      );
    before = start;
  }
}

/**
 * Words cut into cards to be read while they are heard. A sentence ends its
 * card; a second line is as long as the first, as far as that is possible, so
 * no word is left over alone.
 */
export function captionCards(
  words: readonly SpokenWord[],
  o: CaptionOptions = {},
): CaptionCard[] {
  const room = bounded("room", o.room ?? 42, 1, Number.MAX_SAFE_INTEGER);
  const most = integerIn("lines", o.lines ?? 2, 1, 2);
  const count = integerIn("words", o.words ?? 1e9, 1, 1e9);
  const stays = bounded("stays", o.stays ?? 0.6, 0, 60);
  const measure = o.measure ?? ((line: string): number => line.length);
  checkWords(words);

  const wide = (line: readonly SpokenWord[]): number => measure(textOf(line));
  /** The words as lines; nothing when they do not fit. */
  const linesOf = (
    card: readonly SpokenWord[],
  ): readonly (readonly SpokenWord[])[] | undefined => {
    // a word wider than a line stands alone: there is no better place for it
    if (card.length === 1 || wide(card) <= room) return [card];
    if (most === 1) return undefined;
    const uneven = (lines: readonly (readonly SpokenWord[])[]): number =>
      Math.max(...lines.map(wide)) - Math.min(...lines.map(wide));
    return card
      .slice(1)
      .map((_, i) => [card.slice(0, i + 1), card.slice(i + 1)])
      .filter((lines) => lines.every((line) => wide(line) <= room))
      .sort((a, b) => uneven(a) - uneven(b))[0];
  };

  const cards: {
    from: number;
    end: number;
    /** Its sentence is over, or it has as many words as it may have. */
    full: boolean;
    words: readonly SpokenWord[];
    lines: CaptionCard["lines"];
  }[] = [];
  for (const word of words) {
    const card = cards.at(-1);
    const more = card && !card.full ? [...card.words, word] : [word];
    const lines = linesOf(more);
    const said = lines ? more : [word];
    const next = {
      end: word.end,
      full: ENDS.test(word.text) || said.length >= count,
      words: said,
      lines: lines ?? [said],
    };
    if (card && said.length > 1) Object.assign(card, next);
    else cards.push({ from: word.start, ...next });
  }
  return cards.map(({ from, end, lines }, i) => ({
    from,
    to: Math.min(end + stays, cards[i + 1]?.from ?? Infinity),
    lines,
  }));
}

/** The card to be seen at second `t`, if there is one. */
export const captionAt = (
  cards: readonly CaptionCard[],
  t: number,
): CaptionCard | undefined => cards.find(({ from, to }) => t >= from && t < to);

const stamp = (s: number): string =>
  new Date(Math.round(s * 1000)).toISOString().slice(11, 23);

/** The cards as a WebVTT file, for a player that shows them over the picture. */
export function webVtt(cards: readonly CaptionCard[]): string {
  const blocks = cards.map(({ from, to, lines }) => {
    const text = lines
      .map(textOf)
      .join("\n")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
    return `\n${stamp(from)} --> ${stamp(to)}\n${text}\n`;
  });
  return `WEBVTT\n${blocks.join("")}`;
}
