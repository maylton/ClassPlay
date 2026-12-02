const WORDS = ["hello", "olá", "hola", "bonjour", "ciao", "hallo", "привет", "こんにちは"];

/** Fixed layer of greetings that every frosted-glass panel blurs. */
export function FrostBackdrop() {
  return (
    <div className="frost-backdrop" aria-hidden="true">
      {WORDS.map((word) => <span key={word}>{word}</span>)}
    </div>
  );
}
