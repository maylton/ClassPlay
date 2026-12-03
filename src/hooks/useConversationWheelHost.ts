"use client";

import { useCallback, useState } from "react";
import {
  awardConversationTurn,
  conversationRanking,
  createConversationWheel,
  redrawConversationCard,
  spinConversationWheel,
} from "@/lib/live/conversation-wheel";
import { finalizeLiveSession, updateHostSession } from "@/lib/live/room-service";
import type { ActivitySet, ClassroomSettings, ConversationWheelState, GameSession, Team } from "@/lib/types";

/** Host controls for the Conversation Wheel; the state lives in the room settings so phones and reloads see it. */
export function useConversationWheelHost({ activity, session, teams, refresh, send, setError }: {
  activity: ActivitySet | null;
  session: GameSession | null;
  teams: Team[];
  refresh: () => Promise<void>;
  send: (event: string, payload: Record<string, unknown>) => Promise<void>;
  setError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const state = session?.settings.conversationWheelState ?? null;

  /** Runs one host action with the busy flag and a readable error. */
  const act = useCallback(async (failure: string, action: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : failure); }
    finally { setBusy(false); }
  }, [setError]);

  const persist = useCallback(async (next: ConversationWheelState) => {
    if (!session) return;
    const settings: ClassroomSettings = { ...session.settings, conversationWheelState: next };
    await updateHostSession(session.id, { state: "playing", settings, current_question: null, round_started_at: null });
    await send("conversation-wheel", { state: "playing", settings, question: null });
    await refresh();
  }, [refresh, send, session]);

  const start = useCallback(() => act("Could not start the Conversation Wheel.", async () => {
    if (teams.length < 2) throw new Error("The Conversation Wheel needs at least two teams.");
    const teamRefs = teams.map((team) => ({ id: team.id, name: team.name, color: team.color }));
    await persist(createConversationWheel(teamRefs, session?.settings.conversationWheelRounds ?? 12));
  }), [act, persist, session?.settings.conversationWheelRounds, teams]);

  const spin = useCallback(() => act("Could not spin the wheel.", async () => {
    if (state && activity) await persist(spinConversationWheel(state, activity.items));
  }), [act, activity, persist, state]);

  const redraw = useCallback(() => act("Could not draw another card.", async () => {
    if (state && activity) await persist(redrawConversationCard(state, activity.items));
  }), [act, activity, persist, state]);

  const award = useCallback((points: number) => act("Could not score this turn.", async () => {
    if (state) await persist(awardConversationTurn(state, points));
  }), [act, persist, state]);

  const finish = useCallback(() => act("Could not finish the Conversation Wheel.", async () => {
    if (!session) return;
    const leaderboard = state ? conversationRanking(state).map((team) => ({ id: team.id, name: team.name, score: state.teamScores[team.id] ?? 0 })) : [];
    await finalizeLiveSession(session.id);
    await send("final", { state: "final_results", leaderboardKind: "team", leaderboard, conversationWheelState: state });
    await refresh();
  }), [act, refresh, send, session, state]);

  return { state, busy, start, spin, redraw, award, finish };
}
