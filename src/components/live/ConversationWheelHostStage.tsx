"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { AppIcon } from "@/components/AppIcon";
import { CONVERSATION_AWARDS, CONVERSATION_CARD_COPY, conversationRanking } from "@/lib/live/conversation-wheel";
import type { ConversationWheelState, GameSession } from "@/lib/types";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { TeamScoreStrip } from "./TeamScoreStrip";

const AWARD_LABELS: Record<number, { label: string; icon: string; tone: string }> = {
  0: { label: "Not yet", icon: "arrow-counterclockwise", tone: "not-yet" },
  10: { label: "Good", icon: "hand-thumbs-up", tone: "good" },
  20: { label: "Excellent", icon: "stars", tone: "excellent" },
};

const TURNS_PER_SPIN = 4;

/** Wheel slices as SVG paths, one per team, starting at the top and going clockwise. */
function slicePath(index: number, count: number) {
  const step = (Math.PI * 2) / count;
  const start = index * step - Math.PI / 2;
  const end = start + step;
  const large = step > Math.PI ? 1 : 0;
  const point = (angle: number) => `${50 + 48 * Math.cos(angle)} ${50 + 48 * Math.sin(angle)}`;
  return count === 1 ? "M50 2 A48 48 0 1 1 49.99 2 Z" : `M50 50 L${point(start)} A48 48 0 ${large} 1 ${point(end)} Z`;
}

function labelPosition(index: number, count: number) {
  const angle = (index + .5) * ((Math.PI * 2) / count) - Math.PI / 2;
  return { x: 50 + 30 * Math.cos(angle), y: 50 + 30 * Math.sin(angle), rotate: (angle * 180) / Math.PI + 90 };
}

export function ConversationWheelHostStage({ session, state, busy, error, onSpin, onRedraw, onAward, onFinish }: {
  session: GameSession;
  state: ConversationWheelState;
  busy: boolean;
  error: string;
  onSpin: () => void;
  onRedraw: () => void;
  onAward: (points: number) => void;
  onFinish: () => void;
}) {
  const reducedMotion = usePrefersReducedMotion();
  // The card shows once the wheel stops; after a reload it shows straight away.
  const [revealedSpin, setRevealedSpin] = useState(state.spinId);
  const [modelShown, setModelShown] = useState<string | null>(null);
  const count = state.teamOrder.length;
  const activeIndex = state.activeTeamId ? state.teamOrder.indexOf(state.activeTeamId) : -1;
  const centre = activeIndex >= 0 ? (activeIndex + .5) * (360 / count) : 0;
  const rotation = state.spinId * 360 * TURNS_PER_SPIN - centre;
  const cardVisible = state.phase === "card" && (reducedMotion || revealedSpin >= state.spinId);
  const activeTeam = state.teams.find((team) => team.id === state.activeTeamId);
  const card = state.card;
  const copy = card ? CONVERSATION_CARD_COPY[card.kind] : null;
  const showModel = card ? modelShown === `${state.spinId}-${card.itemId}` : false;

  return (
    <main className="wildcard-host wheel-host" style={{ "--active-team-color": activeTeam?.color ?? "#6a5ae0" } as CSSProperties}>
      <header className="wildcard-host-header">
        <Link href="/dashboard" className="play-brand"><b>C</b><span>ClassPlay</span></Link>
        <div><span>Room {session.roomCode}</span><strong><AppIcon name="chat-dots" /> Conversation Wheel</strong><span>Turn {Math.min(state.round + (state.phase === "card" ? 1 : 0), state.totalRounds)} of {state.totalRounds}</span></div>
        <button className="text-danger" disabled={busy} onClick={onFinish}>End session</button>
      </header>

      <TeamScoreStrip teams={state.teams} order={state.teamOrder} scores={state.teamScores} activeId={state.phase === "card" ? state.activeTeamId : null} />
      {error && <div className="alert-error live-alert">{error}</div>}

      <section className="wheel-stage">
        <div className="wheel-dial">
          <span className="wheel-pointer" aria-hidden="true" />
          <svg viewBox="0 0 100 100" role="img" aria-label={activeTeam ? `The wheel stopped on ${activeTeam.name}` : "Team wheel"}>
            <g
              className="wheel-disc"
              style={{ transform: `rotate(${rotation}deg)`, transitionDuration: reducedMotion ? "0s" : undefined }}
              onTransitionEnd={() => setRevealedSpin(state.spinId)}
            >
              {state.teamOrder.map((teamId, index) => {
                const team = state.teams.find((candidate) => candidate.id === teamId);
                const label = labelPosition(index, count);
                return (
                  <g key={teamId}>
                    <path d={slicePath(index, count)} fill={team?.color ?? "#6c7b73"} />
                    <text x={label.x} y={label.y} transform={`rotate(${label.rotate} ${label.x} ${label.y})`}>{team?.name ?? "Team"}</text>
                  </g>
                );
              })}
            </g>
            <circle cx="50" cy="50" r="9" className="wheel-hub" />
          </svg>
        </div>

        <div className="wheel-panel">
          {state.phase === "spin" && (
            <div className="wheel-spin-call">
              <span className="eyebrow">{state.round ? `NEXT TURN · ${state.totalRounds - state.round} LEFT` : "READY"}</span>
              <h1>Who talks next?</h1>
              <p>Spin the wheel. It always lands on a team that has had the fewest turns.</p>
              {state.lastAward !== null && <p className="wheel-last-award">Last turn: +{state.lastAward}</p>}
              <button className="button button-primary button-large" disabled={busy} onClick={onSpin}><AppIcon name="arrow-repeat" /> Spin the wheel</button>
            </div>
          )}

          {state.phase === "card" && !cardVisible && <div className="wheel-spin-call"><span className="eyebrow">SPINNING…</span><h1>Who talks next?</h1></div>}

          {cardVisible && card && copy && (
            <article className={`wheel-card kind-${card.kind}`}>
              <span className="wheel-card-team" style={{ color: activeTeam?.color }}>Over to {activeTeam?.name}</span>
              <span className="wheel-card-kind"><AppIcon name={copy.icon} /> {copy.title}</span>
              <p>{copy.instruction}</p>
              <h1>{card.text}</h1>
              {card.model && (showModel
                ? <p className="wheel-card-model">{card.model}</p>
                : <button type="button" className="wheel-model-toggle" onClick={() => setModelShown(`${state.spinId}-${card.itemId}`)}><AppIcon name="eye" /> Show an example</button>)}
              <div className="wheel-awards">
                {CONVERSATION_AWARDS.map((points) => {
                  const award = AWARD_LABELS[points];
                  return <button key={points} className={`wheel-award ${award.tone}`} disabled={busy} onClick={() => onAward(points)}><AppIcon name={award.icon} /> {award.label} <small>+{points}</small></button>;
                })}
              </div>
              <button type="button" className="wheel-redraw" disabled={busy} onClick={onRedraw}><AppIcon name="shuffle" /> New card for this team</button>
            </article>
          )}

          {state.phase === "finished" && (
            <div className="wheel-spin-call">
              <span className="eyebrow">ALL TURNS DONE</span>
              <h1>{conversationRanking(state)[0]?.name} lead the talk!</h1>
              <div className="wildcard-final-ranking">{conversationRanking(state).map((team, index) => <div key={team.id} style={{ "--team-color": team.color } as CSSProperties}><span>{index + 1}</span><b>{team.name}</b><strong>{state.teamScores[team.id] ?? 0}</strong></div>)}</div>
              <button className="button button-primary button-large" disabled={busy} onClick={onFinish}>Finish session <AppIcon name="arrow-right" /></button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
