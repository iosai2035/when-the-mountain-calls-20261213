// Entry point for "When the Mountain Calls".
//
// The judge harness runs this file with Node 22, which strips erasable
// TypeScript syntax natively, so no build step is needed. Our job is
// small but strict: stage the playable game (and any screenshots) into
// the output directory the harness points us at, then ask the vendored
// dossier builder to describe that staged tree and drop the resulting
// bytes next to it as dossier.json.
//
// Everything is resolved relative to this file, never the caller's
// working directory, because the harness may launch us from anywhere.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// Directory that holds game/, screenshots/ and this script.
const entryDir: string = dirname(fileURLToPath(import.meta.url));

// The harness communicates the destination through the environment;
// fall back to the conventional /output mount when it does not.
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Size and count ceilings the dossier builder must enforce. These mirror
// the limits published for this competition: generous room for the game
// tree itself, tighter bounds on embedded text and screenshot payloads.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main: ${message}`);
  process.exit(1);
}

function stageTree(sourceName: string, required: boolean): void {
  const source = join(entryDir, sourceName);
  if (!existsSync(source)) {
    if (required) {
      fail(`required folder "${sourceName}/" is missing next to main.ts`);
    }
    return;
  }
  const target = join(outputDir, sourceName);
  mkdirSync(target, { recursive: true });
  cpSync(source, target, { recursive: true });
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });

  // The game itself is mandatory; screenshots are nice-to-have evidence
  // for the judges, so a missing folder there is not fatal.
  stageTree('game', true);
  stageTree('screenshots', false);

  // A staged tree without an entry page would only fail later, inside
  // the dossier builder, with a less obvious message. Check up front
  // and say exactly what is wrong while we still can.
  if (!existsSync(join(outputDir, 'game', 'index.html'))) {
    fail('game/index.html is missing — the game has no entry page to stage');
  }
  const shotDir = join(outputDir, 'screenshots');
  const shotCount: number = existsSync(shotDir) ? readdirSync(shotDir).length : 0;

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      fail(`dossier rejected: ${err.message}`);
    }
    throw err;
  }

  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    `main: staged game + ${shotCount} screenshot(s) into ${outputDir}; dossier.json is ${dossier.byteLength} bytes`,
  );
}

main();
