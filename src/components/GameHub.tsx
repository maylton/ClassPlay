"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { addGameResult } from "@/lib/storage";
import {
  loadActivity,
  loadPracticeActivity,
  publishActivityForPractice,
  saveActivity,
  unpublishActivityFromPractice,
} from "@/lib/repositories/activity-repository";
import { compatibleVariants, enableCompatibleMode } from "@/lib/activity-intelligence";
import { getDerivedArcadeReadiness } from "@/lib/derived-arcade";
import { GAME_MODE_CATALOG, isArcadeMode, playsOnNightStage } from "@/lib/game-catalog";
import { gameTone } from "@/lib/landing-games";
import { CONVERSATION_WHEEL_MIN_ITEMS, conversationCardSources } from "@/lib/live/conversation-wheel";
import type { ActivitySet, GameType } from "@/lib/types";
import "@/app/play.css";
import { AppIcon } from "./AppIcon";
import { FrostBackdrop } from "./frost/FrostBackdrop";
import { FxBrand } from "./frost/FxBrand";
import { GAME_COMPONENTS } from "./games/game-registry";
import { LeaderboardModerationPanel } from "./leaderboard/LeaderboardModerationPanel";
import { PracticeLeaderboard } from "./leaderboard/PracticeLeaderboard";
import { SettingsPanel } from "./settings/SettingsPanel";

type PracticeCompletion = { game: GameType; score: number; correct: number; total: number };

export function GameHub({ activityId, practice = false }: { activityId: string; practice?: boolean }) {
  const [activity, setActivity] = useState<ActivitySet | null>(null);
  const [mode, setMode] = useState<GameType | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [addingMode, setAddingMode] = useState<GameType | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [practiceCompletion, setPracticeCompletion] = useState<PracticeCompletion | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [moderating, setModerating] = useState(false);

  useEffect(() => {
    let active = true;
    const loader = practice ? loadPracticeActivity : loadActivity;
    void loader(activityId).then((loaded) => {
      if (!active) return;
      if (!loaded) setMissing(true);
      else setActivity(loaded);
    }).catch((cause) => active && setError(cause instanceof Error ? cause.message : "Could not load activity."));
    return () => { active = false; };
  }, [activityId, practice]);

  useEffect(() => {
    if (mode) window.scrollTo({ top: 0, behavior: "auto" });
  }, [mode]);

  const variants = useMemo(() => !practice && activity ? compatibleVariants(activity) : [], [activity, practice]);
  const derivedArcade = useMemo(() => activity ? getDerivedArcadeReadiness(activity) : { quiz: 0, gap: 0, sentenceBuilder: 0, modes: [] as GameType[] }, [activity]);
  const liveQuestionPools = practice ? { quiz: 0, gap: 0 } : derivedArcade;
  const liveReady = liveQuestionPools.quiz >= 2 || liveQuestionPools.gap >= 2;
  const wildcardReady = liveQuestionPools.quiz >= 12 || liveQuestionPools.gap >= 12;
  const wheelReady = !practice && Boolean(activity) && conversationCardSources(activity?.items ?? []).length >= CONVERSATION_WHEEL_MIN_ITEMS;

  if (error && !activity) {
    return <main className="not-found"><span><AppIcon name="exclamation-triangle" /></span><h1>Could not open activity</h1><p>{error}</p><Link className="button button-primary" href={practice ? "/" : "/dashboard"}>{practice ? "ClassPlay home" : "Back to library"}</Link></main>;
  }
  if (missing) {
    return <main className="not-found"><span><AppIcon name="search" /></span><h1>{practice ? "Practice link unavailable" : "Activity not found"}</h1><p>{practice ? "This practice link may have been turned off by your teacher." : "This activity may have been deleted or belongs to another workspace."}</p><Link className="button button-primary" href={practice ? "/" : "/dashboard"}>{practice ? "ClassPlay home" : "Back to library"}</Link></main>;
  }
  if (!activity) return <main className="loading-screen">Loading ClassPlay…</main>;

  function complete(game: GameType, score: number, correct: number, total: number) {
    if (practice) {
      setPracticeCompletion({ game, score, correct, total });
      return;
    }
    addGameResult({ game, activityId: activity!.id, score, correct, total, completedAt: new Date().toISOString() });
  }

  function replayPractice() {
    setPracticeCompletion(null);
    setRunKey((current) => current + 1);
  }

  function leavePracticeGame() {
    setPracticeCompletion(null);
    setMode(null);
    setRunKey((current) => current + 1);
  }

  async function addVariant(game: GameType) {
    const next = enableCompatibleMode(activity!, game);
    if (!next) return;
    setAddingMode(game); setError("");
    try {
      const saved = await saveActivity(next);
      setActivity(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add this game mode.");
    } finally {
      setAddingMode(null);
    }
  }

  async function sharePracticeLink() {
    setSharing(true); setError(""); setShareMessage("");
    try {
      const saved = await publishActivityForPractice(activity!);
      setActivity(saved);
      const url = `${window.location.origin}/practice/${saved.id}`;
      try {
        await navigator.clipboard.writeText(url);
        setShareMessage("Practice link copied to clipboard.");
      } catch {
        setShareMessage(url);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the practice link.");
    } finally {
      setSharing(false);
    }
  }

  async function stopSharingPractice() {
    setSharing(true); setError(""); setShareMessage("");
    try {
      const saved = await unpublishActivityFromPractice(activity!);
      setActivity(saved);
      setShareMessage("Practice link turned off.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not turn off the practice link.");
    } finally {
      setSharing(false);
    }
  }

  if (mode) {
    const GameComponent = GAME_COMPONENTS[mode];
    const common = { activity, onComplete: (score: number, correct: number, total: number) => complete(mode, score, correct, total) };
    const gameKey = `${mode}-${runKey}`;
    // Every mode plays on the frosted page. Modes whose world is set at night
    // (space, maze, boss arena, forge…) use its dark variant; the rest stay light.
    const arcade = isArcadeMode(mode);
    const night = playsOnNightStage(mode);
    return (
      <main className={`play-screen frost-page frost-play ${arcade ? "arcade-play-screen" : ""} ${night ? "frost-night" : ""} ${practice ? "student-practice-play" : ""}`}>
        <FrostBackdrop />
        <header className="play-header">
          {practice ? <Link className="play-brand" href="/"><b>C</b><span>ClassPlay</span></Link> : <button className="play-brand" onClick={() => setMode(null)}><b>C</b><span>ClassPlay</span></button>}
          <div className="play-title"><small>{practice ? "Student practice" : GAME_MODE_CATALOG[mode].name}</small><strong>{activity.title}</strong></div>
          <div className="play-header-actions"><SettingsPanel compact /><button className="button button-soft button-small" onClick={() => { setPracticeCompletion(null); setMode(null); }}><AppIcon name="arrow-left" /> Game modes</button></div>
        </header>
        <section className="play-canvas"><GameComponent key={gameKey} {...common} /></section>
        {practice && practiceCompletion && (
          <PracticeLeaderboard
            activityId={activity.id}
            game={practiceCompletion.game}
            score={practiceCompletion.score}
            correct={practiceCompletion.correct}
            total={practiceCompletion.total}
            onReplay={replayPractice}
            onOtherGames={leavePracticeGame}
          />
        )}
      </main>
    );
  }

  const enabledCoreGames = activity.enabledGames.filter((game) => !isArcadeMode(game));
  const enabledArcadeGames = activity.enabledGames.filter(isArcadeMode);
  const availableArcadeGames: GameType[] = [...enabledArcadeGames];
  for (const game of derivedArcade.modes) {
    if (!availableArcadeGames.includes(game)) availableArcadeGames.push(game);
  }
  const derivedModeCount = derivedArcade.modes.filter((game) => !activity.enabledGames.includes(game)).length;
  const teacherModeCount = activity.enabledGames.length + derivedModeCount + (liveReady ? 1 : 0) + (wildcardReady ? 1 : 0) + (wheelReady ? 1 : 0);
  const practiceModeCount = activity.enabledGames.length + derivedModeCount;
  const shared = activity.visibility === "unlisted";

  function play(game: GameType) {
    setPracticeCompletion(null);
    setMode(game);
  }

  function modeCard(game: GameType) {
    const info = GAME_MODE_CATALOG[game];
    return (
      <button key={game} className={`hub-mode glass fx-tone-${gameTone(game)}`} onClick={() => play(game)}>
        <span className="fx-tile"><AppIcon name={info.icon} /></span>
        <span className="hub-mode-copy"><strong>{info.name}</strong><small>{info.pickerDescription}</small></span>
        <AppIcon name="play-fill" className="hub-mode-go" />
      </button>
    );
  }

  function liveCard(href: string, id: "dynamite" | "wildcard-grid" | "conversation-wheel", name: string, icon: string, blurb: string) {
    return (
      <Link key={id} href={href} className={`hub-mode glass fx-tone-${gameTone(id)}`}>
        <span className="fx-tile"><AppIcon name={icon} /></span>
        <span className="hub-mode-copy"><strong>{name}</strong><small>{blurb}</small></span>
        <AppIcon name="broadcast" className="hub-mode-go" />
      </Link>
    );
  }

  const modeSections = (
    <>
      {enabledCoreGames.length > 0 && (
        <section className="hub-group" aria-labelledby="hub-classic">
          <h2 id="hub-classic">Classics</h2>
          <div className="hub-grid">{enabledCoreGames.map(modeCard)}</div>
        </section>
      )}
      {availableArcadeGames.length > 0 && (
        <section className="hub-group" aria-labelledby="hub-arcade">
          <h2 id="hub-arcade">Arcade</h2>
          <div className="hub-grid">{availableArcadeGames.map(modeCard)}</div>
        </section>
      )}
    </>
  );

  if (practice) {
    return (
      <main className="hub frost-page">
        <FrostBackdrop />
        <nav className="fx-nav hub-nav" aria-label="Practice">
          <FxBrand />
          <div className="hub-nav-actions"><span className="fx-chip"><AppIcon name="link-45deg" /> Practice link</span><SettingsPanel compact /></div>
        </nav>
        <section className="hub-hero glass">
          <div className="hub-hero-copy">
            <p className="fx-kicker">Choose your challenge</p>
            <h1>{activity.title}</h1>
            <div className="hub-meta"><span className="fx-chip">{activity.level}</span><span className="fx-chip">{activity.items.length} items</span><span className="fx-chip">{practiceModeCount} games</span></div>
          </div>
          <div className="hub-hero-note"><span className="fx-tile fx-tone-sun"><AppIcon name="trophy" /></span><div><strong>Play for the Top 10</strong><span>Finish a game, enter your name and see how your score compares.</span></div></div>
        </section>
        {modeSections}
      </main>
    );
  }

  return (
    <main className="hub frost-page">
      <FrostBackdrop />
      <nav className="fx-nav hub-nav" aria-label="Activity">
        <FxBrand href="/dashboard" label="ClassPlay dashboard" />
        <div className="hub-nav-actions">
          <SettingsPanel compact />
          <Link href={`/edit/${activity.id}`} className="fx-btn fx-btn-glass fx-btn-sm"><AppIcon name="pencil" /> Edit</Link>
          <Link href="/dashboard" className="fx-btn fx-btn-dark fx-btn-sm"><AppIcon name="arrow-left" /> Library</Link>
        </div>
      </nav>

      <section className="hub-hero glass">
        <div className="hub-hero-copy">
          <p className="fx-kicker">Ready to play</p>
          <h1>{activity.title}</h1>
          <div className="hub-meta"><span className="fx-chip">{activity.level}</span><span className="fx-chip">{activity.items.length} items</span><span className="fx-chip">{teacherModeCount} modes</span></div>
        </div>
        <div className="hub-actions">
          {liveReady ? (
            <Link href={`/host/new?activity=${encodeURIComponent(activity.id)}`} className="hub-action">
              <span className="fx-tile fx-tone-violet"><AppIcon name="broadcast" /></span>
              <span><strong>Start a live room</strong><small>Students join on their phones with a code.</small></span>
              <AppIcon name="arrow-right" />
            </Link>
          ) : (
            <Link href={`/edit/${activity.id}`} className="hub-action">
              <span className="fx-tile fx-tone-violet"><AppIcon name="wifi-off" /></span>
              <span><strong>Live needs more content</strong><small>Add two prompt + answer pairs or two Gap Fill sentences.</small></span>
              <AppIcon name="arrow-right" />
            </Link>
          )}
          <div className="hub-action">
            <span className="fx-tile fx-tone-mint"><AppIcon name="send" /></span>
            <span>
              <strong>{shared ? "Practice link is on" : "Student practice link"}</strong>
              <small>{shareMessage || (shared ? "Anyone with the link can practise and join the Top 10." : "An unlisted link for independent practice.")}</small>
            </span>
            <span className="hub-action-buttons">
              <button className="fx-btn fx-btn-dark fx-btn-sm" disabled={sharing} onClick={() => void sharePracticeLink()}>{sharing ? "Working…" : shared ? "Copy" : "Create"}</button>
              {shared && (
                <details className="fx-menu">
                  <summary className="fx-icon-btn" aria-label="Practice link options" title="More"><AppIcon name="three-dots" /></summary>
                  <div className="fx-menu-list">
                    <button type="button" disabled={sharing} onClick={() => setModerating(true)}><AppIcon name="shield-check" /> Moderate scores</button>
                    <button type="button" className="is-danger" disabled={sharing} onClick={() => void stopSharingPractice()}><AppIcon name="x-circle" /> Turn off link</button>
                  </div>
                </details>
              )}
            </span>
          </div>
        </div>
        {error && <div className="hub-error" role="alert"><AppIcon name="exclamation-triangle" /> {error}</div>}
      </section>

      {modeSections}

      {(liveReady || wheelReady) && (
        <section className="hub-group" aria-labelledby="hub-live">
          <h2 id="hub-live">Live only</h2>
          <div className="hub-grid">
            {liveReady && liveCard(`/host/new?activity=${encodeURIComponent(activity.id)}&mode=dynamite`, "dynamite", "Dynamite", "fire", "Pass it before it blows!")}
            {wildcardReady && liveCard(`/host/new?activity=${encodeURIComponent(activity.id)}&mode=wildcard-grid`, "wildcard-grid", "Wildcard Grid", "grid-3x3-gap-fill", "Pick a tile. Answer. Expect a twist.")}
            {wheelReady && liveCard(`/host/new?activity=${encodeURIComponent(activity.id)}&mode=conversation-wheel`, "conversation-wheel", "Conversation Wheel", "chat-dots", "Spin. Talk. Score the turn.")}
          </div>
        </section>
      )}

      {variants.length > 0 ? (
        <section className="hub-group hub-variants" aria-labelledby="hub-variants">
          <h2 id="hub-variants">Unlock more games</h2>
          <p>Your content already fits these modes. Add them without retyping anything.</p>
          <div className="hub-grid">
            {variants.map((variant) => {
              const info = GAME_MODE_CATALOG[variant.mode];
              return (
                <article className={`hub-variant glass fx-tone-${gameTone(variant.mode)}`} key={variant.mode}>
                  <span className="fx-tile"><AppIcon name={info.icon} /></span>
                  <span className="hub-mode-copy"><strong>{info.name}</strong><small>{variant.reason}</small></span>
                  <button className="fx-btn fx-btn-glass fx-btn-sm" disabled={addingMode === variant.mode} onClick={() => void addVariant(variant.mode)}>{addingMode === variant.mode ? "Adding…" : <><AppIcon name="plus-lg" /> Add</>}</button>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <p className="hub-variants-empty">Want more ways to play? <Link href={`/edit/${activity.id}`}>Add richer content</Link> and ClassPlay will detect new compatible modes.</p>
      )}
      {moderating && <LeaderboardModerationPanel activityId={activity.id} onClose={() => setModerating(false)} />}
    </main>
  );
}
