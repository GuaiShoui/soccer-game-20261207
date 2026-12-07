// Pocket Cup — the hand-in program. Copies game/ and screenshots/ into the
// output directory and writes dossier.json with the kit's library. Node 22,
// standard library only, no network, deterministic: two runs write the
// same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast with a readable message when the entry is incomplete, instead of
// letting the dossier builder throw a bare path error.
for (const needed of ['game/index.html', 'screenshots']) {
  if (!existsSync(join(root, needed))) {
    throw new Error(`Pocket Cup: missing ${needed} — build the game and take its screenshots first`);
  }
}
const shots = readdirSync(join(root, 'screenshots')).filter((f) => !f.startsWith('.'));
if (shots.length < 3 || shots.length > 4) {
  throw new Error(`Pocket Cup: screenshots/ holds ${shots.length} images, need 3 or 4`);
}

mkdirSync(join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(out, 'dossier.json'), dossier);

const gameFiles = readdirSync(join(out, 'game'), { recursive: true }).length;
const dossierBytes = statSync(join(out, 'dossier.json')).size;
console.log(
  `Pocket Cup: ${gameFiles} game entries, ${shots.length} screenshots, dossier.json ${dossierBytes} bytes -> ${out}`,
);
