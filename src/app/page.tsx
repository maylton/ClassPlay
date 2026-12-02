import Link from "next/link";
import "@fontsource-variable/archivo/wdth.css";
import "./landing.css";
import { AppIcon } from "@/components/AppIcon";
import { GameShelf } from "@/components/landing/GameShelf";
import { HeroDeck } from "@/components/landing/HeroDeck";
import { SHELF_GAMES } from "@/lib/landing-games";
import { LANGUAGES } from "@/lib/languages";

const BACKDROP_WORDS = ["hello", "olá", "hola", "bonjour", "ciao", "hallo", "привет", "こんにちは"];

const GREETINGS = ["Hello", "Hola", "Bonjour", "Hallo", "Ciao", "Olá", "Hoi", "Привет", "こんにちは", "你好", "안녕하세요", "مرحبا"];

const STEPS = [
  {
    no: "01",
    title: "Write the language once",
    body: `Words, sentences, gaps and pictures — in any of ${LANGUAGES.length} languages. The smart builder turns a word list into a ready activity set.`,
    note: "Vocabulary · Grammar · Images",
  },
  {
    no: "02",
    title: "Pick a game. Then another.",
    body: "The content stays put while the game changes. Start with Flashcards, finish with Boss Battle — no retyping.",
    note: `${SHELF_GAMES.length} games on the shelf`,
  },
  {
    no: "03",
    title: "Play it the way the room needs",
    body: "Put it on the projector, open a live room with a six-digit code, or assign it as homework to a class.",
    note: "Projector · Live · Homework",
  },
];

export default function Home() {
  const year = new Date().getFullYear();

  return (
    <main className="lp">
      <div className="lp-backdrop" aria-hidden="true">
        {BACKDROP_WORDS.map((word) => <span key={word}>{word}</span>)}
      </div>
      <a className="lp-skip" href="#games">Skip to games</a>

      <nav className="lp-nav" aria-label="Main">
        <Link className="lp-brand" href="/" aria-label="ClassPlay home">
          <span className="lp-brand-mark" aria-hidden="true">C</span>
          <span className="lp-brand-word">ClassPlay</span>
        </Link>
        <div className="lp-nav-links">
          <a href="#games">Games</a>
          <Link href="/community">Community</Link>
          <Link href="/class/join">Join a class</Link>
          <Link className="lp-btn lp-btn-ink lp-btn-sm" href="/dashboard">Teacher<span className="lp-nav-full"> dashboard</span></Link>
        </div>
      </nav>

      <header className="lp-hero">
        <div className="lp-hero-copy">
          <p className="lp-kicker">Language games for real classrooms</p>
          <h1>
            Write it once.
            <span className="lp-hero-line2">Play it <span className="lp-count">{SHELF_GAMES.length}</span> ways.</span>
          </h1>
          <p className="lp-lede">
            ClassPlay turns one set of vocabulary and sentences into flashcards, memory, quizzes, arcade games and live rooms — so you plan the language, not the slides.
          </p>
          <div className="lp-actions">
            <Link className="lp-btn lp-btn-blue" href="/dashboard">Start teaching <AppIcon name="arrow-right" /></Link>
            <Link className="lp-btn lp-btn-paper" href="/join"><AppIcon name="phone" /> I have a room code</Link>
          </div>
          <p className="lp-hero-note">Free community games · Students join with a code, no account needed</p>
        </div>
        <HeroDeck />
      </header>

      <div className="lp-ticker" aria-label={`Works in ${LANGUAGES.length} languages`}>
        <div className="lp-ticker-track" aria-hidden="true">
          {[0, 1].map((copy) => (
            <span className="lp-ticker-group" key={copy}>
              {GREETINGS.map((word, index) => <span key={`${copy}-${index}`}>{word}</span>)}
            </span>
          ))}
        </div>
      </div>

      <section className="lp-section" id="games" aria-labelledby="games-title">
        <div className="lp-section-head">
          <p className="lp-kicker">The game shelf</p>
          <h2 id="games-title">Every game, from the same activity.</h2>
          <p>Classics for calm practice, arcade modes for energy, live rooms for the whole class at once. Flip through all {SHELF_GAMES.length}.</p>
        </div>
        <GameShelf />
      </section>

      <section className="lp-section lp-steps" aria-labelledby="steps-title">
        <div className="lp-section-head">
          <p className="lp-kicker">How a lesson runs</p>
          <h2 id="steps-title">Three steps. No new slides.</h2>
        </div>
        <ol className="lp-sheet">
          {STEPS.map((step) => (
            <li key={step.no}>
              <span className="lp-sheet-no">{step.no}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <span className="lp-sheet-note">{step.note}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="lp-live" aria-labelledby="live-title">
        <div className="lp-live-copy">
          <p className="lp-kicker">Live rooms</p>
          <h2 id="live-title">Phones out. Code on the board.</h2>
          <p>Open a room and students join with six digits and a nickname — no sign-up. Answers arrive in real time, teams are optional and you decide when the next question drops.</p>
          <Link className="lp-btn lp-btn-yellow" href="/dashboard">Open a live room <AppIcon name="broadcast" /></Link>
        </div>
        <div className="lp-live-board" aria-hidden="true">
          <span className="lp-live-label">Join at classplay · room</span>
          <span className="lp-code">
            {"482913".split("").map((digit, index) => <span key={index}>{digit}</span>)}
          </span>
          <span className="lp-live-players">
            <span>Ana</span><span>Kenji</span><span>Lucas</span><span>Sofía</span><span>+21</span>
          </span>
        </div>
      </section>

      <footer className="lp-footer">
        <div className="lp-footer-main">
          <section className="lp-footer-intro">
            <Link className="lp-brand" href="/" aria-label="ClassPlay home">
              <span className="lp-brand-mark" aria-hidden="true">C</span>
              <span className="lp-brand-word">ClassPlay</span>
            </Link>
            <p>Playful language practice, built for teachers and made to keep students involved.</p>
            <a className="lp-footer-project" href="https://langspot.app" target="_blank" rel="noreferrer">A LangSpot project <AppIcon name="arrow-up-right" /></a>
          </section>

          <nav className="lp-footer-col" aria-label="Footer">
            <h2>Explore</h2>
            <a href="#games">All games</a>
            <Link href="/community">Community activities</Link>
            <Link href="/class/join">Join a class</Link>
            <Link href="/dashboard">Teacher dashboard</Link>
          </nav>

          <section className="lp-footer-col" aria-labelledby="footer-contact">
            <h2 id="footer-contact">Contact</h2>
            <p>Questions, ideas or classroom feedback? Talk to us.</p>
            <a href="mailto:maylton.fernandes@gmail.com"><AppIcon name="envelope" /> maylton.fernandes@gmail.com</a>
            <a href="https://www.instagram.com/teacher.maylton/" target="_blank" rel="noreferrer"><AppIcon name="instagram" /> @teacher.maylton</a>
          </section>
        </div>
        <div className="lp-footer-bottom">
          <span>© {year} ClassPlay</span>
          <span>Printed in many languages.</span>
        </div>
      </footer>
    </main>
  );
}
