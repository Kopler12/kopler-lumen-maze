// Moving things that are not the player: the shadow wardens who patrol the
// corridors, thrown flares that burn where they land, and drifting motes of
// dust and fireflies that make the dark feel alive.

import { findPath } from './maze-generator.js';
import { randomInt } from './rng.js';

export function spawnWardens(maze, count, random, avoidCell) {
  const wardens = [];
  for (let i = 0; i < count; i++) {
    let cell = { x: randomInt(random, maze.width), y: randomInt(random, maze.height) };
    if (Math.abs(cell.x - avoidCell.x) + Math.abs(cell.y - avoidCell.y) < 6) {
      cell = { x: maze.width - 1 - i, y: i };
    }
    wardens.push({
      cell: { ...cell },
      fromCell: { ...cell },
      toCell: { ...cell },
      moveProgress: 1,
      path: [],
      pauseSeconds: i * 0.7,
      phase: random() * Math.PI * 2,
    });
  }
  return wardens;
}

export function updateWarden(warden, maze, random, deltaSeconds, cellsPerSecond) {
  warden.phase += deltaSeconds * 2.4;
  if (warden.moveProgress < 1) {
    warden.moveProgress = Math.min(1, warden.moveProgress + deltaSeconds * cellsPerSecond);
    if (warden.moveProgress >= 1) warden.cell = { ...warden.toCell };
    return;
  }
  if (warden.pauseSeconds > 0) {
    warden.pauseSeconds -= deltaSeconds;
    return;
  }
  if (warden.path.length === 0) {
    const target = { x: randomInt(random, maze.width), y: randomInt(random, maze.height) };
    warden.path = findPath(maze, warden.cell, target).slice(1);
    if (warden.path.length === 0) {
      warden.pauseSeconds = 0.6;
      return;
    }
  }
  warden.fromCell = { ...warden.cell };
  warden.toCell = warden.path.shift();
  warden.moveProgress = 0;
  if (warden.path.length === 0) warden.pauseSeconds = 0.5;
}

export function wardenRenderPosition(warden) {
  const t = warden.moveProgress;
  const eased = t * t * (3 - 2 * t);
  return {
    x: warden.fromCell.x + (warden.toCell.x - warden.fromCell.x) * eased,
    y: warden.fromCell.y + (warden.toCell.y - warden.fromCell.y) * eased,
  };
}

export function makeFlare(cell, nowSeconds) {
  return { cell: { ...cell }, bornAt: nowSeconds, lifeSeconds: 14 };
}

export function flareBrightness(flare, nowSeconds) {
  const age = nowSeconds - flare.bornAt;
  if (age < 0 || age > flare.lifeSeconds) return 0;
  const fadeIn = Math.min(1, age * 3);
  const fadeOut = Math.min(1, (flare.lifeSeconds - age) / 3);
  return fadeIn * fadeOut;
}

export function makeMotes(count, random) {
  const motes = [];
  for (let i = 0; i < count; i++) {
    motes.push({
      x: random(), y: random(),
      driftX: (random() - 0.5) * 0.012,
      driftY: (random() - 0.5) * 0.008,
      twinklePhase: random() * Math.PI * 2,
      warm: random() > 0.45,
    });
  }
  return motes;
}

export function updateMotes(motes, deltaSeconds, nowSeconds) {
  for (const mote of motes) {
    mote.x += mote.driftX * deltaSeconds + Math.sin(nowSeconds * 0.7 + mote.twinklePhase) * 0.00012;
    mote.y += mote.driftY * deltaSeconds + Math.cos(nowSeconds * 0.5 + mote.twinklePhase) * 0.0001;
    if (mote.x < 0) mote.x += 1;
    if (mote.x > 1) mote.x -= 1;
    if (mote.y < 0) mote.y += 1;
    if (mote.y > 1) mote.y -= 1;
  }
}
