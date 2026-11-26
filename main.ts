// Pos Langit Nusantara — make.fun hand-in program (Node 22, standard library only).
//
// The game itself is plain static files under game/ (index.html plus ES modules,
// no library, no network request). This program copies game/ and screenshots/
// from beside this file into the output directory and writes dossier.json with
// the vendored make.fun library, exactly the summary the judge reads.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program is deterministic: same repository files in, same bytes out.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored here so a bad hand-in fails loudly at build time
// instead of silently at the gate: at most 4 screenshots of 256 KiB each, at most
// 993 entries / 48 MiB under game/, paths under 1000 bytes.
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countGameEntries(dir, base) {
  let files = 0;
  let bytes = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      const inner = countGameEntries(path, base);
      files += inner.files;
      bytes += inner.bytes;
    } else if (stats.isFile()) {
      files += 1;
      bytes += stats.size;
      if (Buffer.byteLength(path.slice(base.length), 'utf8') > DOSSIER_LIMITS.game_path_max_bytes) {
        throw new Error(`game path too long: ${path}`);
      }
    }
  }
  return { files, bytes };
}

function checkGameFits() {
  const gameDir = join(REPO_ROOT, 'game');
  const totals = countGameEntries(gameDir, gameDir);
  if (totals.files > DOSSIER_LIMITS.game_max_files) {
    throw new Error(`game/ holds ${totals.files} files, over the 993 cap`);
  }
  if (totals.bytes > DOSSIER_LIMITS.game_max_bytes) {
    throw new Error(`game/ holds ${totals.bytes} bytes, over the 48 MiB cap`);
  }
  const shotsDir = join(REPO_ROOT, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.'));
    if (shots.length > DOSSIER_LIMITS.screenshots.max) {
      throw new Error(`screenshots/ holds ${shots.length} images, over the 4 cap`);
    }
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > DOSSIER_LIMITS.screenshots.max_bytes) {
        throw new Error(`screenshot ${name} is ${size} bytes, over the 256 KiB cap`);
      }
    }
  }
}

function copyEntryFiles(out) {
  mkdirSync(out, { recursive: true });
  cpSync(join(REPO_ROOT, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(REPO_ROOT, 'screenshots'))) {
    cpSync(join(REPO_ROOT, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossierFile(out) {
  const dossier = buildDossier(out, DOSSIER_LIMITS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  return dossier.length;
}

function handIn() {
  checkGameFits();
  copyEntryFiles(OUTPUT_DIR);
  const dossierBytes = writeDossierFile(OUTPUT_DIR);
  console.log(`Pos Langit Nusantara handed in to ${OUTPUT_DIR} (dossier ${dossierBytes} bytes).`);
}

handIn();
