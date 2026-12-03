"use client";

import { useRef, useState, type FormEvent } from "react";
import { AppIcon } from "@/components/AppIcon";
import { ActivityImage } from "@/components/media/ActivityImage";
import { useClassroomSettings } from "@/hooks/useClassroomSettings";
import { playArcadeTone } from "@/lib/arcade-audio";
import {
  DICTATION_MIN_ITEMS,
  DICTATION_PASS,
  DICTATION_REPLAYS,
  buildDictationRounds,
  checkDictation,
  dictationPoints,
  type DictationResult,
} from "@/lib/dictation-engine";
import { languageLabel } from "@/lib/languages";
import { speakEnglish } from "@/lib/tts";
import type { GameProps } from "./GameTypes";
import { CompletionCard } from "./CompletionCard";

export function DictationGame({ activity, onComplete }: GameProps) {
  const { settings } = useClassroomSettings();
  const language = activity.targetLanguage;
  const [rounds, setRounds] = useState(() => buildDictationRounds(activity.items));
  const [roundIndex, setRoundIndex] = useState(0);
  const [listens, setListens] = useState(0);
  const [input, setInput] = useState("");
  const [result, setResult] = useState<DictationResult | null>(null);
  const [points, setPoints] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const round = rounds[roundIndex];
  const replaysUsed = Math.max(0, listens - 1);
  // After checking, the sentence can be replayed freely to compare; it no longer costs points.
  const canListen = Boolean(result) || listens <= DICTATION_REPLAYS;

  function listen() {
    if (!round || !canListen) return;
    if (result) { speakEnglish(round.text, language, .8); return; }
    // The last listen is slower, so a hard sentence can still be caught.
    speakEnglish(round.text, language, listens === DICTATION_REPLAYS ? .7 : .9);
    setListens((current) => current + 1);
    inputRef.current?.focus();
  }

  function check(event?: FormEvent) {
    event?.preventDefault();
    if (!round || result || !input.trim()) return;
    const checked = checkDictation(input, round.text, activity.strictAccents);
    const gained = dictationPoints(checked, replaysUsed);
    const passed = checked.accuracy >= DICTATION_PASS;
    setResult(checked);
    setPoints(gained);
    setScore((current) => current + gained);
    if (passed) setCorrectCount((current) => current + 1);
    playArcadeTone(settings.soundEnabled, passed ? "correct" : "wrong");
  }

  function next() {
    if (roundIndex >= rounds.length - 1) {
      setFinished(true);
      onComplete(score, correctCount, rounds.length);
      return;
    }
    setRoundIndex((current) => current + 1);
    setListens(0);
    setInput("");
    setResult(null);
  }

  function replay() {
    setRounds(buildDictationRounds(activity.items));
    setRoundIndex(0);
    setListens(0);
    setInput("");
    setResult(null);
    setScore(0);
    setCorrectCount(0);
    setFinished(false);
  }

  if (rounds.length < DICTATION_MIN_ITEMS) {
    return <div className="empty-game"><span><AppIcon name="ear" /></span><h2>Dictation needs more sentences.</h2><p>Add at least {DICTATION_MIN_ITEMS} items with a word, phrase or, better, a full example sentence.</p></div>;
  }
  if (finished) return <CompletionCard score={score} correct={correctCount} total={rounds.length} onReplay={replay} />;

  const passed = result ? result.accuracy >= DICTATION_PASS : false;

  return (
    <div className={`game-stage dictation-stage ${settings.reducedMotion ? "reduced-motion" : ""}`}>
      <div className="game-progress-label"><span>Line {roundIndex + 1} of {rounds.length}</span><span>{score} pts · {correctCount} correct</span></div>
      <div className="game-progress"><span style={{ width: `${((roundIndex + (result ? 1 : 0)) / rounds.length) * 100}%` }} /></div>

      <section className="dictation-pad">
        <div className="dictation-listen">
          {round.imageUrl && <ActivityImage refValue={round.imageUrl} alt="" className="dictation-image" />}
          <button type="button" className="dictation-play" onClick={listen} disabled={!canListen} aria-label={result ? "Hear it again" : listens ? "Listen again" : "Listen"}>
            <AppIcon name={listens ? "arrow-repeat" : "volume-up-fill"} />
          </button>
          <div>
            <strong>{result ? "Hear it again" : listens ? (canListen ? "Listen again" : "No more listens") : `Listen to the ${languageLabel(language)} sentence`}</strong>
            <span>{result ? "Compare it with your answer" : DICTATION_REPLAYS + 1 - listens > 0 ? `${DICTATION_REPLAYS + 1 - listens} of ${DICTATION_REPLAYS + 1} listens left${listens === DICTATION_REPLAYS ? " · the last one is slower" : ""}` : "Write what you heard"}</span>
          </div>
        </div>

        <form onSubmit={check} className="dictation-form">
          <label htmlFor="dictation-input">Write exactly what you hear</label>
          <textarea
            id="dictation-input"
            ref={inputRef}
            value={input}
            rows={2}
            disabled={Boolean(result)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            placeholder={listens ? "Type the sentence…" : "Press listen first"}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) check(event); }}
          />
          {!result && <button type="submit" className="button button-primary" disabled={!input.trim()}><AppIcon name="check2" /> Check</button>}
        </form>

        {result && (
          <div className={`dictation-result ${passed ? "passed" : "missed"}`} aria-live="polite">
            <div className="dictation-words">
              {result.words.map((word, index) => (
                <span key={index} className={`dictation-word ${word.status}`} title={word.status === "wrong" ? `You wrote “${word.typed}”` : word.status === "missing" ? "Missing" : word.status === "extra" ? "Not in the sentence" : undefined}>
                  {word.status === "wrong" && <s>{word.typed}</s>}{word.text}
                </span>
              ))}
            </div>
            <div className="dictation-result-footer">
              <strong>{result.perfect ? "Perfect line!" : `${Math.round(result.accuracy * 100)}% of the words`}</strong>
              <span>+{points} pts</span>
              <button type="button" className="button button-primary" onClick={next} autoFocus>{roundIndex >= rounds.length - 1 ? "See results" : "Next line"} <AppIcon name="arrow-right" /></button>
            </div>
          </div>
        )}
      </section>
      <p className="dictation-legend"><span className="dictation-word correct">right</span><span className="dictation-word wrong"><s>typed</s>expected</span><span className="dictation-word missing">missing</span><span className="dictation-word extra">extra</span></p>
    </div>
  );
}
