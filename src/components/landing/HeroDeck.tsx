"use client";

import { useEffect, useState } from "react";
import { AppIcon } from "@/components/AppIcon";

/**
 * One piece of language, printed four ways. The top card moves to the back of
 * the pile every few seconds (or on click), showing the "create once, play
 * many ways" idea instead of describing it.
 */

type Face = { id: string; label: string; ink: string; render: () => React.ReactNode };

const FACES: Face[] = [
  {
    id: "flashcards",
    label: "Flashcards",
    ink: "yellow",
    render: () => (
      <span className="hd-flash">
        <span className="hd-flash-word">have breakfast</span>
        <span className="hd-flash-rule" />
        <span className="hd-flash-hint">tomar café da manhã</span>
      </span>
    ),
  },
  {
    id: "gap-fill",
    label: "Gap Fill",
    ink: "green",
    render: () => (
      <span className="hd-gap">
        <span className="hd-gap-sentence">She <span className="hd-gap-blank">has</span> breakfast at seven.</span>
        <span className="hd-options"><span>have</span><span className="is-picked">has</span><span>having</span></span>
      </span>
    ),
  },
  {
    id: "sentence-builder",
    label: "Sentence Builder",
    ink: "orange",
    render: () => (
      <span className="hd-builder">
        <span className="hd-line"><span>She</span><span>has breakfast</span><span className="is-ghost">·····</span></span>
        <span className="hd-chips"><span>before school</span></span>
      </span>
    ),
  },
  {
    id: "memory",
    label: "Memory",
    ink: "pink",
    render: () => (
      <span className="hd-memory">
        <span className="is-open">breakfast</span><span /><span /><span className="is-open is-pair">café da manhã</span><span /><span />
      </span>
    ),
  },
];

export function HeroDeck() {
  const [top, setTop] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setTop((current) => (current + 1) % FACES.length), 3400);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = FACES[top];

  return (
    <figure className="hd" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <span className="hd-pile">
        {FACES.map((face, index) => {
          const depth = (index - top + FACES.length) % FACES.length;
          return (
            <button
              type="button"
              key={face.id}
              className={`hd-card hd-ink-${face.ink}`}
              data-depth={depth}
              tabIndex={depth === 0 ? 0 : -1}
              aria-hidden={depth !== 0}
              aria-label={depth === 0 ? `${face.label}. Show the next game` : undefined}
              onClick={() => setTop((value) => (value + 1) % FACES.length)}
            >
              <span className="hd-card-head">
                <span>{face.label}</span>
                <span>Daily routine · A2</span>
              </span>
              <span className="hd-card-face">{face.render()}</span>
            </button>
          );
        })}
      </span>
      <figcaption className="hd-caption">
        <span className="hd-caption-src">1 activity</span>
        <AppIcon name="arrow-right" />
        <span className="hd-caption-dst" key={current.id}>{current.label}</span>
      </figcaption>
    </figure>
  );
}
