import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function compileModule(path, replacements = []) {
  let source = await readFile(new URL(path, import.meta.url), "utf8");
  for (const [from, to] of replacements) source = source.replace(from, to);
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`;
}

const gameEngineUrl = await compileModule("../src/lib/game-engine.ts");
const arcadeUrl = await compileModule("../src/lib/arcade-engine.ts", [
  ['from "./game-engine"', `from "${gameEngineUrl}"`],
]);
const mazeChaseUrl = await compileModule("../src/lib/maze-chase.ts", [
  ['from "./arcade-engine"', `from "${arcadeUrl}"`],
]);
const arcade = await import(arcadeUrl);
const mazeChase = await import(mazeChaseUrl);
const wordMazeCss = await readFile(new URL("../src/app/word-maze.css", import.meta.url), "utf8");

const items = [
  { id: "a", prompt: "watch TV", answer: "", example: "Marcel watches TV every evening.", gapSentence: "Marcel _____ every evening." },
  { id: "b", prompt: "have breakfast", answer: "", example: "Anna has breakfast at seven.", gapSentence: "Anna _____ at seven." },
  { id: "c", prompt: "go to school", answer: "", example: "Leo goes to school by bus.", gapSentence: "Leo _____ by bus." },
  { id: "d", prompt: "study English", answer: "", example: "Mia studies English after lunch.", gapSentence: "Mia _____ after lunch." },
];

const round = arcade.buildArcadeRound(items[0], items, 4, () => 0.42);
assert.equal(round.correctAnswer, "watches TV");
assert.equal(round.prompt, "Marcel _____ every evening.");
assert.ok(round.options.includes("watches TV"));
assert.equal(new Set(round.options).size, round.options.length);
assert.ok(round.options.length >= 3 && round.options.length <= 4);

const rounds = arcade.buildArcadeRounds(items, 3, () => 0.31);
assert.equal(rounds.length, 4);
for (const candidate of rounds) assert.ok(candidate.options.includes(candidate.correctAnswer));

assert.equal(arcade.WORD_MAZE_TEMPLATES.length, 6);
assert.equal(new Set(arcade.WORD_MAZE_TEMPLATES.map((template) => template.id)).size, 6);

// Word Maze must adapt to viewport height, not only viewport width. Laptop
// layouts keep controls beside the board so the prompt and full maze remain
// visible together, while short/mobile viewports receive tighter fallbacks.
assert.match(wordMazeCss, /grid-template-areas:/, "desktop Word Maze should place controls beside the maze");
assert.match(wordMazeCss, /@media \(max-height: 900px\)/, "Word Maze should have a laptop-height breakpoint");
assert.match(wordMazeCss, /78dvh/, "Word Maze board sizing should respond to dynamic viewport height");
assert.match(wordMazeCss, /@media \(max-width: 620px\) and \(max-height: 720px\)/, "Word Maze should compact short mobile screens");
assert.match(wordMazeCss, /55dvh/, "short mobile Word Maze should reserve vertical space for prompt and controls");

function key(position) { return `${position.x},${position.y}`; }

const CORRIDOR = /[.S]/;
const neighbours = ({ x, y }) => [{ x, y: y - 1 }, { x: x + 1, y }, { x, y: y + 1 }, { x: x - 1, y }];
function corridorDistances(map, from) {
  const distance = new Map([[key(from), 0]]);
  const queue = [from];
  while (queue.length) {
    const current = queue.shift();
    for (const next of neighbours(current)) {
      if (!CORRIDOR.test(map[next.y]?.[next.x] ?? "#") || distance.has(key(next))) continue;
      distance.set(key(next), distance.get(key(current)) + 1);
      queue.push(next);
    }
  }
  return distance;
}

// Every map: hero starts in the centre, three walled answer chambers with one
// doorway each, corridors that all loop (no dead ends to get trapped in) and
// doorways at a similar walk from the centre.
for (const template of arcade.WORD_MAZE_TEMPLATES) {
  const { map } = template;
  const width = map[0].length;
  assert.ok(map.length >= 13 && width >= 17, `${template.id} should be a big map`);
  assert.ok(map.every((row) => row.length === width), `${template.id} rows should have equal width`);
  const start = arcade.mazeStart(map);
  assert.deepEqual(start, { x: Math.floor(width / 2), y: Math.floor(map.length / 2) }, `${template.id} hero should start in the centre`);

  const reachable = arcade.reachableMazePositions(map, start);
  const openCells = map.flatMap((row, y) => [...row].map((cell, x) => (cell === "#" ? null : { x, y }))).filter(Boolean);
  assert.equal(reachable.length, openCells.length, `${template.id} should be one connected maze`);

  const corridors = openCells.filter((cell) => CORRIDOR.test(map[cell.y][cell.x]));
  for (const cell of corridors) {
    const exits = neighbours(cell).filter((next) => CORRIDOR.test(map[next.y]?.[next.x] ?? "#")).length;
    assert.ok(exits >= 2, `${template.id} corridor ${key(cell)} should not be a dead end`);
  }
  for (const corner of [{ x: 1, y: 1 }, { x: width - 2, y: 1 }, { x: 1, y: map.length - 2 }, { x: width - 2, y: map.length - 2 }]) {
    assert.ok(CORRIDOR.test(map[corner.y][corner.x]), `${template.id} corner ${key(corner)} should be a corridor for a monster`);
  }

  const chambers = arcade.mazeChambers(map);
  assert.equal(chambers.length, 3, `${template.id} should have three chambers`);
  const distances = corridorDistances(map, start);
  const doorWalks = [];
  for (const chamber of chambers) {
    assert.ok(chamber.bounds.width >= 3 && chamber.bounds.height >= 2, `${template.id} chamber should fit an answer`);
    assert.equal(chamber.cells.length, chamber.bounds.width * chamber.bounds.height, `${template.id} chamber should be a rectangle`);
    const inside = new Set([...chamber.cells, chamber.door].map(key));
    const openings = [...chamber.cells, chamber.door].flatMap(neighbours)
      .filter((next) => !inside.has(key(next)) && map[next.y][next.x] !== "#");
    assert.equal(openings.length, 1, `${template.id} chamber should have exactly one doorway`);
    assert.ok(neighbours(chamber.door).some((next) => inside.has(key(next))), `${template.id} doorway should open into its chamber`);
    doorWalks.push(distances.get(key(openings[0])));
  }
  assert.ok(Math.min(...doorWalks) >= 6, `${template.id} chambers should not sit next to the start`);
  assert.ok(Math.max(...doorWalks) - Math.min(...doorWalks) <= 4, `${template.id} chambers should be a similar walk away`);
}

// Consecutive levels use different maps, one chamber per option, monsters in
// the corners that never walk into a chamber, and a faster chase later on.
const levelRounds = Array.from({ length: 8 }, (_, index) => rounds[index % rounds.length]);
const levels = levelRounds.map((candidate, index) => arcade.buildMazeLevel(candidate, index, () => 0.37));
assert.equal(new Set(levels.slice(0, 6).map((level) => level.id.split("-").slice(1).join("-"))).size, 6);
for (const level of levels) {
  assert.equal(level.chambers.length, 3);
  const width = level.map[0].length;
  const corners = new Set([key({ x: 1, y: 1 }), key({ x: width - 2, y: 1 }), key({ x: 1, y: level.map.length - 2 }), key({ x: width - 2, y: level.map.length - 2 })]);
  for (const monster of level.monsters) assert.ok(corners.has(key(monster.position)), "monsters start in a corner");
  assert.equal(new Set(level.monsters.map((monster) => key(monster.position))).size, level.monsters.length);
  for (const chamber of level.chambers) {
    for (const cell of [...chamber.cells, chamber.door]) {
      assert.equal(arcade.isMazeOpen(cell, level.map), true, "the hero can walk into a chamber");
      assert.equal(arcade.isMazeOpen(cell, level.monsterMap), false, "monsters cannot walk into a chamber");
    }
  }
}
assert.equal(levels[0].monsters.length, 1);
assert.equal(levels[2].monsters.length, 2);
assert.equal(levels[6].monsters.length, 3);
assert.ok(levels[0].monsterIntervalMs > levels[3].monsterIntervalMs);
assert.ok(levels[3].monsterIntervalMs > levels[6].monsterIntervalMs);

// A round with two options bricks up the third chamber.
const twoOptionLevel = arcade.buildMazeLevel({ ...rounds[0], options: rounds[0].options.slice(0, 2) }, 0, () => 0.37);
assert.equal(twoOptionLevel.chambers.length, 2);
const sealed = arcade.mazeChambers(arcade.WORD_MAZE_TEMPLATES[0].map)[2];
assert.equal(arcade.isMazeOpen(sealed.door, twoOptionLevel.map), false);

// Movement respects walls; the doorway and the room floor both count as the chamber.
const first = levels[0];
for (let index = 0; index < first.chambers.length; index += 1) {
  assert.equal(arcade.mazeChamberIndex(first.chambers[index].door, first.chambers), index);
  assert.equal(arcade.mazeChamberIndex(first.chambers[index].cells[0], first.chambers), index);
}
assert.equal(arcade.mazeChamberIndex(first.start, first.chambers), -1);

// Chasers take a legal first step along a route toward the player.
const monster = first.monsters[0];
const chaseStep = arcade.nextMazeMonsterStep(first.monsterMap, monster.position, first.start);
assert.equal(arcade.isMazeOpen(chaseStep, first.monsterMap), true);
const movementDistance = Math.abs(chaseStep.x - monster.position.x) + Math.abs(chaseStep.y - monster.position.y);
assert.ok(movementDistance <= 1, "Monster should move at most one maze cell per tick");

// Once inside a corridor, a monster must finish the corridor before changing
// its mind. It may recalculate and turn back only after reaching the junction.
const commitmentMap = [
  "#########",
  "#.......#",
  "###.#####",
  "#...#####",
  "#########",
];
const corridorStep = mazeChase.nextCommittedMazeMonsterStep(
  commitmentMap,
  { x: 2, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: 1 },
);
assert.deepEqual(corridorStep, { x: 3, y: 1 }, "Monster should not U-turn in the middle of a corridor");

const junctionDecision = mazeChase.nextCommittedMazeMonsterStep(
  commitmentMap,
  { x: 3, y: 1 },
  { x: 2, y: 1 },
  { x: 1, y: 1 },
);
assert.deepEqual(junctionDecision, { x: 2, y: 1 }, "Monster may recalculate its route at a junction");

console.log("ClassPlay Arcade engine regression tests passed.");
