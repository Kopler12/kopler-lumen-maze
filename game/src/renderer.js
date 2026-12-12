// Canvas rendering of the sunken observatory: stone floors, mossy walls,
// the glowing exit portal, the brass key, lantern checkpoints, shadow
// wardens, and the pool of lantern light that follows the keeper. Everything
// is drawn with gradients and shapes; there are no image assets.

import { cellIndex } from './maze-generator.js';
import { flareBrightness, wardenRenderPosition } from './entities.js';

export const VIEW_WIDTH = 880;
export const VIEW_HEIGHT = 720;
export const PANEL_X = 880;

function hashNoise(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function cellToScreen(state, cellX, cellY) {
  const size = state.camera.cellSize;
  return {
    x: (cellX - state.camera.x) * size + VIEW_WIDTH / 2,
    y: (cellY - state.camera.y) * size + VIEW_HEIGHT / 2,
  };
}

function drawFloor(ctx, state, now) {
  const { maze, camera } = state;
  const size = camera.cellSize;
  const minX = Math.max(0, Math.floor(camera.x - VIEW_WIDTH / size / 2) - 1);
  const maxX = Math.min(maze.width - 1, Math.ceil(camera.x + VIEW_WIDTH / size / 2) + 1);
  const minY = Math.max(0, Math.floor(camera.y - VIEW_HEIGHT / size / 2) - 1);
  const maxY = Math.min(maze.height - 1, Math.ceil(camera.y + VIEW_HEIGHT / size / 2) + 1);
  ctx.fillStyle = '#081120';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const p = cellToScreen(state, x - 0.5, y - 0.5);
      const seen = state.seen.has(cellIndex(maze, x, y));
      const checker = (x + y) % 2 === 0;
      ctx.fillStyle = seen
        ? (checker ? '#1d3a4a' : '#18303f')
        : (checker ? '#101d2e' : '#0d1928');
      ctx.fillRect(p.x, p.y, size + 1, size + 1);
      if (seen) {
        // Worn star-chart inlay and puddle glints, fixed per cell.
        const r = hashNoise(x, y, 7);
        if (r > 0.72) {
          ctx.strokeStyle = 'rgba(126, 200, 214, 0.20)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x + size / 2, p.y + size / 2, size * (0.16 + r * 0.12), 0, Math.PI * 2);
          ctx.stroke();
        }
        if (r < 0.3) {
          ctx.fillStyle = 'rgba(150, 220, 235, 0.10)';
          ctx.beginPath();
          ctx.ellipse(p.x + size * (0.3 + r), p.y + size * 0.68, size * 0.2, size * 0.07, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        ctx.fillRect(p.x, p.y, size, 2);
      }
    }
  }
  void now;
}

function drawWallSegment(ctx, x1, y1, x2, y2, thickness, cracked) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0a1424';
  ctx.lineWidth = thickness + 5;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
  gradient.addColorStop(0, '#3d5a78');
  gradient.addColorStop(0.5, '#2c4763');
  gradient.addColorStop(1, '#223a52');
  ctx.strokeStyle = gradient;
  ctx.lineWidth = thickness;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 225, 240, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x1, y1 - thickness / 2 + 2); ctx.lineTo(x2, y2 - thickness / 2 + 2); ctx.stroke();
  if (cracked) {
    // Amber fracture running along the wall itself, so it reads as a weak
    // point in the stonework rather than a floating marker.
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const alongX = Math.abs(x2 - x1) > Math.abs(y2 - y1);
    ctx.strokeStyle = 'rgba(255, 179, 71, 0.35)';
    ctx.lineWidth = thickness * 0.72;
    ctx.beginPath();
    ctx.moveTo(alongX ? mx - 13 : mx, alongX ? my : my - 13);
    ctx.lineTo(alongX ? mx + 13 : mx, alongX ? my : my + 13);
    ctx.stroke();
    ctx.strokeStyle = '#ffc266';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (alongX) {
      ctx.moveTo(mx - 12, my - 4); ctx.lineTo(mx - 5, my + 3); ctx.lineTo(mx + 1, my - 4); ctx.lineTo(mx + 8, my + 3); ctx.lineTo(mx + 13, my - 2);
    } else {
      ctx.moveTo(mx - 4, my - 12); ctx.lineTo(mx + 3, my - 5); ctx.lineTo(mx - 4, my + 1); ctx.lineTo(mx + 3, my + 8); ctx.lineTo(mx - 2, my + 13);
    }
    ctx.stroke();
  }
}

function drawWalls(ctx, state) {
  const { maze, camera } = state;
  const size = camera.cellSize;
  const thickness = Math.max(9, size * 0.26);
  const minX = Math.max(0, Math.floor(camera.x - VIEW_WIDTH / size / 2) - 1);
  const maxX = Math.min(maze.width - 1, Math.ceil(camera.x + VIEW_WIDTH / size / 2) + 1);
  const minY = Math.max(0, Math.floor(camera.y - VIEW_HEIGHT / size / 2) - 1);
  const maxY = Math.min(maze.height - 1, Math.ceil(camera.y + VIEW_HEIGHT / size / 2) + 1);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const cell = maze.cells[cellIndex(maze, x, y)];
      const topLeft = cellToScreen(state, x - 0.5, y - 0.5);
      const seen = state.seen.has(cellIndex(maze, x, y));
      ctx.globalAlpha = seen ? 1 : 0.55;
      if (cell.walls[0]) drawWallSegment(ctx, topLeft.x, topLeft.y, topLeft.x + size, topLeft.y, thickness, maze.crackedWalls.has(`${x},${y},0`));
      if (cell.walls[3]) drawWallSegment(ctx, topLeft.x, topLeft.y, topLeft.x, topLeft.y + size, thickness, maze.crackedWalls.has(`${x},${y},3`));
      if (x === maze.width - 1 && cell.walls[1]) drawWallSegment(ctx, topLeft.x + size, topLeft.y, topLeft.x + size, topLeft.y + size, thickness, false);
      if (y === maze.height - 1 && cell.walls[2]) drawWallSegment(ctx, topLeft.x, topLeft.y + size, topLeft.x + size, topLeft.y + size, thickness, false);
      ctx.globalAlpha = 1;
      // Moss tufts clinging to some wall corners.
      if (seen && hashNoise(x, y, 21) > 0.78) {
        ctx.fillStyle = 'rgba(74, 160, 110, 0.75)';
        ctx.beginPath();
        ctx.arc(topLeft.x + 4, topLeft.y + size - 4, 5, 0, Math.PI * 2);
        ctx.arc(topLeft.x + 10, topLeft.y + size - 2, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function glowCircle(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawExitPortal(ctx, state, now) {
  const p = cellToScreen(state, state.exit.x, state.exit.y);
  const size = state.camera.cellSize;
  const pulse = 1 + Math.sin(now * 2.6) * 0.07;
  glowCircle(ctx, p.x, p.y, size * 2.1 * pulse, state.hasKey ? 'rgba(64, 255, 196, 0.34)' : 'rgba(64, 200, 255, 0.26)');
  // Light column so the way out reads from across the room.
  const column = ctx.createLinearGradient(p.x, p.y - size * 2.4, p.x, p.y);
  column.addColorStop(0, 'rgba(120, 255, 220, 0)');
  column.addColorStop(1, 'rgba(120, 255, 220, 0.30)');
  ctx.fillStyle = column;
  ctx.fillRect(p.x - size * 0.22, p.y - size * 2.4, size * 0.44, size * 2.4);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(now * 0.9);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i === 0 ? '#8fffe0' : 'rgba(90, 220, 255, 0.75)';
    ctx.lineWidth = 4.5 - i;
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.34 - i * 0.07) * pulse, i * 2.1, i * 2.1 + Math.PI * 1.35);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = state.hasKey ? '#d8fff2' : '#bfe9ff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, size * 0.11 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  const label = state.hasKey ? 'EXIT OPEN' : 'EXIT - LOCKED';
  const labelWidth = ctx.measureText(label).width + 20;
  ctx.fillStyle = 'rgba(6, 32, 43, 0.92)';
  ctx.beginPath();
  ctx.roundRect(p.x - labelWidth / 2, p.y - size * 0.86, labelWidth, 22, 7);
  ctx.fill();
  ctx.strokeStyle = state.hasKey ? '#7dffd4' : '#9fdcff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = state.hasKey ? '#7dffd4' : '#9fdcff';
  ctx.fillText(label, p.x, p.y - size * 0.86 + 16);
}

function drawBrassKey(ctx, state, now) {
  if (state.keyTaken) return;
  const p = cellToScreen(state, state.key.x, state.key.y);
  const bob = Math.sin(now * 3) * 3;
  glowCircle(ctx, p.x, p.y + bob, 52, 'rgba(255, 196, 64, 0.38)');
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(-0.6 + Math.sin(now * 2) * 0.08);
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(-10, 0, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(17, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(11, 8); ctx.moveTo(17, 0); ctx.lineTo(17, 10); ctx.stroke();
  ctx.restore();
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2a1c02';
  ctx.fillRect(p.x - 24, p.y - 40 + bob, 48, 19);
  ctx.fillStyle = '#ffd34d';
  ctx.fillText('KEY', p.x, p.y - 26 + bob);
}

function drawCheckpoints(ctx, state, now) {
  for (const point of state.checkpoints) {
    const p = cellToScreen(state, point.x, point.y);
    if (p.x < -60 || p.x > VIEW_WIDTH + 60 || p.y < -60 || p.y > VIEW_HEIGHT + 60) continue;
    if (point.lit) glowCircle(ctx, p.x, p.y, 74, 'rgba(255, 176, 72, 0.30)');
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.x, p.y + 16); ctx.lineTo(p.x, p.y - 12); ctx.stroke();
    ctx.fillStyle = point.lit ? '#ffca6a' : '#39506b';
    ctx.fillRect(p.x - 7, p.y - 24, 14, 15);
    ctx.strokeStyle = '#d9a84e';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x - 7, p.y - 24, 14, 15);
    if (point.lit && Math.sin(now * 5 + p.x) > 0.4) {
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(p.x, p.y - 16, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawFlares(ctx, state, now) {
  for (const flare of state.flares) {
    const brightness = flareBrightness(flare, now);
    if (brightness <= 0) continue;
    const p = cellToScreen(state, flare.cell.x, flare.cell.y);
    glowCircle(ctx, p.x, p.y, 130 * brightness, `rgba(255, 120, 60, ${0.34 * brightness})`);
    ctx.fillStyle = '#ffdf9e';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 150, 80, 0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + now * 3;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(angle) * 8, p.y + Math.sin(angle) * 8);
      ctx.lineTo(p.x + Math.cos(angle) * (15 + Math.sin(now * 9 + i) * 4), p.y + Math.sin(angle) * (15 + Math.sin(now * 9 + i) * 4));
      ctx.stroke();
    }
  }
}

function drawWarden(ctx, state, warden, now) {
  const pos = wardenRenderPosition(warden);
  const p = cellToScreen(state, pos.x, pos.y);
  if (p.x < -70 || p.x > VIEW_WIDTH + 70 || p.y < -70 || p.y > VIEW_HEIGHT + 70) return;
  const sway = Math.sin(warden.phase) * 3;
  glowCircle(ctx, p.x, p.y, 58, 'rgba(140, 60, 220, 0.22)');
  ctx.fillStyle = 'rgba(16, 8, 34, 0.92)';
  ctx.beginPath();
  ctx.moveTo(p.x - 17, p.y + 20);
  ctx.quadraticCurveTo(p.x - 20, p.y - 16 + sway, p.x, p.y - 24 + sway);
  ctx.quadraticCurveTo(p.x + 20, p.y - 16 + sway, p.x + 17, p.y + 20);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(p.x + 12 - i * 8, p.y + 13 + Math.sin(now * 6 + i * 1.7) * 4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(168, 110, 255, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const lookX = Math.sin(warden.phase * 0.6) * 3;
  ctx.fillStyle = '#ff5d7a';
  ctx.beginPath(); ctx.arc(p.x - 6 + lookX, p.y - 8 + sway, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 6 + lookX, p.y - 8 + sway, 3.2, 0, Math.PI * 2); ctx.fill();
}

function drawKeeper(ctx, state, now) {
  const p = cellToScreen(state, state.player.renderX, state.player.renderY);
  const bob = state.player.moving ? Math.abs(Math.sin(now * 11)) * 3 : Math.sin(now * 2.2) * 1.2;
  glowCircle(ctx, p.x + 14, p.y - 2 - bob, 120, 'rgba(255, 190, 84, 0.30)');
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 19, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak
  ctx.fillStyle = '#177e7a';
  ctx.beginPath();
  ctx.moveTo(p.x - 15, p.y + 19 - bob);
  ctx.quadraticCurveTo(p.x - 17, p.y - 8 - bob, p.x, p.y - 17 - bob);
  ctx.quadraticCurveTo(p.x + 17, p.y - 8 - bob, p.x + 15, p.y + 19 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0f5f63';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 17 - bob);
  ctx.quadraticCurveTo(p.x + 17, p.y - 8 - bob, p.x + 15, p.y + 19 - bob);
  ctx.lineTo(p.x, p.y + 19 - bob);
  ctx.closePath(); ctx.fill();
  // Hood and face
  ctx.fillStyle = '#1b9891';
  ctx.beginPath(); ctx.arc(p.x, p.y - 14 - bob, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(p.x, p.y - 12 - bob, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#26313d';
  const look = state.player.facing === 3 ? -2.4 : state.player.facing === 1 ? 2.4 : 0;
  ctx.beginPath(); ctx.arc(p.x - 3 + look, p.y - 13 - bob, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 3 + look, p.y - 13 - bob, 1.7, 0, Math.PI * 2); ctx.fill();
  // Scarf
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(p.x - 8, p.y - 5 - bob, 16, 5);
  // Lantern in hand
  const lx = p.x + 17;
  const ly = p.y + 3 - bob + Math.sin(now * 3.2) * 1.6;
  ctx.strokeStyle = '#8a6428';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(p.x + 9, p.y - 2 - bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#ffca6a';
  ctx.fillRect(lx - 6, ly - 8, 12, 15);
  ctx.strokeStyle = '#7a5518';
  ctx.strokeRect(lx - 6, ly - 8, 12, 15);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(lx, ly, 3.6, 0, Math.PI * 2); ctx.fill();
}

function drawMotes(ctx, state, now) {
  for (const mote of state.motes) {
    const x = mote.x * VIEW_WIDTH;
    const y = mote.y * VIEW_HEIGHT;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(now * 1.6 + mote.twinklePhase));
    ctx.fillStyle = mote.warm
      ? `rgba(255, 214, 130, ${0.55 * twinkle})`
      : `rgba(150, 230, 255, ${0.45 * twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, mote.warm ? 2.2 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

let darknessCanvas = null;
function drawDarkness(ctx, state, now) {
  if (darknessCanvas === null) {
    darknessCanvas = document.createElement('canvas');
    darknessCanvas.width = VIEW_WIDTH;
    darknessCanvas.height = VIEW_HEIGHT;
  }
  const dctx = darknessCanvas.getContext('2d');
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  dctx.fillStyle = 'rgba(3, 7, 20, 0.58)';
  dctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  dctx.globalCompositeOperation = 'destination-out';
  const punch = (x, y, radius, strength) => {
    const gradient = dctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(0,0,0,${strength})`);
    gradient.addColorStop(0.65, `rgba(0,0,0,${strength * 0.55})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = gradient;
    dctx.beginPath(); dctx.arc(x, y, radius, 0, Math.PI * 2); dctx.fill();
  };
  const player = cellToScreen(state, state.player.renderX, state.player.renderY);
  punch(player.x, player.y, state.camera.cellSize * 5.4, 0.96);
  const exit = cellToScreen(state, state.exit.x, state.exit.y);
  punch(exit.x, exit.y, state.camera.cellSize * 2.6, 0.9);
  if (!state.keyTaken) {
    const key = cellToScreen(state, state.key.x, state.key.y);
    punch(key.x, key.y, state.camera.cellSize * 1.9, 0.85);
  }
  for (const flare of state.flares) {
    const brightness = flareBrightness(flare, now);
    if (brightness <= 0) continue;
    const p = cellToScreen(state, flare.cell.x, flare.cell.y);
    punch(p.x, p.y, state.camera.cellSize * 3.6 * brightness, 0.9);
  }
  for (const point of state.checkpoints) {
    if (!point.lit) continue;
    const p = cellToScreen(state, point.x, point.y);
    punch(p.x, p.y, state.camera.cellSize * 2.2, 0.8);
  }
  ctx.drawImage(darknessCanvas, 0, 0);
}

function drawExitCompass(ctx, state, now) {
  const player = cellToScreen(state, state.player.renderX, state.player.renderY);
  const exit = cellToScreen(state, state.exit.x, state.exit.y);
  const dx = exit.x - player.x;
  const dy = exit.y - player.y;
  const distanceCells = Math.hypot(state.exit.x - state.player.renderX, state.exit.y - state.player.renderY);
  if (distanceCells < 2.2) return;
  const angle = Math.atan2(dy, dx);
  const radius = 58 + Math.sin(now * 3) * 3;
  const ax = player.x + Math.cos(angle) * radius;
  const ay = player.y + Math.sin(angle) * radius;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.fillStyle = state.hasKey ? 'rgba(125, 255, 212, 0.95)' : 'rgba(159, 220, 255, 0.55)';
  ctx.beginPath();
  ctx.moveTo(13, 0); ctx.lineTo(-7, -8); ctx.lineTo(-3, 0); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = state.hasKey ? '#7dffd4' : 'rgba(190, 230, 255, 0.8)';
  ctx.fillText(state.hasKey ? 'EXIT' : 'exit?', ax, ay - 16);
}

export function drawScene(ctx, state, now) {
  drawFloor(ctx, state, now);
  drawCheckpoints(ctx, state, now);
  drawFlares(ctx, state, now);
  drawWalls(ctx, state);
  drawExitPortal(ctx, state, now);
  drawBrassKey(ctx, state, now);
  for (const warden of state.wardens) drawWarden(ctx, state, warden, now);
  drawKeeper(ctx, state, now);
  drawDarkness(ctx, state, now);
  drawMotes(ctx, state, now);
  drawExitCompass(ctx, state, now);
  if (state.hurtFlash > 0) {
    ctx.fillStyle = `rgba(220, 40, 70, ${Math.min(0.4, state.hurtFlash)})`;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }
  // Soft vignette over the play view.
  const vignette = ctx.createRadialGradient(VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.42, VIEW_WIDTH / 2, VIEW_HEIGHT / 2, VIEW_HEIGHT * 0.86);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}
