// The keeper's ledger panel: run timer, step count, key and tool tallies,
// stamina, and the chart that fills in as corridors are explored. Also the
// title, pause and level-complete cards drawn over the maze.

import { cellIndex } from './maze-generator.js';
import { PANEL_X, VIEW_WIDTH } from './renderer.js';

export function formatClock(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function panelCard(ctx, x, y, width, height) {
  ctx.fillStyle = 'rgba(16, 30, 48, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(126, 180, 205, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawMinimap(ctx, state, now) {
  const { maze } = state;
  const boxX = PANEL_X + 24;
  const boxY = 318;
  const boxW = 352;
  const boxH = 238;
  panelCard(ctx, boxX - 6, boxY - 30, boxW + 12, boxH + 42);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe8f5';
  ctx.fillText('CHART OF THE DEEP  ·  fills as you explore', boxX, boxY - 10);
  const cell = Math.min(boxW / maze.width, boxH / maze.height);
  const mapW = cell * maze.width;
  const mapH = cell * maze.height;
  const originX = boxX + (boxW - mapW) / 2;
  const originY = boxY + (boxH - mapH) / 2;
  ctx.fillStyle = '#070f1e';
  ctx.fillRect(originX - 3, originY - 3, mapW + 6, mapH + 6);
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const seen = state.seen.has(cellIndex(maze, x, y));
      ctx.fillStyle = seen ? '#2b5a72' : '#0e1a2c';
      ctx.fillRect(originX + x * cell, originY + y * cell, cell - 0.6, cell - 0.6);
      if (seen) {
        const walls = maze.cells[cellIndex(maze, x, y)].walls;
        ctx.fillStyle = '#0a1626';
        if (walls[0]) ctx.fillRect(originX + x * cell, originY + y * cell, cell, Math.max(1.6, cell * 0.18));
        if (walls[3]) ctx.fillRect(originX + x * cell, originY + y * cell, Math.max(1.6, cell * 0.18), cell);
      }
    }
  }
  const marker = (cellPos, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    const mx = Math.max(originX + radius, Math.min(originX + mapW - radius, originX + (cellPos.x + 0.5) * cell));
    const my = Math.max(originY + radius, Math.min(originY + mapH - radius, originY + (cellPos.y + 0.5) * cell));
    ctx.arc(mx, my, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const point of state.checkpoints) {
    if (state.seen.has(cellIndex(maze, point.x, point.y))) marker(point, point.lit ? '#ffca6a' : '#7d94ad', 3.4);
  }
  if (!state.keyTaken && state.seen.has(cellIndex(maze, state.key.x, state.key.y))) {
    marker(state.key, '#ffd34d', 4.6);
  }
  const exitSeen = state.seen.has(cellIndex(maze, state.exit.x, state.exit.y)) || state.hasKey;
  if (exitSeen) {
    const pulse = 5 + Math.sin(now * 4) * 1.6;
    marker(state.exit, '#5fffd0', pulse);
    ctx.strokeStyle = '#5fffd0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(originX + (state.exit.x + 0.5) * cell, originY + (state.exit.y + 0.5) * cell, pulse + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const warden of state.wardens) {
    if (state.seen.has(cellIndex(maze, warden.cell.x, warden.cell.y))) marker(warden.cell, '#ff5d7a', 3.8);
  }
  marker({ x: state.player.renderX, y: state.player.renderY }, '#ffffff', 5);
  marker({ x: state.player.renderX, y: state.player.renderY }, '#ffb347', 3.2);
  const explored = Math.round((state.seen.size / (maze.width * maze.height)) * 100);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#9fc6da';
  ctx.fillText(`Explored ${explored}%   ·   ● you   ● exit   ● key   ● warden`, boxX, boxY + boxH + 24);
}

export function drawHud(ctx, state, now) {
  const gradient = ctx.createLinearGradient(PANEL_X, 0, 1280, 720);
  gradient.addColorStop(0, '#0d1c30');
  gradient.addColorStop(1, '#081222');
  ctx.fillStyle = gradient;
  ctx.fillRect(PANEL_X, 0, 1280 - PANEL_X, 720);
  ctx.fillStyle = '#d9a84e';
  ctx.fillRect(PANEL_X, 0, 3, 720);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('LUMEN KEEPER', PANEL_X + 24, 44);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#9fc6da';
  ctx.fillText(`Floor ${state.levelIndex + 1} of 5 · ${state.level.name}`, PANEL_X + 24, 68);

  panelCard(ctx, PANEL_X + 18, 82, 364, 104);
  ctx.fillStyle = '#8fb8cc';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('RUN TIME', PANEL_X + 36, 108);
  ctx.fillText('STEPS', PANEL_X + 196, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Courier New", monospace';
  ctx.fillText(formatClock(state.elapsedSeconds), PANEL_X + 34, 152);
  ctx.fillText(String(state.steps), PANEL_X + 194, 152);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#9fc6da';
  ctx.fillText(`par ${formatClock(state.level.parSeconds)}`, PANEL_X + 36, 174);
  ctx.fillText(`par ${state.level.parSteps}`, PANEL_X + 196, 174);
  if (state.penaltySeconds > 0) {
    ctx.fillStyle = '#ff8fa3';
    ctx.fillText(`+${state.penaltySeconds}s warden toll`, PANEL_X + 120, 174);
  }

  panelCard(ctx, PANEL_X + 18, 196, 364, 82);
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = state.hasKey ? '#ffd34d' : '#7d94ad';
  ctx.fillText(state.hasKey ? 'KEY  Brass key in hand - exit is open!' : 'KEY  Find the brass key', PANEL_X + 36, 224);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#ffb37a';
  ctx.fillText(`✦ Flares ${'●'.repeat(state.flaresLeft)}${'○'.repeat(Math.max(0, state.level.flares - state.flaresLeft))}  (F)`, PANEL_X + 36, 248);
  ctx.fillStyle = '#c9a7ff';
  ctx.fillText(`Wall-breaks ${state.breaksLeft}  (E at cracked wall)`, PANEL_X + 36, 270);
  // Stamina bar
  ctx.fillStyle = '#12263c';
  ctx.fillRect(PANEL_X + 252, 238, 112, 10);
  ctx.fillStyle = state.stamina > 0.25 ? '#5fd68a' : '#ff8fa3';
  ctx.fillRect(PANEL_X + 252, 238, 112 * Math.max(0, Math.min(1, state.stamina)), 10);
  ctx.font = '11px Georgia, serif';
  ctx.fillStyle = '#8fb8cc';
  ctx.fillText('SPRINT', PANEL_X + 252, 234);

  drawMinimap(ctx, state, now);

  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#b9d6e6';
  const lines = [
    'Move  WASD / arrows / click a corridor',
    'Shift sprint · F flare · E break cracked wall',
    'P pause · M sound · R restart floor',
    'Wardens cost +10s and send you to a lantern.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, PANEL_X + 24, 612 + i * 21));

  if (state.toast && now < state.toast.until) {
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    const width = ctx.measureText(state.toast.text).width + 44;
    ctx.fillStyle = 'rgba(6, 18, 32, 0.88)';
    ctx.beginPath();
    ctx.roundRect(VIEW_WIDTH / 2 - width / 2, 26, width, 42, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 217, 138, 0.7)';
    ctx.stroke();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(state.toast.text, VIEW_WIDTH / 2, 54);
    ctx.textAlign = 'left';
  }
}

function overlayCard(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(4, 10, 22, 0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(10, 24, 42, 0.96)';
  ctx.beginPath();
  ctx.roundRect(290, 118, 700, 484, 22);
  ctx.fill();
  ctx.strokeStyle = '#d9a84e';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(title, 640, 196);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#b9d6e6';
  ctx.fillText(subtitle, 640, 230);
}

export function drawTitleScreen(ctx, state) {
  overlayCard(ctx, 'LUMEN KEEPER', 'Five flooded floors of a sunken observatory. One lantern. One way out.');
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#e6f2f8';
  const lines = [
    'Find the brass key in its dead end, then reach the glowing exit portal.',
    'Your chart fills in as you explore — wrong turns are remembered.',
    'Throw flares (F) to light and chart a room. Break cracked walls (E)',
    'to cut a corner. Sprint (Shift) when a shadow warden drifts close:',
    'its touch costs +10 seconds and returns you to the last lit lantern.',
    '',
    'Move with WASD / arrow keys, or click a corridor to walk there.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 282 + i * 31));
  ctx.fillStyle = '#5fffd0';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Press ENTER or click to descend', 640, 540);
  void state;
}

export function drawPauseScreen(ctx) {
  overlayCard(ctx, 'PAUSED', 'The lantern waits. The water does not.');
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#5fffd0';
  ctx.fillText('Press P or click to keep going', 640, 400);
}

export function starRating(state) {
  let stars = 1;
  if (state.elapsedSeconds <= state.level.parSeconds * 1.25 && state.steps <= state.level.parSteps * 1.3) stars = 2;
  if (state.elapsedSeconds <= state.level.parSeconds && state.steps <= state.level.parSteps) stars = 3;
  return stars;
}

export function drawLevelComplete(ctx, state, isFinalFloor) {
  overlayCard(
    ctx,
    isFinalFloor ? 'THE LENS IS LIT AGAIN' : 'FLOOR CLEARED',
    isFinalFloor ? 'You carried the light through all five floors.' : `${state.level.name} — the portal hums behind you.`,
  );
  const stars = starRating(state);
  ctx.font = '64px Georgia, serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), 640, 318);
  ctx.font = '24px Georgia, serif';
  ctx.fillStyle = '#e6f2f8';
  ctx.fillText(`Time ${formatClock(state.elapsedSeconds)}   ·   Steps ${state.steps}   ·   Explored ${Math.round((state.seen.size / (state.maze.width * state.maze.height)) * 100)}%`, 640, 382);
  ctx.fillText(`Total run ${formatClock(state.totalSeconds)} across ${state.levelIndex + 1} floor${state.levelIndex === 0 ? '' : 's'}`, 640, 424);
  ctx.fillStyle = '#5fffd0';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(isFinalFloor ? 'Press ENTER to play again' : 'Press ENTER for the next floor', 640, 520);
}
