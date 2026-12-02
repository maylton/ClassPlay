"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppIcon } from "@/components/AppIcon";
import { SHELF_FAMILIES, SHELF_GAMES, type ShelfFamily } from "@/lib/landing-games";

const FAMILY_LABEL: Record<ShelfFamily, string> = { classic: "Classic", arcade: "Arcade", live: "Live" };

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function GameShelf() {
  const [family, setFamily] = useState<ShelfFamily | "all">("all");
  const [active, setActive] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const trackRef = useRef<HTMLOListElement>(null);

  const games = useMemo(() => (family === "all" ? SHELF_GAMES : SHELF_GAMES.filter((game) => game.family === family)), [family]);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: SHELF_GAMES.length };
    for (const game of SHELF_GAMES) result[game.family] = (result[game.family] ?? 0) + 1;
    return result;
  }, []);

  const cardStep = useCallback(() => {
    const track = trackRef.current;
    const first = track?.querySelector<HTMLElement>("[data-card]");
    if (!track || !first) return 1;
    const gap = parseFloat(getComputedStyle(track).columnGap || "0") || 0;
    return first.offsetWidth + gap;
  }, []);

  const syncActive = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    const index = end && track.scrollLeft > 0 ? games.length - 1 : Math.round(track.scrollLeft / cardStep());
    setAtEnd(end);
    setActive(Math.max(0, Math.min(games.length - 1, index)));
  }, [cardStep, games.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: 0 });
  }, [family]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(syncActive);
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    onScroll();
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [syncActive]);

  const goTo = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(games.length - 1, index));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: clamped * cardStep(), behavior: reduce ? "auto" : "smooth" });
  }, [cardStep, games.length]);

  const atStart = active <= 0;

  return (
    <div className="lp-shelf">
      <div className="lp-shelf-controls">
        <div className="lp-shelf-filters" role="group" aria-label="Filter games">
          {SHELF_FAMILIES.map((option) => (
            <button
              key={option.id}
              type="button"
              className="lp-filter"
              aria-pressed={family === option.id}
              onClick={() => setFamily(option.id)}
            >
              {option.label}
              <span className="lp-filter-count">{pad(counts[option.id] ?? 0)}</span>
            </button>
          ))}
        </div>

        <div className="lp-shelf-nav">
          <span className="lp-shelf-counter" aria-live="polite">
            <b>{pad(active + 1)}</b> / {pad(games.length)}
          </span>
          <button type="button" className="lp-arrow" onClick={() => goTo(active - 1)} disabled={atStart} aria-label="Previous game">
            <AppIcon name="arrow-left" />
          </button>
          <button type="button" className="lp-arrow" onClick={() => goTo(active + 1)} disabled={atEnd} aria-label="Next game">
            <AppIcon name="arrow-right" />
          </button>
        </div>
      </div>

      <ol
        ref={trackRef}
        className="lp-shelf-track"
        tabIndex={0}
        aria-label="ClassPlay games"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") { event.preventDefault(); goTo(active + 1); }
          if (event.key === "ArrowLeft") { event.preventDefault(); goTo(active - 1); }
        }}
      >
        {games.map((game, index) => (
          <li
            key={game.id}
            data-card
            className={`lp-card lp-ink-${game.ink}`}
            aria-label={`${game.name}, ${index + 1} of ${games.length}`}
          >
            <div className="lp-card-print">
              <span className="lp-card-no">No. {pad(SHELF_GAMES.indexOf(game) + 1)}</span>
              <span className={`lp-stamp lp-stamp-${game.family}`}>{FAMILY_LABEL[game.family]}</span>
              <span className="lp-card-glyph" aria-hidden="true">
                <i className={`bi bi-${game.icon} lp-glyph-under`} />
                <i className={`bi bi-${game.icon} lp-glyph-over`} />
              </span>
            </div>
            <div className="lp-card-body">
              <span className="lp-card-skill">{game.skill}</span>
              <h3>{game.name}</h3>
              <p>{game.description}</p>
              <ul className="lp-card-venues" aria-label="Where it plays">
                {game.venues.map((venue) => <li key={venue}>{venue}</li>)}
              </ul>
              {game.family === "live"
                ? <Link className="lp-card-cta" href="/dashboard">Host it live <AppIcon name="arrow-right" /></Link>
                : <Link className="lp-card-cta" href="/community">Try it free <AppIcon name="arrow-right" /></Link>}
            </div>
          </li>
        ))}
      </ol>

      <div className="lp-shelf-dots" aria-hidden="true">
        {games.map((game, index) => (
          <button key={game.id} type="button" tabIndex={-1} className={index === active ? "is-active" : ""} onClick={() => goTo(index)} />
        ))}
      </div>
    </div>
  );
}
