import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

// A fake browser speech synthesizer that can reproduce the quirks seen in
// Chrome and Safari: spurious interruptions, a missing end event and a
// blocked first utterance. Timers run 50× faster than real time.
class FakeUtterance extends EventTarget {
  constructor(text) { super(); this.text = text; this.voice = null; }
}

function fakeSynth(behaviour) {
  const voices = [
    { name: "Google US English", lang: "en-US", localService: false, default: false },
    { name: "Local English", lang: "en-US", localService: true, default: true },
  ];
  const synth = {
    speaking: false, pending: false, paused: false, spoken: [],
    getVoices: () => voices,
    addEventListener() {}, removeEventListener() {},
    resume() { this.paused = false; },
    cancel() { this.speaking = false; this.current?.dispatchEvent(Object.assign(new Event("error"), { error: "interrupted" })); this.current = null; },
    // Like iOS Safari: until something is spoken inside a user gesture,
    // speech started outside one is refused.
    requireGesture: false, gesture: false, unlocked: false,
    speak(u) {
      if (this.requireGesture && !this.unlocked) {
        if (this.gesture) this.unlocked = true;
        else { setTimeout(() => u.dispatchEvent(Object.assign(new Event("error"), { error: "not-allowed" })), 5); this.spoken.push({ text: u.text, voice: null, outcome: "not-allowed" }); return; }
      }
      if (!u.text.trim()) return;
      this.current = u;
      const outcome = behaviour(u, this.spoken.length);
      this.spoken.push({ text: u.text, voice: u.voice?.name ?? null, outcome });
      if (outcome === "not-allowed" || outcome === "interrupted") {
        setTimeout(() => u.dispatchEvent(Object.assign(new Event("error"), { error: outcome })), 5);
        return;
      }
      this.speaking = true;
      setTimeout(() => u.dispatchEvent(new Event("start")), 5);
      setTimeout(() => {
        this.speaking = false;
        if (outcome === "ok") u.dispatchEvent(new Event("end"));
      }, 30);
    },
  };
  return synth;
}

async function loadTts() {
  const source = (await readFile(new URL("../src/lib/tts.ts", import.meta.url), "utf8"))
    .replace('import { DEFAULT_LANGUAGE } from "@/lib/languages";', 'const DEFAULT_LANGUAGE = "en-US";');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}#${Math.random()}`);
}

const realSetTimeout = setTimeout;
async function setup(behaviour) {
  const synth = fakeSynth(behaviour);
  globalThis.SpeechSynthesisUtterance = FakeUtterance;
  globalThis.window = {
    speechSynthesis: synth,
    setTimeout: (fn, ms) => realSetTimeout(fn, ms / 50),
    clearTimeout, setInterval: (fn, ms) => setInterval(fn, ms / 50), clearInterval,
  };
  return { synth, tts: await loadTts() };
}
const settle = () => new Promise((resolve) => realSetTimeout(resolve, 60));

async function run(behaviour, texts = ["She said hello.", "He felt sick."]) {
  const synth = fakeSynth(behaviour);
  globalThis.SpeechSynthesisUtterance = FakeUtterance;
  globalThis.window = {
    speechSynthesis: synth,
    setTimeout: (fn, ms) => realSetTimeout(fn, ms / 50),
    clearTimeout, setInterval: (fn, ms) => setInterval(fn, ms / 50), clearInterval,
  };
  const tts = await loadTts();
  const spoken = await tts.speakEnglishSequence(texts, { pauseMs: 10 });
  return { spoken, synth, failure: tts.lastSpeechFailure() };
}

{
  const { spoken, synth } = await run(() => "ok");
  assert.equal(spoken, true, "a healthy voice speaks the whole sequence");
  assert.deepEqual(synth.spoken.map((entry) => entry.text), ["She said hello.", "He felt sick."]);
}
{
  const { spoken, synth } = await run((u) => (u.voice?.name === "Google US English" ? "interrupted" : "ok"));
  assert.equal(spoken, true, "a spurious interruption is retried with the default voice");
  assert.equal(synth.spoken.filter((entry) => entry.outcome === "ok").length, 2);
  assert.ok(synth.spoken.some((entry) => entry.outcome === "ok" && entry.voice === null), "the retry uses the browser default voice");
}
{
  const { spoken } = await run(() => "no-end-event");
  assert.equal(spoken, true, "a segment that played but never fired end still counts as spoken");
}
{
  const { spoken, failure } = await run(() => "not-allowed");
  assert.equal(spoken, false, "a blocked voice is reported, not retried forever");
  assert.equal(failure, "not-allowed");
}
{
  const { spoken } = await run(() => "interrupted");
  assert.equal(spoken, false, "a voice that keeps failing gives up after one retry");
}

// Listen buttons (speakEnglish).
{
  const { synth, tts } = await setup((u) => (u.voice?.name === "Google US English" ? "interrupted" : "ok"));
  tts.speakEnglish("wake up"); await settle();
  assert.ok(synth.spoken.some((entry) => entry.outcome === "ok" && entry.voice === null), "a failing online voice is retried with the default voice");
}
{
  const { synth, tts } = await setup(() => "ok");
  synth.requireGesture = true;
  synth.speaking = true; // the card's automatic read-aloud is still playing
  synth.gesture = true; tts.speakEnglish("wake up"); synth.gesture = false;
  await settle();
  assert.ok(synth.spoken.some((entry) => entry.text === "wake up" && entry.outcome === "ok"), "a tap during read-aloud still speaks on iOS");
}
{
  const { synth, tts } = await setup(() => "ok");
  tts.speakEnglish("first"); tts.speakEnglish("second"); await settle();
  assert.equal(synth.spoken.filter((entry) => entry.text === "first").length, 1, "the interrupted phrase is not replayed");
  assert.equal(synth.spoken.at(-1).text, "second", "the newer tap is what plays");
}

console.log("tts: 8 scenarios passed");
