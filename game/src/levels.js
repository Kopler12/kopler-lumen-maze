// The five descents of the sunken observatory. Each floor is larger, darker
// and better patrolled than the one above it, so the difficulty grows for a
// reason the player can feel: longer detours for the key, more wardens, and
// fewer spare flares to light the way.

export const LEVELS = [
  { name: 'The Flooded Vestibule', width: 15, height: 11, loops: 4,  wardens: 1, flares: 3, breaks: 2, parSeconds: 75,  parSteps: 90,  seed: 1201 },
  { name: 'Gallery of Drowned Stars', width: 19, height: 13, loops: 6, wardens: 1, flares: 3, breaks: 2, parSeconds: 105, parSteps: 130, seed: 2407 },
  { name: 'The Orrery Vaults', width: 23, height: 15, loops: 8,  wardens: 2, flares: 4, breaks: 3, parSeconds: 140, parSteps: 175, seed: 3611 },
  { name: 'Choir of the Deep Lens', width: 27, height: 17, loops: 10, wardens: 2, flares: 4, breaks: 3, parSeconds: 180, parSteps: 225, seed: 4813 },
  { name: 'Heart of the Observatory', width: 31, height: 21, loops: 13, wardens: 3, flares: 5, breaks: 4, parSeconds: 240, parSteps: 300, seed: 6017 },
];

export function levelByIndex(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}
