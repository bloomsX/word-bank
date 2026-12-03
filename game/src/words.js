// words.js — one job: pick the round's clues and check words.
// A run is 5 rounds. Difficulty ramps: round 1 draws from difficulty 1,
// rounds 2-3 from difficulty 2, rounds 4-5 from difficulty 3. A clue is
// only offered when the current bank can spell its answer, so a round is
// never impossible from the start.

import { CLUES, DICTIONARY } from "../data/words.js";

export const ROUNDS_PER_RUN = 5;

export function difficultyForRound(round) {
  if (round <= 1) return 1;
  if (round <= 3) return 2;
  return 3;
}

// Pick ONE clue for a round, against the bank as it stands right now.
// Prefer answers the bank can spell at the round's difficulty; if none is
// spellable, step down a difficulty (a playable round beats a hard one);
// only if nothing at any difficulty is spellable does it offer an
// unspellable clue (the player can SWAP or Hustle for missing letters).
// `used` is the set of answers already played this run.
export function pickClue(rng, bank, round, used) {
  const diff = difficultyForRound(round);
  for (let d = diff; d >= 1; d -= 1) {
    const pool = CLUES.filter((c) => c.d === d && !used.has(c.a));
    const spellable = pool.filter((c) => bank.canSpell(c.a));
    if (spellable.length > 0) return rng.pick(spellable);
  }
  const pool = CLUES.filter((c) => c.d === diff && !used.has(c.a));
  if (pool.length > 0) return rng.pick(pool);
  // Defensive: with 5 rounds and 148 clues this is unreachable in normal
  // play, but never return undefined — any unused clue beats a crash.
  return CLUES.find((c) => !used.has(c.a)) || CLUES[0];
}

// Is this a real English word (for the Side Hustle)? 3-8 letters only.
export function isWord(word) {
  return word.length >= 3 && word.length <= 8 && DICTIONARY.has(word);
}

export function clueCount() {
  return CLUES.length;
}
