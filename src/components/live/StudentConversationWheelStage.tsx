import type { CSSProperties } from "react";
import { AppIcon } from "@/components/AppIcon";
import { CONVERSATION_CARD_COPY, conversationRanking } from "@/lib/live/conversation-wheel";
import type { ConversationWheelState } from "@/lib/types";

/** Phone companion: team scores, whose turn it is, and the card for the team that talks. */
export function StudentConversationWheelStage({ nickname, playerTeamId, state, connection, error }: {
  nickname: string;
  playerTeamId?: string | null;
  state: ConversationWheelState;
  connection: string;
  error: string;
}) {
  const teamById = (id?: string | null) => state.teams.find((team) => team.id === id);
  const myTeam = teamById(playerTeamId);
  const activeTeam = teamById(state.activeTeamId);
  const myTurn = Boolean(playerTeamId && playerTeamId === state.activeTeamId && state.phase === "card");
  const copy = state.card ? CONVERSATION_CARD_COPY[state.card.kind] : null;
  const leader = conversationRanking(state)[0];

  return (
    <main className="student-live-screen wildcard-student-screen">
      <header className="student-live-header"><div><span>{nickname}</span>{myTeam && <b style={{ color: myTeam.color }}>{myTeam.name}</b>}</div><strong>{myTeam ? `${state.teamScores[myTeam.id] ?? 0} pts` : "Conversation Wheel"}</strong><span className="connection-pill">● {connection}</span></header>
      <section className="wildcard-student-card">
        <div className="wildcard-phone-scores">
          {state.teamOrder.map((teamId) => {
            const team = teamById(teamId);
            return <div className={`${teamId === playerTeamId ? "mine" : ""} ${teamId === state.activeTeamId && state.phase === "card" ? "active" : ""}`} style={{ "--team-color": team?.color ?? "#6c7b73" } as CSSProperties} key={teamId}><span>{team?.name ?? "Team"}</span><strong>{state.teamScores[teamId] ?? 0}</strong></div>;
          })}
        </div>

        {state.phase === "spin" && <><span className="wildcard-phone-icon"><AppIcon name="arrow-repeat" /></span><span className="eyebrow">TURN {state.round + 1} OF {state.totalRounds}</span><h1>Watch the wheel.</h1><p>The teacher is about to spin. Be ready to talk!</p></>}

        {state.phase === "card" && state.card && copy && (myTurn
          ? <><span className="wildcard-phone-icon"><AppIcon name={copy.icon} /></span><span className="eyebrow">YOUR TEAM TALKS · {copy.title.toUpperCase()}</span><p>{copy.instruction}</p><h1 className="wheel-phone-target">{state.card.text}</h1><p>Plan it together, then say it out loud.</p></>
          : <><span className="wildcard-phone-icon"><AppIcon name="ear" /></span><span className="eyebrow">{activeTeam?.name ?? "Another team"} is talking</span><h1>Listen closely.</h1><p>Their card: <b>{copy.title}</b> “{state.card.text}”.</p></>)}

        {state.phase === "finished" && <><span className="wildcard-phone-icon winner"><AppIcon name="trophy-fill" /></span><span className="eyebrow">ALL TURNS DONE</span><h1>{leader?.id === playerTeamId ? "Your team led the talk!" : `${leader?.name ?? "A team"} led the talk!`}</h1><p>{leader ? `${leader.name} finished with ${state.teamScores[leader.id] ?? 0} points.` : ""}</p></>}

        {myTeam && <div className="wildcard-phone-team" style={{ borderColor: myTeam.color }}><span>You’re on</span><strong>{myTeam.name}</strong></div>}
        {error && <div className="student-error">{error}</div>}
      </section>
    </main>
  );
}
