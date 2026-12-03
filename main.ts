// WORD BANK — the make.fun entrypoint (Node 22, standard library only).
//
// The game itself is plain static files in game/: index.html plus its
// scripts, styles and data, with no build step and no network requests.
// This program stages the entry for the judge. It copies game/ and
// screenshots/ into the output directory (MAKEFUN_OUTPUT_DIR, or /output
// inside the grader's container) and writes dossier.json there with the
// vendored make.fun library, which summarises the game and its screenshots
// for the scorer.
//
// Try it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and read out/dossier.json afterwards.

import {
  closeSync,
  cpSync,
  existsSync,
  mkdirSync,
  openSync,
  readSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The scorer's limits, taken from the competition's RULES.txt: the dossier
// text cap, the screenshot caps, and the game-tree caps. buildDossier
// applies the dossier's own caps on top of these where they are tighter.
const LIMITS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

// What the whole output tree may hold: 1,000 entries and 64 MiB shared by
// game/, screenshots/ and dossier.json (RULES.txt).
const OUTPUT_MAX_ENTRIES = 1000;
const OUTPUT_MAX_BYTES = 64 * 1024 * 1024;

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const pretty = (n: number): string => n.toLocaleString('en-US');

/** One entry under a staged directory, its path relative to that directory. */
interface Entry {
  path: string;
  bytes: number;
  kind: 'file' | 'dir' | 'link';
}

/** Walk `dir` depth-first, collecting every entry it holds. */
function walkDir(dir: string): Entry[] {
  const found: Entry[] = [];
  const walk = (current: string, prefix: string): void => {
    let listing;
    try {
      listing = readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const item of listing) {
      const rel = prefix === '' ? item.name : `${prefix}/${item.name}`;
      const full = join(current, item.name);
      if (item.isSymbolicLink()) {
        found.push({ path: rel, bytes: 0, kind: 'link' });
      } else if (item.isDirectory()) {
        found.push({ path: rel, bytes: 0, kind: 'dir' });
        walk(full, rel);
      } else if (item.isFile()) {
        let bytes = 0;
        try {
          bytes = statSync(full).size;
        } catch {
          // Vanished mid-walk; the dossier build below will say so.
        }
        found.push({ path: rel, bytes, kind: 'file' });
      }
    }
  };
  walk(dir, '');
  return found;
}

/** The first bytes of a file, for recognising PNG and JPEG by magic. */
function headBytes(path: string, count: number): Buffer {
  const fd = openSync(path, 'r');
  try {
    const buf = Buffer.alloc(count);
    readSync(fd, buf, 0, count, 0);
    return buf;
  } finally {
    closeSync(fd);
  }
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function looksLikeShot(path: string): boolean {
  const head = headBytes(path, 8);
  if (head.equals(PNG_MAGIC)) return true;
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

/**
 * Every problem the staged output has, one line each, checked the way the
 * scorer checks it. buildDossier stops at the first refusal it meets, so
 * this lists the rest too — the report on a failed run names them all.
 */
function findProblems(out: string): string[] {
  const problems: string[] = [];
  const gameDir = join(out, 'game');
  const shotsDir = join(out, 'screenshots');
  const maxGameFiles = LIMITS.game_max_files ?? Infinity;
  const maxGameBytes = LIMITS.game_max_bytes ?? Infinity;
  const maxPathBytes = LIMITS.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const shotMax = Math.min(LIMITS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const shotMaxBytes = Math.min(LIMITS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  // --- game/ ---
  const gameEntries = existsSync(gameDir) ? walkDir(gameDir) : [];
  if (!existsSync(gameDir)) {
    problems.push('game/ is missing or not a directory (it holds the static files, index.html at its root)');
  } else {
    const files = gameEntries.filter((e) => e.kind === 'file');
    for (const l of gameEntries.filter((e) => e.kind === 'link')) {
      problems.push(`game/${l.path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
    if (gameEntries.length > maxGameFiles) {
      // Where the count comes from: the three fullest top-level folders.
      const perTop = new Map<string, number>();
      for (const e of gameEntries) {
        const top = e.path.split('/')[0] ?? '';
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
      }
      const fullest = [...perTop.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, n]) => `game/${top}/ (${pretty(n)})`);
      problems.push(
        `game/ has ${pretty(gameEntries.length)} files and directories (max ${pretty(maxGameFiles)})${fullest.length > 0 ? `; the fullest: ${fullest.join(', ')}` : ''}`,
      );
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxGameBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((f) => `game/${f.path} (${pretty(f.bytes)} bytes)`);
      problems.push(`game/'s files come to ${pretty(total)} bytes (max ${pretty(maxGameBytes)}); the largest: ${largest.join(', ')}`);
    }
    const overlong = gameEntries.filter((e) => Buffer.byteLength(e.path, 'utf8') > maxPathBytes);
    for (const e of overlong.slice(0, 5)) {
      problems.push(`game/${e.path} is a path of ${pretty(Buffer.byteLength(e.path, 'utf8'))} bytes (max ${pretty(maxPathBytes)})`);
    }
    if (overlong.length > 5) {
      problems.push(`... and ${pretty(overlong.length - 5)} more paths under game/ over ${pretty(maxPathBytes)} bytes`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (gameEntries.some((e) => e.path === 'index.html' && e.kind === 'dir')) {
      problems.push('game/index.html is a directory, not the page');
    } else if (index === undefined) {
      problems.push("game/index.html is missing (the page a browser opens, at game/'s root)");
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${pretty(index.bytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  // --- screenshots/ ---
  const shotEntries = existsSync(shotsDir) ? walkDir(shotsDir) : [];
  const shots = shotEntries
    .filter((e) => e.kind === 'file' && !e.path.includes('/') && !e.path.startsWith('.'))
    .map((e) => e.path)
    .sort();
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > shotMax) {
      problems.push(`screenshots/ has ${pretty(shots.length)} files (max ${pretty(shotMax)}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const full = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      let bytes = 0;
      try {
        bytes = statSync(full).size;
      } catch {
        problems.push(`screenshots/${name} cannot be read`);
        continue;
      }
      if (bytes > shotMaxBytes) {
        problems.push(`screenshots/${name} is ${pretty(bytes)} bytes (max ${pretty(shotMaxBytes)})`);
      }
      try {
        if (!looksLikeShot(full)) {
          problems.push(`screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
        }
      } catch {
        problems.push(`screenshots/${name} cannot be read`);
      }
    }
  }

  // --- the output tree as a whole ---
  const shotFiles = shotEntries.filter((e) => e.kind === 'file');
  const stagedEntries = gameEntries.length + shotEntries.length + 1; // +1 for dossier.json itself
  const stagedBytes =
    gameEntries.filter((e) => e.kind === 'file').reduce((s, f) => s + f.bytes, 0) +
    shotFiles.reduce((s, f) => s + f.bytes, 0);
  if (stagedEntries > OUTPUT_MAX_ENTRIES) {
    problems.push(`the output holds ${pretty(stagedEntries)} entries (max ${pretty(OUTPUT_MAX_ENTRIES)})`);
  }
  if (stagedBytes > OUTPUT_MAX_BYTES) {
    problems.push(`the output's files come to ${pretty(stagedBytes)} bytes (max ${pretty(OUTPUT_MAX_BYTES)})`);
  }

  return problems;
}

/** What a failed run prints: every problem found, then the library's own words. */
function refusalText(problems: string[], err: Error): string {
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: the entry is refused (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

/** Copy game/ and screenshots/ beside this file into the output directory. */
function stage(): void {
  mkdirSync(OUT, { recursive: true });
  cpSync(join(HERE, 'game'), join(OUT, 'game'), { recursive: true });
  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  const shots = join(HERE, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(OUT, 'screenshots'), { recursive: true });
}

function run(): number {
  try {
    stage();
  } catch (err) {
    // Staging failed (game/ missing, say): the audit below names it.
    console.error(refusalText(findProblems(OUT), err instanceof Error ? err : new Error(String(err))));
    return 1;
  }
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(OUT, LIMITS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalText(findProblems(OUT), err));
    return 1;
  }
  writeFileSync(join(OUT, 'dossier.json'), dossier);
  return 0;
}

process.exitCode = run();
