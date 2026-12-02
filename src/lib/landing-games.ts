import { ARCADE_MODE_ORDER, GAME_MODE_CATALOG } from "./game-catalog";
import { LIVE_MODE_CATALOG } from "./live/live-catalog";
import type { GameType, LiveGameMode } from "./types";

/**
 * Landing-page "game shelf".
 *
 * Names, icons and descriptions come from the existing catalogs; this file only
 * adds what the landing needs on top: which shelf a game sits on, the riso ink
 * its card is printed in and the short skill / venue tags.
 */

export type ShelfFamily = "classic" | "arcade" | "live";
export type ShelfInk = "blue" | "pink" | "yellow" | "green" | "orange" | "teal";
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
const LIVE_ONLY_ORDER = ["dynamite", "wildcard-grid"] as const satisfies readonly LiveGameMode[];

const LIVE_MODES = new Set<string>(Object.keys(LIVE_MODE_CATALOG));

const SHELF_DETAILS: Record<string, { ink: ShelfInk; skill: string }> = {
  flashcards: { ink: "yellow", skill: "Vocabulary" },
  memory: { ink: "pink", skill: "Vocabulary" },
  matching: { ink: "blue", skill: "Meaning" },
  "sentence-builder": { ink: "orange", skill: "Word order" },
  "gap-fill": { ink: "green", skill: "Grammar" },
  quiz: { ink: "teal", skill: "Review" },
  "space-blaster": { ink: "blue", skill: "Grammar" },
  "word-maze": { ink: "green", skill: "Grammar" },
  "boss-battle": { ink: "orange", skill: "Speed review" },
  "bubble-burst": { ink: "pink", skill: "Reading" },
  "phrase-forge": { ink: "orange", skill: "Word order" },
  "tower-stack": { ink: "yellow", skill: "Review" },
  "word-hunt": { ink: "teal", skill: "Spelling" },
  "typing-rush": { ink: "blue", skill: "Spelling" },
  "echo-chain": { ink: "pink", skill: "Listening" },
  dynamite: { ink: "orange", skill: "Speaking" },
  "wildcard-grid": { ink: "yellow", skill: "Team play" },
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
