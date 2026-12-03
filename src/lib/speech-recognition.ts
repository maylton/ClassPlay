"use client";

/**
 * Thin wrapper over the browser's speech recognition (Chrome, Edge, Safari;
 * not Firefox). One utterance per call: start listening, report the words as
 * they are heard, resolve with the final transcript or the reason it failed.
 */

type RecognitionResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: { resultIndex: number; results: RecognitionResultList }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;

export type ListenOutcome =
  | { ok: true; transcript: string }
  | { ok: false; reason: "unsupported" | "denied" | "no-speech" | "failed" };

function recognitionClass(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported() {
  return Boolean(recognitionClass());
}

export type ListenSession = { result: Promise<ListenOutcome>; stop: () => void };

export function listenOnce(lang: string, onInterim?: (text: string) => void): ListenSession {
  const Recognition = recognitionClass();
  if (!Recognition) return { result: Promise.resolve({ ok: false, reason: "unsupported" }), stop: () => {} };
  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  let finalText = "";
  let heard = "";
  let failure: ListenOutcome | null = null;
  const result = new Promise<ListenOutcome>((resolve) => {
    recognition.onresult = (event) => {
      let interim = "";
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const piece = event.results[index];
        if (piece.isFinal) finalText += piece[0].transcript;
        else interim += piece[0].transcript;
      }
      heard = `${finalText}${interim}`.trim();
      onInterim?.(heard);
    };
    recognition.onerror = (event) => {
      failure = { ok: false, reason: event.error === "not-allowed" || event.error === "service-not-allowed" ? "denied" : event.error === "no-speech" ? "no-speech" : "failed" };
    };
    recognition.onend = () => {
      const transcript = (finalText || heard).trim();
      if (transcript) resolve({ ok: true, transcript });
      else resolve(failure ?? { ok: false, reason: "no-speech" });
    };
  });
  try {
    recognition.start();
  } catch {
    return { result: Promise.resolve({ ok: false, reason: "failed" }), stop: () => {} };
  }
  return { result, stop: () => recognition.stop() };
}
