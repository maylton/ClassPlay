"use client";

import { DEFAULT_LANGUAGE } from "@/lib/languages";

// Function names keep their historical "English" wording; every helper takes an
// optional BCP-47 `lang` (the activity's target language) and defaults to English.

export type EnglishVoiceProfile = {
  name: string;
  lang: string;
  quality: "enhanced" | "standard";
};

export type EnglishSequenceOptions = {
  pauseMs?: number;
  rate?: number;
  lang?: string;
  onSegmentStart?: (index: number) => void;
};

const ENHANCED_VOICE = /(natural|enhanced|premium|neural|google|microsoft.*(aria|jenny|guy|ryan|sonia)|samantha|daniel|alex)/i;
const LOW_QUALITY_VOICE = /(compact|espeak|festival)/i;
let speechRunId = 0;
let lastCancelAt = 0;
let speechUnlocked = false;
let lastSpeechError = "";
// Chrome garbage-collects an utterance that nothing references and then never
// fires its end event; keep each one alive until it finishes.
const liveUtterances = new Set<SpeechSynthesisUtterance>();

function synthesis() {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") return null;
  return window.speechSynthesis;
}

function normalizedTag(value: string) {
  return value.toLowerCase().replace("_", "-");
}

function primaryTag(lang: string) {
  return normalizedTag(lang).split("-")[0];
}

function voiceScore(voice: SpeechSynthesisVoice, lang: string) {
  const voiceLang = normalizedTag(voice.lang);
  const primary = primaryTag(lang);
  if (!voiceLang.startsWith(primary)) return -1000;
  let score: number;
  if (primary === "en") score = voiceLang === "en-us" ? 50 : voiceLang === "en-gb" ? 46 : voiceLang.startsWith("en-") ? 38 : 30;
  else score = voiceLang === normalizedTag(lang) ? 50 : 40;
  if (ENHANCED_VOICE.test(voice.name)) score += 28;
  if (voice.default) score += 8;
  if (voice.localService) score += 4;
  if (LOW_QUALITY_VOICE.test(voice.name)) score -= 35;
  return score;
}

function bestVoice(voices: readonly SpeechSynthesisVoice[], lang: string) {
  const primary = primaryTag(lang);
  return [...voices]
    .filter((voice) => normalizedTag(voice.lang).startsWith(primary))
    .sort((left, right) => voiceScore(right, lang) - voiceScore(left, lang))[0] ?? null;
}

function profileForVoice(voice: SpeechSynthesisVoice | null): EnglishVoiceProfile | null {
  if (!voice) return null;
  return {
    name: voice.name,
    lang: voice.lang,
    quality: ENHANCED_VOICE.test(voice.name) && !LOW_QUALITY_VOICE.test(voice.name) ? "enhanced" : "standard",
  };
}

/** Used when the browser can speak but has not listed a voice for the language. */
const BROWSER_DEFAULT_VOICE: EnglishVoiceProfile = { name: "Browser default", lang: DEFAULT_LANGUAGE, quality: "standard" };

/**
 * Waits for the voice list. Browsers load it asynchronously, Chrome may fire
 * "voiceschanged" with a partial list and Safari never fires it, so the list
 * is polled until a matching voice appears or the timeout passes. A browser
 * that supports speech is still usable without a listed match: the lang tag
 * lets it pick a voice. Only a browser without speech synthesis returns null.
 */
export async function prepareEnglishVoice(timeoutMs = 1200, lang: string = DEFAULT_LANGUAGE): Promise<EnglishVoiceProfile | null> {
  const synth = synthesis();
  if (!synth) return null;
  const match = () => profileForVoice(bestVoice(synth.getVoices(), lang));
  const ready = match();
  if (ready) return ready;

  return new Promise((resolve) => {
    const started = Date.now();
    const check = () => {
      const found = match();
      if (found || Date.now() - started >= timeoutMs) {
        window.clearInterval(poll);
        synth.removeEventListener("voiceschanged", check);
        resolve(found ?? { ...BROWSER_DEFAULT_VOICE, lang });
      }
    };
    const poll = window.setInterval(check, 150);
    synth.addEventListener("voiceschanged", check);
  });
}

function makeUtterance(text: string, voice: SpeechSynthesisVoice | null, rate: number, lang: string) {
  const utterance = new SpeechSynthesisUtterance(text);
  // Without a matching installed voice, the lang tag still lets the browser pick one.
  utterance.lang = voice?.lang || lang;
  utterance.rate = rate;
  utterance.pitch = 1;
  utterance.volume = 1;
  if (voice) utterance.voice = voice;
  return utterance;
}

/**
 * Speaks one utterance, working around browser quirks: Chrome drops a speak()
 * issued right after cancel(), and can be left paused (for example after the
 * tab was in the background).
 */
function speakNow(synth: SpeechSynthesis, utterance: SpeechSynthesisUtterance) {
  liveUtterances.add(utterance);
  const release = () => liveUtterances.delete(utterance);
  utterance.addEventListener("end", release);
  utterance.addEventListener("error", release);
  const start = () => {
    if (synth.paused) synth.resume();
    synth.speak(utterance);
  };
  if (Date.now() - lastCancelAt < 80) window.setTimeout(start, 80);
  else start();
}

function cancelSynthesis(synth: SpeechSynthesis) {
  if (synth.speaking || synth.pending) {
    synth.cancel();
    lastCancelAt = Date.now();
  }
}

/**
 * iOS Safari only lets speech start from inside a user gesture. Call this
 * synchronously in a click handler, before any await, so later utterances in
 * the same session are allowed to play.
 */
export function unlockSpeech() {
  const synth = synthesis();
  if (!synth || speechUnlocked) return;
  speechUnlocked = true;
  const primer = new SpeechSynthesisUtterance(" ");
  primer.volume = 0;
  // Spoken right away, never deferred: it only counts inside the gesture.
  synth.speak(primer);
}

/** The error code of the last failed utterance ("not-allowed", "network", …). */
export function lastSpeechFailure() {
  return lastSpeechError;
}

export function cancelEnglishSpeech() {
  speechRunId += 1;
  const synth = synthesis();
  if (synth) cancelSynthesis(synth);
}

const RETRYABLE_ERRORS = new Set(["interrupted", "canceled", "synthesis-failed", "audio-busy", "network", "synthesis-unavailable"]);

/**
 * Speaks one phrase (the listen buttons). If the chosen voice fails, it is
 * tried once more with the browser's default voice for the language, as
 * Chrome's online voices sometimes fail silently.
 */
export function speakEnglish(text: string, lang: string = DEFAULT_LANGUAGE, rate = .9) {
  const synth = synthesis();
  const clean = text.trim();
  if (!synth || !clean) return false;
  cancelEnglishSpeech();
  unlockSpeech();
  const runId = speechRunId;
  const speak = (voice: SpeechSynthesisVoice | null, retried: boolean) => {
    const utterance = makeUtterance(clean, voice, rate, lang);
    utterance.addEventListener("error", (event) => {
      lastSpeechError = event.error;
      if (retried || runId !== speechRunId || event.error === "not-allowed" || !RETRYABLE_ERRORS.has(event.error)) return;
      speak(null, true);
    });
    speakNow(synth, utterance);
  };
  speak(bestVoice(synth.getVoices(), lang), false);
  return true;
}

/**
 * Speaks one segment. A segment that fails is tried once more with the
 * browser's default voice for the language: Chrome's online voices can stall
 * or report a spurious interruption, while the local default keeps working.
 * When a segment started but its end event never arrives, it counts as spoken
 * once the synthesizer goes quiet.
 */
function speakSegment(text: string, voice: SpeechSynthesisVoice | null, rate: number, runId: number, lang: string, retried = false): Promise<boolean> {
  const synth = synthesis();
  if (!synth) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const utterance = makeUtterance(text, voice, rate, lang);
    const limit = Math.max(7000, (text.length * 140) / rate);
    const startedAt = Date.now();
    let started = false;
    let settled = false;
    let timer = 0;

    const settle = (result: boolean | Promise<boolean>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(Promise.resolve(result).then((spoken) => spoken && runId === speechRunId));
    };
    const retry = () => {
      if (retried || runId !== speechRunId) return settle(false);
      cancelSynthesis(synth);
      settle(speakSegment(text, null, rate, runId, lang, true));
    };
    const watch = () => {
      if (settled) return;
      const elapsed = Date.now() - startedAt;
      if (started && !synth.speaking && !synth.pending) return settle(true);
      if (started && elapsed < limit * 2) {
        timer = window.setTimeout(watch, 400);
        return;
      }
      retry();
    };

    utterance.addEventListener("start", () => { started = true; });
    utterance.addEventListener("end", () => settle(true));
    utterance.addEventListener("error", (event) => {
      lastSpeechError = event.error;
      if (runId !== speechRunId || event.error === "not-allowed" || !RETRYABLE_ERRORS.has(event.error)) return settle(false);
      retry();
    });
    timer = window.setTimeout(watch, limit);
    speakNow(synth, utterance);
  });
}

export async function speakEnglishSequence(texts: readonly string[], options: EnglishSequenceOptions = {}) {
  const synth = synthesis();
  const segments = texts.map((text) => text.trim()).filter(Boolean);
  if (!synth || !segments.length) return false;

  unlockSpeech();
  lastSpeechError = "";
  const lang = options.lang ?? DEFAULT_LANGUAGE;
  await prepareEnglishVoice(1200, lang);
  const voice = bestVoice(synth.getVoices(), lang);
  const runId = speechRunId + 1;
  speechRunId = runId;
  cancelSynthesis(synth);

  for (let index = 0; index < segments.length; index += 1) {
    if (runId !== speechRunId) return false;
    options.onSegmentStart?.(index);
    const spoken = await speakSegment(segments[index], voice, options.rate ?? 0.88, runId, lang);
    if (!spoken) return false;
    if (index < segments.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, options.pauseMs ?? 420));
    }
  }
  return runId === speechRunId;
}
