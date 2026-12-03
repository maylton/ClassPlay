import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { AppIcon } from "@/components/AppIcon";
import { ActivityImage } from "@/components/media/ActivityImage";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { CLASS_GOAL_LEVELS, LIVE_CHALLENGE_COPY } from "@/lib/live/class-challenges";
import { LIVE_MODE_CATALOG } from "@/lib/live/live-catalog";
import type { ActivitySet, GameSession, LiveGameMode, LivePlayer, Team } from "@/lib/types";
import { LiveChallengePanel } from "./LiveChallengePanel";
import { PlayerScoreboard, TeamScoreboard } from "./LiveScoreboards";

/** Lobby editor for team names; a name is saved when the field loses focus or Enter is pressed. */
function TeamNames({ teams, disabled, onRename }: { teams: Team[]; disabled: boolean; onRename: (teamId: string, name: string) => void }) {
  const commit = (team: Team, input: HTMLInputElement) => {
    const name = input.value.trim();
    if (!name || name === team.name) { input.value = team.name; return; }
    onRename(team.id, name);
  };
  return (
    <div className="lobby-team-names">
      <span className="eyebrow">Teams · click a name to rename it</span>
      <div>
        {teams.map((team) => (
          <label key={`${team.id}-${team.name}`} style={{ "--team-color": team.color } as React.CSSProperties}>
            <i aria-hidden="true" />
            <input
              defaultValue={team.name}
              maxLength={24}
              disabled={disabled}
              aria-label={`Name of ${team.name}`}
              onBlur={(event) => commit(team, event.currentTarget)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
                if (event.key === "Escape") { event.currentTarget.value = team.name; event.currentTarget.blur(); }
              }}
            />
            <AppIcon name="pencil-square" />
          </label>
        ))}
      </div>
    </div>
  );
}

export function HostLobby({
  session,
  activity,
  players,
  teams,
  joinUrl,
  presenceCount,
  error,
  busy,
  liveQuestionTotal,
  liveGameMode,
  isDynamite,
  isWildcardGrid,
  isConversationWheel,
  onToggleLock,
  onCycleTeam,
  onRenameTeam,
  onRemovePlayer,
  onToggleSetting,
  onStart,
}: {
  session: GameSession;
  activity: ActivitySet;
  players: LivePlayer[];
  teams: Team[];
  joinUrl: string;
  presenceCount: number;
  error: string;
  busy: boolean;
  liveQuestionTotal: number;
  liveGameMode: LiveGameMode;
  isDynamite: boolean;
  isWildcardGrid: boolean;
  isConversationWheel: boolean;
  onToggleLock: () => void;
  onCycleTeam: (player: LivePlayer) => void;
  onRenameTeam: (teamId: string, name: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onToggleSetting: (key: "leaderboardEnabled" | "timerEnabled") => void;
  onStart: () => void;
}) {
  const fullJoinUrl = `${joinUrl}?code=${session.roomCode}`;
  const projectorFirst = isWildcardGrid || isConversationWheel;
  const specialMode = isDynamite || projectorFirst;
  const challenge = specialMode ? null : session.settings.liveChallenge;

  return (
    <main className="host-room lobby-screen">
      <header className="live-host-header"><Link href="/dashboard" className="play-brand"><b>C</b><span>ClassPlay</span></Link><div><span className="live-presence">● {Math.max(0, presenceCount - 1)} live</span><SettingsPanel compact /></div></header>
      {error && <div className="alert-error live-alert">{error}</div>}
      <section className="lobby-layout">
        <div className="join-panel">
          <span className="eyebrow">{projectorFirst ? "Phones are optional" : "Students join at"}</span><strong className="join-domain">{joinUrl.replace(/^https?:\/\//, "")}</strong>
          <div className="room-code-display">{session.roomCode.slice(0,3)} <span>{session.roomCode.slice(3)}</span></div>
          <div className="qr-shell"><QRCodeSVG value={fullJoinUrl} size={210} level="M" marginSize={2} /></div>
          <p>{projectorFirst ? "Play entirely from the projector, or let students scan the QR code for team and score updates on their phones." : "Scan the QR code or enter the six-digit room code. No student account is required."}</p>
          <button className={`button ${session.locked ? "button-primary" : "button-soft"}`} onClick={onToggleLock}><AppIcon name={session.locked ? "lock" : "unlock"} /> {session.locked ? "Room locked" : "Lock room"}</button>
        </div>
        <div className="lobby-players-panel">
          <div className="lobby-heading"><div><span className="eyebrow">{LIVE_MODE_CATALOG[liveGameMode].label} · Live</span><h1>{activity.title}</h1></div><span className="player-count-badge">{players.length} joined</span></div>
          <div className="lobby-player-grid">
            {players.map((player) => <div className="lobby-player" key={player.id} style={player.teamId ? { borderColor: teams.find((team) => team.id === player.teamId)?.color } : undefined}><span>{player.nickname.slice(0,1).toUpperCase()}</span><b>{player.nickname}</b>{session.mode === "team" && !isDynamite && <button onClick={() => onCycleTeam(player)}>{teams.find((team) => team.id === player.teamId)?.name ?? "Team"} <AppIcon name="arrow-repeat" /></button>}<button className="kick-player" onClick={() => onRemovePlayer(player.id)} aria-label={`Remove ${player.nickname}`}><AppIcon name="x-lg" /></button></div>)}
            {!players.length && <div className="empty-lobby"><span><AppIcon name={projectorFirst ? "display" : "people"} /></span><strong>{projectorFirst ? "Projector-only is ready." : "Waiting for students…"}</strong><p>{projectorFirst ? "You can start now. Phones are an optional companion for this game." : "Names will appear here as they join."}</p></div>}
          </div>
          {session.mode === "team" && !isDynamite && <TeamNames teams={teams} disabled={busy} onRename={onRenameTeam} />}
          {session.mode === "team" && !specialMode && <TeamScoreboard teams={teams} players={players} compact />}
          {isDynamite && <div className="dynamite-lobby-rule"><AppIcon name="fire" /><div><b>{session.settings.dynamiteTimerSeconds ?? 10}s fuse · last survivor wins</b><span>The turn order will be shuffled when the game starts and will stay visible to everyone.</span></div></div>}
          {isWildcardGrid && <div className="dynamite-lobby-rule wildcard-lobby-rule"><AppIcon name="grid-3x3-gap-fill" /><div><b>{session.settings.wildcardGridSize ?? 12} tiles · {teams.length} teams · {session.settings.wildcardGridIntensity === "chaos" ? "Chaos" : "Balanced"}</b><span>Teams answer out loud. You control the whole game here; connected phones only mirror team status.</span></div></div>}
          {challenge === "tug-of-war" && <div className="dynamite-lobby-rule"><AppIcon name={LIVE_CHALLENGE_COPY[challenge].icon} /><div><b>Tug of War · {teams.map((team) => team.name).join(" vs ")}</b><span>Every right answer pulls the rope toward that team. It counts right answers per member, so team size does not matter. Reach the flag to win early.</span></div></div>}
          {challenge === "class-goal" && <div className="dynamite-lobby-rule"><AppIcon name={LIVE_CHALLENGE_COPY[challenge].icon} /><div><b>Class Goal · {CLASS_GOAL_LEVELS[session.settings.classGoalLevel ?? "medium"].label}</b><span>The whole class answers toward one target, set from how many students are here when you start. No ranking.</span></div></div>}
          {isConversationWheel && <div className="dynamite-lobby-rule wildcard-lobby-rule"><AppIcon name="chat-dots" /><div><b>{session.settings.conversationWheelRounds ?? 12} speaking turns · {teams.length} teams</b><span>Spin to pick a team; the team uses, explains or asks with the word on its card. You score each turn: not yet, good or excellent.</span></div></div>}
          <div className="lobby-controls"><div>{!specialMode && <><button className={`toggle-chip ${session.settings.timerEnabled ? "on" : ""}`} onClick={() => onToggleSetting("timerEnabled")}><AppIcon name="clock" /> Timer {session.settings.timerEnabled ? "on" : "off"}</button>{!challenge && <button className={`toggle-chip ${session.settings.leaderboardEnabled ? "on" : ""}`} onClick={() => onToggleSetting("leaderboardEnabled")}><AppIcon name="trophy" /> Ranking {session.settings.leaderboardEnabled ? "on" : "off"}</button>}</>}</div><button className="button button-primary button-large" disabled={busy || liveQuestionTotal === 0 || (isDynamite && players.length < 2)} onClick={onStart}>Start {LIVE_MODE_CATALOG[liveGameMode].label} <AppIcon name="arrow-right" /></button></div>
          {isDynamite && players.length < 2 && <small className="dynamite-minimum">At least 2 students must join before Dynamite can start.</small>}
          {projectorFirst && <small className="dynamite-minimum">No phones required — the physical classroom teams can play entirely from the projector.</small>}
        </div>
      </section>
    </main>
  );
}

export function StandardHostStage({
  session,
  players,
  teams,
  scoreboard,
  currentAnswerCount,
  currentCorrect,
  questionTotal,
  hostRemaining,
  error,
  busy,
  onToggleLeaderboard,
  onReveal,
  onNext,
  onEnd,
}: {
  session: GameSession;
  players: LivePlayer[];
  teams: Team[];
  scoreboard: LivePlayer[];
  currentAnswerCount: number;
  currentCorrect?: string;
  questionTotal: number;
  hostRemaining: number | null;
  error: string;
  busy: boolean;
  onToggleLeaderboard: () => void;
  onReveal: () => void;
  onNext: () => void;
  onEnd: () => void;
}) {
  const liveMode = session.currentQuestion?.gameMode ?? session.settings.liveGameMode ?? "quiz";
  const challenge = session.settings.liveChallenge;
  const lastQuestion = session.currentItemIndex + 1 >= questionTotal || Boolean(session.settings.tugOfWarState?.winnerTeamId);
  const liveEyebrow = `${LIVE_MODE_CATALOG[liveMode].label.toUpperCase()} · LIVE`;

  return (
    <main className="host-room live-playing-screen">
      <header className="live-host-header"><Link href="/dashboard" className="play-brand"><b>C</b><span>ClassPlay</span></Link><div className="host-round-meta"><span>Room {session.roomCode}</span><span>{players.length} students</span><span>{currentAnswerCount}/{players.length} answered</span>{session.settings.timerEnabled && <span className={`student-timer ${(hostRemaining ?? 99) <= 5 ? "urgent" : ""}`}><AppIcon name="clock" /> {hostRemaining ?? session.settings.timerSeconds}s</span>}</div><div>{!challenge && <button className={`toggle-chip ${session.settings.leaderboardEnabled ? "on" : ""}`} onClick={onToggleLeaderboard} aria-label="Toggle leaderboard"><AppIcon name="trophy" /></button>}<SettingsPanel compact /></div></header>
      {error && <div className="alert-error live-alert">{error}</div>}
      <section className="host-play-layout">
        <div className="host-question-panel">
          <div className="game-progress-label"><span>Question {session.currentItemIndex + 1} of {questionTotal}</span><span>{session.settings.timerEnabled ? <><AppIcon name="clock" /> {hostRemaining ?? session.settings.timerSeconds}s · </> : null}{currentAnswerCount} answers</span></div>
          <div className="game-progress"><span style={{ width: `${((session.currentItemIndex + 1) / questionTotal) * 100}%` }} /></div>
          {session.currentQuestion && <>
            {session.currentQuestion.imageUrl && <ActivityImage refValue={session.currentQuestion.imageUrl} alt={session.currentQuestion.prompt} className="live-question-image" />}
            <span className="eyebrow">{liveEyebrow}</span><h1>{session.currentQuestion.prompt}</h1>{session.currentQuestion.hint && <p className="live-hint">{session.currentQuestion.hint}</p>}
            <div className="host-options-grid">{session.currentQuestion.options.map((option, index) => <div key={option} className={session.state === "round_results" && option === currentCorrect ? "revealed-correct" : ""}><span>{String.fromCharCode(65 + index)}</span><b>{option}</b></div>)}</div>
          </>}
          {session.state === "round_results" && <div className="round-answer-reveal"><AppIcon name="check-lg" /> Correct answer: <strong>{currentCorrect}</strong></div>}
          <div className="host-question-controls">
            {session.state === "playing" ? <button className="button button-soft button-large" disabled={busy} onClick={onReveal}>Reveal answer now</button> : <button className="button button-primary button-large" disabled={busy} onClick={onNext}>{lastQuestion ? <>Finish game <AppIcon name="arrow-right" /></> : <>Next question <AppIcon name="arrow-right" /></>}</button>}
            <button className="text-danger" disabled={busy} onClick={onEnd}>End session</button>
          </div>
        </div>
        {challenge && <aside className="live-score-panel"><LiveChallengePanel settings={session.settings} /></aside>}
        {!challenge && session.settings.leaderboardEnabled && <aside className="live-score-panel"><span className="eyebrow">SCOREBOARD</span>{session.mode === "team" ? <TeamScoreboard teams={teams} players={players} /> : <PlayerScoreboard players={scoreboard} />}</aside>}
      </section>
    </main>
  );
}

export function StandardHostFinal({ session, players, teams, scoreboard, questionTotal, liveGameMode, activityId }: {
  session: GameSession;
  players: LivePlayer[];
  teams: Team[];
  scoreboard: LivePlayer[];
  questionTotal: number;
  liveGameMode: LiveGameMode;
  activityId: string;
}) {
  return (
    <main className="host-room host-results">
      <header className="live-host-header"><Link href="/dashboard" className="play-brand"><b>C</b><span>ClassPlay</span></Link><div><span>Room {session.roomCode}</span><SettingsPanel compact /></div></header>
      <section className="final-live-card"><span className="completion-burst"><AppIcon name="trophy" /></span><span className="eyebrow">Live session complete</span><h1>{session.settings.classGoalState?.reached ? "Class goal reached!" : "Nice work, class!"}</h1><p>{players.length} students · {questionTotal} questions · {LIVE_MODE_CATALOG[liveGameMode].label}{session.settings.liveChallenge ? ` · ${LIVE_CHALLENGE_COPY[session.settings.liveChallenge].label}` : ""}</p>
        <LiveChallengePanel settings={session.settings} finished />
        {!session.settings.liveChallenge && session.settings.leaderboardEnabled && (session.mode === "team" ? <TeamScoreboard teams={teams} players={players} /> : <PlayerScoreboard players={scoreboard} />)}
        <div className="final-live-actions"><Link href={`/host/new?activity=${activityId}`} className="button button-primary button-large"><AppIcon name="arrow-repeat" /> Play again</Link><Link href="/dashboard" className="button button-soft button-large">Back to library</Link></div>
      </section>
    </main>
  );
}
