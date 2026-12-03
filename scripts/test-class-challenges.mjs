import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Real Tug of War and Class Goal rules (the module only imports types).
const source = await readFile(new URL("../src/lib/live/class-challenges.ts", import.meta.url), "utf8");
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const rules = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);

const teams = [
  { id: "blue", name: "Blue", color: "#00c", sortOrder: 1, sessionId: "s" },
  { id: "red", name: "Red", color: "#c00", sortOrder: 0, sessionId: "s" },
];
const player = (id, teamId, correctCount) => ({ id, teamId, correctCount, nickname: id, score: 0, totalAnswers: 0 });

// Tug of War: teams by room order; red (sortOrder 0) pulls left.
let tug = rules.createTugOfWar(teams);
assert.deepEqual(tug.teams.map((team) => team.id), ["red", "blue"]);
assert.deepEqual(tug.teams[0], { id: "red", name: "Red", color: "#c00" }, "phones get both teams' names and colours from the state");
assert.throws(() => rules.createTugOfWar([teams[0]]), /two teams/);

// Per member: red 3 players with 1 correct between them, blue 1 player with 1 correct.
let players = [player("r1", "red", 1), player("r2", "red", 0), player("r3", "red", 0), player("b1", "blue", 1)];
tug = rules.pullTugOfWar(tug, players, "q1");
assert.equal(tug.rope, Math.round((1 - 1 / 3) * rules.TUG_STEP), "a smaller team is not outpulled just by size");
assert.equal(tug.lastMove, tug.rope);
assert.equal(rules.pullTugOfWar(tug, players, "q1"), tug, "the same reveal never pulls twice");

// Red catches up and pulls ahead: the rope moves back left.
players = [player("r1", "red", 2), player("r2", "red", 2), player("r3", "red", 2), player("b1", "blue", 1)];
tug = rules.pullTugOfWar(tug, players, "q2");
assert.equal(tug.rope, -rules.TUG_STEP);
assert.ok(tug.lastMove < 0);
assert.equal(rules.tugOfWarLeader(tug), "red");

// Four clear answers per member reach the flag and end the pull.
players = [player("r1", "red", 6), player("r2", "red", 6), player("r3", "red", 6), player("b1", "blue", 1)];
tug = rules.pullTugOfWar(tug, players, "q3");
assert.equal(tug.rope, -rules.TUG_LIMIT, "the rope stops at the flag");
assert.equal(tug.winnerTeamId, "red");
assert.equal(rules.pullTugOfWar(tug, [player("b1", "blue", 99)], "q4"), tug, "a won rope stays won");

// A level rope is a draw; an empty team pulls zero.
assert.equal(rules.tugOfWarLeader(rules.createTugOfWar(teams)), null);
assert.equal(rules.pullTugOfWar(rules.createTugOfWar(teams), [player("b1", "blue", 1)], "q1").rope, rules.TUG_STEP);

// Class Goal: target from players × questions × level share, never below 1.
assert.equal(rules.classGoalTarget(20, 10, "medium"), 130);
assert.equal(rules.classGoalTarget(20, 10, "easy"), 100);
assert.equal(rules.classGoalTarget(20, 10, "hard"), 160);
assert.equal(rules.classGoalTarget(0, 0, "easy"), 1);
let goal = rules.createClassGoal(3, 4, "medium");
assert.equal(goal.target, 8);
goal = rules.advanceClassGoal(goal, [player("a", null, 2), player("b", null, 3)], "q1");
assert.deepEqual([goal.progress, goal.lastGain, goal.reached], [5, 5, false]);
assert.equal(rules.advanceClassGoal(goal, [player("a", null, 9)], "q1"), goal, "the same reveal never counts twice");
goal = rules.advanceClassGoal(goal, [player("a", null, 4), player("b", null, 4)], "q2");
assert.deepEqual([goal.progress, goal.lastGain, goal.reached], [8, 3, true]);

console.log("Tug of War and Class Goal rules passed.");

// Wiring: the reveal moves the rope or meter from a fresh server snapshot, and a won rope ends the game.
const host = await readFile(new URL("../src/components/live/HostRoomClient.tsx", import.meta.url), "utf8");
const setup = await readFile(new URL("../src/components/live/LiveSessionSetup.tsx", import.meta.url), "utf8");
const student = await readFile(new URL("../src/components/live/StudentJoinClient.tsx", import.meta.url), "utf8");
assert.match(host, /const snapshot = await getHostRoom\(current\.id\);[\s\S]*pullTugOfWar\(state, snapshot\.players, itemId\)/, "the rope must read the players' server-scored answers at the reveal");
assert.match(host, /state: "round_results", \.\.\.\(settings \? \{ settings \} : \{\}\)/, "the reveal must save the moved rope or meter for phones and reloads");
assert.match(host, /tugOfWarState\?\.winnerTeamId\) return endSession\(\)/, "reaching the flag must end the game");
assert.match(setup, /challenge === "tug-of-war" \? 2/, "Tug of War rooms must have exactly two teams");
assert.match(setup, /challenge === "class-goal" \? "individual"/, "Class Goal rooms are individual, everyone on one side");
assert.match(student, /<LiveChallengePanel settings=\{settings\} compact myTeamId=\{teamId\} \/>/, "phones must show the rope or the class meter");
const panel = await readFile(new URL("../src/components/live/LiveChallengePanel.tsx", import.meta.url), "utf8");
const scene = await readFile(new URL("../src/components/live/tug-scene.ts", import.meta.url), "utf8");
const sceneHost = await readFile(new URL("../src/components/live/TugOfWarScene.tsx", import.meta.url), "utf8");
assert.match(panel, /<TugOfWarScene[\s\S]*pull=\{state\.rope \/ TUG_LIMIT\}[\s\S]*label=\{status\}/, "the pullers must follow the saved rope and carry the status for screen readers");
assert.match(sceneHost, /createTugScene\(canvas, reducedMotion\)/, "the scene must know when motion is reduced");
assert.match(scene, /if \(!still\) \{\s*last = now\(\);\s*frame = requestAnimationFrame\(tick\);/, "with reduced motion the scene draws still frames, no animation loop");
assert.match(scene, /drawFlag\(ctx, CENTRE - TRAVEL[\s\S]*drawRope\(ctx, points, CENTRE \+ shown \* TRAVEL/, "the bandana must reach a team's flag exactly when the rope does");
console.log("Tug of War and Class Goal wiring passed.");
