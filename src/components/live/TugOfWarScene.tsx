"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { createTugScene, type Side, type TugScene, type TugSceneInput } from "./tug-scene";

/** Animated pullers for the Tug of War rope, on the projector and on the phones. */
export function TugOfWarScene({ pull, lastMove, itemId, leftColor, rightColor, winnerSide, finished, leaderSide, label }: {
  pull: number;
  lastMove: number;
  itemId: string | null;
  leftColor: string;
  rightColor: string;
  winnerSide: Side | null;
  finished: boolean;
  leaderSide: Side | 0;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<TugScene | null>(null);
  const inputRef = useRef<TugSceneInput>({ pull, lastMove, itemId, colors: [leftColor, rightColor], winnerSide, finished, leaderSide });
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = createTugScene(canvas, reducedMotion);
    scene.setInput(inputRef.current);
    sceneRef.current = scene;
    return () => {
      scene.destroy();
      sceneRef.current = null;
    };
  }, [reducedMotion]);

  useEffect(() => {
    const input: TugSceneInput = { pull, lastMove, itemId, colors: [leftColor, rightColor], winnerSide, finished, leaderSide };
    inputRef.current = input;
    sceneRef.current?.setInput(input);
  }, [pull, lastMove, itemId, leftColor, rightColor, winnerSide, finished, leaderSide]);

  return <canvas ref={canvasRef} className="challenge-tug-scene" role="img" aria-label={label} />;
}
