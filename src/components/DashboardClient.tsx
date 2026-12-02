"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getGameResults, getProfile, saveProfile } from "@/lib/storage";
import {
  cloneActivity,
  getMigratableLocalActivities,
  listActivities,
  migrateLocalActivitiesToCloud,
  removeActivity,
} from "@/lib/repositories/activity-repository";
import { sampleWordsFrom, toneFor } from "@/lib/card-cover";
import { resolveActivityImageUrl } from "@/lib/media";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { ActivitySet, TeacherProfile } from "@/lib/types";
import { AppIcon } from "./AppIcon";
import { WordCover } from "./frost/WordCover";

export function DashboardClient() {
  const [activities, setActivities] = useState<ActivitySet[]>([]);
  const [profile, setProfile] = useState<TeacherProfile>({ name: "Teacher" });
  const [editingName, setEditingName] = useState(false);
  const [resultsCount, setResultsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cloud, setCloud] = useState(false);
  const [localImportCount, setLocalImportCount] = useState(0);
  const [importMessage, setImportMessage] = useState("");
  const [error, setError] = useState("");

  const refresh = async () => {
    try {
      setError("");
      setActivities(await listActivities());
      setResultsCount(getGameResults().length);
      setLocalImportCount(getMigratableLocalActivities().length);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load activities.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setCloud(true);
          const { data } = await supabase.from("profiles").select("display_name, school_name, avatar_url").eq("id", user.id).maybeSingle();
          setProfile({ name: data?.display_name || user.user_metadata?.display_name || "Teacher", school: data?.school_name ?? undefined, avatarUrl: data?.avatar_url ?? undefined, email: user.email, id: user.id });
        } else setProfile(getProfile());
      } else setProfile(getProfile());
      await refresh();
    })();
  }, []);

  const totalGames = useMemo(() => activities.reduce((sum, activity) => sum + activity.enabledGames.length, 0), [activities]);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  // Cloud images are stored as private `storage:` refs; CSS needs a signed URL.
  useEffect(() => {
    let active = true;
    void Promise.all(activities.map(async (activity) => {
      const ref = activity.items.find((item) => item.imageUrl)?.imageUrl;
      const url = ref ? await resolveActivityImageUrl(ref) : null;
      return [activity.id, url] as const;
    })).then((entries) => {
      if (active) setPreviews(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => Boolean(entry[1]))));
    });
    return () => { active = false; };
  }, [activities]);

  async function handleDuplicate(id: string) {
    try { await cloneActivity(id); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not duplicate activity."); }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this activity set? This cannot be undone.")) return;
    try { await removeActivity(id); await refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete activity."); }
  }

  async function updateName(name: string) {
    const next = { ...profile, name: name.trim() || "Teacher" };
    setProfile(next);
    if (cloud) {
      const supabase = getBrowserSupabaseClient();
      if (supabase && profile.id) await supabase.from("profiles").update({ display_name: next.name }).eq("id", profile.id);
    } else saveProfile(next);
    setEditingName(false);
  }

  async function importLocal() {
    setImportMessage("Importing…");
    try {
      const report = await migrateLocalActivitiesToCloud();
      setImportMessage(`${report.imported} imported · ${report.skipped} already synced${report.failed ? ` · ${report.failed} failed` : ""}`);
      await refresh();
    } catch (cause) {
      setImportMessage(cause instanceof Error ? cause.message : "Import failed.");
    }
  }

  return (
    <main className="lib">
      <section className="lib-hero glass">
        <div className="lib-hero-copy">
          <p className="fx-kicker">Teacher workspace</p>
          {editingName ? (
            <form className="lib-name-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void updateName(String(form.get("name") ?? "")); }}>
              <input name="name" defaultValue={profile.name} autoFocus aria-label="Teacher name" />
              <button className="fx-btn fx-btn-dark fx-btn-sm">Save</button>
              <button type="button" className="fx-icon-btn" aria-label="Cancel" onClick={() => setEditingName(false)}><AppIcon name="x-lg" /></button>
            </form>
          ) : (
            <h1>
              Good to see you,{" "}
              <button className="lib-name" onClick={() => setEditingName(true)} title="Edit name">
                {profile.name}<AppIcon name="pencil" className="lib-name-icon" />
              </button>
            </h1>
          )}
          <p>{cloud ? "Your library is synced and ready for your next class." : "Pick up an activity or create something new for your next class."}</p>
        </div>
        <div className="lib-hero-side">
          <div className="lib-hero-actions">
            <Link className="fx-btn fx-btn-primary" href="/create"><AppIcon name="plus-lg" /> New activity</Link>
            <Link className="fx-btn fx-btn-glass" href="/join">Join a room</Link>
          </div>
          <dl className="lib-stats" aria-label="ClassPlay stats">
            <div><dt>Activities</dt><dd>{loading ? "…" : activities.length}</dd></div>
            <div><dt>Game modes</dt><dd>{loading ? "…" : totalGames}</dd></div>
            <div><dt>Rounds played</dt><dd>{resultsCount}</dd></div>
          </dl>
        </div>
      </section>

      {cloud && localImportCount > 0 && (
        <section className="lib-banner glass">
          <span className="lib-banner-icon"><AppIcon name="cloud-arrow-up" /></span>
          <div>
            <strong>Bring your local activities with you</strong>
            <p>{localImportCount} local {localImportCount === 1 ? "activity is" : "activities are"} ready to move into your cloud library. Duplicates are skipped safely.</p>
            {importMessage && <small>{importMessage}</small>}
          </div>
          <button className="fx-btn fx-btn-dark fx-btn-sm" onClick={() => void importLocal()}>Import</button>
        </section>
      )}
      {error && <div className="lib-error" role="alert"><AppIcon name="exclamation-triangle" /> {error}</div>}

      <section className="lib-library" aria-labelledby="library-title">
        <div className="lib-toolbar">
          <div>
            <p className="fx-kicker">My library</p>
            <h2 id="library-title">Your activities</h2>
          </div>
          <span className="fx-chip"><AppIcon name={cloud ? "cloud-check" : "hdd"} /> {cloud ? "Cloud sync on" : isSupabaseConfigured ? "Local session" : "Local-first mode"}</span>
        </div>

        <div className="lib-grid">
          {activities.map((activity) => (
            <ActivityCard
              key={activity.id}
              activity={activity}
              previewImage={previews[activity.id]}
              onDuplicate={() => void handleDuplicate(activity.id)}
              onDelete={activity.id !== "daily-routine-present-simple" ? () => void handleDelete(activity.id) : undefined}
            />
          ))}
          <Link className="lib-create" href="/create">
            <span className="lib-create-icon"><AppIcon name="plus-lg" /></span>
            <strong>New activity</strong>
            <span>Start with your content. Pick the game later.</span>
          </Link>
        </div>
      </section>
    </main>
  );
}

function closeMenu(event: React.MouseEvent<HTMLElement>) {
  const menu = event.currentTarget.closest("details");
  if (menu) menu.open = false;
}

function ActivityCard({ activity, previewImage, onDuplicate, onDelete }: { activity: ActivitySet; previewImage?: string; onDuplicate: () => void; onDelete?: () => void }) {
  const games = activity.enabledGames.length;
  return (
    <article className={`lib-card glass fx-tone-${toneFor(activity.id)}`}>
      <Link
        className={`lib-cover ${previewImage ? "has-image" : ""}`}
        href={`/play/${activity.id}`}
        tabIndex={-1}
        aria-hidden="true"
        style={previewImage ? { backgroundImage: `url("${previewImage}")` } : undefined}
      >
        {activity.level && <span className="lib-level">{activity.level}</span>}
        {!previewImage && <WordCover words={sampleWordsFrom(activity.items)} fallback={activity.topic} />}
      </Link>
      <div className="lib-card-body">
        <h3>{activity.title}</h3>
        <p className="lib-meta">{activity.items.length} items · {games} {games === 1 ? "game" : "games"}</p>
      </div>
      <div className="lib-card-actions">
        <Link className="fx-btn fx-btn-dark fx-btn-sm" href={`/play/${activity.id}`}><AppIcon name="play-fill" /> Play</Link>
        <Link className="fx-icon-btn" href={`/edit/${activity.id}`} aria-label={`Edit ${activity.title}`} title="Edit"><AppIcon name="pencil" /></Link>
        <details className="fx-menu">
          <summary className="fx-icon-btn" aria-label={`More actions for ${activity.title}`} title="More"><AppIcon name="three-dots" /></summary>
          <div className="fx-menu-list">
            <button type="button" onClick={(event) => { closeMenu(event); onDuplicate(); }}><AppIcon name="copy" /> Duplicate</button>
            {onDelete && <button type="button" className="is-danger" onClick={(event) => { closeMenu(event); onDelete(); }}><AppIcon name="trash3" /> Delete</button>}
          </div>
        </details>
      </div>
    </article>
  );
}
