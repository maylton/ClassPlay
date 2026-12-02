/**
 * Card cover that shows what is inside the activity: its first few words as
 * tiles. Falls back to the topic when the deck has no items yet.
 */
export function WordCover({ words, fallback }: { words: string[]; fallback: string }) {
  if (!words.length) return <span className="fx-cover-topic">{fallback}</span>;
  return (
    <span className="fx-cover-words">
      {words.map((word) => <span key={word}>{word}</span>)}
    </span>
  );
}
