/**
 * Tug of War scene drawn on a canvas: two pullers per team in the team
 * colours, a rope between them and a pond in the middle. The rope state comes
 * from the server; this file only animates it.
 *
 * Everything is drawn in a fixed 400 x 150 scene and scaled to the canvas.
 * The pullers are drawn in their own units (about 170 tall, feet at 0,
 * facing right) and shrunk by FIGURE_SCALE.
 */

export const SCENE_WIDTH = 400;
export const SCENE_HEIGHT = 150;

const GROUND = 118;
const CENTRE = SCENE_WIDTH / 2;
const POND_HALF = 24;
const WATER = GROUND + 9;
/** Distance from the centre to each front puller. The back puller stands GAP further out. */
const FRONT = 90;
const GAP = 46;
/** How far everyone moves when the rope reaches a flag. The flags sit at CENTRE ± TRAVEL. */
const TRAVEL = 42;
const FIGURE_SCALE = .4;
const REACTION_SECONDS = .8;
const FALL_SECONDS = 1.1;
const INK = "#1c1a29";

export type Side = -1 | 1;

export interface TugSceneInput {
  /** -1 (left flag) to 1 (right flag). */
  pull: number;
  lastMove: number;
  itemId: string | null;
  colors: [string, string];
  /** The side that pulled the rope over its flag, if any. */
  winnerSide: Side | null;
  /** The game is over (questions ran out or a team won). */
  finished: boolean;
  /** Side the rope leans to; 0 for a draw. */
  leaderSide: Side | 0;
}

type Mood = "pull" | "heave" | "stumble" | "victory" | "slump" | "rest" | "splash";
type Face = "effort" | "happy" | "shock" | "sad" | "calm";
type Arms = "rope" | "up" | "wave" | "low";

interface Pose {
  lean: number;
  squat: number;
  stride: number;
  reach: number;
  jump: number;
  shake: number;
  arms: Arms;
  face: Face;
}

interface Puller {
  side: Side;
  slot: 0 | 1;
  skin: string;
  skinShade: string;
  hair: string;
  ponytail: boolean;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  gravity: number;
  life: number;
  fade: number;
  spin: number;
  square: boolean;
}

interface RopePoint {
  x: number;
  y: number;
  held: boolean;
}

const PULLERS: Puller[] = [
  { side: -1, slot: 1, skin: "#f3cba8", skinShade: "#e2ad86", hair: "#3a2416", ponytail: true, phase: 0 },
  { side: -1, slot: 0, skin: "#9a6440", skinShade: "#82512f", hair: INK, ponytail: false, phase: 1.7 },
  { side: 1, slot: 0, skin: "#d29a6c", skinShade: "#b98053", hair: "#5a3418", ponytail: false, phase: .6 },
  { side: 1, slot: 1, skin: "#f6dcc0", skinShade: "#e7c09c", hair: "#8a5a2b", ponytail: true, phase: 2.4 },
];

function channels(color: string): [number, number, number] {
  const hex = color.trim().replace(/^#/, "");
  const full = hex.length === 3 ? hex.split("").map((digit) => digit + digit).join("") : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [106, 90, 224];
  return [0, 2, 4].map((start) => parseInt(full.slice(start, start + 2), 16)) as [number, number, number];
}

/** Moves a colour toward white (amount > 0) or black (amount < 0). */
function tint(color: string, amount: number) {
  const target = amount > 0 ? 255 : 0;
  const [r, g, b] = channels(color).map((value) => Math.round(value + (target - value) * Math.abs(amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const easeOut = (value: number) => 1 - (1 - value) ** 3;

function poseFor(mood: Mood, t: number, phase: number, reaction: number): Pose {
  const wobble = (speed: number) => Math.sin(t * speed + phase);
  switch (mood) {
    case "heave":
      return { lean: -.34 - reaction * .38, squat: 8 + reaction * 12, stride: 10 * reaction, reach: -16 * reaction, jump: 0, shake: 0, arms: "rope", face: "effort" };
    case "stumble":
      return { lean: -.34 + reaction * .74, squat: 6, stride: Math.sin(t * 30) * 12 * reaction, reach: 20 * reaction, jump: 0, shake: 0, arms: "rope", face: "shock" };
    case "victory":
      return { lean: wobble(8) * .1, squat: 0, stride: 0, reach: 0, jump: Math.abs(wobble(8)) * 40, shake: 0, arms: "up", face: "happy" };
    case "slump":
      return { lean: .3, squat: 14, stride: -4, reach: 8, jump: 0, shake: 0, arms: "low", face: "sad" };
    case "rest":
      return { lean: -.08, squat: 4, stride: 0, reach: 0, jump: 0, shake: 0, arms: "low", face: "calm" };
    case "splash":
      return { lean: 0, squat: 0, stride: wobble(9) * 10, reach: 0, jump: 0, shake: 0, arms: "wave", face: "shock" };
    default:
      return { lean: -.34 + wobble(5) * .04, squat: 8 + Math.abs(wobble(10)) * 2, stride: wobble(10) * 5, reach: wobble(10) * 2, jump: 0, shake: wobble(40) * .8, arms: "rope", face: "effort" };
  }
}

function drawLeg(ctx: CanvasRenderingContext2D, hipX: number, hipY: number, footX: number, pants: string) {
  const kneeX = (hipX + footX) / 2 + 8;
  const kneeY = hipY / 2 + 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.quadraticCurveTo(kneeX, kneeY, footX, -8);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 19;
  ctx.stroke();
  ctx.strokeStyle = pants;
  ctx.lineWidth = 13;
  ctx.stroke();
  roundedRect(ctx, footX - 10, -14, 28, 14, 6);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawArm(ctx: CanvasRenderingContext2D, sx: number, sy: number, hx: number, hy: number, skin: string, glove: string) {
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo((sx + hx) / 2 - 4, (sy + hy) / 2 + 8, hx, hy);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 16;
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 10;
  ctx.stroke();
  drawGlove(ctx, hx, hy, glove);
}

function drawGlove(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawFace(ctx: CanvasRenderingContext2D, face: Face, t: number) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = "round";
  ctx.lineWidth = 2.5;
  if (face === "happy") {
    ctx.beginPath();
    ctx.arc(11, -22, 4, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(11, -12, 7, 0, Math.PI);
    ctx.closePath();
    ctx.fillStyle = "#e5484d";
    ctx.fill();
    ctx.stroke();
  } else if (face === "shock") {
    ctx.beginPath();
    ctx.arc(11, -22, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(12, -22, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(11, -9, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#8f2a2f";
    ctx.fill();
    ctx.stroke();
  } else if (face === "sad") {
    ctx.beginPath();
    ctx.arc(11, -21, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -27);
    ctx.lineTo(15, -29);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(11, -6, 5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (face === "calm") {
    ctx.beginPath();
    ctx.arc(11, -22, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(11, -14, 5, Math.PI * .15, Math.PI * .85);
    ctx.stroke();
  } else {
    // Squeezed eye, frown and clenched teeth: pulling hard.
    ctx.beginPath();
    ctx.moveTo(6, -25);
    ctx.lineTo(13, -22);
    ctx.lineTo(6, -19);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(5, -29);
    ctx.lineTo(16, -25);
    ctx.stroke();
    roundedRect(ctx, 4, -14, 14, 6, 3);
    ctx.fillStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-10, -24 + ((t * 25) % 14), 3, 0, Math.PI * 2);
    ctx.fillStyle = "#5bc0f0";
    ctx.fill();
  }
}

/** Draws one puller and returns the hand that holds the rope, in scene units. */
function drawPuller(ctx: CanvasRenderingContext2D, puller: Puller, pose: Pose, color: string, x: number, y: number, tilt: number, t: number): RopePoint {
  const facing = -puller.side;
  const scale = FIGURE_SCALE;
  const originX = x + pose.shake * scale;
  const originY = y - pose.jump * scale;
  const toScene = (localX: number, localY: number) => ({
    x: originX + Math.cos(tilt) * localX * facing * scale - Math.sin(tilt) * localY * scale,
    y: originY + Math.sin(tilt) * localX * facing * scale + Math.cos(tilt) * localY * scale,
  });

  if (y <= GROUND + 1) {
    ctx.beginPath();
    ctx.ellipse(x, GROUND + 2, 17 * (1 - pose.jump / 150), 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(28, 26, 41, .18)";
    ctx.fill();
  }

  const shirt = color;
  const stripe = tint(color, .45);
  const pants = tint(color, -.55);
  const glove = tint(color, -.25);

  ctx.save();
  ctx.translate(originX, originY);
  ctx.rotate(tilt);
  ctx.scale(facing * scale, scale);

  const hipX = pose.lean * 25;
  const hipY = -56 + pose.squat;
  const shoulderX = hipX + Math.sin(pose.lean) * 42;
  const shoulderY = hipY - Math.cos(pose.lean) * 42;
  let hand = { x: shoulderX + 42 + pose.reach, y: shoulderY + 16 };
  if (pose.arms === "low") hand = { x: shoulderX + 34 + pose.reach, y: shoulderY + 30 };
  if (pose.arms === "wave") hand = { x: shoulderX + 40, y: shoulderY - 78 + Math.sin(t * 6 + puller.phase) * 4 };

  // Cheering arms open in a V around the head: the far arm behind the body, the near one in front.
  const wave = Math.sin(t * 16 + puller.phase) * 6;
  drawLeg(ctx, hipX - 6, hipY, hipX - 30 - pose.stride, pants);
  if (pose.arms === "rope" || pose.arms === "low") drawArm(ctx, shoulderX, shoulderY, hand.x + 4, hand.y - 2, puller.skinShade, glove);
  if (pose.arms === "up") drawArm(ctx, shoulderX - 10, shoulderY, shoulderX - 46, shoulderY - 50 + wave, puller.skinShade, glove);
  drawLeg(ctx, hipX + 8, hipY, hipX + 36 + pose.stride, tint(color, -.65));

  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(pose.lean);
  roundedRect(ctx, -22, -54, 44, 58, 18);
  ctx.fillStyle = shirt;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = stripe;
  ctx.fillRect(-20, -34, 40, 10);

  ctx.save();
  ctx.translate(2, -62);
  ctx.rotate(-pose.lean * .5);
  ctx.fillStyle = puller.skinShade;
  ctx.fillRect(-8, -6, 16, 12);
  if (puller.ponytail) {
    ctx.beginPath();
    ctx.ellipse(-27, -22, 9, 12, -.4, 0, Math.PI * 2);
    ctx.fillStyle = puller.hair;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, -24, 26, 0, Math.PI * 2);
  ctx.fillStyle = puller.skin;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-2, -28, 26, Math.PI * .85, Math.PI * 2.05);
  ctx.quadraticCurveTo(18, -46, 26, -34);
  ctx.quadraticCurveTo(10, -38, -22, -26);
  ctx.fillStyle = puller.hair;
  ctx.fill();
  roundedRect(ctx, -25, -36, 50, 9, 4);
  ctx.fillStyle = shirt;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
  drawFace(ctx, pose.face, t + puller.phase);
  ctx.restore();
  ctx.restore();

  if (pose.arms === "up") {
    drawArm(ctx, shoulderX + 14, shoulderY, shoulderX + 58, shoulderY - 46 - wave, puller.skin, glove);
  } else {
    drawArm(ctx, shoulderX + (pose.arms === "wave" ? 14 : 0), shoulderY, hand.x, hand.y, puller.skin, glove);
  }
  ctx.restore();

  // A cheering puller lets go: the rope lies on the ground in front of them.
  if (pose.arms === "up") return { x: x + facing * 14, y: GROUND - 1, held: false };
  return { ...toScene(hand.x, hand.y), held: true };
}

function drawFlag(ctx: CanvasRenderingContext2D, x: number, side: Side, color: string) {
  ctx.fillStyle = "#9aa3ad";
  ctx.fillRect(x - 1, GROUND - 24, 2, 24);
  ctx.beginPath();
  ctx.moveTo(x, GROUND - 24);
  ctx.lineTo(x + side * 12, GROUND - 20);
  ctx.lineTo(x, GROUND - 16);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawGround(ctx: CanvasRenderingContext2D, colors: [string, string]) {
  const left = CENTRE - POND_HALF;
  const right = CENTRE + POND_HALF;
  ctx.fillStyle = "#c08d5e";
  ctx.fillRect(0, GROUND + 5, left, SCENE_HEIGHT - GROUND);
  ctx.fillRect(right, GROUND + 5, SCENE_WIDTH - right, SCENE_HEIGHT - GROUND);
  ctx.fillStyle = "#a87648";
  for (let x = 12; x < SCENE_WIDTH; x += 37) {
    if (x > left - 6 && x < right + 6) continue;
    ctx.beginPath();
    ctx.ellipse(x, GROUND + 18 + (x % 3) * 6, 3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#4cbf86";
  ctx.fillRect(0, GROUND, left, 7);
  ctx.fillRect(right, GROUND, SCENE_WIDTH - right, 7);
  ctx.fillStyle = "#93ddb4";
  ctx.fillRect(0, GROUND, left, 2);
  ctx.fillRect(right, GROUND, SCENE_WIDTH - right, 2);
  // The pond's far wall, behind anyone who falls in.
  ctx.fillStyle = "#7c5434";
  ctx.fillRect(left, GROUND + 2, right - left, SCENE_HEIGHT - GROUND);
  drawFlag(ctx, CENTRE - TRAVEL, -1, colors[0]);
  drawFlag(ctx, CENTRE + TRAVEL, 1, colors[1]);
}

function drawWater(ctx: CanvasRenderingContext2D, t: number) {
  const left = CENTRE - POND_HALF;
  const right = CENTRE + POND_HALF;
  ctx.beginPath();
  ctx.moveTo(left, WATER);
  for (let x = left; x <= right; x += 4) ctx.lineTo(x, WATER + Math.sin(x * .18 + t * 4) * 1.4);
  ctx.lineTo(right, SCENE_HEIGHT);
  ctx.lineTo(left, SCENE_HEIGHT);
  ctx.closePath();
  ctx.fillStyle = "rgba(47, 150, 214, .94)";
  ctx.fill();
  ctx.fillStyle = "rgba(138, 211, 244, .9)";
  ctx.fillRect(left, WATER + 2, right - left, 2);
  ctx.fillStyle = "#8a5a2b";
  roundedRect(ctx, left - 4, GROUND - 1, 5, SCENE_HEIGHT - GROUND + 2, 2);
  ctx.fill();
  roundedRect(ctx, right - 1, GROUND - 1, 5, SCENE_HEIGHT - GROUND + 2, 2);
  ctx.fill();
}

function strokeRope(ctx: CanvasRenderingContext2D) {
  ctx.lineCap = "round";
  ctx.strokeStyle = "#6b4a24";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#c9964f";
  ctx.lineWidth = 3.2;
  ctx.stroke();
  ctx.strokeStyle = "#ecc683";
  ctx.lineWidth = 1.1;
  ctx.setLineDash([3, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function segmentControl(from: RopePoint, to: RopePoint, t: number) {
  const tense = from.held && to.held;
  return { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + (tense ? Math.sin(t * 20) * .6 : 9) };
}

function pointOnSegment(from: RopePoint, to: RopePoint, control: { x: number; y: number }, x: number) {
  const s = to.x === from.x ? .5 : clamp01((x - from.x) / (to.x - from.x));
  return (1 - s) ** 2 * from.y + 2 * (1 - s) * s * control.y + s ** 2 * to.y;
}

function drawRope(ctx: CanvasRenderingContext2D, points: RopePoint[], knotX: number, knotColor: string, t: number) {
  const [backLeft, frontLeft, frontRight, backRight] = points;
  // Loose ends behind the back pullers.
  for (const [end, side] of [[backLeft, -1], [backRight, 1]] as const) {
    ctx.beginPath();
    ctx.moveTo(end.x, end.y);
    ctx.quadraticCurveTo(end.x + side * 14, end.y + 4, end.x + side * 22, GROUND + 1);
    strokeRope(ctx);
  }
  ctx.beginPath();
  ctx.moveTo(backLeft.x, backLeft.y);
  for (let index = 1; index < points.length; index += 1) {
    const control = segmentControl(points[index - 1], points[index], t);
    ctx.quadraticCurveTo(control.x, control.y, points[index].x, points[index].y);
  }
  strokeRope(ctx);

  // Bandana tied to the middle of the rope; it reaches a flag when a team wins.
  const knotY = pointOnSegment(frontLeft, frontRight, segmentControl(frontLeft, frontRight, t), knotX);
  ctx.save();
  ctx.translate(knotX, knotY);
  ctx.rotate(Math.sin(t * 6) * .15);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-5, 14);
  ctx.lineTo(0, 11);
  ctx.lineTo(5, 14);
  ctx.closePath();
  ctx.fillStyle = "#ffd23f";
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = knotColor;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export interface TugScene {
  setInput: (input: TugSceneInput) => void;
  destroy: () => void;
}

/**
 * Starts the scene on a canvas. With reduced motion it draws still frames
 * only when the rope changes: no idle pulling, jumps, falls or particles.
 */
export function createTugScene(canvas: HTMLCanvasElement, still: boolean): TugScene {
  const ctx = canvas.getContext("2d");
  let input: TugSceneInput | null = null;
  let shown = 0;
  let reaction: { side: Side; at: number } | null = null;
  let fallAt = Number.NEGATIVE_INFINITY;
  let splashed = true;
  let particles: Particle[] = [];
  let pixelScale = 1;
  let frame = 0;
  let last = 0;

  const now = () => performance.now() / 1000;

  function frontX(side: Side) {
    return CENTRE + side * FRONT + shown * TRAVEL;
  }

  function burst(count: number, x: number, y: number, make: () => Partial<Particle>) {
    if (still) return;
    for (let index = 0; index < count; index += 1) {
      particles.push({ x, y, vx: 0, vy: 0, size: 2, color: "#fff", gravity: 100, life: 1, fade: 1.4, spin: 0, square: false, ...make() });
    }
  }

  function dust(side: Side) {
    burst(10, frontX(side), GROUND, () => ({ x: frontX(side) + (Math.random() - .5) * 26, vx: (Math.random() - .5) * 60, vy: -Math.random() * 34 - 8, size: Math.random() * 2.6 + 1.4, color: "rgba(176, 140, 100, .75)", gravity: 90 }));
  }

  function confetti(side: Side, colors: [string, string]) {
    const palette = [colors[side === -1 ? 0 : 1], "#ffd23f", "#34bf93", "#ffffff"];
    burst(36, frontX(side), GROUND - 60, () => ({ vx: (Math.random() - .5) * 140, vy: -Math.random() * 120 - 40, size: Math.random() * 2.4 + 1.8, color: palette[Math.floor(Math.random() * palette.length)], gravity: 120, fade: .55, spin: Math.random() * 6, square: true }));
  }

  function moodFor(puller: Puller, t: number): { mood: Mood; reaction: number } {
    if (!input) return { mood: "pull", reaction: 0 };
    if (input.winnerSide) return { mood: puller.side === input.winnerSide ? "victory" : puller.slot === 0 ? "splash" : "slump", reaction: 0 };
    if (input.finished) return { mood: input.leaderSide === 0 ? "rest" : puller.side === input.leaderSide ? "victory" : "slump", reaction: 0 };
    if (reaction && t - reaction.at < REACTION_SECONDS) {
      return { mood: puller.side === reaction.side ? "heave" : "stumble", reaction: Math.sin(((t - reaction.at) / REACTION_SECONDS) * Math.PI) };
    }
    return { mood: "pull", reaction: 0 };
  }

  function draw(t: number) {
    if (!ctx || !input) return;
    ctx.setTransform(pixelScale, 0, 0, pixelScale, 0, 0);
    ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    drawGround(ctx, input.colors);

    const hands = new Map<Puller, RopePoint>();
    for (const puller of PULLERS) {
      const { mood, reaction: amount } = moodFor(puller, t);
      const pose = poseFor(mood, still ? 0 : t, puller.phase, amount);
      const color = input.colors[puller.side === -1 ? 0 : 1];
      let x = CENTRE + puller.side * (FRONT + puller.slot * GAP) + shown * TRAVEL;
      let y = GROUND;
      let tilt = 0;
      if (mood === "splash") {
        // Pulled off the bank: stagger to the middle, tip over and drop in.
        const progress = clamp01((t - fallAt) / FALL_SECONDS);
        const facing = -puller.side;
        x += (CENTRE - x) * easeOut(clamp01(progress / .55));
        y = progress < .45 ? GROUND : GROUND + ((progress - .45) / .55) ** 2 * 36;
        if (progress >= 1 && !still) y += Math.sin(t * 3) * 1.5;
        tilt = facing * .6 * Math.sin(clamp01(progress / .7) * Math.PI);
        if (!splashed && progress >= .7) {
          splashed = true;
          burst(14, CENTRE, WATER, () => ({ x: CENTRE + (Math.random() - .5) * 30, vx: (Math.random() - .5) * 80, vy: -Math.random() * 90 - 30, size: Math.random() * 2 + 1.5, color: "#8ad3f4", gravity: 260 }));
        }
      }
      hands.set(puller, drawPuller(ctx, puller, pose, color, x, y, tilt, still ? 0 : t));
    }

    drawWater(ctx, still ? 0 : t);
    const points = PULLERS.map((puller) => hands.get(puller)!);
    const leader = input.leaderSide === 0 ? "#ffffff" : input.colors[input.leaderSide === -1 ? 0 : 1];
    drawRope(ctx, points, CENTRE + shown * TRAVEL, leader, still ? 0 : t);
    // Gloves over the rope, so the hands grip it.
    points.forEach((point, index) => {
      if (!point.held) return;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.scale(FIGURE_SCALE, FIGURE_SCALE);
      drawGlove(ctx, 0, 0, tint(input!.colors[PULLERS[index].side === -1 ? 0 : 1], -.25));
      ctx.restore();
    });

    for (const particle of particles) {
      ctx.globalAlpha = clamp01(particle.life);
      ctx.fillStyle = particle.color;
      if (particle.square) {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.spin * t);
        ctx.fillRect(-particle.size / 2, -particle.size / 4, particle.size, particle.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size * clamp01(particle.life), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(stamp: number) {
    const t = stamp / 1000;
    const delta = Math.min(.05, Math.max(0, t - last));
    last = t;
    if (input) shown += (input.pull - shown) * Math.min(1, delta * 4);
    particles = particles.filter((particle) => {
      particle.life -= delta * particle.fade;
      particle.vy += particle.gravity * delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      return particle.life > 0;
    });
    draw(t);
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.width = width;
    canvas.height = Math.max(1, Math.round(width * (SCENE_HEIGHT / SCENE_WIDTH)));
    pixelScale = width / SCENE_WIDTH;
    if (still) draw(0);
  }

  const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
  observer?.observe(canvas);
  resize();
  if (!still) {
    last = now();
    frame = requestAnimationFrame(tick);
  }

  return {
    setInput(next) {
      const previous = input;
      input = next;
      if (!previous || still) {
        // First frame, or no motion: show the rope where it is, any fall already over.
        shown = next.pull;
        if (!previous && (next.winnerSide || (next.finished && next.leaderSide))) confetti((next.winnerSide || next.leaderSide) as Side, next.colors);
        if (still) draw(0);
        return;
      }
      const t = now();
      if (next.winnerSide && !previous.winnerSide) {
        fallAt = t;
        splashed = false;
        confetti(next.winnerSide, next.colors);
      } else if (next.finished && !previous.finished && next.leaderSide) {
        confetti(next.leaderSide, next.colors);
      } else if (next.itemId !== previous.itemId && next.lastMove !== 0 && !next.finished) {
        const side: Side = next.lastMove < 0 ? -1 : 1;
        reaction = { side, at: t };
        dust(side);
      }
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    },
  };
}
