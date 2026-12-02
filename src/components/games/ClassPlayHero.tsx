"use client";

import { useEffect, useRef } from "react";

/**
 * The ClassPlay hero: a caped student with a "C" emblem, drawn on a canvas.
 * Ported from the teacher-supplied character sketch (drawClassPlayHero) and
 * used as the Word Maze player. Faces the last direction moved, runs while
 * moving and idles (a gentle bob) when still.
 */

export type HeroDirection = "up" | "down" | "left" | "right";

type HeroColors = { shirt: string; cape: string; skin: string; hair: string; pants: string };

const DEFAULT_COLORS: HeroColors = {
  shirt: "#2563eb",
  cape: "#f59e0b",
  skin: "#ffedd5",
  hair: "#1e1b4b",
  pants: "#1e293b",
};

const EMBLEM_FONT = '"Archivo Variable", "Archivo", ui-sans-serif, system-ui, sans-serif';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function drawClassPlayHero(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  direction: HeroDirection,
  animTime: number,
  isMoving: boolean,
  colors: HeroColors = DEFAULT_COLORS,
) {
  const cycle = isMoving ? animTime * 12 : 0;
  const bounce = isMoving ? Math.abs(Math.sin(cycle)) * (size * .08) : Math.sin(animTime * 3) * (size * .02);
  const legSwing = isMoving ? Math.sin(cycle) * (size * .16) : 0;
  const armSwing = isMoving ? -Math.sin(cycle) * (size * .15) : 0;
  const capeWave = Math.sin(animTime * 10) * (size * .08) + (isMoving ? size * .12 : 0);
  const isVertical = direction === "up" || direction === "down";

  ctx.save();
  ctx.translate(x, y - bounce);

  // Ground shadow.
  ctx.fillStyle = "rgba(0, 0, 0, .35)";
  ctx.beginPath();
  ctx.ellipse(0, size * .44 + bounce, size * .28, size * .09, 0, 0, Math.PI * 2);
  ctx.fill();

  if (direction === "left") ctx.scale(-1, 1);

  // 1. Cape behind the body (side and front views).
  if (direction !== "up") {
    ctx.fillStyle = colors.cape;
    ctx.beginPath();
    if (!isVertical) {
      ctx.moveTo(-size * .08, -size * .06);
      ctx.quadraticCurveTo(-size * .38 - capeWave, size * .05, -size * .44 - capeWave, size * .28 + Math.cos(animTime * 10) * (size * .05));
      ctx.lineTo(-size * .12, size * .24);
    } else {
      ctx.moveTo(-size * .22, -size * .05);
      ctx.lineTo(-size * .32, size * .30 + capeWave * .2);
      ctx.lineTo(size * .32, size * .30 - capeWave * .2);
      ctx.lineTo(size * .22, -size * .05);
    }
    ctx.closePath();
    ctx.fill();
  }

  // 2. Legs and trainers.
  ctx.lineCap = "round";
  ctx.lineWidth = size * .11;
  if (!isVertical) {
    ctx.strokeStyle = "#0f172a";
    ctx.beginPath();
    ctx.moveTo(0, size * .18);
    ctx.lineTo(-legSwing, size * .38);
    ctx.stroke();
    ctx.fillStyle = "#e2e8f0";
    roundRect(ctx, -legSwing - size * .05, size * .35, size * .15, size * .08, 4);

    ctx.strokeStyle = colors.pants;
    ctx.beginPath();
    ctx.moveTo(0, size * .18);
    ctx.lineTo(legSwing, size * .38);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, legSwing - size * .05, size * .35, size * .16, size * .08, 4);
    ctx.fillStyle = colors.cape;
    ctx.fillRect(legSwing - size * .02, size * .39, size * .11, size * .03);
  } else {
    const leftStep = isMoving ? Math.sin(cycle) * (size * .06) : 0;
    const rightStep = isMoving ? -Math.sin(cycle) * (size * .06) : 0;
    ctx.strokeStyle = colors.pants;
    ctx.beginPath();
    ctx.moveTo(-size * .1, size * .18);
    ctx.lineTo(-size * .1, size * .38 + leftStep);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * .1, size * .18);
    ctx.lineTo(size * .1, size * .38 + rightStep);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(-size * .16, size * .35 + leftStep, size * .12, size * .08, 3);
    ctx.roundRect(size * .04, size * .35 + rightStep, size * .12, size * .08, 3);
    ctx.fill();
  }

  // 3. Shirt with the "C" emblem.
  ctx.fillStyle = colors.shirt;
  roundRect(ctx, -size * .21, -size * .10, size * .42, size * .32, size * .09);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(isVertical ? 0 : size * .05, -size * .09, size * .08, 0, Math.PI);
  ctx.fill();

  if (direction !== "up") {
    const emblemX = isVertical ? 0 : size * .08;
    const emblemY = size * .06;
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(emblemX, emblemY, size * .11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = size * .02;
    ctx.stroke();
    // The body is mirrored when facing left; un-mirror the letter so it reads.
    ctx.save();
    ctx.translate(emblemX, emblemY + size * .01);
    if (direction === "left") ctx.scale(-1, 1);
    ctx.fillStyle = "#1e1b4b";
    ctx.font = `900 ${Math.round(size * .16)}px ${EMBLEM_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("C", 0, 0);
    ctx.restore();
  }

  // 4. Cape over the back when facing away, with the "C" on it.
  if (direction === "up") {
    ctx.fillStyle = colors.cape;
    ctx.beginPath();
    ctx.moveTo(-size * .20, -size * .07);
    ctx.lineTo(-size * .28, size * .32 + capeWave * .25);
    ctx.lineTo(size * .28, size * .32 - capeWave * .25);
    ctx.lineTo(size * .20, -size * .07);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 ${Math.round(size * .18)}px ${EMBLEM_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("C", 0, size * .12);
  }

  // 5. Arms.
  ctx.strokeStyle = colors.skin;
  ctx.lineWidth = size * .09;
  if (!isVertical) {
    ctx.beginPath();
    ctx.moveTo(0, -size * .02);
    ctx.lineTo(armSwing, size * .14);
    ctx.stroke();
    ctx.strokeStyle = colors.shirt;
    ctx.lineWidth = size * .105;
    ctx.beginPath();
    ctx.moveTo(0, -size * .02);
    ctx.lineTo(armSwing * .45, size * .05);
    ctx.stroke();
  } else {
    const armOffset = isMoving ? Math.sin(cycle) * (size * .05) : 0;
    ctx.beginPath();
    ctx.moveTo(-size * .22, -size * .02);
    ctx.lineTo(-size * .26, size * .15 - armOffset);
    ctx.moveTo(size * .22, -size * .02);
    ctx.lineTo(size * .26, size * .15 + armOffset);
    ctx.stroke();
  }

  // 6. Head, hair, mask, eyes and smile.
  const headY = -size * .27;
  const headR = size * .22;
  ctx.fillStyle = colors.skin;
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = colors.hair;
  ctx.beginPath();
  if (direction === "up") {
    ctx.arc(0, headY, headR * 1.04, 0, Math.PI * 2);
  } else if (!isVertical) {
    ctx.arc(0, headY - size * .02, headR * 1.04, Math.PI * .85, Math.PI * 2.15);
    ctx.lineTo(size * .24, headY - size * .08);
    ctx.lineTo(size * .12, headY - size * .02);
    ctx.lineTo(-size * .18, headY + size * .08);
  } else {
    ctx.arc(0, headY - size * .02, headR * 1.04, Math.PI * .95, Math.PI * 2.05);
    ctx.lineTo(size * .15, headY - size * .04);
    ctx.lineTo(0, headY - size * .09);
    ctx.lineTo(-size * .15, headY - size * .04);
  }
  ctx.closePath();
  ctx.fill();

  if (direction !== "up") {
    ctx.fillStyle = colors.cape;
    if (!isVertical) roundRect(ctx, size * .02, headY - size * .04, size * .20, size * .075, 4);
    else roundRect(ctx, -size * .17, headY - size * .04, size * .34, size * .075, 4);

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    if (!isVertical) {
      ctx.arc(size * .13, headY, size * .032, 0, Math.PI * 2);
    } else {
      ctx.arc(-size * .08, headY, size * .03, 0, Math.PI * 2);
      ctx.arc(size * .08, headY, size * .03, 0, Math.PI * 2);
    }
    ctx.fill();

    ctx.strokeStyle = "#9a3412";
    ctx.lineWidth = size * .022;
    ctx.beginPath();
    if (!isVertical) ctx.arc(size * .11, headY + size * .08, size * .045, .1 * Math.PI, .75 * Math.PI);
    else ctx.arc(0, headY + size * .08, size * .045, .15 * Math.PI, .85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

/** Canvas wrapper that fills its parent and animates the hero. */
export function ClassPlayHero({ direction, moving, reducedMotion = false }: { direction: HeroDirection; moving: boolean; reducedMotion?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ direction, moving, reducedMotion });

  useEffect(() => {
    stateRef.current = { direction, moving, reducedMotion };
  }, [direction, moving, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let frame = 0;
    let started = 0;

    const draw = (now: number) => {
      if (!started) started = now;
      const { direction: facing, moving: running, reducedMotion: still } = stateRef.current;
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      const size = Math.min(rect.width, rect.height) * .92;
      const time = still ? 0 : (now - started) / 1000;
      drawClassPlayHero(ctx, rect.width / 2, rect.height / 2 + size * .02, size, facing, time, running && !still);
      if (!still) frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, direction]);

  return <canvas ref={canvasRef} className="classplay-hero" aria-hidden="true" />;
}
