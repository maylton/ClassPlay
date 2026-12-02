"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppIcon } from "@/components/AppIcon";
import { ActivityImage } from "@/components/media/ActivityImage";
import {
  analyzeGameModes,
  deriveGapSentence,
  deriveSentenceParts,
  mergeSavedItems,
  materializeItemsForMode,
  prepareActivityForSave,
  selectedModeNeeds,
  validateEnabledModes,
} from "@/lib/activity-intelligence";
import { analyzeActivityQuality } from "@/lib/activity-quality";
import { GAME_MODE_CATALOG, GAME_MODE_ORDER } from "@/lib/game-catalog";
import { DEFAULT_LANGUAGE, LANGUAGES, languageLabel } from "@/lib/languages";
import { removeActivityImage, uploadActivityImage } from "@/lib/media";
import { loadActivity, saveActivity } from "@/lib/repositories/activity-repository";
import type { ActivityItem, ActivityKind, ActivitySet, ActivityVisibility, GameType } from "@/lib/types";

type PairMediaMode = "text" | "image";

function createId(prefix: string) {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function emptyItem(index: number): ActivityItem {
  return { id: createId(`item-${index}`), prompt: "", answer: "", hint: "", imageUrl: "", example: "", gapSentence: "", distractors: [], sentenceParts: [], acceptedAnswers: [] };
}

/**
 * "a | b" list fields keep the raw text while typing (splitting and re-joining
 * the exact separator), so typing "|" does not vanish; the lists are trimmed
 * and emptied of blanks when the activity is prepared for saving.
 */
function listFieldValue(values?: string[]) {
  return (values ?? []).join("|");
}

function parseListField(value: string) {
  return value.split("|");
}

function isGeneratedImagePrompt(value?: string) {
  const prompt = (value ?? "").trim().toLocaleLowerCase();
  return prompt === "picture" || prompt === "image" || /^picture\s+\d+$/.test(prompt) || /^image\s+\d+$/.test(prompt);
}

/** Short note on the collapsed "More options" button when an item already uses them. */
function extrasSummary(item: ActivityItem, showsHint: boolean) {
  const parts: string[] = [];
  if (showsHint && item.hint) parts.push("hint");
  const accepted = item.acceptedAnswers?.length ?? 0;
  if (accepted) parts.push(`${accepted} also accepted`);
  if (item.gapSentence || item.distractors?.length || item.sentenceParts?.length) parts.push("custom variants");
  return parts.join(" · ");
}

type PicturePreviewProps = {
  refValue: string;
  alt: string;
  busy: boolean;
  note: string;
  onReplace: (file?: File) => void;
  onRemove: () => void;
};

function PicturePreview({ refValue, alt, busy, note, onReplace, onRemove }: PicturePreviewProps) {
  return (
    <div className="pair-media-preview">
      <div className="pair-media-preview-frame"><ActivityImage refValue={refValue} alt={alt} /></div>
      <div className="pair-media-preview-copy">
        <strong>{busy ? "Uploading image…" : "This is what students will see."}</strong>
        <p>{note}</p>
        <div className="pair-media-actions">
          <label className="button button-soft button-small upload-button">Replace image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; onReplace(file); }} /></label>
          <button type="button" className="button button-soft button-small" onClick={onRemove} disabled={busy}><AppIcon name="trash3" /> Remove</button>
        </div>
      </div>
    </div>
  );
}

export function ActivityEditor({ activityId }: { activityId?: string }) {
  const router = useRouter();
  const [draftId, setDraftId] = useState(activityId ?? createId("activity"));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState("A1–A2");
  const [grade, setGrade] = useState("7th grade");
  const [kind, setKind] = useState<ActivityKind>("mixed");
  const [targetLanguage, setTargetLanguage] = useState(DEFAULT_LANGUAGE);
  const [strictAccents, setStrictAccents] = useState(false);
  // Keep the saved visibility: editing must not silently turn off a practice link.
  const [visibility, setVisibility] = useState<ActivityVisibility>("private");
  const [enabledGames, setEnabledGames] = useState<GameType[]>(activityId ? [] : []);
  const [items, setItems] = useState<ActivityItem[]>([emptyItem(1), emptyItem(2), emptyItem(3), emptyItem(4)]);
  const [createdAt, setCreatedAt] = useState(() => new Date().toISOString());
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [loading, setLoading] = useState(Boolean(activityId));
  const [dirty, setDirty] = useState(false);
  const [uploadingItem, setUploadingItem] = useState<string | null>(null);
  const [advancedItems, setAdvancedItems] = useState<Set<string>>(() => new Set());
  const [pairMediaModes, setPairMediaModes] = useState<Record<string, PairMediaMode>>({});
  const loadedRef = useRef(false);
  // Bumped on every edit; an autosave only applies its result if nothing changed meanwhile.
  const revisionRef = useRef(0);

  useEffect(() => {
    if (!activityId) { loadedRef.current = true; return; }
    void loadActivity(activityId).then((activity) => {
      if (!activity) { setError("Activity not found."); return; }
      setDraftId(activity.id);
      setTitle(activity.title);
      setDescription(activity.description);
      setTopic(activity.topic);
      setLevel(activity.level);
      setGrade(activity.grade);
      setKind(activity.kind);
      setTargetLanguage(activity.targetLanguage ?? DEFAULT_LANGUAGE);
      setStrictAccents(activity.strictAccents ?? false);
      setVisibility(activity.visibility ?? "private");
      setEnabledGames(activity.enabledGames);
      setItems(activity.items);
      setPairMediaModes({});
      setCreatedAt(activity.createdAt);
      loadedRef.current = true;
    }).catch((cause) => setError(cause instanceof Error ? cause.message : "Could not load activity.")).finally(() => setLoading(false));
  }, [activityId]);

  const needs = useMemo(() => selectedModeNeeds(enabledGames), [enabledGames]);
  const compatibility = useMemo(() => analyzeGameModes(items, enabledGames), [items, enabledGames]);
  const availableVariants = compatibility.filter((entry) => entry.status === "recommended" || entry.status === "compatible");
  const recommendedVariants = compatibility.filter((entry) => entry.status === "recommended");

  const itemsForSave = useMemo(() => items.map((item) => {
    const mode = pairMediaModes[item.id] ?? (item.imageUrl ? "image" : "text");
    if (mode !== "text" || !item.imageUrl) return item;
    return {
      ...item,
      imageUrl: "",
      prompt: isGeneratedImagePrompt(item.prompt) ? "" : item.prompt,
    };
  }), [items, pairMediaModes]);

  const activityDraft = useMemo<ActivitySet>(() => prepareActivityForSave({
    id: draftId,
    title: title.trim(),
    description: description.trim() || "Interactive English classroom activity.",
    subject: "English",
    topic: topic.trim() || "English practice",
    level,
    grade,
    kind,
    visibility,
    targetLanguage,
    strictAccents,
    items: itemsForSave,
    enabledGames,
    createdAt,
    updatedAt: new Date().toISOString(),
  }), [draftId, title, description, topic, level, grade, kind, visibility, targetLanguage, strictAccents, itemsForSave, enabledGames, createdAt]);

  const modeErrors = useMemo(() => validateEnabledModes(activityDraft.items, enabledGames), [activityDraft.items, enabledGames]);
  const qualityWarnings = useMemo(() => analyzeActivityQuality(activityDraft.items), [activityDraft.items]);

  useEffect(() => {
    if (!activityId || !loadedRef.current || !dirty) return;
    if (!activityDraft.title || !activityDraft.enabledGames.length || modeErrors.length) return;
    const timer = window.setTimeout(() => {
      const revision = revisionRef.current;
      setSaveState("saving");
      void saveActivity(activityDraft).then((saved) => {
        setDraftId(saved.id);
        // Edits typed while the request was in flight are newer than the saved copy:
        // keep them (and stay dirty) so the next autosave sends them.
        if (revision !== revisionRef.current) { setSaveState("idle"); return; }
        setItems((current) => mergeSavedItems(current, saved.items));
        setPairMediaModes({});
        setEnabledGames(saved.enabledGames);
        setSaveState("saved");
        setDirty(false);
      }).catch(() => setSaveState("error"));
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [activityId, activityDraft, dirty, modeErrors.length]);

  function changed(callback: () => void) {
    callback();
    revisionRef.current += 1;
    if (loadedRef.current) { setDirty(true); setSaveState("idle"); }
  }

  function updateItem(index: number, patch: Partial<ActivityItem>) {
    changed(() => setItems((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item)));
  }

  function setPairMediaMode(itemId: string, mode: PairMediaMode) {
    changed(() => setPairMediaModes((current) => ({ ...current, [itemId]: mode })));
  }

  function toggleGame(game: GameType) {
    if (enabledGames.includes(game)) {
      changed(() => setEnabledGames((current) => current.filter((id) => id !== game)));
      return;
    }
    const analysis = compatibility.find((entry) => entry.mode === game);
    if (!analysis || !["recommended", "compatible"].includes(analysis.status)) return;
    changed(() => {
      setItems((current) => materializeItemsForMode(current, game));
      setEnabledGames((current) => [...current, game]);
    });
  }

  function toggleAdvanced(itemId: string) {
    setAdvancedItems((current) => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId); else next.add(itemId);
      return next;
    });
  }

  async function uploadImage(index: number, file?: File) {
    if (!file) return;
    const item = items[index];
    setUploadingItem(item.id);
    setError("");
    try {
      const ref = await uploadActivityImage(file, draftId, item.id);
      if (item.imageUrl) await removeActivityImage(item.imageUrl);
      changed(() => {
        setItems((current) => current.map((candidate, itemIndex) => itemIndex === index ? {
          ...candidate,
          imageUrl: ref,
          prompt: candidate.prompt.trim() || "Picture",
        } : candidate));
        setPairMediaModes((current) => ({ ...current, [item.id]: "image" }));
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not upload image.");
    } finally {
      setUploadingItem(null);
    }
  }

  async function removeImage(index: number) {
    const item = items[index];
    await removeActivityImage(item.imageUrl);
    changed(() => {
      setItems((current) => current.map((candidate, itemIndex) => itemIndex === index ? {
        ...candidate,
        imageUrl: "",
        prompt: isGeneratedImagePrompt(candidate.prompt) ? "" : candidate.prompt,
      } : candidate));
      setPairMediaModes((current) => ({ ...current, [item.id]: "text" }));
    });
  }

  async function submit() {
    if (!title.trim()) return setError("Give your activity a title.");
    if (!enabledGames.length) return setError("Choose at least one compatible game mode first.");
    if (modeErrors.length) return setError(modeErrors[0]);
    setSaveState("saving"); setError("");
    try {
      const saved = await saveActivity(activityDraft);
      setDraftId(saved.id); setItems((current) => mergeSavedItems(current, saved.items)); setPairMediaModes({}); setEnabledGames(saved.enabledGames); setSaveState("saved"); setDirty(false);
      router.push(`/play/${saved.id}`);
    } catch (cause) {
      setSaveState("error");
      setError(cause instanceof Error ? cause.message : "Could not save activity.");
    }
  }

  if (loading) return <main className="loading-screen">Loading activity editor…</main>;

  const contentFirst = enabledGames.length === 0;
  const promptLabel = contentFirst ? "Prompt / clue" : needs.gap ? needs.pair ? "Prompt / target expression" : "Target word / expression" : `Prompt / ${languageLabel(targetLanguage)}`;
  const showExample = contentFirst || needs.sentence || enabledGames.includes("flashcards");
  const canChoosePairMedia = (contentFirst || enabledGames.includes("memory") || enabledGames.includes("flashcards")) && !needs.gap && !needs.builder;

  return (
    <main className="editor-main smart-editor">
      <section className="editor-heading glass">
        <div>
          <p className="fx-kicker">{activityId ? "Edit activity" : "New activity"}</p>
          <h1>{activityId ? (title || "Untitled activity") : "Add the language. ClassPlay picks the games."}</h1>
          <p>Write your items once. Game modes unlock automatically when the content fits them.</p>
        </div>
        <div className="editor-heading-actions">
          {activityId && <span className={`autosave-status fx-chip ${saveState}`}>{saveState === "saving" ? "Saving…" : saveState === "saved" ? "Saved to your library" : saveState === "error" ? "Autosave issue" : dirty ? "Unsaved changes" : "Up to date"}</span>}
          <button className="fx-btn fx-btn-primary" onClick={() => void submit()} disabled={saveState === "saving"}>Save & play <AppIcon name="arrow-right" /></button>
        </div>
      </section>
      {error && <div className="alert-error editor-error" role="alert"><AppIcon name="exclamation-triangle" /> {error}</div>}

      <div className="editor-layout">
        <div className="editor-side">
        <section className="editor-panel">
          <div className="panel-heading"><span>1</span><div><h2>Activity details</h2><p>Help yourself find this set later.</p></div></div>
          <div className="form-grid">
            <label className="field field-wide"><span>Title</span><input value={title} onChange={(event) => changed(() => setTitle(event.target.value))} placeholder="e.g. Present Simple — Daily Routine" /></label>
            <label className="field field-wide"><span>Description</span><textarea value={description} onChange={(event) => changed(() => setDescription(event.target.value))} placeholder="What will students practise?" rows={2} /></label>
            <label className="field"><span>Topic</span><input value={topic} onChange={(event) => changed(() => setTopic(event.target.value))} placeholder="Present Simple" /></label>
            <label className="field"><span>Level</span><select value={level} onChange={(event) => changed(() => setLevel(event.target.value))}><option>A1</option><option>A1–A2</option><option>A2</option><option>A2–B1</option><option>B1</option><option>B1–B2</option></select></label>
            <label className="field"><span>Grade</span><select value={grade} onChange={(event) => changed(() => setGrade(event.target.value))}><option>6th grade</option><option>7th grade</option><option>8th grade</option><option>9th grade</option><option>Private class</option></select></label>
            <label className="field"><span>Content type</span><select value={kind} onChange={(event) => changed(() => setKind(event.target.value as ActivityKind))}><option value="mixed">Mixed</option><option value="vocabulary">Vocabulary</option><option value="grammar">Grammar</option></select></label>
            <label className="field"><span>Language taught</span><select value={targetLanguage} onChange={(event) => changed(() => setTargetLanguage(event.target.value))}>{LANGUAGES.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}</select><small className="field-help">Sets the read-aloud voice and labels.</small></label>
            <label className="field editor-check-field"><span>Typed answers</span><span className="editor-check"><input type="checkbox" checked={strictAccents} onChange={(event) => changed(() => setStrictAccents(event.target.checked))} /> Require accents (“está” ≠ “esta”)</span></label>
          </div>
        </section>

        <section className="editor-panel editor-games-panel smart-modes-panel">
          <div className="panel-heading"><span>2</span><div><h2>Game compatibility</h2><p>Add your language below. Modes light up automatically when ClassPlay finds a clear way to use the content.</p></div></div>
          <div className="game-picker-grid">
            {GAME_MODE_ORDER.map((gameId) => {
              const game = GAME_MODE_CATALOG[gameId];
              const selected = enabledGames.includes(gameId);
              const analysis = compatibility.find((entry) => entry.mode === gameId);
              const recommended = !selected && analysis?.status === "recommended";
              const compatible = !selected && analysis?.status === "compatible";
              const unavailable = !selected && (analysis?.status === "unavailable" || analysis?.status === "needs-content");
              return (
                <button
                  key={gameId}
                  disabled={unavailable}
                  title={analysis?.reason}
                  style={unavailable ? { opacity: .42, filter: "grayscale(.72)", cursor: "not-allowed" } : undefined}
                  className={`game-picker ${selected ? "selected" : ""} ${recommended ? "compatible" : ""} ${compatible ? "compatible" : ""}`}
                  onClick={() => toggleGame(gameId)}
                >
                  <b><AppIcon name={game.icon} /></b>
                  <span>
                    <strong>{game.name}</strong>
                    <small>{game.editorDescription}</small>
                    {selected && <em className="game-picker-state">Selected</em>}
                    {recommended && <em className="game-picker-state ready"><AppIcon name="stars" /> Recommended</em>}
                    {compatible && <em className="game-picker-state ready"><AppIcon name="check2-circle" /> Compatible</em>}
                    {analysis?.status === "unavailable" && <em className="game-picker-state">Not a good fit</em>}
                    {analysis?.status === "needs-content" && <em className="game-picker-state">Waiting for content</em>}
                  </span>
                  <i>{selected ? <AppIcon name="check-lg" /> : unavailable ? <AppIcon name="lock" /> : <AppIcon name="plus-lg" />}</i>
                </button>
              );
            })}
          </div>
          {availableVariants.length > 0 && <div className="smart-ready-summary"><span><AppIcon name="lightning-charge" /></span><div><strong>{recommendedVariants.length ? `${recommendedVariants.length} recommended ${recommendedVariants.length === 1 ? "mode" : "modes"} found.` : `${availableVariants.length} compatible ${availableVariants.length === 1 ? "mode" : "modes"} found.`}</strong><p>Unavailable modes stay dimmed so students only get activities that fit the language you created.</p></div></div>}
        </section>
        </div>

        <section className="editor-panel editor-content-panel smart-content-panel">
          <div className="panel-heading"><span>3</span><div><h2>Add your language</h2><p>{contentFirst ? "Start with the relationship you want students to learn. Game modes will unlock automatically." : "Only fields useful to your selected modes are emphasized."}</p></div></div>

          {contentFirst && <div className="smart-ready-summary"><span><AppIcon name="stars" /></span><div><strong>Content first, games second.</strong><p>Add at least two clear items. A definition and term, a situation and response, a sentence with a target, or a full example are enough for ClassPlay to start recommending modes.</p></div></div>}

          <div className="item-list">
            {items.map((item, index) => {
              const gapPreview = deriveGapSentence(item);
              const chunksPreview = deriveSentenceParts(item);
              const advanced = advancedItems.has(item.id);
              const visualPair = Boolean(item.imageUrl);
              const pairMediaMode = pairMediaModes[item.id] ?? (visualPair ? "image" : "text");
              const useVisualFirstSide = canChoosePairMedia && pairMediaMode === "image" && visualPair;
              return (
                <article className="item-editor smart-item-editor" key={item.id}>
                  <div className="item-number">{index + 1}</div>
                  <div className="item-editor-grid">
                    {canChoosePairMedia && <div className="field field-wide pair-media-field">
                      <span>First side</span>
                      <div className="pair-media-toggle" role="group" aria-label={`Choose text or image for item ${index + 1}`}>
                        <button type="button" className={`pair-media-choice ${pairMediaMode === "text" ? "active" : ""}`} onClick={() => setPairMediaMode(item.id, "text")}><AppIcon name="fonts" /><b>Text</b><small>Text ↔ text</small></button>
                        {visualPair ? <button type="button" className={`pair-media-choice ${pairMediaMode === "image" ? "active" : ""}`} onClick={() => setPairMediaMode(item.id, "image")}><AppIcon name="image" /><b>Image</b><small>{pairMediaMode === "text" ? "Use saved image" : "Image ↔ text"}</small></button> : <label className={`pair-media-choice ${uploadingItem === item.id ? "busy" : ""}`}><AppIcon name="image" /><b>Image</b><small>Image ↔ text</small><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploadingItem === item.id} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadImage(index, file); }} /></label>}
                      </div>
                      {useVisualFirstSide ? <PicturePreview refValue={item.imageUrl ?? ""} alt={item.answer || item.prompt || `Item ${index + 1}`} busy={uploadingItem === item.id} note="The image becomes the first Memory card automatically. The matching word or text stays editable beside it." onReplace={(file) => void uploadImage(index, file)} onRemove={() => void removeImage(index)} />
 : visualPair ? <small className="field-help">Your saved image is still available. Choose <b>Image</b> to restore it before saving, or save in <b>Text</b> mode to remove it from the deck.</small> : <small className="field-help">Choose <b>Text</b> for text ↔ text, or upload an <b>Image</b> for image ↔ text. PNG, JPG, WebP or GIF up to 5 MB.</small>}
                    </div>}

                    {!canChoosePairMedia && <div className="field field-wide pair-media-field">
                      <span>Picture <em>(optional)</em></span>
                      {visualPair ? <PicturePreview refValue={item.imageUrl ?? ""} alt={item.answer || item.prompt || `Item ${index + 1}`} busy={uploadingItem === item.id} note="Shown on the flashcard, as the picture clue in Word Hunt and on the Echo Chain tile. In Memory it takes the place of the prompt card." onReplace={(file) => void uploadImage(index, file)} onRemove={() => void removeImage(index)} />
                        : <div className="item-picture-add"><label className={`button button-soft button-small upload-button ${uploadingItem === item.id ? "busy" : ""}`}><AppIcon name="image" /> {uploadingItem === item.id ? "Uploading…" : "Add picture"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploadingItem === item.id} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void uploadImage(index, file); }} /></label><small className="field-help">PNG, JPG, WebP or GIF up to 5 MB.</small></div>}
                    </div>}

                    {(contentFirst || needs.pair || needs.gap) && !useVisualFirstSide && <label className="field"><span>{promptLabel}</span><input value={isGeneratedImagePrompt(item.prompt) ? "" : item.prompt} onChange={(event) => updateItem(index, { prompt: event.target.value })} placeholder={contentFirst ? "e.g. A place where you borrow books" : needs.gap ? "wakes up" : "wake up"} />{needs.gap && <small className="field-help">For Gap Fill, use the word or expression that appears in the full sentence.</small>}</label>}
                    {(contentFirst || needs.pair) && <label className="field"><span>{useVisualFirstSide ? "Matching text / word" : contentFirst ? "Answer / target" : "Answer / Meaning"}</span><input value={item.answer} onChange={(event) => updateItem(index, { answer: event.target.value })} placeholder={useVisualFirstSide ? "e.g. sofa" : contentFirst ? "e.g. library" : "acordar"} /></label>}

                    {showExample && <label className="field field-wide"><span>{needs.sentence ? "Full sentence" : "Full sentence / example (optional)"}</span><input value={item.example ?? ""} onChange={(event) => updateItem(index, { example: event.target.value })} placeholder="She wakes up at 6:30 every day." />{needs.sentence && <small className="field-help">This sentence can power Gap Fill, Sentence Builder and smart Matching transformations.</small>}</label>}

                  </div>

                  <div className="item-extras">
                    <button type="button" className="smart-advanced-toggle" aria-expanded={advanced} onClick={() => toggleAdvanced(item.id)}>
                      <AppIcon name={advanced ? "chevron-up" : "sliders"} /> {advanced ? "Fewer options" : "More options"}
                      {!advanced && extrasSummary(item, needs.hint) && <small>{extrasSummary(item, needs.hint)}</small>}
                    </button>
                    {advanced && <div className="item-extras-fields">
                      {needs.hint && <label className="field"><span>Hint (optional)</span><input value={item.hint ?? ""} onChange={(event) => updateItem(index, { hint: event.target.value })} placeholder="Short clue" /></label>}
                      <label className="field field-wide"><span>Also accept <em>(optional, separate with |)</em></span><input value={listFieldValue(item.acceptedAnswers)} onChange={(event) => updateItem(index, { acceptedAnswers: parseListField(event.target.value) })} placeholder="do not | don’t" /><small className="field-help">Other correct answers. They count in typing games and are never shown as wrong options.</small></label>
                    </div>}
                  </div>

                  {(needs.gap || needs.builder) && <div className="generated-variants">
                    <div className="generated-heading"><AppIcon name="stars" /><strong>Generated for you</strong><small>Adjust them in More options.</small></div>
                    <div className="generated-grid">
                      {needs.gap && <div className={`generated-card ${gapPreview ? "ready" : "waiting"}`}><small>GAP FILL</small><strong>{gapPreview || "Choose a target that appears in the full sentence."}</strong></div>}
                      {needs.builder && <div className={`generated-card ${chunksPreview.length > 1 ? "ready" : "waiting"}`}><small>SENTENCE BUILDER</small><div className="generated-chunks">{chunksPreview.length > 1 ? chunksPreview.map((part, partIndex) => <span key={`${part}-${partIndex}`}>{part}</span>) : <em>Add a full sentence to generate words.</em>}</div></div>}
                    </div>
                    {advanced && <div className="smart-advanced-fields">
                      {needs.gap && <><label className="field field-wide"><span>Custom gap sentence</span><input value={item.gapSentence ?? ""} onChange={(event) => updateItem(index, { gapSentence: event.target.value })} placeholder={gapPreview || "She _____ at 6:30 every day."} /><small className="field-help">Leave empty to keep automatic generation. Use _____ for the blank.</small></label><label className="field field-wide"><span>Extra gap distractors <em>(separate with |)</em></span><input value={listFieldValue(item.distractors)} onChange={(event) => updateItem(index, { distractors: parseListField(event.target.value) })} placeholder="wake up | waking up | woke up" /></label></>}
                      {needs.builder && <label className="field field-wide"><span>Custom sentence chunks <em>(separate with |)</em></span><input value={listFieldValue(item.sentenceParts)} onChange={(event) => updateItem(index, { sentenceParts: parseListField(event.target.value) })} placeholder={chunksPreview.join(" | ")} /><small className="field-help">Leave empty to let ClassPlay split the sentence automatically. The game itself uses individual words.</small></label>}
                    </div>}
                  </div>}

                  {items.length > 2 && <button className="remove-item" aria-label={`Remove item ${index + 1}`} onClick={() => changed(() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index)))}><AppIcon name="x-lg" /></button>}
                </article>
              );
            })}
          </div>
          {modeErrors.length > 0 && <div className="smart-mode-requirements"><strong><AppIcon name="info-circle" /> Review selected modes</strong>{modeErrors.map((message) => <span key={message}>{message}</span>)}</div>}
          {qualityWarnings.length > 0 && <div className="smart-mode-requirements quality-check"><strong><AppIcon name="clipboard-check" /> Quality check</strong>{qualityWarnings.map((warning) => <span key={warning.message}>{warning.message}</span>)}<small>Suggestions only — you can still save.</small></div>}
          <button className="fx-btn fx-btn-glass add-item-button" onClick={() => changed(() => setItems((current) => [...current, emptyItem(current.length + 1)]))}><AppIcon name="plus-lg" /> Add another item</button>
        </section>
      </div>
    </main>
  );
}
