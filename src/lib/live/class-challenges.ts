import type { ClassGoalLevel, ClassGoalState, LiveChallenge, LivePlayer, Team, TugOfWarState } from "@/lib/types";

/**
 * Tug of War and Class Goal sit on top of the standard quiz and gap-fill
 * rounds. Both read the players' correct answers (scored on the server) at
 * each reveal, so nothing extra is trusted from the phones.
 */

export const LIVE_CHALLENGES: readonly LiveChallenge[] = ["tug-of-war", "class-goal"];

export const LIVE_CHALLENGE_COPY: Record<LiveChallenge, { label: string; icon: string; description: string }> = {
  "tug-of-war": { label: "Tug of War", icon: "arrows-collapse-vertical", description: "Two teams pull the rope with every right answer." },
  "class-goal": { label: "Class Goal", icon: "flag", description: "Everyone answers toward one shared target. No ranking." },
};

/** Rope distance for a lead of one correct answer per player. Four clear answers win early. */
export const TUG_STEP = 25;
export const TUG_LIMIT = 100;

export const CLASS_GOAL_LEVELS: Record<ClassGoalLevel, { label: string; share: number }> = {
  easy: { label: "Easy", share: .5 },
  medium: { label: "Medium", share: .65 },
  hard: { label: "Hard", share: .8 },
};

/** The two teams in room order: the first pulls left, the second right. */
export function tugTeams(teams: readonly Team[]): [Team, Team] | null {
  const ordered = [...teams].sort((a, b) => a.sortOrder - b.sortOrder);
  return ordered.length >= 2 ? [ordered[0], ordered[1]] : null;
}

/** Correct answers per member, so a bigger team does not pull harder just for being bigger. */
function pullPerMember(players: readonly LivePlayer[], teamId: string) {
  const members = players.filter((player) => player.teamId === teamId);
  if (!members.length) return 0;
  return members.reduce((sum, player) => sum + player.correctCount, 0) / members.length;
}

export function createTugOfWar(teams: readonly Team[]): TugOfWarState {
  const pair = tugTeams(teams);
  if (!pair) throw new Error("Tug of War needs two teams.");
  const ref = (team: Team) => ({ id: team.id, name: team.name, color: team.color });
  return { teams: [ref(pair[0]), ref(pair[1])], rope: 0, lastMove: 0, winnerTeamId: null, itemId: null };
}

/** Rope after a reveal. Applying the same question twice changes nothing. */
export function pullTugOfWar(state: TugOfWarState, players: readonly LivePlayer[], itemId: string): TugOfWarState {
  if (state.winnerTeamId || state.itemId === itemId) return state;
  const [left, right] = state.teams.map((team) => team.id);
  const lead = pullPerMember(players, right) - pullPerMember(players, left);
  const rope = Math.max(-TUG_LIMIT, Math.min(TUG_LIMIT, Math.round(lead * TUG_STEP)));
  const winnerTeamId = rope <= -TUG_LIMIT ? left : rope >= TUG_LIMIT ? right : null;
  return { ...state, rope, lastMove: rope - state.rope, winnerTeamId, itemId };
}

/** Winner when the questions run out: the side the rope leans to, or null for a draw. */
export function tugOfWarLeader(state: TugOfWarState) {
  if (state.winnerTeamId) return state.winnerTeamId;
  if (state.rope === 0) return null;
  return state.rope < 0 ? state.teams[0].id : state.teams[1].id;
}

export function classGoalTarget(playerCount: number, questionTotal: number, level: ClassGoalLevel = "medium") {
  return Math.max(1, Math.ceil(Math.max(1, playerCount) * Math.max(1, questionTotal) * CLASS_GOAL_LEVELS[level].share));
}

export function createClassGoal(playerCount: number, questionTotal: number, level: ClassGoalLevel = "medium"): ClassGoalState {
  return { target: classGoalTarget(playerCount, questionTotal, level), progress: 0, lastGain: 0, reached: false, itemId: null };
}

/** Class total of correct answers after a reveal. Applying the same question twice changes nothing. */
export function advanceClassGoal(state: ClassGoalState, players: readonly LivePlayer[], itemId: string): ClassGoalState {
  if (state.itemId === itemId) return state;
  const progress = players.reduce((sum, player) => sum + player.correctCount, 0);
  return { ...state, progress, lastGain: Math.max(0, progress - state.progress), reached: progress >= state.target, itemId };
}
