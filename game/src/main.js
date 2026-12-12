// Lumen Keeper game loop: state, movement with smooth tweening between
// cells, pickups, tools, warden tolls, level flow, and the deterministic
// screenshot scenes used to show the game honestly in stills.

import { DIRECTIONS, cellIndex, findPath, generateMaze } from './maze-generator.js';
import { levelByIndex, LEVELS } from './levels.js';
import { createInput } from './input.js';
import { flareBrightness, makeFlare, makeMotes, spawnWardens, updateMotes, updateWarden, wardenRenderPosition } from './entities.js';
import { drawScene, VIEW_WIDTH, VIEW_HEIGHT } from './renderer.js';
import { drawHud, drawLevelComplete, drawPauseScreen, drawTitleScreen } from './hud.js';
import * as sound from './audio.js';
import { makeSeededRandom } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const shotSeed = Number(params.get('seed') || 7);

let state = null;
let mode = 'title';
let lastTimestamp = performance.now();
let clockSeconds = 0;
let bumpCooldownUntil = 0;
let wardenGraceUntil = 0;

function revealAround(cell, radius) {
  const { maze } = state;
  for (let y = Math.max(0, cell.y - radius); y <= Math.min(maze.height - 1, cell.y + radius); y++) {
    for (let x = Math.max(0, cell.x - radius); x <= Math.min(maze.width - 1, cell.x + radius); x++) {
      if (Math.hypot(x - cell.x, y - cell.y) <= radius + 0.4) {
        state.seen.add(cellIndex(maze, x, y));
      }
    }
  }
}

function showToast(text, seconds = 2.6) {
  state.toast = { text, until: clockSeconds + seconds };
}

function startLevel(levelIndex, seedOverride) {
  const level = levelByIndex(levelIndex);
  const generated = generateMaze(level, seedOverride);
  const totalSeconds = state && levelIndex > 0 ? state.totalSeconds : 0;
  state = {
    levelIndex,
    level,
    maze: generated.maze,
    start: generated.start,
    exit: generated.exit,
    key: generated.key,
    solution: generated.solution,
    checkpoints: generated.checkpoints,
    random: generated.random,
    player: {
      cell: { ...generated.start },
      fromCell: { ...generated.start },
      toCell: { ...generated.start },
      renderX: generated.start.x,
      renderY: generated.start.y,
      moveProgress: 1,
      moveSeconds: 0.16,
      facing: 1,
      moving: false,
    },
    wardens: spawnWardens(generated.maze, level.wardens, generated.random, generated.start),
    flares: [],
    flaresLeft: level.flares,
    breaksLeft: level.breaks,
    hasKey: false,
    keyTaken: false,
    seen: new Set(),
    steps: 0,
    elapsedSeconds: 0,
    penaltySeconds: 0,
    totalSeconds,
    stamina: 1,
    hurtFlash: 0,
    toast: null,
    autoPath: [],
    respawnCell: { ...generated.start },
    motes: makeMotes(70, makeSeededRandom(level.seed + 99)),
    camera: { x: generated.start.x, y: generated.start.y, cellSize: level.width <= 19 ? 46 : 42 },
  };
  revealAround(state.player.cell, 3);
  snapCameraToPlayer();
}

function snapCameraToPlayer() {
  state.camera.x = state.player.renderX;
  state.camera.y = state.player.renderY;
  clampCamera();
}

function clampCamera() {
  const { maze, camera } = state;
  const halfW = VIEW_WIDTH / camera.cellSize / 2;
  const halfH = VIEW_HEIGHT / camera.cellSize / 2;
  camera.x = maze.width <= halfW * 2
    ? (maze.width - 1) / 2
    : Math.max(halfW - 1.2, Math.min(maze.width - halfW + 0.2, camera.x));
  camera.y = maze.height <= halfH * 2
    ? (maze.height - 1) / 2
    : Math.max(halfH - 1.2, Math.min(maze.height - halfH + 0.2, camera.y));
}

function tryStep(direction) {
  const player = state.player;
  player.facing = direction;
  const cell = state.maze.cells[cellIndex(state.maze, player.cell.x, player.cell.y)];
  if (cell.walls[direction]) {
    if (clockSeconds > bumpCooldownUntil) {
      sound.playBump();
      bumpCooldownUntil = clockSeconds + 0.35;
      const cracked = state.maze.crackedWalls.has(`${player.cell.x},${player.cell.y},${direction}`);
      if (cracked) showToast('A cracked wall — press E to break through', 1.8);
    }
    state.autoPath = [];
    return false;
  }
  const sprinting = input.sprinting() && state.stamina > 0.05;
  player.fromCell = { ...player.cell };
  player.toCell = {
    x: player.cell.x + DIRECTIONS[direction].dx,
    y: player.cell.y + DIRECTIONS[direction].dy,
  };
  player.moveProgress = 0;
  player.moveSeconds = sprinting ? 0.095 : 0.16;
  player.moving = true;
  if (sprinting) state.stamina = Math.max(0, state.stamina - 0.045);
  sound.playStep();
  return true;
}

function arriveAtCell() {
  const player = state.player;
  player.cell = { ...player.toCell };
  player.moving = false;
  state.steps++;
  revealAround(player.cell, 3);

  if (!state.keyTaken && player.cell.x === state.key.x && player.cell.y === state.key.y) {
    state.keyTaken = true;
    state.hasKey = true;
    sound.playKeyPickup();
    showToast('Brass key found — the exit portal is open!', 3.2);
    revealAround(state.exit, 2);
  }
  for (const point of state.checkpoints) {
    if (!point.lit && player.cell.x === point.x && player.cell.y === point.y) {
      point.lit = true;
      state.respawnCell = { x: point.x, y: point.y };
      sound.playCheckpoint();
      showToast('Lantern lit — wardens will return you here', 2.8);
    }
  }
  if (player.cell.x === state.exit.x && player.cell.y === state.exit.y) {
    if (state.hasKey) {
      state.totalSeconds += state.elapsedSeconds;
      mode = 'complete';
      sound.playLevelWin();
    } else {
      sound.playPortalLocked();
      showToast('The portal is sealed — find the brass key first', 3);
    }
  }
}

function throwFlare() {
  if (mode !== 'playing' || state.flaresLeft <= 0) {
    if (mode === 'playing') showToast('No flares left on this floor', 1.8);
    return;
  }
  let cell = { ...state.player.cell };
  for (let i = 0; i < 3; i++) {
    const here = state.maze.cells[cellIndex(state.maze, cell.x, cell.y)];
    if (here.walls[state.player.facing]) break;
    cell = {
      x: cell.x + DIRECTIONS[state.player.facing].dx,
      y: cell.y + DIRECTIONS[state.player.facing].dy,
    };
  }
  state.flaresLeft--;
  state.flares.push(makeFlare(cell, clockSeconds));
  revealAround(cell, 4);
  sound.playFlareThrow();
  showToast('Flare thrown — that corner is charted now', 2);
}

function breakCrackedWall() {
  if (mode !== 'playing') return;
  const player = state.player;
  const dir = player.facing;
  const key = `${player.cell.x},${player.cell.y},${dir}`;
  if (!state.maze.crackedWalls.has(key)) {
    showToast('Face a cracked amber wall, then press E', 1.8);
    return;
  }
  if (state.breaksLeft <= 0) {
    showToast('No wall-breaks left on this floor', 1.8);
    return;
  }
  const dirInfo = DIRECTIONS[dir];
  const nx = player.cell.x + dirInfo.dx;
  const ny = player.cell.y + dirInfo.dy;
  state.maze.cells[cellIndex(state.maze, player.cell.x, player.cell.y)].walls[dir] = false;
  state.maze.cells[cellIndex(state.maze, nx, ny)].walls[dirInfo.opposite] = false;
  state.maze.crackedWalls.delete(key);
  state.maze.crackedWalls.delete(`${nx},${ny},${dirInfo.opposite}`);
  state.breaksLeft--;
  revealAround({ x: nx, y: ny }, 3);
  sound.playWallBreak();
  showToast('Through the cracked wall — a shortcut!', 2.4);
}

function wardenToll() {
  state.elapsedSeconds += 10;
  state.penaltySeconds += 10;
  state.hurtFlash = 0.55;
  sound.playWardenTouch();
  showToast('A warden touched you: +10s, back to the lantern', 3);
  const player = state.player;
  player.cell = { ...state.respawnCell };
  player.fromCell = { ...state.respawnCell };
  player.toCell = { ...state.respawnCell };
  player.renderX = state.respawnCell.x;
  player.renderY = state.respawnCell.y;
  player.moving = false;
  player.moveProgress = 1;
  state.autoPath = [];
  wardenGraceUntil = clockSeconds + 2.5;
  revealAround(player.cell, 3);
  snapCameraToPlayer();
}

function updatePlaying(deltaSeconds) {
  state.elapsedSeconds += deltaSeconds;
  const player = state.player;
  if (!input.sprinting()) state.stamina = Math.min(1, state.stamina + deltaSeconds * 0.22);

  if (player.moving) {
    player.moveProgress = Math.min(1, player.moveProgress + deltaSeconds / player.moveSeconds);
    const t = player.moveProgress;
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    player.renderX = player.fromCell.x + (player.toCell.x - player.fromCell.x) * eased;
    player.renderY = player.fromCell.y + (player.toCell.y - player.fromCell.y) * eased;
    if (player.moveProgress >= 1) arriveAtCell();
  } else if (mode === 'playing') {
    const held = input.heldDirection();
    if (held >= 0) {
      state.autoPath = [];
      tryStep(held);
    } else if (state.autoPath.length > 0) {
      const next = state.autoPath[0];
      const dx = next.x - player.cell.x;
      const dy = next.y - player.cell.y;
      const dir = DIRECTIONS.findIndex((d) => d.dx === dx && d.dy === dy);
      if (dir >= 0 && tryStep(dir)) state.autoPath.shift();
      else state.autoPath = [];
    }
  }

  for (const warden of state.wardens) {
    updateWarden(warden, state.maze, state.random, deltaSeconds, 1.55 + state.levelIndex * 0.18);
  }
  if (clockSeconds > wardenGraceUntil && mode === 'playing') {
    for (const warden of state.wardens) {
      const pos = wardenRenderPosition(warden);
      if (Math.hypot(pos.x - player.renderX, pos.y - player.renderY) < 0.55) {
        wardenToll();
        break;
      }
    }
  }
  state.flares = state.flares.filter((flare) => flareBrightness(flare, clockSeconds) > 0 || clockSeconds - flare.bornAt < 1);
}

function confirmAction() {
  if (mode === 'title') {
    mode = 'playing';
    showToast('Find the brass key, then reach the exit', 3);
  } else if (mode === 'complete') {
    if (state.levelIndex >= LEVELS.length - 1) {
      startLevel(0);
      mode = 'title';
    } else {
      startLevel(state.levelIndex + 1);
      mode = 'playing';
      showToast(state.level.name, 3);
    }
  } else if (mode === 'paused') {
    mode = 'playing';
  }
}

const input = createInput(canvas, {
  onFlare: throwFlare,
  onBreakWall: breakCrackedWall,
  onPauseToggle() {
    if (mode === 'playing') mode = 'paused';
    else if (mode === 'paused') mode = 'playing';
  },
  onMuteToggle() {
    showToast(sound.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  },
  onRestart() {
    if (mode === 'playing' || mode === 'paused') {
      const total = state.totalSeconds;
      startLevel(state.levelIndex);
      state.totalSeconds = total;
      mode = 'playing';
      showToast('Floor restarted — fresh lantern oil', 2);
    }
  },
  onConfirm: confirmAction,
  onCanvasClick(x, y) {
    if (mode !== 'playing') {
      confirmAction();
      return;
    }
    if (x > VIEW_WIDTH) return;
    const cellX = Math.round((x - VIEW_WIDTH / 2) / state.camera.cellSize + state.camera.x);
    const cellY = Math.round((y - VIEW_HEIGHT / 2) / state.camera.cellSize + state.camera.y);
    if (cellX < 0 || cellY < 0 || cellX >= state.maze.width || cellY >= state.maze.height) return;
    const path = findPath(state.maze, state.player.cell, { x: cellX, y: cellY });
    if (path.length > 1) state.autoPath = path.slice(1);
  },
});

// Deterministic still scenes for screenshots: the real game state, posed
// mid-run so a single frame shows the maze, the chart, the clock and the way
// out. Nothing here is a mockup; every pixel comes from the renderers above.
function poseForScreenshot(kind) {
  const levelIndex = kind === 'map' ? 3 : kind === 'play' ? 0 : 1;
  startLevel(levelIndex, shotSeed * 1000 + levelIndex * 17 + 5);
  const solution = state.solution;
  const fraction = kind === 'cover' ? 0.78 : kind === 'map' ? 0.55 : 0.45;
  const at = Math.max(2, Math.min(solution.length - 3, Math.floor(solution.length * fraction)));
  for (let i = 0; i <= at; i++) revealAround(solution[i], 2);
  const spot = solution[at];
  state.player.cell = { ...spot };
  state.player.fromCell = { ...spot };
  state.player.toCell = { ...spot };
  state.player.renderX = spot.x;
  state.player.renderY = spot.y;
  state.player.facing = 1;
  state.steps = kind === 'cover' ? 96 : kind === 'map' ? 168 : 54;
  state.elapsedSeconds = kind === 'cover' ? 84 : kind === 'map' ? 132 : 47;
  state.checkpoints[0].lit = true;
  state.respawnCell = { ...state.checkpoints[0] };
  if (kind === 'cover' || kind === 'win' || kind === 'map') {
    state.hasKey = true;
    state.keyTaken = true;
    revealAround(state.exit, 3);
  }
  if (kind === 'play') revealAround(state.key, 2);
  // A live flare beside the keeper and a warden in view sell the tools.
  const flareCell = solution[Math.min(solution.length - 1, at + 3)];
  state.flares.push(makeFlare(flareCell, clockSeconds - 1.2));
  state.flaresLeft = Math.max(0, state.level.flares - 1);
  revealAround(flareCell, 4);
  const wardenSpot = solution[Math.max(0, at - 6)];
  if (state.wardens.length > 0) {
    const warden = state.wardens[0];
    warden.cell = { ...wardenSpot };
    warden.fromCell = { ...wardenSpot };
    warden.toCell = { ...wardenSpot };
    warden.moveProgress = 1;
    warden.pauseSeconds = 999;
    revealAround(wardenSpot, 2);
  }
  if (kind === 'cover' || kind === 'play' || kind === 'win') {
    // Frame the whole floor so the still reads at a glance.
    state.camera.cellSize = Math.min(VIEW_WIDTH / (state.maze.width + 0.6), VIEW_HEIGHT / (state.maze.height + 0.6));
  }
  if (kind === 'cover') {
    state.camera.x = (spot.x + state.exit.x) / 2;
    state.camera.y = (spot.y + state.exit.y) / 2;
    clampCamera();
    showToast('Brass key found — the exit portal is open!', 999);
  } else if (kind === 'map') {
    // Chart most of the floor so the minimap reads as a filled map.
    for (let i = 0; i < solution.length; i++) revealAround(solution[i], 2);
    for (let y = 0; y < state.maze.height; y += 2) {
      for (let x = 0; x < state.maze.width; x += 2) {
        if ((x * 7 + y * 13) % 4 === 0) revealAround({ x, y }, 1);
      }
    }
    snapCameraToPlayer();
    showToast('The chart fills in as you explore', 999);
  } else if (kind === 'win') {
    state.elapsedSeconds = 92;
    state.steps = 118;
    state.totalSeconds = 92;
    snapCameraToPlayer();
    mode = 'complete';
    return;
  } else {
    snapCameraToPlayer();
    showToast('Find the brass key, then reach the exit', 999);
  }
  mode = 'playing';
}

if (shotMode) {
  poseForScreenshot(shotMode);
} else {
  startLevel(0);
  mode = 'title';
}

function frame(timestamp) {
  const deltaSeconds = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  clockSeconds += deltaSeconds;
  updateMotes(state.motes, deltaSeconds, clockSeconds);
  if (mode === 'playing' && !shotMode) updatePlaying(deltaSeconds);
  if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - deltaSeconds * 1.4);
  if (mode === 'playing' && !shotMode) {
    state.camera.x += (state.player.renderX - state.camera.x) * Math.min(1, deltaSeconds * 7);
    state.camera.y += (state.player.renderY - state.camera.y) * Math.min(1, deltaSeconds * 7);
    clampCamera();
  }
  ctx.clearRect(0, 0, 1280, 720);
  drawScene(ctx, state, clockSeconds);
  drawHud(ctx, state, clockSeconds);
  if (mode === 'title') drawTitleScreen(ctx, state);
  if (mode === 'paused') drawPauseScreen(ctx);
  if (mode === 'complete') drawLevelComplete(ctx, state, state.levelIndex >= LEVELS.length - 1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
