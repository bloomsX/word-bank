// bank.js — one job: the letter bank, the heart of WORD BANK's twist.
// The bank is a pile of letter tiles. Spelling a word SPENDS its tiles.
// Correct words pay "interest" (fresh tiles back); the Side Hustle earns
// tiles; SWAP trades three tiles for three new ones. The bank is the
// resource the whole game is about: spend it well, or go broke.

import { makeRng } from "./random.js";

// Scrabble-style tile frequencies (98 tiles in a full bag).
const BAG = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1, L: 4,
  M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
  Y: 2, Z: 1,
};
const VOWELS = new Set(["A", "E", "I", "O", "U"]);

export const START_BANK_SIZE = 36;
export const MIN_START_VOWELS = 10;

export function drawTiles(rng, count) {
  // Draw `count` tiles from a shuffled full bag (without replacement).
  const bag = [];
  for (const [letter, n] of Object.entries(BAG)) {
    for (let i = 0; i < n; i += 1) bag.push(letter);
  }
  rng.shuffle(bag);
  return bag.slice(0, count);
}

export function makeBank(rng) {
  // Starting bank: 36 tiles, guaranteed at least 10 vowels so the first
  // rounds are always playable.
  let tiles = drawTiles(rng, START_BANK_SIZE);
  let guard = 0;
  while (tiles.filter((t) => VOWELS.has(t)).length < MIN_START_VOWELS && guard < 40) {
    tiles = drawTiles(rng, START_BANK_SIZE);
    guard += 1;
  }
  return {
    tiles, // array of single letters; each entry is one spendable tile
    count(letter) {
      return this.tiles.filter((t) => t === letter).length;
    },
    // Can the bank spell this word right now?
    canSpell(word) {
      const need = {};
      for (const ch of word) need[ch] = (need[ch] || 0) + 1;
      return Object.entries(need).every(([ch, n]) => this.count(ch) >= n);
    },
    // Remove the word's tiles from the bank. Assumes canSpell(word).
    spend(word) {
      for (const ch of word) {
        const i = this.tiles.indexOf(ch);
        if (i >= 0) this.tiles.splice(i, 1);
      }
    },
    // Add fresh tiles (interest / hustle earnings).
    earn(count) {
      const fresh = drawTiles(rng, count);
      this.tiles.push(...fresh);
      return fresh;
    },
    // Trade three random tiles for three new ones. Returns the swap or null
    // when the bank is too small to swap.
    swap() {
      if (this.tiles.length < 3) return null;
      const out = [];
      for (let i = 0; i < 3; i += 1) {
        out.push(this.tiles.splice(Math.floor(rng.next() * this.tiles.length), 1)[0]);
      }
      const fresh = drawTiles(rng, 3);
      this.tiles.push(...fresh);
      return { out, fresh };
    },
    size() {
      return this.tiles.length;
    },
    vowels() {
      return this.tiles.filter((t) => VOWELS.has(t)).length;
    },
  };
}
