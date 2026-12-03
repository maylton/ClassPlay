import type { CSSProperties, ReactNode } from "react";
import type { WildcardGridTeamRef } from "@/lib/types";

/** Team names and scores across the top of a projector game (Wildcard Grid, Conversation Wheel). */
export function TeamScoreStrip({ teams, order, scores, activeId, badges }: {
  teams: WildcardGridTeamRef[];
  order: string[];
  scores: Record<string, number>;
  activeId?: string | null;
  badges?: (teamId: string) => ReactNode;
}) {
  return (
    <div className="team-score-strip">
      {order.map((teamId) => {
        const team = teams.find((candidate) => candidate.id === teamId);
        const score = scores[teamId] ?? 0;
        return (
          <div className={`team-score ${teamId === activeId ? "active" : ""}`} style={{ "--team-color": team?.color ?? "#6c7b73" } as CSSProperties} key={teamId}>
            <span>{team?.name ?? "Team"}</span>
            <strong key={score}>{score}</strong>
            <div>{badges?.(teamId)}</div>
          </div>
        );
      })}
    </div>
  );
}
