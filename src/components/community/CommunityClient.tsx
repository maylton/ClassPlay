"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import "@/app/community.css";
import { AppIcon } from "@/components/AppIcon";
import { FrostBackdrop } from "@/components/frost/FrostBackdrop";
import { PublicNav } from "@/components/frost/PublicNav";
import { WordCover } from "@/components/frost/WordCover";
import { useResolvedImageUrl } from "@/hooks/useResolvedImageUrl";
import { GAME_MODE_CATALOG, GAME_MODE_ORDER } from "@/lib/game-catalog";
import { toneFor } from "@/lib/card-cover";
import { languageLabel } from "@/lib/languages";
import { copyCommunityActivityToLibrary } from "@/lib/repositories/community-library-repository";
import {
  emptyCommunityTeacherState,
  listCommunityActivities,
  loadCommunityTeacherState,
  publishActivityToCommunity,
  removeActivityFromCommunity,
  type CommunityActivity,
  type CommunityTeacherState,
} from "@/lib/repositories/community-repository";
import type { GameType } from "@/lib/types";

export function CommunityClient() {
  const [activities, setActivities] = useState<CommunityActivity[]>([]);
  const [teacherState, setTeacherState] = useState<CommunityTeacherState>(() => emptyCommunityTeacherState());
  const [search, setSearch] = useState("");
  const [grade, setGrade] = useState("");
  const [level, setLevel] = useState("");
  const [mode, setMode] = useState<GameType | "">("");
  const [manageOpen, setManageOpen] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    const catalog = await listCommunityActivities();
    setActivities(catalog);
    try {
      setTeacherState(await loadCommunityTeacherState());
    } catch {
      // Teacher tools are optional to the public catalog. A transient auth/tool
      // failure must never make public activities disappear for visitors.
      setTeacherState(emptyCommunityTeacherState());
    }
  }

  useEffect(() => {
    let active = true;

    void listCommunityActivities()
      .then((catalog) => { if (active) setActivities(catalog); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load Community."); })
      .finally(() => { if (active) setLoading(false); });

    void loadCommunityTeacherState()
      .then((teacher) => { if (active) setTeacherState(teacher); })
      .catch(() => { if (active) setTeacherState(emptyCommunityTeacherState()); });

    return () => { active = false; };
  }, []);

  const grades = useMemo(() => Array.from(new Set(activities.map((activity) => activity.grade))).sort(), [activities]);
  const levels = useMemo(() => Array.from(new Set(activities.map((activity) => activity.level))).sort(), [activities]);
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return activities.filter((activity) => {
      if (query && !`${activity.title} ${activity.description} ${activity.topic} ${activity.authorName}`.toLowerCase().includes(query)) return false;
      if (grade && activity.grade !== grade) return false;
      if (level && activity.level !== level) return false;
      if (mode && !activity.gameModes.includes(mode)) return false;
      return true;
    });
  }, [activities, grade, level, mode, search]);

  async function publish(activityId: string) {
    const activity = teacherState.library.find((item) => item.id === activityId);
    if (!activity) return;
    setWorkingId(activityId); setError(""); setNotice("");
    try {
      await publishActivityToCommunity(activity);
      await refresh();
      setNotice(`${activity.title} is now discoverable in Community.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish this activity.");
    } finally { setWorkingId(null); }
  }

  async function remove(activityId: string) {
    setWorkingId(activityId); setError(""); setNotice("");
    try {
      await removeActivityFromCommunity(activityId);
      await refresh();
      setNotice("Activity removed from Community. Its direct practice link still works.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove this activity from Community.");
    } finally { setWorkingId(null); }
  }

  async function copyToLibrary(activity: CommunityActivity) {
    setCopyingId(activity.activityId); setError(""); setNotice("");
    try {
      const copy = await copyCommunityActivityToLibrary(activity.activityId);
      await refresh();
      setNotice(`${copy.title} was added to your Library. Your copy can be edited without changing the Community original.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add this activity to your Library.");
    } finally { setCopyingId(null); }
  }

  const filtering = Boolean(search || grade || level || mode);

  return (
    <main className="cm frost-page">
      <FrostBackdrop />
      <PublicNav current="/community" />

      <section className="cm-hero glass">
        <div className="cm-hero-copy">
          <p className="fx-kicker">ClassPlay Community</p>
          <h1>Find something. <span>Start playing.</span></h1>
          <p>Free language activities shared by teachers. Pick one and play instantly — no account needed.</p>
        </div>
        <div className="cm-finder">
          <label className="cm-search">
            <AppIcon name="search" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search topic, activity or teacher…" aria-label="Search activities" />
          </label>
          <div className="cm-filters">
            <select value={level} onChange={(event) => setLevel(event.target.value)} aria-label="Level"><option value="">All levels</option>{levels.map((item) => <option value={item} key={item}>{item}</option>)}</select>
            <select value={grade} onChange={(event) => setGrade(event.target.value)} aria-label="Grade"><option value="">All grades</option>{grades.map((item) => <option value={item} key={item}>{item}</option>)}</select>
            <select value={mode} onChange={(event) => setMode(event.target.value as GameType | "")} aria-label="Game mode"><option value="">Any game mode</option>{GAME_MODE_ORDER.map((game) => <option value={game} key={game}>{GAME_MODE_CATALOG[game].name}</option>)}</select>
            {filtering && <button className="cm-clear" onClick={() => { setSearch(""); setGrade(""); setLevel(""); setMode(""); }}>Clear</button>}
          </div>
        </div>
      </section>

      {teacherState.teacher && (
        <section className="cm-teacher glass">
          <span className="cm-teacher-icon"><AppIcon name="globe2" /></span>
          <div>
            <strong>Share your activities</strong>
            <p>Publishing makes an activity discoverable here, with the same practice link and leaderboard.</p>
          </div>
          <button className="fx-btn fx-btn-glass fx-btn-sm" onClick={() => setManageOpen((value) => !value)} aria-expanded={manageOpen}>
            {manageOpen ? "Close" : "Manage"} <AppIcon name={manageOpen ? "chevron-up" : "chevron-down"} />
          </button>
        </section>
      )}

      {manageOpen && teacherState.teacher && (
        <section className="cm-publish glass" aria-label="Publish from your library">
          {teacherState.library.map((activity) => {
            const published = teacherState.publishedIds.has(activity.id);
            const working = workingId === activity.id;
            return (
              <article key={activity.id}>
                <div><strong>{activity.title}</strong><span>{activity.items.length} items · {activity.enabledGames.length} games</span></div>
                {published
                  ? <button className="fx-btn fx-btn-glass fx-btn-sm" disabled={working} onClick={() => void remove(activity.id)}>{working ? "Working…" : "Unpublish"}</button>
                  : <button className="fx-btn fx-btn-primary fx-btn-sm" disabled={working} onClick={() => void publish(activity.id)}>{working ? "Publishing…" : "Publish"}</button>}
              </article>
            );
          })}
          {!teacherState.library.length && <p className="cm-publish-empty">Create an activity in your Library first.</p>}
        </section>
      )}

      {notice && <div className="cm-notice" role="status"><AppIcon name="check2-circle" /> {notice}</div>}
      {error && <div className="cm-error" role="alert"><AppIcon name="exclamation-triangle" /> {error}</div>}

      <section className="cm-catalog" aria-labelledby="catalog-title">
        <div className="cm-toolbar">
          <h2 id="catalog-title">{loading ? "Loading activities…" : `${filtered.length} ${filtered.length === 1 ? "activity" : "activities"} ready to play`}</h2>
          {!loading && filtering && <span className="fx-chip">{activities.length} shared in total</span>}
        </div>
        {!loading && filtered.length > 0 && (
          <div className="cm-grid">
            {filtered.map((activity) => (
              <CommunityCard
                key={activity.activityId}
                activity={activity}
                canCopy={teacherState.teacher && !teacherState.publishedIds.has(activity.activityId)}
                copying={copyingId === activity.activityId}
                onCopy={() => void copyToLibrary(activity)}
              />
            ))}
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="cm-empty glass">
            <span className="fx-tile"><AppIcon name="search" /></span>
            <h3>{activities.length ? "No activities match those filters." : "Nothing shared yet."}</h3>
            <p>{activities.length ? "Try a different level, grade or game." : "Activities published by teachers will show up here."}</p>
          </div>
        )}
      </section>
    </main>
  );
}

function CommunityCard({ activity, canCopy, copying, onCopy }: { activity: CommunityActivity; canCopy: boolean; copying: boolean; onCopy: () => void }) {
  const coverUrl = useResolvedImageUrl(activity.coverImageUrl);
  const games = activity.gameModes.length;
  const href = `/practice/${activity.activityId}`;
  return (
    <article className={`cm-card glass fx-tone-${toneFor(activity.activityId)}`}>
      <Link className={`cm-cover ${coverUrl ? "has-image" : ""}`} href={href} tabIndex={-1} aria-hidden="true" style={coverUrl ? { backgroundImage: `url("${coverUrl}")` } : undefined}>
        <span className="cm-badges">
          <span>{activity.level}</span>
          {activity.aiGenerated && <span title="AI-generated content"><AppIcon name="stars" /> AI</span>}
        </span>
        {!coverUrl && <WordCover words={activity.sampleWords} fallback={activity.topic} />}
      </Link>
      <div className="cm-card-body">
        <h3>{activity.title}</h3>
        <p className="cm-meta">by {activity.authorName} · {languageLabel(activity.targetLanguage)}{games > 0 && <> · {games} {games === 1 ? "game" : "games"}</>}</p>
      </div>
      <div className="cm-card-actions">
        <Link className="fx-btn fx-btn-dark fx-btn-sm" href={href}><AppIcon name="play-fill" /> Play free</Link>
        {canCopy && (
          <button className="fx-icon-btn" disabled={copying} onClick={onCopy} aria-label={`Add ${activity.title} to my library`} title="Add to my library">
            <AppIcon name={copying ? "hourglass-split" : "bookmark-plus"} />
          </button>
        )}
      </div>
    </article>
  );
}
