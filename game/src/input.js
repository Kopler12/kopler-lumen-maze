// Keyboard and mouse input, translated into plain intentions the game loop
// understands: a held direction, sprint, one-shot actions, and clicks.

const KEY_TO_DIRECTION = {
  ArrowUp: 0, KeyW: 0,
  ArrowRight: 1, KeyD: 1,
  ArrowDown: 2, KeyS: 2,
  ArrowLeft: 3, KeyA: 3,
};

export function createInput(canvas, handlers) {
  const heldDirections = [];
  let sprintHeld = false;

  window.addEventListener('keydown', (event) => {
    if (event.code in KEY_TO_DIRECTION) {
      const dir = KEY_TO_DIRECTION[event.code];
      if (!heldDirections.includes(dir)) heldDirections.push(dir);
      handlers.onAnyKey?.();
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = true;
    if (event.repeat) return;
    if (event.code === 'KeyF') handlers.onFlare?.();
    if (event.code === 'KeyE' || event.code === 'Space') handlers.onBreakWall?.();
    if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPauseToggle?.();
    if (event.code === 'KeyM') handlers.onMuteToggle?.();
    if (event.code === 'KeyR') handlers.onRestart?.();
    if (event.code === 'Enter') handlers.onConfirm?.();
    handlers.onAnyKey?.();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code in KEY_TO_DIRECTION) {
      const dir = KEY_TO_DIRECTION[event.code];
      const at = heldDirections.indexOf(dir);
      if (at >= 0) heldDirections.splice(at, 1);
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') sprintHeld = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onCanvasClick?.(x, y);
  });

  return {
    heldDirection() {
      return heldDirections.length > 0 ? heldDirections[heldDirections.length - 1] : -1;
    },
    sprinting() {
      return sprintHeld;
    },
  };
}
