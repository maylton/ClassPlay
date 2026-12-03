"use client";

import "@/app/play.css";
import "@/app/student.css";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { FxBrand } from "@/components/frost/FxBrand";
import { GameStage } from "@/components/games/GameStage";
import { SettingsPanel } from "@/components/settings/SettingsPanel";
import { homeworkModes } from "@/lib/derived-arcade";
import { GAME_MODE_CATALOG, isArcadeMode, playsOnNightStage } from "@/lib/game-catalog";
import { gameTone } from "@/lib/landing-games";
import { submitSecureAssignmentAttempt } from "@/lib/repositories/assignment-attempt-repository";
import { loadStudentAssignment, type StudentAssignmentDetail } from "@/lib/repositories/classroom-repository";
import type { GameType } from "@/lib/types";

export function AssignmentPlayerClient({ assignmentId }: { assignmentId: string }) {
  const [detail, setDetail] = useState<StudentAssignmentDetail | null>(null);
  const [mode, setMode] = useState<GameType | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [completion, setCompletion] = useState<{ game: GameType; score: number; correct: number; total: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedLate, setSavedLate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadStudentAssignment(assignmentId)
      .then((result) => { if (active) { setDetail(result); setMode(result.assignment.gameType); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Could not open this assignment."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [assignmentId]);

  const attemptsUsed = detail?.attempts.length ?? 0;
  const attemptsLeft = useMemo(() => {
    if (!detail?.assignment.attemptsLimit) return null;
    return Math.max(0, detail.assignment.attemptsLimit - attemptsUsed);
  }, [detail, attemptsUsed]);

  async function complete(game: GameType, score: number, correct: number, total: number) {
    if (!detail) return;
    const result = { game, score, correct, total };
    setCompletion(result); setSaving(true); setSaved(false); setError("");
    try {
      const attempt = await submitSecureAssignmentAttempt({ assignment: detail.assignment, member: detail.member, game, score, correct, total });
      setDetail({ ...detail, attempts: [attempt, ...detail.attempts] });
      setSaved(true);
      setSavedLate(attempt.submittedLate);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your result could not be saved.");
    } finally { setSaving(false); }
  }

  function replay() {
    setCompletion(null); setSaved(false); setRunKey((value) => value + 1);
  }

  if (loading) return <main className="frost-page fx-student student-class-screen"><FrostBackdrop /><div className="student-class-empty fx-student-loading">Opening assignment…</div></main>;
  if (!detail) return <main className="frost-page fx-student student-class-screen"><FrostBackdrop /><section className="student-class-join-card"><span className="student-class-join-icon"><AppIcon name="exclamation-triangle" /></span><h1>Assignment unavailable</h1><p>{error}</p><Link className="button button-primary" href="/student">My classes</Link></section></main>;

  const availableModes = detail.assignment.gameType ? [detail.assignment.gameType] : homeworkModes(detail.activity);
  const limitReached = detail.assignment.attemptsLimit != null && attemptsUsed >= detail.assignment.attemptsLimit && !completion;

  if (!mode) {
    const classHref = `/student/classes/${detail.assignment.classroomId}`;
    return (
      <main className="hub frost-page">
        <FrostBackdrop />
        <nav className="fx-nav hub-nav" aria-label="Homework">
          <FxBrand href={classHref} label="Back to class" />
          <div className="hub-nav-actions"><SettingsPanel compact /><Link className="fx-btn fx-btn-dark fx-btn-sm" href={classHref}><AppIcon name="arrow-left" /> Class</Link></div>
        </nav>
        <section className="hub-hero glass">
          <div className="hub-hero-copy">
            <p className="fx-kicker">Homework</p>
            <h1>{detail.assignment.title}</h1>
            {(detail.assignment.instructions || detail.activity.description) && <p className="hub-hero-text">{detail.assignment.instructions || detail.activity.description}</p>}
            <div className="hub-meta"><span className="fx-chip">{detail.activity.topic}</span><span className="fx-chip">{attemptsLeft == null ? "Unlimited attempts" : `${attemptsLeft} attempts left`}</span></div>
          </div>
        </section>
        <section className="hub-group" aria-labelledby="homework-modes">
          <h2 id="homework-modes">How do you want to complete it?</h2>
          {limitReached ? (
            <div className="hub-action assignment-limit-card"><span className="fx-tile fx-tone-coral"><AppIcon name="lock-fill" /></span><span><strong>Attempts complete</strong><small>Your teacher limited this assignment to {detail.assignment.attemptsLimit} attempts.</small></span></div>
          ) : (
            <div className="hub-grid">
              {availableModes.map((game) => {
                const info = GAME_MODE_CATALOG[game];
                return (
                  <button key={game} className={`hub-mode glass fx-tone-${gameTone(game)}`} onClick={() => setMode(game)}>
                    <span className="fx-tile"><AppIcon name={info.icon} /></span>
                    <span className="hub-mode-copy"><strong>{info.name}</strong><small>{info.pickerDescription}</small></span>
                    <AppIcon name="play-fill" className="hub-mode-go" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className={`play-screen frost-page frost-play ${isArcadeMode(mode) ? "arcade-play-screen" : ""} ${playsOnNightStage(mode) ? "frost-night" : ""} assignment-play-screen`}>
      <FrostBackdrop />
      <header className="play-header"><button className="play-brand" onClick={() => { if (!detail.assignment.gameType) setMode(null); }}><b>C</b><span>ClassPlay</span></button><div className="play-title"><small>Homework · {GAME_MODE_CATALOG[mode].name}</small><strong>{detail.assignment.title}</strong></div><div className="play-header-actions"><span className="assignment-attempt-chip"><AppIcon name="arrow-repeat" /> {attemptsLeft == null ? `${attemptsUsed} attempts` : `${attemptsLeft} left`}</span><SettingsPanel compact /><Link className="button button-soft button-small" href={`/student/classes/${detail.assignment.classroomId}`}>Class</Link></div></header>
      <section className="play-canvas"><GameStage mode={mode} activity={detail.activity} runKey={runKey} onComplete={(score, correct, total) => void complete(mode, score, correct, total)} /></section>
      {completion && <section className="assignment-complete-overlay"><div className="assignment-complete-card"><span className="assignment-complete-icon"><AppIcon name={saved ? "check2-circle" : "cloud-arrow-up"} /></span><p className="fx-kicker">Assignment complete</p><h2>{completion.score.toLocaleString()} points</h2><p>{completion.correct}/{completion.total} correct{completion.total ? ` · ${Math.round((completion.correct / completion.total) * 100)}% accuracy` : ""}</p>{saving && <div className="assignment-save-state">Saving your result…</div>}{saved && <div className="assignment-save-state success"><AppIcon name="cloud-check" /> {savedLate ? "Result saved — submitted after the due date." : "Result saved to your class."}</div>}{error && <div className="student-error">{error}</div>}<div className="assignment-complete-actions">{(attemptsLeft == null || attemptsLeft > 0) && <button className="fx-btn fx-btn-primary fx-btn-sm" onClick={replay}>Play again</button>}<Link className="fx-btn fx-btn-glass fx-btn-sm" href={`/student/classes/${detail.assignment.classroomId}`}>Back to class</Link>{!detail.assignment.gameType && (attemptsLeft == null || attemptsLeft > 0) && <button className="fx-btn fx-btn-glass fx-btn-sm" onClick={() => { setCompletion(null); setMode(null); }}>Other game</button>}</div></div></section>}
    </main>
  );
}
