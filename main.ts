// Ember Clash — the entry program (Node 22, standard library only).
//
// It hands the game in: game/ and screenshots/ from beside this file are
// copied into the output directory (MAKEFUN_OUTPUT_DIR, or /output inside the
// grader), and dossier.json is written there with buildDossier from the
// vendored make.fun library. Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text cap shapes the bytes,
// the rest refuse an entry the scorer would refuse, so the program fails here
// first, where its message can be read.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(dir) {
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) {
      const sub = countTree(path);
      files += sub.files;
      bytes += sub.bytes;
    } else if (st.isFile()) {
      files++;
      bytes += st.size;
    }
  }
  return { files, bytes };
}

function main() {
  const gameDir = join(repoRoot, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    console.error('main.ts: game/index.html is missing — the game is a directory of static files with its page at its root.');
    process.exit(1);
  }
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(shotsDir)) {
    console.error('main.ts: screenshots/ is missing — the entry needs 3 or 4 PNG or JPEG renders of the game.');
    process.exit(1);
  }
  const shotNames = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
  if (shotNames.length < 3 || shotNames.length > 4) {
    console.error(`main.ts: screenshots/ holds ${shotNames.length} images — the entry needs 3 or 4.`);
    process.exit(1);
  }

  mkdirSync(outDir, { recursive: true });
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  let dossier;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  const game = countTree(join(outDir, 'game'));
  const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.'));
  console.log(`main.ts: wrote ${outDir}/dossier.json (${dossier.length} bytes)`);
  console.log(`main.ts: game/ holds ${game.files} files (${game.bytes} bytes); screenshots/ holds ${shots.length} images: ${shots.join(', ')}`);
}

main();
