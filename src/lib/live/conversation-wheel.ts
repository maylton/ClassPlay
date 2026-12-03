import { sentenceGapAnswer, shuffle } from "@/lib/game-engine";
import type { ActivityItem, ConversationCard, ConversationCardKind, ConversationWheelState, WildcardGridTeamRef } from "@/lib/types";

export const CONVERSATION_WHEEL_ROUNDS = [8, 12, 16] as const;
export const CONVERSATION_WHEEL_MIN_ITEMS = 6;
/** Points the teacher can award for a turn: not yet, good, excellent. */
export const CONVERSATION_AWARDS = [0, 10, 20] as const;

export const CONVERSATION_CARD_COPY: Record<ConversationCardKind, { title: string; instruction: string; icon: string }> = {
  use: { title: "Use it", instruction: "Say a sentence using", icon: "chat-quote" },
  explain: { title: "Explain it", instruction: "Explain without saying it", icon: "lightbulb" },
  ask: { title: "Ask it", instruction: "Ask the class a question using", icon: "patch-question" },
};

type CardSource = { itemId: string; text: string; model?: string };

const clean = (value?: string) => (value ?? "").replace(/\s+/g, " ").trim();

/**
 * What each item gives the wheel: the target expression of its example
 * sentence when it has one (the grammar point), otherwise its prompt.
 */
export function conversationCardSources(items: readonly ActivityItem[]): CardSource[] {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    const example = clean(item.example);
    const target = example ? clean(sentenceGapAnswer(item)) : "";
    const text = target || clean(item.prompt) || clean(item.answer);
    const key = text.toLocaleLowerCase();
    if (!text || text.length > 60 || seen.has(key)) return [];
    seen.add(key);
    const model = example || (clean(item.answer) !== text ? clean(item.answer) : "");
    return [{ itemId: item.id, text, model: model || undefined }];
  });
}

export function createConversationWheel(teams: WildcardGridTeamRef[], totalRounds: number): ConversationWheelState {
  if (teams.length < 2) throw new Error("The conversation wheel needs at least two teams.");
  const teamOrder = teams.map((team) => team.id);
  return {
    phase: "spin",
    teams: teams.map((team) => ({ ...team })),
    teamOrder,
    teamScores: Object.fromEntries(teamOrder.map((id) => [id, 0])),
    turnsTaken: Object.fromEntries(teamOrder.map((id) => [id, 0])),
    activeTeamId: null,
    card: null,
    usedItemIds: [],
    round: 0,
    totalRounds,
    spinId: 0,
    lastAward: null,
  };
}

function drawCard(state: ConversationWheelState, sources: readonly CardSource[], random: () => number): ConversationCard {
  const fresh = sources.filter((source) => !state.usedItemIds.includes(source.itemId));
  const pool = fresh.length ? fresh : sources;
  const source = pool[Math.floor(random() * pool.length)];
  const kinds: ConversationCardKind[] = source.text.split(" ").length <= 4 ? ["use", "explain", "ask"] : ["use", "ask"];
  return { itemId: source.itemId, kind: kinds[Math.floor(random() * kinds.length)], text: source.text, model: source.model };
}

/** Lands on one of the teams that has had the fewest turns, and draws a card it has not seen. */
export function spinConversationWheel(state: ConversationWheelState, items: readonly ActivityItem[], random: () => number = Math.random): ConversationWheelState {
  if (state.phase !== "spin") throw new Error("Spin the wheel only between turns.");
  const sources = conversationCardSources(items);
  if (!sources.length) throw new Error("This activity has no words for the wheel.");
  const fewest = Math.min(...state.teamOrder.map((id) => state.turnsTaken[id] ?? 0));
  const candidates = shuffle(state.teamOrder.filter((id) => (state.turnsTaken[id] ?? 0) === fewest), random);
  const card = drawCard(state, sources, random);
  return {
    ...state,
    phase: "card",
    activeTeamId: candidates[0],
    card,
    usedItemIds: [...state.usedItemIds, card.itemId],
    spinId: state.spinId + 1,
    lastAward: null,
  };
}

/** Same team, another card (the teacher skips a card that does not fit). */
export function redrawConversationCard(state: ConversationWheelState, items: readonly ActivityItem[], random: () => number = Math.random): ConversationWheelState {
  if (state.phase !== "card") throw new Error("There is no card to replace.");
  const card = drawCard(state, conversationCardSources(items), random);
  return { ...state, card, usedItemIds: [...state.usedItemIds, card.itemId] };
}

export function awardConversationTurn(state: ConversationWheelState, points: number): ConversationWheelState {
  if (state.phase !== "card" || !state.activeTeamId) throw new Error("There is no turn to score.");
  if (!(CONVERSATION_AWARDS as readonly number[]).includes(points)) throw new Error("Unsupported award.");
  const team = state.activeTeamId;
  const round = state.round + 1;
  return {
    ...state,
    phase: round >= state.totalRounds ? "finished" : "spin",
    teamScores: { ...state.teamScores, [team]: (state.teamScores[team] ?? 0) + points },
    turnsTaken: { ...state.turnsTaken, [team]: (state.turnsTaken[team] ?? 0) + 1 },
    round,
    lastAward: points,
  };
}

/** Teams by score, best first. */
export function conversationRanking(state: ConversationWheelState) {
  return [...state.teams].sort((a, b) => (state.teamScores[b.id] ?? 0) - (state.teamScores[a.id] ?? 0));
}
