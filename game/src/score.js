// score.js — one job: what a word is worth.
// Letter values follow the familiar Scrabble scale (rare letters pay more),
// so long words and rare letters are worth real money. A streak multiplies
// the word's value, and fast answers earn a speed bonus. Leftover bank
// tiles pay out at the end of the run.

export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

export function letterValue(letter) {
  return LETTER_VALUES[letter] ?? 1;
}

export function baseWordValue(word) {
  let total = 0;
  for (const ch of word) total += letterValue(ch);
  return total * 10;
}

// Streak multiplier: +25% per consecutive correct word, capped at 2x.
export function streakMultiplier(streak) {
  return Math.min(2, 1 + 0.25 * Math.max(0, streak - 1));
}

// Speed bonus: up to +60 for answering inside 10 seconds of the round.
export function speedBonus(secondsUsed) {
  return Math.max(0, Math.round((30 - secondsUsed) * 2));
}

export function wordScore(word, streak, secondsUsed) {
  const base = baseWordValue(word);
  const mult = streakMultiplier(streak);
  return Math.round(base * mult) + speedBonus(secondsUsed);
}

export const LEFTOVER_TILE_BONUS = 5;
export const HUSTLE_POINTS = 25;
export const SWAP_COST = 20;

// Rank titles for the end of a run. Calibrated on simulation: a perfect
// run with quick answers scores ~700-1,100, so the top title is genuinely
// rare and a middling run still earns a respectable name.
export function rankTitle(score) {
  if (score >= 1000) return "Word Tycoon";
  if (score >= 800) return "Vault Keeper";
  if (score >= 600) return "Coin Counter";
  if (score >= 400) return "Word Clerk";
  return "Letter Pauper";
}
