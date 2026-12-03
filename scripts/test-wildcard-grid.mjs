import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Runs the real Wildcard Grid rules. The engine's imports are replaced with
// the minimum the Wildcard functions need (an order-keeping shuffle).
const source = (await readFile(new URL("../src/lib/live/live-engine.ts", import.meta.url), "utf8"))
  .replace(/^import \{ getPlayableItemsForMode \}.*\n/m, "const getPlayableItemsForMode = () => [];\n")
  .replace(/^import \{ conversationCardSources \}.*\n/m, "const conversationCardSources = () => [];\n")
  .replace(/^import \{ gapOptions, quizOptions, sentenceGapAnswer, shuffle \}.*\n/m,
    "const gapOptions = () => []; const quizOptions = () => []; const sentenceGapAnswer = () => \"\"; const shuffle = (items) => [...items];\n");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const engine = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);

const teams = [
  { id: "red", name: "Red", color: "#c00" },
  { id: "blue", name: "Blue", color: "#00c" },
  { id: "gold", name: "Gold", color: "#ca0" },
];
const fresh = () => {
  const state = engine.createWildcardGridState(teams, 12, 12, "balanced", () => 0.5);
  // No Wildcards: these tests are about answering, passing and turn order.
  return { ...state, tiles: state.tiles.map((tile) => ({ ...tile, wildcard: null })) };
};

// A miss keeps the answer hidden and offers the tile to every team that has not tried it.
let state = engine.selectWildcardGridTile(fresh(), 1);
assert.equal(state.activeTeamId, "red");
state = engine.scoreWildcardGridAnswer(state, false);
assert.equal(state.answerRevealed, false, "a miss must not reveal the answer");
assert.deepEqual(engine.wildcardGridPassTargets(state), ["blue", "gold"]);

// Passed to Blue: Blue answers the same tile and a correct answer scores for Blue.
state = engine.passWildcardGridQuestion(state, "blue");
assert.equal(state.phase, "question");
assert.equal(state.currentTileNumber, 1);
assert.equal(engine.wildcardGridAnsweringTeamId(state), "blue");
state = engine.scoreWildcardGridAnswer(state, true);
assert.equal(state.teamScores.blue, 20);
assert.equal(state.teamScores.red, 0);
assert.equal(state.answerRevealed, true, "a correct answer shows the answer");
assert.deepEqual(engine.wildcardGridPassTargets(state), [], "nothing to pass after a correct answer");

// The turn order is unchanged: after Red's tile, it is Blue's turn, with a clean slate.
state = engine.continueWildcardGridResult(state);
assert.equal(state.phase, "board");
assert.equal(state.activeTeamId, "blue");
assert.equal(state.answeringTeamId, null);
assert.deepEqual(state.attemptedTeamIds, []);

// A team cannot get the same tile twice, and everyone missing ends with the answer shown.
state = engine.selectWildcardGridTile(state, 2);
state = engine.scoreWildcardGridAnswer(state, false);
assert.throws(() => engine.passWildcardGridQuestion(state, "blue"), /not tried/);
state = engine.scoreWildcardGridAnswer(engine.passWildcardGridQuestion(state, "gold"), false);
state = engine.scoreWildcardGridAnswer(engine.passWildcardGridQuestion(state, "red"), false);
assert.deepEqual(engine.wildcardGridPassTargets(state), []);
state = engine.revealWildcardGridAnswer(state);
assert.equal(state.answerRevealed, true);
assert.throws(() => engine.passWildcardGridQuestion(state, "gold"), /not tried/, "no passing once the answer is shown");

// Double Trouble belongs to the team whose turn it is, not to a team answering a passed tile.
state = fresh();
state = { ...state, teamDoubleNext: { ...state.teamDoubleNext, red: true } };
state = engine.scoreWildcardGridAnswer(engine.selectWildcardGridTile(state, 3), false);
state = engine.scoreWildcardGridAnswer(engine.passWildcardGridQuestion(state, "gold"), true);
assert.equal(state.teamScores.gold, 20);
assert.equal(state.teamDoubleNext.red, true, "Red keeps its double for its own next correct answer");

// The Wildcard under a passed tile still goes to the team that picked the tile.
state = fresh();
state = { ...state, tiles: state.tiles.map((tile) => (tile.number === 4 ? { ...tile, wildcard: engine.WILDCARD_EFFECTS.jackpot } : tile)) };
state = engine.scoreWildcardGridAnswer(engine.selectWildcardGridTile(state, 4), false);
state = engine.scoreWildcardGridAnswer(engine.passWildcardGridQuestion(state, "blue"), true);
state = engine.continueWildcardGridResult(state);
assert.equal(state.phase, "wildcard");
state = engine.resolveWildcardGrid(state);
assert.equal(state.teamScores.red, 50, "Jackpot goes to Red, whose tile it was");
assert.equal(state.teamScores.blue, 20);

// Team names follow the nickname rules.
assert.equal(engine.validateNickname("  Os   Leões ").nickname, "Os Leões");
assert.equal(engine.validateNickname("A").ok, false);

console.log("Wildcard Grid pass-the-question and team rules passed.");
