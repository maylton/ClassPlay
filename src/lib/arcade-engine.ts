import { buildChoiceOptions, sentenceGapAnswer, shuffle } from "./game-engine";
import type { ActivityItem } from "./types";

export type ArcadeRound = {
  itemId: string;
  prompt: string;
  correctAnswer: string;
  options: string[];
};

export type MazePosition = { x: number; y: number };
export type MazeDirection = "up" | "down" | "left" | "right";
export type MazeMonsterKind = "crawler" | "spark" | "shade";

export type MazeTemplate = {
  id: string;
  map: readonly string[];
};

/** A walled room with one doorway; the answer is written inside it. */
export type MazeChamber = {
  door: MazePosition;
  cells: MazePosition[];
  bounds: { x: number; y: number; width: number; height: number };
};

export type MazeMonster = {
  id: string;
  kind: MazeMonsterKind;
  position: MazePosition;
};

export type MazeLevel = {
  id: string;
  /** What the player walks on: corridors plus the chambers in play. */
  map: readonly string[];
  /** What monsters walk on: corridors only, so they never block a chamber. */
  monsterMap: readonly string[];
  start: MazePosition;
  chambers: MazeChamber[];
  monsters: MazeMonster[];
  monsterIntervalMs: number;
};

/*
 * Word Maze layouts (19 × 15). Legend: "#" wall, "." corridor, "S" the hero's
 * start in the centre, "a"/"b"/"c" the inside of an answer chamber and
 * "A"/"B"/"C" its single doorway. Monsters start in the four corners. Every
 * corridor is part of a loop (no dead ends), so the hero can always run
 * around a monster, and each doorway is a similar walk from the centre.
 */
export const WORD_MAZE_TEMPLATES: readonly MazeTemplate[] = [
  {
    id: "north-hall",
    map: [
      "###################",
      "#.....##aaa##.....#",
      "#.###.##aaa##.###.#",
      "#.....##aaa##.....#",
      "#####.###A###.#####",
      "#####.........#####",
      "#bbb#.#.#####.#ccc#",
      "#bbbB...#S..#.Cccc#",
      "#bbb###.#.#.#.#ccc#",
      "#####.....#...#####",
      "#####.###.###.#####",
      "#...#...#.........#",
      "#.#.#.#.#####.#.#.#",
      "#.....#...........#",
      "###################",
    ],
  },
  {
    id: "south-hall",
    map: [
      "###################",
      "#.................#",
      "#.#.###.###.#####.#",
      "#.........#.......#",
      "#####.###.###.#####",
      "#####...#.....#####",
      "#bbb#.#.#.#.###ccc#",
      "#bbbB.#..S#...Cccc#",
      "#bbb#.#####.#.#ccc#",
      "#####.........#####",
      "#####.###A###.#####",
      "#.....##aaa##.....#",
      "#.#.#.##aaa##.#.#.#",
      "#.....##aaa##.....#",
      "###################",
    ],
  },
  {
    id: "west-wing",
    map: [
      "###################",
      "#.....##aaa##.....#",
      "#.###.##aaa##.#.#.#",
      "#.....##aaa##...#.#",
      "#####.###A###.###.#",
      "#####.........#...#",
      "#ccc#.#.###.#.#.#.#",
      "#cccC.#..S....#.#.#",
      "#ccc#.#.###.#.#.#.#",
      "#####.........#...#",
      "#####.###B###.#.###",
      "#.....##bbb##.....#",
      "#.###.##bbb##.###.#",
      "#.....##bbb##.....#",
      "###################",
    ],
  },
  {
    id: "east-wing",
    map: [
      "###################",
      "#.....##aaa##.....#",
      "#.###.##aaa##.#.#.#",
      "#.....##aaa##.#...#",
      "#.#.#.###A###.#####",
      "#...#.......#.#####",
      "#.#.#######.#.#ccc#",
      "#...#....S..#.Cccc#",
      "#.###.#.###.#.#ccc#",
      "#...#.#.......#####",
      "###.#.###B###.#####",
      "#.....##bbb##.....#",
      "#.###.##bbb##.#.#.#",
      "#.....##bbb##.....#",
      "###################",
    ],
  },
  {
    id: "crown",
    map: [
      "###################",
      "#.....##aaa##.....#",
      "#.#.#.##aaa##.###.#",
      "#.....##aaa##.....#",
      "#####.###A###.#####",
      "#####.........#####",
      "#bbb#.#####.#.#ccc#",
      "#bbbB.#..S..#.Cccc#",
      "#bbb#.#.###.#.#ccc#",
      "#####...#.....#####",
      "#####.###.###.#####",
      "#...#.............#",
      "#.#.###.#########.#",
      "#.................#",
      "###################",
    ],
  },
  {
    id: "cellar",
    map: [
      "###################",
      "#.........#.......#",
      "#.###.###.#.#.#.#.#",
      "#.....#.....#.....#",
      "#####.#.#.###.#####",
      "#####...#...#.#####",
      "#bbb#.#.#.#.#.#ccc#",
      "#bbbB.#..S#...Cccc#",
      "#bbb#.#####.###ccc#",
      "#####.........#####",
      "#####.###A###.#####",
      "#.....##aaa##.#...#",
      "#.#.#.##aaa##.#.#.#",
      "#.....##aaa##.....#",
      "###################",
    ],
  },
] as const;

const CHAMBER_KEYS = ["a", "b", "c"] as const;
const CORRIDOR = /[.S]/;

function positionKey(position: MazePosition) {
  return `${position.x},${position.y}`;
}

function samePosition(left: MazePosition, right: MazePosition) {
  return left.x === right.x && left.y === right.y;
}

export function buildArcadeRound(
  item: ActivityItem,
  items: readonly ActivityItem[],
  optionCount: number,
  random: () => number = Math.random,
): ArcadeRound {
  const correctAnswer = sentenceGapAnswer(item);
  const fallbackDistractors = items
    .filter((candidate) => candidate.id !== item.id)
    .map(sentenceGapAnswer);
  const options = buildChoiceOptions(
    correctAnswer,
    item.distractors ?? [],
    fallbackDistractors,
    optionCount,
    random,
    item.acceptedAnswers,
  );

  return {
    itemId: item.id,
    prompt: item.gapSentence ?? item.example ?? item.prompt,
    correctAnswer,
    options,
  };
}

export function buildArcadeRounds(
  items: readonly ActivityItem[],
  optionCount: number,
  random: () => number = Math.random,
) {
  return shuffle(items, random).map((item) => buildArcadeRound(item, items, optionCount, random));
}

export function isMazeOpen(position: MazePosition, map: readonly string[]) {
  const row = map[position.y];
  if (!row) return false;
  const cell = row[position.x];
  return Boolean(cell && cell !== "#");
}

export function moveMazePlayer(position: MazePosition, direction: MazeDirection, map: readonly string[]): MazePosition {
  const delta = direction === "up" ? { x: 0, y: -1 }
    : direction === "down" ? { x: 0, y: 1 }
      : direction === "left" ? { x: -1, y: 0 }
        : { x: 1, y: 0 };
  const next = { x: position.x + delta.x, y: position.y + delta.y };
  return isMazeOpen(next, map) ? next : position;
}

export function mazeStart(map: readonly string[]): MazePosition {
  for (let y = 0; y < map.length; y += 1) {
    const x = map[y].indexOf("S");
    if (x >= 0) return { x, y };
  }
  return { x: Math.floor((map[0]?.length ?? 0) / 2), y: Math.floor(map.length / 2) };
}

/** The template's chambers, in a/b/c order. */
export function mazeChambers(map: readonly string[]): MazeChamber[] {
  return CHAMBER_KEYS.flatMap((key) => {
    const cells: MazePosition[] = [];
    let door: MazePosition | null = null;
    map.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === key) cells.push({ x, y });
      if (cell === key.toUpperCase()) door = { x, y };
    }));
    if (!cells.length || !door) return [];
    const xs = cells.map((cell) => cell.x);
    const ys = cells.map((cell) => cell.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return [{ door, cells, bounds: { x, y, width: Math.max(...xs) - x + 1, height: Math.max(...ys) - y + 1 } }];
  });
}

/** Index of the chamber the position is in (doorway included), or -1. */
export function mazeChamberIndex(position: MazePosition, chambers: readonly MazeChamber[]) {
  return chambers.findIndex((chamber) => samePosition(chamber.door, position)
    || chamber.cells.some((cell) => samePosition(cell, position)));
}

export function reachableMazePositions(map: readonly string[], start: MazePosition) {
  const directions: MazeDirection[] = ["up", "right", "down", "left"];
  if (!isMazeOpen(start, map)) return [];
  const queue = [start];
  const seen = new Set([positionKey(start)]);
  const positions = [start];
  while (queue.length) {
    const current = queue.shift();
    if (!current) break;
    for (const direction of directions) {
      const next = moveMazePlayer(current, direction, map);
      const key = positionKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      positions.push(next);
      queue.push(next);
    }
  }
  return positions;
}

export function mazeMonsterProfile(levelIndex: number) {
  if (levelIndex < 2) return { count: 1, intervalMs: 1050, kinds: ["crawler"] as MazeMonsterKind[] };
  if (levelIndex < 4) return { count: 2, intervalMs: 850, kinds: ["crawler", "spark"] as MazeMonsterKind[] };
  if (levelIndex < 6) return { count: 2, intervalMs: 690, kinds: ["spark", "shade"] as MazeMonsterKind[] };
  return { count: 3, intervalMs: Math.max(430, 590 - (levelIndex - 6) * 30), kinds: ["shade", "spark", "crawler"] as MazeMonsterKind[] };
}

/** The four corners of the map, in random order. */
function cornerSpawns(map: readonly string[], random: () => number) {
  const width = map[0]?.length ?? 0;
  const height = map.length;
  const corners = [
    { x: 1, y: 1 },
    { x: width - 2, y: 1 },
    { x: 1, y: height - 2 },
    { x: width - 2, y: height - 2 },
  ].filter((corner) => CORRIDOR.test(map[corner.y]?.[corner.x] ?? "#"));
  return shuffle(corners, random);
}

export function buildMazeLevel(round: ArcadeRound, levelIndex: number, random: () => number = Math.random): MazeLevel {
  const template = WORD_MAZE_TEMPLATES[levelIndex % WORD_MAZE_TEMPLATES.length];
  const allChambers = mazeChambers(template.map);
  const inPlay = Math.min(round.options.length, allChambers.length);
  // Chambers without an option are bricked up; monsters see every chamber as wall.
  const unused = new Set(CHAMBER_KEYS.slice(inPlay).flatMap((key) => [key, key.toUpperCase()]));
  const map = template.map.map((row) => [...row].map((cell) => (unused.has(cell) ? "#" : cell)).join(""));
  const monsterMap = template.map.map((row) => [...row].map((cell) => (CORRIDOR.test(cell) ? cell : "#")).join(""));
  const profile = mazeMonsterProfile(levelIndex);
  const monsters = cornerSpawns(template.map, random).slice(0, profile.count).map((position, index): MazeMonster => ({
    id: `monster-${levelIndex}-${index}`,
    kind: profile.kinds[index % profile.kinds.length],
    position,
  }));

  return {
    id: `${levelIndex + 1}-${template.id}`,
    map,
    monsterMap,
    start: mazeStart(template.map),
    chambers: allChambers.slice(0, inPlay),
    monsters,
    monsterIntervalMs: profile.intervalMs,
  };
}

export function nextMazeMonsterStep(
  map: readonly string[],
  from: MazePosition,
  target: MazePosition,
  occupied: readonly MazePosition[] = [],
): MazePosition {
  if (samePosition(from, target)) return from;
  const directions: MazeDirection[] = ["up", "left", "right", "down"];
  const blocked = new Set(occupied.map(positionKey));
  blocked.delete(positionKey(target));
  const queue: Array<{ position: MazePosition; firstStep: MazePosition }> = [];
  const seen = new Set([positionKey(from)]);

  for (const direction of directions) {
    const next = moveMazePlayer(from, direction, map);
    const key = positionKey(next);
    if (samePosition(next, from) || blocked.has(key) || seen.has(key)) continue;
    if (samePosition(next, target)) return next;
    seen.add(key);
    queue.push({ position: next, firstStep: next });
  }

  while (queue.length) {
    const current = queue.shift();
    if (!current) break;
    for (const direction of directions) {
      const next = moveMazePlayer(current.position, direction, map);
      const key = positionKey(next);
      if (samePosition(next, current.position) || blocked.has(key) || seen.has(key)) continue;
      if (samePosition(next, target)) return current.firstStep;
      seen.add(key);
      queue.push({ position: next, firstStep: current.firstStep });
    }
  }

  return from;
}
