import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Real wheel rules; game-engine is reduced to what they use (shuffle, sentenceGapAnswer).
const gameEngine = `export function shuffle(items, random = Math.random) { const out = [...items]; for (let i = out.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }
export function sentenceGapAnswer(item) { if (!item.example || !item.gapSentence) return item.answer; const [before] = item.gapSentence.split("_____"); return item.example.slice(before.length).split(" ")[0].replace(/[.!?]$/, ""); }`;
const geUrl = `data:text/javascript;base64,${Buffer.from(gameEngine).toString("base64")}`;
let source = await readFile(new URL("../src/lib/live/conversation-wheel.ts", import.meta.url), "utf8");
source = source.replace('from "@/lib/game-engine"', `from "${geUrl}"`);
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const wheel = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);

const item = (id, prompt, answer, example = "", gapSentence = "") => ({ id, prompt, answer, example, gapSentence });
const items = [
  item("a", "to go", "gone", "My parents have gone to the market.", "My parents have _____ to the market."),
  item("b", "wake up", "acordar"),
  item("c", "have lunch", "almoçar"),
  item("d", "go to bed", "ir dormir"),
  item("e", "brush my teeth", "escovar os dentes"),
  item("f", "do homework", "fazer a tarefa"),
  item("g", "wake up", "acordar (dup)"),
];

// Cards: the example's target expression when there is one, else the prompt; duplicates dropped.
const sources = wheel.conversationCardSources(items);
assert.equal(sources.length, 6);
assert.deepEqual(sources[0], { itemId: "a", text: "gone", model: "My parents have gone to the market." });
assert.deepEqual(sources[1], { itemId: "b", text: "wake up", model: "acordar" });

const teams = [{ id: "t1", name: "Foxes", color: "#2e8b68" }, { id: "t2", name: "Owls", color: "#4d7fd8" }, { id: "t3", name: "Comets", color: "#8a66cf" }];
let state = wheel.createConversationWheel(teams, 6);
assert.throws(() => wheel.awardConversationTurn(state, 10), /no turn/);

// Six turns over three teams: every team speaks twice, no item repeats.
let seed = 0.13;
const random = () => { seed = (seed * 9301 + 49297) % 233280 / 233280; return seed; };
const spoken = [];
while (state.phase !== "finished") {
  state = wheel.spinConversationWheel(state, items, random);
  assert.equal(state.phase, "card");
  spoken.push(state.activeTeamId);
  state = wheel.awardConversationTurn(state, 10);
}
assert.deepEqual(Object.values(state.turnsTaken), [2, 2, 2], "turns are shared fairly");
assert.equal(new Set(state.usedItemIds).size, 6, "no card repeats while fresh ones remain");
assert.equal(Object.values(state.teamScores).reduce((a, b) => a + b, 0), 60);
assert.equal(state.round, 6);
assert.throws(() => wheel.spinConversationWheel(state, items, random), /between turns/);

// Redraw keeps the team; awards are limited to 0/10/20; ranking is by score.
state = wheel.spinConversationWheel(wheel.createConversationWheel(teams, 3), items, random);
const team = state.activeTeamId;
const redrawn = wheel.redrawConversationCard(state, items, random);
assert.equal(redrawn.activeTeamId, team);
assert.notEqual(redrawn.card.itemId, state.card.itemId);
assert.throws(() => wheel.awardConversationTurn(redrawn, 15), /Unsupported/);
const scored = wheel.awardConversationTurn(redrawn, 20);
assert.equal(wheel.conversationRanking(scored)[0].id, team);
assert.equal(scored.lastAward, 20);

// Long expressions are never "explain without saying it".
const long = [item("x", "the way you look at the problem", "a")];
for (let i = 0; i < 20; i += 1) {
  const s = wheel.spinConversationWheel(wheel.createConversationWheel(teams, 3), long, Math.random);
  assert.notEqual(s.card.kind, "explain");
}

console.log("Conversation Wheel rules passed.");
