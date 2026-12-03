import { bestSpokenText } from "./echo-chain-engine";
import { shuffle } from "./game-engine";
import { normalizeTypedAnswer } from "./typing-rush-engine";
import type { ActivityItem } from "./types";

export const DICTATION_MIN_ITEMS = 3;
export const DICTATION_MAX_ROUNDS = 8;
/** Extra listens after the first one; the last is slower. */
export const DICTATION_REPLAYS = 2;
/** Share of words right for a round to count as correct. */
export const DICTATION_PASS = .85;
/** Speech recognition mishears more than a keyboard mistypes, so Shadowing passes a little lower. */
export const SHADOWING_PASS = .8;
export const SHADOWING_TRIES = 3;

export type DictationRound = {
  itemId: string;
  text: string;
  imageUrl?: string;
};

export type DictationWord = {
  /** The word as written in the sentence (or as typed, for an extra word). */
  text: string;
  status: "correct" | "wrong" | "missing" | "extra";
  /** What the student typed in place of a wrong word. */
  typed?: string;
};

export type DictationResult = {
  words: DictationWord[];
  /** Correct words over the longer of the sentence and the answer, 0–1. */
  accuracy: number;
  perfect: boolean;
};

const words = (value: string) => value.split(/\s+/).filter(Boolean);

/** Sentences first (they make the best dictation), one round per distinct text. */
export function buildDictationRounds(items: readonly ActivityItem[], random: () => number = Math.random): DictationRound[] {
  const seen = new Set<string>();
  const rounds: DictationRound[] = [];
  for (const item of items) {
    const text = bestSpokenText(item);
    const key = normalizeTypedAnswer(text);
    if (!text || !key || seen.has(key)) continue;
    seen.add(key);
    rounds.push({ itemId: item.id, text, imageUrl: item.imageUrl || undefined });
  }
  const sentences = rounds.filter((round) => words(round.text).length >= 3);
  const pool = sentences.length >= DICTATION_MIN_ITEMS ? sentences : rounds;
  return shuffle(pool, random).slice(0, DICTATION_MAX_ROUNDS);
}

/**
 * Compares the typed text with the sentence word by word (case, punctuation and,
 * unless strict, accents are ignored), aligning them so a missing or extra word
 * does not mark every following word wrong.
 */
export function checkDictation(input: string, target: string, strictAccents = false): DictationResult {
  const expected = words(target);
  const typed = words(input);
  // Punctuation inside a word ("p.m.", "don't") must not split it: compare the word as one token.
  const key = (word: string) => normalizeTypedAnswer(word, strictAccents).replace(/\s+/g, "");
  const a = expected.map(key);
  const b = typed.map(key);
  // Edit-distance table over words.
  const cost = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      cost[i][j] = Math.min(
        cost[i - 1][j] + 1,
        cost[i][j - 1] + 1,
        cost[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  const out: DictationWord[] = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && cost[i][j] === cost[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
      out.push(a[i - 1] === b[j - 1] ? { text: expected[i - 1], status: "correct" } : { text: expected[i - 1], status: "wrong", typed: typed[j - 1] });
      i -= 1; j -= 1;
    } else if (i > 0 && cost[i][j] === cost[i - 1][j] + 1) {
      out.push({ text: expected[i - 1], status: "missing" });
      i -= 1;
    } else {
      out.push({ text: typed[j - 1], status: "extra" });
      j -= 1;
    }
  }
  out.reverse();
  const correct = out.filter((word) => word.status === "correct").length;
  const accuracy = expected.length ? correct / Math.max(expected.length, typed.length) : 0;
  return { words: out, accuracy, perfect: correct === expected.length && typed.length === expected.length };
}

/** Points for a round: accuracy, a bonus for a perfect line, less for each extra listen. */
export function dictationPoints(result: DictationResult, replaysUsed: number) {
  const base = Math.round(result.accuracy * 120);
  return Math.max(0, base + (result.perfect ? 60 : 0) - replaysUsed * 15);
}
