import type { DictationWord } from "@/lib/dictation-engine";

const TITLES: Record<DictationWord["status"], (word: DictationWord) => string | undefined> = {
  correct: () => undefined,
  wrong: (word) => `You wrote “${word.typed}”`,
  missing: () => "Missing",
  extra: () => "Not in the sentence",
};

/** A sentence checked word by word (Dictation, Shadowing): right, wrong with what was written, missing or extra. */
export function WordCheck({ words }: { words: DictationWord[] }) {
  return (
    <div className="word-check">
      {words.map((word, index) => (
        <span key={index} className={`word-check-word ${word.status}`} title={TITLES[word.status](word)}>
          {word.status === "wrong" && <s>{word.typed}</s>}{word.text}
        </span>
      ))}
    </div>
  );
}

export function WordCheckLegend({ wrongLabel = "typed" }: { wrongLabel?: string }) {
  return (
    <p className="word-check-legend">
      <span className="word-check-word correct">right</span>
      <span className="word-check-word wrong"><s>{wrongLabel}</s>expected</span>
      <span className="word-check-word missing">missing</span>
      <span className="word-check-word extra">extra</span>
    </p>
  );
}
