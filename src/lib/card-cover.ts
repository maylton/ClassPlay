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

/** Up to three distinct, non-empty prompts for a card cover. */
export function sampleWordsFrom(items: ActivityItem[], count = 3): string[] {
  const words: string[] = [];
  for (const item of items) {
    const word = item.prompt.trim();
    if (word && !words.includes(word)) words.push(word);
    if (words.length === count) break;
  }
  return words;
}
