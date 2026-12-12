// Procedural maze building: a recursive backtracker carves the corridors,
// a handful of extra walls are knocked through to make loops (so a wrong
// turn can be recovered from, at a cost), and the key, exit portal, lantern
// checkpoints and cracked walls are placed by walking the solution path.

import { makeSeededRandom, randomInt, shuffledCopy } from './rng.js';

export const DIRECTIONS = [
  { name: 'north', dx: 0, dy: -1, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, opposite: 1 },
];

export function cellIndex(maze, x, y) {
  return y * maze.width + x;
}

export function insideMaze(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height;
}

function blankMaze(width, height) {
  const cells = [];
  for (let i = 0; i < width * height; i++) {
    cells.push({ walls: [true, true, true, true], visited: false });
  }
  return { width, height, cells, crackedWalls: new Set() };
}

function carvePassage(maze, x, y, dirIndex) {
  const dir = DIRECTIONS[dirIndex];
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  maze.cells[cellIndex(maze, x, y)].walls[dirIndex] = false;
  maze.cells[cellIndex(maze, nx, ny)].walls[dir.opposite] = false;
}

function carveWithBacktracker(maze, random) {
  const stack = [{ x: 0, y: 0 }];
  maze.cells[0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = current.x + DIRECTIONS[d].dx;
      const ny = current.y + DIRECTIONS[d].dy;
      if (insideMaze(maze, nx, ny) && !maze.cells[cellIndex(maze, nx, ny)].visited) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const chosen = options[randomInt(random, options.length)];
    carvePassage(maze, current.x, current.y, chosen);
    const next = { x: current.x + DIRECTIONS[chosen].dx, y: current.y + DIRECTIONS[chosen].dy };
    maze.cells[cellIndex(maze, next.x, next.y)].visited = true;
    stack.push(next);
  }
}

function knockThroughLoops(maze, random, loopCount) {
  let knocked = 0;
  let guard = 0;
  while (knocked < loopCount && guard < loopCount * 40) {
    guard++;
    const x = 1 + randomInt(random, maze.width - 2);
    const y = 1 + randomInt(random, maze.height - 2);
    const d = randomInt(random, 4);
    if (maze.cells[cellIndex(maze, x, y)].walls[d]) {
      carvePassage(maze, x, y, d);
      knocked++;
    }
  }
}

export function openNeighbours(maze, x, y) {
  const result = [];
  const cell = maze.cells[cellIndex(maze, x, y)];
  for (let d = 0; d < 4; d++) {
    if (!cell.walls[d]) {
      result.push({ x: x + DIRECTIONS[d].dx, y: y + DIRECTIONS[d].dy, dir: d });
    }
  }
  return result;
}

export function findPath(maze, from, to) {
  const startKey = cellIndex(maze, from.x, from.y);
  const goalKey = cellIndex(maze, to.x, to.y);
  const cameFrom = new Map([[startKey, -1]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length > 0) {
    const current = queue.shift();
    if (cellIndex(maze, current.x, current.y) === goalKey) break;
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellIndex(maze, next.x, next.y);
      if (!cameFrom.has(key)) {
        cameFrom.set(key, cellIndex(maze, current.x, current.y));
        queue.push(next);
      }
    }
  }
  if (!cameFrom.has(goalKey)) return [];
  const path = [];
  let cursor = goalKey;
  while (cursor !== -1) {
    path.push({ x: cursor % maze.width, y: Math.floor(cursor / maze.width) });
    cursor = cameFrom.get(cursor);
  }
  return path.reverse();
}

export function distancesFrom(maze, from) {
  const dist = new Array(maze.width * maze.height).fill(-1);
  dist[cellIndex(maze, from.x, from.y)] = 0;
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length > 0) {
    const current = queue.shift();
    const here = dist[cellIndex(maze, current.x, current.y)];
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const key = cellIndex(maze, next.x, next.y);
      if (dist[key] === -1) {
        dist[key] = here + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

function farthestCell(maze, dist, avoid) {
  let best = { x: maze.width - 1, y: maze.height - 1 };
  let bestDist = -1;
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (avoid.has(cellIndex(maze, x, y))) continue;
      const d = dist[cellIndex(maze, x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

function markCrackedWalls(maze, random, count) {
  let marked = 0;
  let guard = 0;
  while (marked < count && guard < count * 60) {
    guard++;
    const x = 1 + randomInt(random, maze.width - 2);
    const y = 1 + randomInt(random, maze.height - 2);
    const d = randomInt(random, 4);
    if (!maze.cells[cellIndex(maze, x, y)].walls[d]) continue;
    const key = `${x},${y},${d}`;
    if (maze.crackedWalls.has(key)) continue;
    maze.crackedWalls.add(key);
    maze.crackedWalls.add(`${x + DIRECTIONS[d].dx},${y + DIRECTIONS[d].dy},${DIRECTIONS[d].opposite}`);
    marked++;
  }
}

export function generateMaze(level, seedOverride) {
  const random = makeSeededRandom(seedOverride ?? level.seed);
  const maze = blankMaze(level.width, level.height);
  carveWithBacktracker(maze, random);
  knockThroughLoops(maze, random, level.loops);
  markCrackedWalls(maze, random, level.breaks * 2);

  const start = { x: 0, y: level.height - 1 };
  const fromStart = distancesFrom(maze, start);
  const exit = farthestCell(maze, fromStart, new Set([cellIndex(maze, start.x, start.y)]));

  // The brass key sits in a dead end away from the direct route, so fetching
  // it is a real detour rather than a step on the way out.
  const solution = findPath(maze, start, exit);
  const onSolution = new Set(solution.map((c) => cellIndex(maze, c.x, c.y)));
  const deadEnds = [];
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const open = openNeighbours(maze, x, y).length;
      if (open === 1 && !onSolution.has(cellIndex(maze, x, y))) deadEnds.push({ x, y });
    }
  }
  const keyCandidates = shuffledCopy(random, deadEnds.length > 0 ? deadEnds : solution.slice(2, -2));
  keyCandidates.sort((a, b) => fromStart[cellIndex(maze, b.x, b.y)] - fromStart[cellIndex(maze, a.x, a.y)]);
  const key = keyCandidates[Math.min(1, keyCandidates.length - 1)] ?? solution[Math.floor(solution.length / 2)];

  // Lantern checkpoints roughly a third and two thirds along the solution.
  const checkpoints = [0.34, 0.68].map((fraction) => {
    const cell = solution[Math.floor(solution.length * fraction)];
    return { x: cell.x, y: cell.y, lit: false };
  });

  return { maze, start, exit, key, solution, checkpoints, random };
}
