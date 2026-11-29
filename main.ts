// Clash of Embers — the make.fun hand-in program (harness program/v1).
// It copies the game and its screenshots from this repository into the
// output directory, then writes the dossier the judges read, built with the
// kit's own dossier library so the bytes match the gate's rebuild exactly.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The caps the bounty's scorer passes to buildDossier (see the kit RULES):
// the source text is capped at 160 KiB, screenshots at 4 images of at most
// 256 KiB each, and the game tree at 993 entries / 48 MiB / 1000-byte paths.
const DOSSIER_CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear the previous hand-in first: a stale file left under game/ or
// screenshots/ would otherwise leak into the dossier the judges read.
for (const name of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(outDir, name), { recursive: true, force: true });
}
mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, DOSSIER_CAPS);
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Clash of Embers handed in: dossier.json is ${dossier.length} bytes in ${outDir}`);
