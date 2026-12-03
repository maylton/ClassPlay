import { ARCADE_MODE_ORDER, GAME_MODE_CATALOG } from "./game-catalog";
import { LIVE_MODE_CATALOG } from "./live/live-catalog";
import type { GameType, LiveGameMode } from "./types";

/**
 * Landing-page "game shelf".
 *
 * Names, icons and descriptions come from the existing catalogs; this file only
 * adds what the landing needs on top: which shelf a game sits on, the brand tone
 * its card is tinted with and the short skill / venue tags.
 */

export type ShelfFamily = "classic" | "arcade" | "live";
export type ShelfInk = "violet" | "sky" | "mint" | "sun" | "coral" | "lime";
export type ShelfVenue = "Projector" | "Practice" | "Live room";

export type ShelfGame = {
  id: string;
  name: string;
  icon: string;
  description: string;
  family: ShelfFamily;
  ink: ShelfInk;
  skill: string;
  venues: ShelfVenue[];
};

const CLASSIC_ORDER: GameType[] = ["flashcards", "memory", "matching", "sentence-builder", "gap-fill", "quiz"];
const LIVE_ONLY_ORDER = ["dynamite", "wildcard-grid", "conversation-wheel"] as const satisfies readonly LiveGameMode[];

const LIVE_MODES = new Set<string>(Object.keys(LIVE_MODE_CATALOG));

const SHELF_DETAILS: Record<string, { ink: ShelfInk; skill: string }> = {
  flashcards: { ink: "sun", skill: "Vocabulary" },
  memory: { ink: "lime", skill: "Vocabulary" },
  matching: { ink: "violet", skill: "Meaning" },
  "sentence-builder": { ink: "coral", skill: "Word order" },
  "gap-fill": { ink: "mint", skill: "Grammar" },
  quiz: { ink: "sky", skill: "Review" },
  "space-blaster": { ink: "violet", skill: "Grammar" },
  "word-maze": { ink: "mint", skill: "Grammar" },
  "boss-battle": { ink: "coral", skill: "Speed review" },
  "bubble-burst": { ink: "lime", skill: "Reading" },
  "phrase-forge": { ink: "coral", skill: "Word order" },
  "tower-stack": { ink: "sun", skill: "Review" },
  "word-hunt": { ink: "sky", skill: "Spelling" },
  "typing-rush": { ink: "violet", skill: "Spelling" },
  "echo-chain": { ink: "lime", skill: "Listening" },
  dictation: { ink: "sky", skill: "Listening" },
  shadowing: { ink: "mint", skill: "Speaking" },
  dynamite: { ink: "coral", skill: "Speaking" },
  "wildcard-grid": { ink: "sun", skill: "Team play" },
  "conversation-wheel": { ink: "coral", skill: "Speaking" },
};

function venuesFor(id: string, liveOnly = false): ShelfVenue[] {
  if (liveOnly) return ["Live room"];
  const venues: ShelfVenue[] = ["Projector", "Practice"];
  if (LIVE_MODES.has(id)) venues.push("Live room");
  return venues;
}

function fromGameCatalog(id: GameType, family: ShelfFamily): ShelfGame {
  const info = GAME_MODE_CATALOG[id];
  const details = SHELF_DETAILS[id];
  return { id, name: info.name, icon: info.icon, description: info.landingDescription, family, ink: details.ink, skill: details.skill, venues: venuesFor(id) };
}

export const SHELF_GAMES: ShelfGame[] = [
  ...CLASSIC_ORDER.map((id) => fromGameCatalog(id, "classic")),
  ...ARCADE_MODE_ORDER.map((id) => fromGameCatalog(id, "arcade")),
  ...LIVE_ONLY_ORDER.map((id): ShelfGame => {
    const info = LIVE_MODE_CATALOG[id];
    const details = SHELF_DETAILS[id];
    return { id, name: info.label, icon: info.icon, description: info.description, family: "live", ink: details.ink, skill: details.skill, venues: venuesFor(id, true) };
  }),
];

export const SHELF_FAMILIES: { id: ShelfFamily | "all"; label: string }[] = [
  { id: "all", label: "All games" },
  { id: "classic", label: "Classics" },
  { id: "arcade", label: "Arcade" },
  { id: "live", label: "Live only" },
];

/** The tone a game wears everywhere (landing shelf, mode picker, variants). */
export function gameTone(id: string): ShelfInk {
  return SHELF_DETAILS[id]?.ink ?? "violet";
}
