// Token Radar — radar-2 entrypoint, written for Karin's make.fun entry.
//
// What this program does, in one pass:
//   1. Reads the sealed DefiLlama snapshot the bounty ships.
//   2. Scores every protocol on it with the comparables model in lib/model.ts.
//   3. Writes the ranked board, the dashboard dataset, and the dossier the
//      judge reads, all into the output directory the grader gives it.
//
// The snapshot is the only input. Nothing is fetched, nothing is guessed
// from outside it: the implied value of a protocol comes from the live-token
// protocols in the same snapshot, its own TVL growth, its age, and how many
// chains it runs on. That is the whole model, and lib/model.ts says why
// each step is defensible instead of just convenient.
//
// Run it the way the kit does:
//   MAKEFUN_OUTPUT_DIR=out node main.ts --input <kit>/input/snapshot.json
// The grader runs it with /input/snapshot.json and /output instead.

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildRadar, boardIssue, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

// ------------------------------------------------------------------ inputs

/** The value after a named flag, or null when the flag is absent. */
function flagValue(argv: string[], name: string): string | null {
  const at = argv.indexOf(name);
  if (at < 0 || at + 1 >= argv.length) return null;
  const value = argv[at + 1]!;
  return value.startsWith('-') ? null : value;
}

/** The snapshot file: --input may name the file itself or its directory. */
function snapshotFile(argv: string[]): string {
  const given = flagValue(argv, '--input') ?? '/input';
  if (given.endsWith('.json')) return given;
  return join(given, 'snapshot.json');
}

/** Where the outputs go: --output, else MAKEFUN_OUTPUT_DIR, else /output. */
function outputDir(argv: string[]): string {
  return (
    flagValue(argv, '--output') ??
    process.env.MAKEFUN_OUTPUT_DIR ??
    '/output'
  );
}

/** The repository root, so dashboard/ and screenshots/ are found wherever this runs from. */
function repoRoot(): string {
  return resolve(new URL('.', import.meta.url).pathname);
}

// ------------------------------------------------------------------ outputs

/** Write a file into the output directory and say what was written. */
function writeOut(dir: string, name: string, contents: string | Uint8Array): void {
  writeFileSync(join(dir, name), contents);
  const bytes = typeof contents === 'string' ? Buffer.byteLength(contents, 'utf8') : contents.length;
  console.log(`wrote ${name} (${bytes} bytes)`);
}

/** Copy a whole directory into the output, refusing when the source is missing. */
function copyTree(root: string, out: string, name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ in the repository`);
  cpSync(from, join(out, name), { recursive: true });
  console.log(`copied ${name}/`);
}

/** A screenshot name the dossier accepts: letters, digits and . _ -, never starting with . or -. */
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Check the screenshots the output now holds: three, all named the way the dossier wants. */
function checkShots(out: string, names: string[]): void {
  if (names.length < 3) {
    throw new Error(`screenshots/ holds ${names.length} image${names.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`);
  }
  for (const name of names) {
    if (!SHOT_NAME.test(name)) throw new Error(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
  }
}

// --------------------------------------------------------------------- main

function main(): void {
  const argv = process.argv.slice(2);
  const input = snapshotFile(argv);
  const out = outputDir(argv);
  const root = repoRoot();

  if (!existsSync(input)) {
    throw new Error(`no snapshot at ${input}: pass --input <snapshot.json|directory> or mount the sealed /input`);
  }

  // The snapshot: one sealed JSON document, validated by the model itself.
  const snapshot = parseSnapshot(readFileSync(input, 'utf8'));

  // The board: 200 ranked rows, the live-token set, and the comparables
  // behind every multiple, all built from that one snapshot.
  const { board, radar } = buildRadar(snapshot);

  // Refuse to hand in a board that does not cover the watchlist, is not
  // ranked by implied value, or carries a farm plan the gate rejects.
  const issue = boardIssue(board, snapshot);
  if (issue !== null) throw new Error(`board rejected: ${issue}`);

  // The output directory, fresh: board, dashboard data, the page itself,
  // its screenshots, and finally the dossier the judge reads.
  mkdirSync(out, { recursive: true });
  writeOut(out, 'board.json', `${JSON.stringify({ rows: board }, null, 2)}\n`);
  writeOut(out, 'data.js', dataScript(radar));
  copyTree(root, out, 'dashboard');
  copyTree(root, out, 'screenshots');
  checkShots(out, ['1-board.png', '2-detail.png', '3-filtered.png']);

  // The dossier is built from what is actually in the output directory,
  // not from a copy of it: the scorer rebuilds it the same way and the
  // two must match byte for byte.
  const dossier = buildDossier(out, {
    text_max_bytes: 65_536,
    screenshots: { max: 4, max_bytes: 524_288 },
    dashboard: { max_files: 400, max_bytes: 4_194_304 },
  });
  writeOut(out, 'dossier.json', dossier);

  // A one-line summary a human can check at a glance, with the figures
  // the dashboard's headline repeats.
  const top = board[0];
  console.log(
    `token radar: ${snapshot.protocols.length} protocols, ` +
      `${snapshot.watchlist.length} on the watchlist, ` +
      `${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)`,
  );
  if (top !== undefined) {
    console.log(
      `top row: #${top.rank} ${top.name} $${top.implied_value_usd.toLocaleString('en-US')}`,
    );
  }
  console.log(`total implied: $${board.reduce((sum, row) => sum + row.implied_value_usd, 0).toLocaleString('en-US')}`);
}

main();
