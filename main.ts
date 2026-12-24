// Bellward Atlas hand-in program (Node 22, standard library only).
//
// The game lives in game/ as plain static files: a top-down open world clockwork city of nine
// rotating districts, twenty-seven landmarks, thirty-six tasks and six vehicle kinds, played
// offline in desktop Chrome from game/index.html with no network request. This program copies
// game/ and screenshots/ beside it into /output (MAKEFUN_OUTPUT_DIR stands in outside the
// grader) and writes /output/dossier.json with the kit's vendored buildDossier library, under
// the same caps the scorer enforces, so a local run refuses exactly what the gate would refuse.
//
// Play locally:  node serve.ts        then open http://localhost:8080
// Hand in:       mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: dossier text, screenshot count/size, and the size of
// game/ beside /output's own entry cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  // A one-line receipt for the maker: dossier size plus the screenshot count handed in.
  const shots = existsSync(join(here, 'screenshots'))
    ? 'screenshots copied' : 'WARNING: no screenshots/ directory';
  console.log(`Bellward Atlas: dossier.json written (${dossier.length} bytes) to ${out}; ${shots}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Bellward Atlas: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
