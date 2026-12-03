import { getPlayableItemsForMode } from "./activity-intelligence";
import { buildDictationRounds, DICTATION_MIN_ITEMS } from "./dictation-engine";
import { buildEchoChainItems, ECHO_CHAIN_MIN_ITEMS } from "./echo-chain-engine";
import { DERIVED_ARCADE_MODE_ORDER, GAME_MODE_ORDER } from "./game-catalog";
import type { ActivitySet, GameType } from "./types";

export type DerivedArcadeReadiness = {
  quiz: number;
  gap: number;
  sentenceBuilder: number;
  modes: GameType[];
};

export function getDerivedArcadeReadiness(activity: Pick<ActivitySet, "items">): DerivedArcadeReadiness {
  const quiz = getPlayableItemsForMode(activity.items, "quiz").length;
  const gap = getPlayableItemsForMode(activity.items, "gap-fill").length;
  const sentenceBuilder = getPlayableItemsForMode(activity.items, "sentence-builder").length;
  const questionReady = quiz >= 3 || gap >= 3;
  const phraseReady = sentenceBuilder >= 2;
  const echoReady = buildEchoChainItems(activity.items).length >= ECHO_CHAIN_MIN_ITEMS;
  const dictationReady = buildDictationRounds(activity.items).length >= DICTATION_MIN_ITEMS;
  const readiness: Record<(typeof DERIVED_ARCADE_MODE_ORDER)[number], boolean> = {
    "boss-battle": questionReady,
    "bubble-burst": questionReady,
    "phrase-forge": phraseReady,
    "tower-stack": questionReady,
    "word-hunt": questionReady,
    "typing-rush": questionReady,
    "echo-chain": echoReady,
    dictation: dictationReady,
    shadowing: dictationReady,
  };
  return {
    quiz,
    gap,
    sentenceBuilder,
    modes: DERIVED_ARCADE_MODE_ORDER.filter((mode) => readiness[mode]),
  };
}

/** Modes a deck can be played in as homework: its enabled classics, then the Arcade modes it fits. */
export function homeworkModes(activity: Pick<ActivitySet, "items" | "enabledGames">): GameType[] {
  return [...GAME_MODE_ORDER.filter((game) => activity.enabledGames.includes(game)), ...getDerivedArcadeReadiness(activity).modes];
}
