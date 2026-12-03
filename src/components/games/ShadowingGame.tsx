"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AppIcon } from "@/components/AppIcon";
import { ActivityImage } from "@/components/media/ActivityImage";
import { useClassroomSettings } from "@/hooks/useClassroomSettings";
import { playArcadeTone } from "@/lib/arcade-audio";
import {
  DICTATION_MIN_ITEMS,
  SHADOWING_PASS,
  SHADOWING_TRIES,
  buildDictationRounds,
  checkDictation,
  dictationPoints,
  type DictationResult,
} from "@/lib/dictation-engine";
import { languageLabel, speechLocale } from "@/lib/languages";
import { isSpeechRecognitionSupported, listenOnce, type ListenSession } from "@/lib/speech-recognition";
import { cancelEnglishSpeech, speakEnglish } from "@/lib/tts";
import type { GameProps } from "./GameTypes";
import { CompletionCard } from "./CompletionCard";
import { WordCheck, WordCheckLegend } from "./WordCheck";

const subscribeNever = () => () => {};

const PROBLEMS = {
  denied: "Allow the microphone for this site, then tap the microphone again.",
  "no-speech": "I didn't hear anything. Tap the microphone and say the sentence.",
  failed: "The microphone stopped. Tap it and try again.",
  unsupported: "",
} as const;

export function ShadowingGame({ activity, onComplete }: GameProps) {
  const { settings } = useClassroomSettings();
  const language = activity.targetLanguage;
  // The server render has no browser speech APIs; assume support until the browser says otherwise.
  const supported = useSyncExternalStore(subscribeNever, isSpeechRecognitionSupported, () => true);
  const [recognitionFailed, setRecognitionFailed] = useState(false);
  const canRecognise = supported && !recognitionFailed;
  const [rounds, setRounds] = useState(() => buildDictationRounds(activity.items));
  const [roundIndex, setRoundIndex] = useState(0);
  const [heardOnce, setHeardOnce] = useState(false);
  const [recording, setRecording] = useState(false);
  const [heard, setHeard] = useState("");
  const [tries, setTries] = useState(0);
  const [attempt, setAttempt] = useState<DictationResult | null>(null);
  const [best, setBest] = useState<DictationResult | null>(null);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const session = useRef<ListenSession | null>(null);
  const round = rounds[roundIndex];

  useEffect(() => () => { session.current?.stop(); cancelEnglishSpeech(); }, []);

  function listen() {
    if (!round || recording) return;
    speakEnglish(round.text, language, .85);
    setHeardOnce(true);
  }

  function settle(result: DictationResult, triesUsed: number) {
    const passed = result.accuracy >= SHADOWING_PASS;
    if (!passed && triesUsed < SHADOWING_TRIES) return;
    setDone(true);
    setScore((current) => current + dictationPoints(result, triesUsed - 1));
    if (passed) setCorrectCount((current) => current + 1);
    playArcadeTone(settings.soundEnabled, passed ? "correct" : "wrong");
  }

  async function speak() {
    if (!round || recording || done) return;
    cancelEnglishSpeech();
    setProblem("");
    setHeard("");
    setRecording(true);
    session.current = listenOnce(speechLocale(language), setHeard);
    const outcome = await session.current.result;
    session.current = null;
    setRecording(false);
    if (!outcome.ok) {
      if (outcome.reason === "unsupported") setRecognitionFailed(true);
      else setProblem(PROBLEMS[outcome.reason]);
      return;
    }
    const result = checkDictation(outcome.transcript, round.text, activity.strictAccents);
    const nextBest = !best || result.accuracy > best.accuracy ? result : best;
    const triesUsed = tries + 1;
    setTries(triesUsed);
    setAttempt(result);
    setBest(nextBest);
    settle(nextBest, triesUsed);
  }

  /** Without speech recognition the student says the line aloud and rates it. */
  function selfRate(nailedIt: boolean) {
    if (done) return;
    setDone(true);
    if (nailedIt) {
      setScore((current) => current + 120);
      setCorrectCount((current) => current + 1);
    }
    playArcadeTone(settings.soundEnabled, nailedIt ? "correct" : "wrong");
  }

  function next() {
    if (roundIndex >= rounds.length - 1) {
      setFinished(true);
      onComplete(score, correctCount, rounds.length);
      return;
    }
    setRoundIndex((current) => current + 1);
    setHeardOnce(false);
    setHeard("");
    setTries(0);
    setAttempt(null);
    setBest(null);
    setProblem("");
    setDone(false);
  }

  function replay() {
    setRounds(buildDictationRounds(activity.items));
    setRoundIndex(0);
    setHeardOnce(false);
    setHeard("");
    setTries(0);
    setAttempt(null);
    setBest(null);
    setProblem("");
    setDone(false);
    setScore(0);
    setCorrectCount(0);
    setFinished(false);
  }

  if (rounds.length < DICTATION_MIN_ITEMS) {
    return <div className="empty-game"><span><AppIcon name="mic" /></span><h2>Shadowing needs more sentences.</h2><p>Add at least {DICTATION_MIN_ITEMS} items with a word, phrase or, better, a full example sentence.</p></div>;
  }
  if (finished) return <CompletionCard score={score} correct={correctCount} total={rounds.length} onReplay={replay} />;

  const passed = Boolean(best && best.accuracy >= SHADOWING_PASS);
  const shown = attempt ?? best;

  return (
    <div className={`game-stage shadowing-stage ${settings.reducedMotion ? "reduced-motion" : ""}`}>
      <div className="game-progress-label"><span>Line {roundIndex + 1} of {rounds.length}</span><span>{score} pts · {correctCount} correct</span></div>
      <div className="game-progress"><span style={{ width: `${((roundIndex + (done ? 1 : 0)) / rounds.length) * 100}%` }} /></div>

      <section className="shadowing-card">
        <div className="shadowing-sentence">
          {round.imageUrl && <ActivityImage refValue={round.imageUrl} alt="" className="dictation-image" />}
          <button type="button" className="shadowing-listen" onClick={listen} disabled={recording} aria-label="Listen to the sentence"><AppIcon name="volume-up-fill" /></button>
          <p className={heardOnce ? "" : "concealed"}>{heardOnce ? round.text : `Listen to the ${languageLabel(language)} sentence first`}</p>
        </div>

        {canRecognise ? (
          <div className="shadowing-mic-row">
            <button type="button" className={`shadowing-mic ${recording ? "recording" : ""}`} onClick={() => (recording ? session.current?.stop() : void speak())} disabled={!heardOnce || done} aria-label={recording ? "Stop" : "Say the sentence"}>
              <AppIcon name={recording ? "stop-fill" : "mic-fill"} />
            </button>
            <div aria-live="polite">
              <strong>{recording ? "Listening…" : done ? (passed ? "Well said!" : "Keep practising this one") : heardOnce ? "Now say it" : "Listen, then repeat"}</strong>
              <span>{recording ? heard || "Say the whole sentence" : `Try ${Math.min(tries + 1, SHADOWING_TRIES)} of ${SHADOWING_TRIES}${best ? ` · best ${Math.round(best.accuracy * 100)}%` : ""}`}</span>
            </div>
          </div>
        ) : (
          <div className="shadowing-self">
            <p>This browser can’t listen to you. Say the sentence out loud, then tap how it went.</p>
            <div>
              <button type="button" className="button button-soft" onClick={() => selfRate(false)} disabled={!heardOnce || done}><AppIcon name="arrow-counterclockwise" /> Not yet</button>
              <button type="button" className="button button-primary" onClick={() => selfRate(true)} disabled={!heardOnce || done}><AppIcon name="check2" /> I said it</button>
            </div>
          </div>
        )}

        {problem && <p className="shadowing-problem" role="alert">{problem}</p>}

        {shown && (
          <div className={`dictation-result ${shown.accuracy >= SHADOWING_PASS ? "passed" : "missed"}`}>
            <WordCheck words={shown.words} />
            <div className="dictation-result-footer">
              <strong>{shown.perfect ? "Perfect!" : `${Math.round(shown.accuracy * 100)}% of the words`}</strong>
              {!done && <span>Say it again to improve</span>}
            </div>
          </div>
        )}

        {done && <button type="button" className="button button-primary shadowing-next" onClick={next} autoFocus>{roundIndex >= rounds.length - 1 ? "See results" : "Next line"} <AppIcon name="arrow-right" /></button>}
      </section>
      {canRecognise && <WordCheckLegend wrongLabel="heard" />}
    </div>
  );
}
