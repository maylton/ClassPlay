import type { ActivityItem } from "./types";

/** Cover tones defined in glass.css as `.fx-tone-*`. */
export const COVER_TONES = ["violet", "sky", "mint", "sun", "coral", "lime"] as const;
export type CoverTone = (typeof COVER_TONES)[number];

/** Stable tone per activity (FNV-1a), well spread even for near-identical ids. */
export function toneFor(id: string): CoverTone {
  let hash = 0x811c9dc5;
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return COVER_TONES[(hash >>> 0) % COVER_TONES.length];
}

const COVER_WORD_MAX = 26;

/**
 * The target language of one item, as short as possible: the shorter of prompt
 * and answer, skipping a side that contains a gap ("___"). Definitions and gap
 * sentences live in the prompt in many decks, so the answer often wins
 * ("tall → comparative" → "taller", an idiom's definition → "spill the beans").
 */
export function coverWordFor(item: Pick<ActivityItem, "prompt" | "answer">): string {
  const sides = [item.prompt, item.answer].map((side) => (side ?? "").trim()).filter(Boolean);
  const withoutGap = sides.filter((side) => !/_{2,}/.test(side));
  const pool = withoutGap.length ? withoutGap : sides;
  return pool.reduce((best, side) => (side.length < best.length ? side : best), pool[0] ?? "");
}

/** Up to three distinct words for a card cover, preferring ones that fit a tile. */
export function sampleWordsFrom(items: Pick<ActivityItem, "prompt" | "answer">[], count = 3): string[] {
  const candidates: string[] = [];
  for (const item of items) {
    const word = coverWordFor(item);
    if (word && !candidates.includes(word)) candidates.push(word);
  }
  const short = candidates.filter((word) => word.length <= COVER_WORD_MAX);
  const long = candidates.filter((word) => word.length > COVER_WORD_MAX);
  return [...short, ...long].slice(0, count);
}
