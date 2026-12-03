import type { CSSProperties } from "react";
import { AppIcon } from "@/components/AppIcon";
import { LIVE_CHALLENGE_COPY, TUG_LIMIT, tugOfWarLeader } from "@/lib/live/class-challenges";
import type { ClassGoalState, ClassroomSettings, TugOfWarState } from "@/lib/types";

function TugOfWarRope({ state, compact, finished, myTeamId }: { state: TugOfWarState; compact: boolean; finished: boolean; myTeamId?: string | null }) {
  const [left, right] = state.teams;
  // The knot travels between the two flags: 0% is the left flag, 100% the right.
  const knot = 50 + (state.rope / TUG_LIMIT) * 50;
  const leader = tugOfWarLeader(state);
  const leaderTeam = state.teams.find((team) => team.id === leader);
  const status = state.winnerTeamId
    ? `${leaderTeam?.name ?? "A team"} pulled it over the line!`
    : finished
      ? leaderTeam ? `${leaderTeam.name} wins the pull!` : "It's a draw!"
      : state.rope === 0 ? "Dead even. Every answer counts." : `${leaderTeam?.name ?? "A team"} is pulling ahead`;
  return (
    <div className={`challenge-tug ${compact ? "compact" : ""}`} style={{ "--left-color": left.color, "--right-color": right.color, "--knot": `${knot}%`, "--knot-color": leaderTeam?.color ?? "#1c1a29" } as CSSProperties}>
      <div className="challenge-tug-teams">
        <span className={myTeamId === left.id ? "mine" : ""}><i />{left.name}</span>
        <span className={myTeamId === right.id ? "mine" : ""}>{right.name}<i /></span>
      </div>
      <div className="challenge-tug-track" role="img" aria-label={status}>
        <span className="challenge-tug-flag left" />
        <span className="challenge-tug-centre" />
        <span className="challenge-tug-rope" />
        <span className="challenge-tug-knot" />
        <span className="challenge-tug-flag right" />
      </div>
      <p className="challenge-status">{status}{!finished && !state.winnerTeamId && state.lastMove !== 0 && <small> · last pull {state.lastMove < 0 ? "←" : "→"}</small>}</p>
    </div>
  );
}

function ClassGoalMeter({ state, compact, finished }: { state: ClassGoalState; compact: boolean; finished: boolean }) {
  const share = Math.min(1, state.progress / Math.max(1, state.target));
  return (
    <div className={`challenge-goal ${compact ? "compact" : ""} ${state.reached ? "reached" : ""}`} style={{ "--goal": `${share * 100}%` } as CSSProperties}>
      <div className="challenge-goal-numbers"><strong>{state.progress}</strong><span>of {state.target} right answers</span></div>
      <div className="challenge-goal-track" role="progressbar" aria-valuemin={0} aria-valuemax={state.target} aria-valuenow={state.progress} aria-label="Class goal"><span /></div>
      <p className="challenge-status">{state.reached ? <><AppIcon name="flag-fill" /> Goal reached — together!</> : finished ? <>{state.target - state.progress} short of the goal. So close!</> : <>{state.target - state.progress} to go{state.lastGain > 0 && <small> · +{state.lastGain} last question</small>}</>}</p>
    </div>
  );
}

/** Rope or class meter for a standard live round, on the projector or on a phone. */
export function LiveChallengePanel({ settings, compact = false, finished = false, myTeamId }: {
  settings: ClassroomSettings;
  compact?: boolean;
  finished?: boolean;
  myTeamId?: string | null;
}) {
  const challenge = settings.liveChallenge;
  if (!challenge) return null;
  const copy = LIVE_CHALLENGE_COPY[challenge];
  const body = challenge === "tug-of-war"
    ? settings.tugOfWarState && <TugOfWarRope state={settings.tugOfWarState} compact={compact} finished={finished} myTeamId={myTeamId} />
    : settings.classGoalState && <ClassGoalMeter state={settings.classGoalState} compact={compact} finished={finished} />;
  if (!body) return null;
  return (
    <section className={`live-challenge-panel ${compact ? "compact" : ""}`} aria-label={copy.label}>
      {!compact && <span className="eyebrow"><AppIcon name={copy.icon} /> {copy.label.toUpperCase()}</span>}
      {body}
    </section>
  );
}
