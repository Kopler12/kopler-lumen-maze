// Lumen Keeper hand-in program (Node 22, standard library only).
// The playable maze game lives in game/ as plain static files and the
// screenshots of it live in screenshots/. This program copies both folders
// next to itself into the output directory (MAKEFUN_OUTPUT_DIR when set,
// otherwise /output) and asks the vendored make.fun library to summarise
// the result as dossier.json for the judge.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyFolderIntoOutput(folderName: string): void {
  const source = join(repoRoot, folderName);
  if (!existsSync(source)) {
    throw new Error(`missing ${folderName}/ beside main.ts`);
  }
  cpSync(source, join(outputDir, folderName), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyFolderIntoOutput('game');
copyFolderIntoOutput('screenshots');

const dossierBytes = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossierBytes);
console.log(`Lumen Keeper handed in: game, screenshots and dossier.json written to ${outputDir}`);
