// Emberwick entry packager (Node 22, standard library only).
// Copies the static game (game/) and its screenshots (screenshots/) into the
// output directory — MAKEFUN_OUTPUT_DIR locally, /output in the grader — and
// writes dossier.json there with the vendored make.fun library, so the judge
// reads exactly the files this repository ships. Run it with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps from the competition: dossier text, at most 4 screenshots of 256 KiB,
// and the game tree limits (files, total bytes, path length).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const src = join(here, name);
  if (!existsSync(src)) throw new Error(`missing ${name}/ next to main.ts — nothing to hand in`);
  cpSync(src, join(out, name), { recursive: true });
}

// Preflight: measure the game tree before copying, so an over-cap entry fails
// here with the offending numbers instead of only inside buildDossier.
function measureTree(dir: string): { files: number; bytes: number; longestPath: number } {
  let files = 0, bytes = 0, longestPath = 0;
  const walk = (d: string, rel: string): void => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(join(d, entry.name), childRel);
      else { files++; bytes += statSync(join(d, entry.name)).size; longestPath = Math.max(longestPath, childRel.length); }
    }
  };
  walk(dir, '');
  return { files, bytes, longestPath };
}
const gameStats = measureTree(join(here, 'game'));
if (gameStats.files > caps.game_max_files || gameStats.bytes > caps.game_max_bytes || gameStats.longestPath > caps.game_path_max_bytes) {
  console.error(`game/ over cap before packaging: ${gameStats.files} files, ${gameStats.bytes} bytes, longest path ${gameStats.longestPath}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');
console.log(`game/ preflight ok: ${gameStats.files} files, ${gameStats.bytes} bytes, longest path ${gameStats.longestPath}`);

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).sort();
  console.log(`Emberwick packaged: game/ + ${shots.length} screenshots (${shots.join(', ')})`);
  console.log(`dossier.json written (${dossier.length} bytes) to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Dossier refused: ${err.message}`);
  console.error('Check the caps: <=4 screenshots, each <=262144 bytes; game/ <=993 files,');
  console.error('<=50331648 bytes total, every path <=1000 bytes; dossier text <=163840 bytes.');
  for (const name of readdirSync(join(out, 'screenshots')).sort()) {
    console.error(`  screenshots/${name}: ${statSync(join(out, 'screenshots', name)).size} bytes`);
  }
  process.exitCode = 1;
}
