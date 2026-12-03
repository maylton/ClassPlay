import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// Compiles the engine and its local imports into data: URLs.
async function compile(path, replacements = []) {
  let source = await readFile(new URL(path, import.meta.url), "utf8");
  for (const [from, to] of replacements) source = source.replace(from, to);
  const out = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return `data:text/javascript;base64,${Buffer.from(out).toString("base64")}`;
}
const gameEngine = "export function shuffle(items) { return [...items]; }";
const shuffleUrl = `data:text/javascript;base64,${Buffer.from(gameEngine).toString("base64")}`;
const echoUrl = await compile("../src/lib/echo-chain-engine.ts", [['from "./game-engine"', `from "${shuffleUrl}"`]]);
const typingUrl = await compile("../src/lib/typing-rush-engine.ts", [
  [/import \{ buildQuizGapArcadeRounds[^\n]*\n/, "const buildQuizGapArcadeRounds = () => []; const chooseQuizGapArcadeSource = () => null;\n"],
  ['import { speedBonus } from "./game-engine";', "const speedBonus = () => 0;"],
]);
const engine = await import(await compile("../src/lib/dictation-engine.ts", [
  ['from "./echo-chain-engine"', `from "${echoUrl}"`],
  ['from "./game-engine"', `from "${shuffleUrl}"`],
  ['from "./typing-rush-engine"', `from "${typingUrl}"`],
]));

// Exact answer, ignoring case and punctuation.
let r = engine.checkDictation("she said hello to everyone", "She said hello to everyone.");
assert.equal(r.perfect, true);
assert.equal(r.accuracy, 1);

// One wrong word is marked with what was typed; the rest stay correct.
r = engine.checkDictation("She sad hello to everyone", "She said hello to everyone.");
assert.deepEqual(r.words.map((w) => w.status), ["correct", "wrong", "correct", "correct", "correct"]);
assert.equal(r.words[1].typed, "sad");
assert.equal(r.accuracy, 4 / 5);

// A missing word does not shift every following word to wrong.
r = engine.checkDictation("She hello to everyone", "She said hello to everyone.");
assert.deepEqual(r.words.map((w) => w.status), ["correct", "missing", "correct", "correct", "correct"]);
assert.equal(r.perfect, false);

// An extra word is shown and counts against accuracy.
r = engine.checkDictation("She said hello hello to everyone", "She said hello to everyone.");
assert.equal(r.words.filter((w) => w.status === "extra").length, 1);
assert.equal(r.accuracy, 5 / 6);

// Accents only matter when strict.
assert.equal(engine.checkDictation("ele esta aqui", "Ele está aqui").perfect, true);
assert.equal(engine.checkDictation("ele esta aqui", "Ele está aqui", true).perfect, false);

// Punctuation inside a word does not split it.
assert.equal(engine.checkDictation("he goes to bed at 10 pm", "He goes to bed at 10 p.m.").perfect, true);
assert.equal(engine.checkDictation("I dont know", "I don't know.").perfect, true);

// Points: more for accuracy and a perfect line, less for extra listens.
const perfect = engine.checkDictation("I slept well", "I slept well");
assert.ok(engine.dictationPoints(perfect, 0) > engine.dictationPoints(perfect, 2));
assert.equal(engine.dictationPoints(engine.checkDictation("", "I slept well"), 2), 0);

// Rounds: sentences first, one per distinct text, capped.
const item = (id, prompt, answer, example = "") => ({ id, prompt, answer, example, distractors: [], sentenceParts: [], acceptedAnswers: [] });
const items = [
  item("a", "say", "said", "She said hello to everyone."),
  item("b", "tell", "told", "My dad told me a funny story."),
  item("c", "know", "knew", "I knew the answer."),
  item("d", "think", "thought", "She said hello to everyone."),
  item("e", "cat", "gato"),
];
const rounds = engine.buildDictationRounds(items);
assert.deepEqual(rounds.map((round) => round.itemId), ["a", "b", "c"], "sentences only, duplicates dropped");
assert.ok(engine.buildDictationRounds(Array.from({ length: 20 }, (_, i) => item(`x${i}`, "p", "a", `Sentence number ${i} here.`))).length <= engine.DICTATION_MAX_ROUNDS);

// Speech recognition wrapper: transcript, denied microphone, silence, unsupported browser.
const speechUrl = await compile("../src/lib/speech-recognition.ts", [['"use client";', ""]]);
function fakeRecognition(behaviour) {
  globalThis.window = { webkitSpeechRecognition: class {
    start() {
      setTimeout(() => {
        if (behaviour.error) this.onerror?.({ error: behaviour.error });
        if (behaviour.text) this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: behaviour.text }], { isFinal: true })] });
        this.onend?.();
      }, 1);
    }
    stop() {} abort() {}
  } };
}
const speech = await import(speechUrl);
fakeRecognition({ text: "she said hello" });
assert.deepEqual(await speech.listenOnce("en-US").result, { ok: true, transcript: "she said hello" });
fakeRecognition({ error: "not-allowed" });
assert.deepEqual(await speech.listenOnce("en-US").result, { ok: false, reason: "denied" });
fakeRecognition({});
assert.deepEqual(await speech.listenOnce("en-US").result, { ok: false, reason: "no-speech" });
globalThis.window = {};
assert.equal(speech.isSpeechRecognitionSupported(), false);
assert.deepEqual(await speech.listenOnce("en-US").result, { ok: false, reason: "unsupported" });

const registry = await readFile(new URL("../src/components/games/game-registry.ts", import.meta.url), "utf8");
const readiness = await readFile(new URL("../src/lib/derived-arcade.ts", import.meta.url), "utf8");
assert.match(registry, /dictation: DictationGame/);
assert.match(registry, /shadowing: ShadowingGame/);
assert.match(readiness, /dictation: dictationReady/);

console.log("Dictation, Shadowing and speech recognition tests passed.");
