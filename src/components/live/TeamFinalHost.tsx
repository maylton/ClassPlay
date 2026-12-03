import Link from "next/link";
import { AppIcon } from "@/components/AppIcon";
import type { LiveGameMode, WildcardGridTeamRef } from "@/lib/types";

/** Final screen of a projector team game (Wildcard Grid, Conversation Wheel) after the session is finalised. */
export function TeamFinalHost({ mode, title, icon, teams, scores, winnerId, roomCode, activityId }: {
  mode: LiveGameMode;
  title: string;
  icon: string;
  teams: WildcardGridTeamRef[];
  scores: Record<string, number>;
  winnerId?: string | null;
  roomCode: string;
  activityId: string;
}) {
  const rankings = [...teams].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0));
  const winner = winnerId ? teams.find((team) => team.id === winnerId) : rankings[0];
  return (
    <main className="wildcard-host wildcard-finalized-host">
      <header className="wildcard-host-header"><Link href="/dashboard" className="play-brand"><b>C</b><span>ClassPlay</span></Link><div><span>Room {roomCode}</span><strong><AppIcon name={icon} /> {title}</strong></div><span /></header>
      <section className="wildcard-final-stage">
        <span className="wildcard-final-trophy"><AppIcon name="trophy-fill" /></span>
        <span className="eyebrow">LIVE SESSION COMPLETE</span>
        <h1 style={{ color: winner?.color }}>{winner?.name ?? "Great game!"}</h1>
        {winner && <strong className="wildcard-winning-score">{scores[winner.id] ?? 0} points</strong>}
        <div className="wildcard-final-ranking">{rankings.map((team, index) => <div key={team.id}><span>{index + 1}</span><b>{team.name}</b><strong>{scores[team.id] ?? 0}</strong></div>)}</div>
        <div className="final-live-actions"><Link href={`/host/new?activity=${activityId}&mode=${mode}`} className="button button-primary button-large"><AppIcon name="arrow-repeat" /> Play again</Link><Link href="/dashboard" className="button button-soft button-large">Back to library</Link></div>
      </section>
    </main>
  );
}
