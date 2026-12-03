// main.js — one job: the rules and flow of WORD BANK.
// Owns the state machine (title -> playing -> over), the input (mouse and
// keyboard), the timer, and the economy: spending, interest, hustle, swap,
// strikes. Rendering is ui.js; the bank model is bank.js; the words are
// words.js; the points are score.js; the sounds are audio.js.

import { makeRng } from "./random.js";
import { makeBank } from "./bank.js";
import { pickClue, isWord, ROUNDS_PER_RUN } from "./words.js";
import {
  wordScore, rankTitle, LEFTOVER_TILE_BONUS, HUSTLE_POINTS, SWAP_COST,
} from "./score.js";
import { makeAudio } from "./audio.js";
import { ui } from "./ui.js";

const RUN_SECONDS = 150;
const MAX_STRIKES = 3;
const BEST_KEY = "wordbank-best";

const params = new URLSearchParams(window.location.search);
// NB: Number(null) is 0, so params.get("seed") must be guarded with
// params.has — otherwise every unseeded run silently uses seed 0.
const seedParam = params.has("seed") ? Number(params.get("seed")) : NaN;
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);

const audio = makeAudio();

const game = {
  screen: "title",
  rng: null,
  bank: null,
  clue: null, // the current round's clue (picked fresh against the live bank)
  usedAnswers: new Set(),
  round: 0, // 0-based index into clues
  word: [], // [{ letter, tile }] — letters held, not yet spent
  score: 0,
  streak: 0,
  strikes: 0,
  secondsLeft: RUN_SECONDS,
  timerId: null,
  roundStart: 0,
  wordsSpelled: 0,
  bestWord: "",
  bestWordScore: 0,
  hustleUntil: 0,
  over: false,
  paused: false, // user pause (PAUSE button)
  helpOpen: false, // help overlay open — also pauses the timer
  busy: false, // a 240 ms spend animation is in flight; inputs are blocked
};

const HUSTLE_LABEL = "SIDE HUSTLE: spell ANY valid word, earn +2 tiles (+25 pts)";

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    if (score > loadBest()) window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // storage unavailable (private mode, file://) — best score just resets
  }
}

function currentWord() {
  return game.word.map((w) => w.letter).join("");
}

function reservedTiles() {
  return new Set(game.word.map((w) => w.tile));
}

function hintText() {
  const w = currentWord();
  if (!w) return "Type or click tiles to spell the answer.";
  if (w === game.clue.a) return "✓ That's the answer — press SPELL IT!";
  if (isWord(w)) return "That's a real word — HUSTLE it for +2 tiles, or keep typing.";
  return "Keep going — spell the answer, or HUSTLE any real word.";
}

function renderAll() {
  const clue = game.clue;
  ui.renderTop({
    score: game.score,
    streak: game.streak,
    strikes: game.strikes,
    secondsLeft: game.secondsLeft,
    round: game.screen === "play" ? game.round + 1 : 0,
    roundsTotal: ROUNDS_PER_RUN,
  });
  if (clue) {
    ui.renderClue(clue, game.round + 1, ROUNDS_PER_RUN);
    ui.renderSlots(currentWord(), clue.a.length, removeLetterAt);
    ui.setHint(hintText());
  }
  if (game.bank) ui.renderBank(game.bank.tiles, clickTile, reservedTiles());
}

function startTimer() {
  window.clearInterval(game.timerId);
  game.timerId = window.setInterval(() => {
    if (game.over || game.paused || game.helpOpen) return;
    game.secondsLeft -= 1;
    if (game.secondsLeft <= 10 && game.secondsLeft > 0) audio.tick();
    ui.renderTop({
      score: game.score, streak: game.streak, strikes: game.strikes,
      secondsLeft: game.secondsLeft,
      round: game.round + 1, roundsTotal: ROUNDS_PER_RUN,
    });
    if (game.secondsLeft <= 0) endRun("TIME'S UP!");
  }, 1000);
}

// One place that opens/closes help — it also pauses the timer while the
// rules are on screen, so reading them never costs run time.
function setHelp(open) {
  game.helpOpen = open;
  ui.showHelp(open);
}

function startRun() {
  // A ?seed= in the URL pins the run (screenshots); otherwise the run is
  // random. Seeded runs make the dossier screenshots reproducible.
  const pinned = params.has("seed") ? Number(params.get("seed")) : NaN;
  game.rng = makeRng(Number.isFinite(pinned) ? pinned : seed + Math.floor(Math.random() * 100000));
  game.bank = makeBank(game.rng);
  game.usedAnswers = new Set();
  game.clue = pickClue(game.rng, game.bank, 1, game.usedAnswers);
  game.usedAnswers.add(game.clue.a);
  game.round = 0;
  game.word = [];
  game.score = 0;
  game.streak = 0;
  game.strikes = 0;
  game.secondsLeft = RUN_SECONDS;
  game.roundStart = Date.now();
  game.wordsSpelled = 0;
  game.bestWord = "";
  game.bestWordScore = 0;
  game.hustleUntil = 0;
  game.over = false;
  game.paused = false;
  game.helpOpen = false;
  game.busy = false;
  game.screen = "play";
  const hustleBtn = document.getElementById("btn-hustle");
  hustleBtn.disabled = false;
  hustleBtn.textContent = HUSTLE_LABEL;
  document.getElementById("btn-pause").textContent = "PAUSE";
  ui.showScreen("play");
  ui.clearFeedback();
  ui.setBest(loadBest());
  renderAll();
  startTimer();
}

function nextRound() {
  game.word = [];
  game.round += 1;
  game.roundStart = Date.now();
  if (game.round >= ROUNDS_PER_RUN) {
    endRun("RUN COMPLETE!");
    return;
  }
  // The next clue is picked against the bank as it stands now, so the
  // round is spellable whenever any clue of the difficulty is.
  game.clue = pickClue(game.rng, game.bank, game.round + 1, game.usedAnswers);
  game.usedAnswers.add(game.clue.a);
  renderAll();
  // The previous round's feedback ("Correct! MOON…") must not linger under
  // the new clue — but the player needs a beat to read it first. Replace it
  // with an orientation line after 1.5 s, only if nothing newer overwrote it.
  const prev = document.getElementById("feedback").textContent;
  window.setTimeout(() => {
    const fb = document.getElementById("feedback");
    if (fb.textContent === prev) {
      ui.feedback(`Round ${game.round + 1} — spell the new clue.`, "");
    }
  }, 1500);
}

function endRun(title) {
  if (game.over) return;
  game.over = true;
  window.clearInterval(game.timerId);
  const leftover = game.bank ? game.bank.size() : 0;
  const leftoverBonus = leftover * LEFTOVER_TILE_BONUS;
  game.score += leftoverBonus;
  saveBest(game.score);
  audio.fanfare();
  game.screen = "over";
  ui.showScreen("over");
  ui.renderTop({
    score: game.score, streak: game.streak, strikes: game.strikes,
    secondsLeft: RUN_SECONDS - game.secondsLeft, timeLabel: "TIME USED",
    round: Math.min(game.round + 1, ROUNDS_PER_RUN), roundsTotal: ROUNDS_PER_RUN,
  });
  ui.fillGameOver({
    title,
    rank: rankTitle(game.score),
    score: game.score,
    wordsSpelled: game.wordsSpelled,
    bestWord: game.bestWord,
    bestWordScore: game.bestWordScore,
    leftover,
    leftoverBonus,
    strikes: game.strikes,
  });
}

// ---- input: spend / refund tiles ----

function takeLetter(letter) {
  if (game.over || game.screen !== "play" || game.busy) return false;
  const reserved = reservedTiles();
  const idx = game.bank.tiles.findIndex((t, i) => t === letter && !reserved.has(i));
  if (idx < 0) return false;
  game.word.push({ letter, tile: idx });
  audio.spend();
  renderAll();
  return true;
}

function clickTile(index) {
  if (game.over || game.screen !== "play" || game.busy) return;
  if (reservedTiles().has(index)) return;
  const letter = game.bank.tiles[index];
  if (!letter) return;
  game.word.push({ letter, tile: index });
  audio.spend();
  renderAll();
}

function refundLast() {
  const last = game.word.pop();
  if (last) {
    audio.refund();
    renderAll();
  }
}

// Clicking a filled word slot takes just that letter back.
function removeLetterAt(i) {
  if (game.over || game.screen !== "play" || game.busy) return;
  if (i < 0 || i >= game.word.length) return;
  game.word.splice(i, 1);
  audio.refund();
  renderAll();
}

function clearWord() {
  if (game.word.length === 0) return;
  game.word = [];
  audio.refund();
  renderAll();
}

// ---- the two submits ----

function submitAnswer() {
  if (game.over || game.screen !== "play" || game.busy) return;
  const word = currentWord();
  const clue = game.clue;
  if (word.length === 0) {
    ui.shakeSlots();
    return;
  }
  if (word === clue.a) {
    const secondsUsed = Math.round((Date.now() - game.roundStart) / 1000);
    const newStreak = game.streak + 1;
    const points = wordScore(word, newStreak, secondsUsed);
    const spent = game.word.map((w) => w.tile).sort((a, b) => b - a);
    const interest = newStreak >= 3 ? 4 : 3;
    // Animate the spent tiles flying out, then settle the economy.
    // Inputs are blocked until the callback lands, so the same word
    // cannot be scored twice and a timer expiry mid-animation cannot
    // have its state mutated afterwards.
    game.busy = true;
    ui.animateSpent(spent, () => {
      game.busy = false;
      if (game.over) return; // timer ended during the animation
      game.bank.spend(word);
      const fresh = game.bank.earn(interest);
      game.score += points;
      game.streak = newStreak;
      game.wordsSpelled += 1;
      if (points > game.bestWordScore) {
        game.bestWord = word;
        game.bestWordScore = points;
      }
      ui.feedback(
        `Correct! ${word} +${points} pts — spent ${word.length}, interest +${interest} (${fresh.join(" ")}), bank ${game.bank.size()}`,
        "good",
      );
      audio.coin();
      if (game.bank.size() === 0) {
        endRun("BANK EMPTY!");
        return;
      }
      nextRound();
    });
  } else {
    game.strikes += 1;
    game.streak = 0;
    game.word = []; // wrong guesses refund their tiles
    audio.error();
    ui.shakeSlots();
    if (game.strikes >= MAX_STRIKES) {
      ui.feedback(`Not "${word}" — strike ${game.strikes} of ${MAX_STRIKES}.`, "bad");
      renderAll();
      endRun("THREE STRIKES!");
      return;
    }
    ui.feedback(
      `Not "${word}" — strike ${game.strikes} of ${MAX_STRIKES}. Your tiles were refunded.`,
      "bad",
    );
    renderAll();
  }
}

function submitHustle() {
  if (game.over || game.screen !== "play" || game.busy) return;
  const word = currentWord();
  const clue = game.clue;
  if (word.length === 0) {
    ui.shakeSlots();
    return;
  }
  if (word === clue.a) {
    submitAnswer(); // the answer is worth more as an answer than as a hustle
    return;
  }
  const now = Date.now();
  if (now < game.hustleUntil) return;
  if (isWord(word)) {
    const spent = game.word.map((w) => w.tile).sort((a, b) => b - a);
    game.busy = true;
    ui.animateSpent(spent, () => {
      game.busy = false;
      if (game.over) return; // timer ended during the animation
      game.bank.spend(word);
      const fresh = game.bank.earn(2);
      game.score += HUSTLE_POINTS;
      game.word = [];
      ui.feedback(
        `Side Hustle! ${word} is a real word: +${HUSTLE_POINTS} pts, +2 tiles (${fresh.join(" ")}).`,
        "info",
      );
      audio.hustle();
      if (game.bank.size() === 0) {
        endRun("BANK EMPTY!");
        return;
      }
      renderAll();
    });
  } else {
    game.word = []; // hustle misses refund their tiles, but cost a breather
    game.hustleUntil = now + 5000;
    const btn = document.getElementById("btn-hustle");
    btn.disabled = true;
    btn.textContent = "HUSTLE RESTS — 5s…";
    window.setTimeout(() => {
      btn.disabled = false;
      btn.textContent = HUSTLE_LABEL;
    }, 5000);
    audio.error();
    ui.shakeSlots();
    ui.feedback(`"${word}" is not a word I know — hustle rests 5 seconds. Tiles refunded.`, "bad");
    renderAll();
  }
}

function swapTiles() {
  if (game.over || game.screen !== "play" || game.busy) return;
  if (game.score < SWAP_COST) {
    ui.feedback(`Swap costs ${SWAP_COST} points — you have ${game.score}.`, "bad");
    return;
  }
  // Refund any in-progress word first: swap() pulls 3 random tiles from
  // the whole bank, and reserved tiles must not be yanked out from under
  // the player's typed word. Check feasibility BEFORE clearing the word,
  // so a failed swap never wipes what the player typed.
  if (game.bank.size() < 3) {
    ui.feedback("Not enough tiles left to swap.", "bad");
    return;
  }
  game.word = [];
  const result = game.bank.swap();
  if (!result) {
    ui.feedback("Not enough tiles left to swap.", "bad");
    return;
  }
  game.score -= SWAP_COST;
  audio.swap();
  ui.feedback(
    `Swapped ${result.out.join(" ")} for ${result.fresh.join(" ")} (−${SWAP_COST} pts).`,
    "info",
  );
  renderAll();
}

// ---- wiring ----

document.getElementById("btn-start").addEventListener("click", () => {
  audio.click();
  startRun();
});
document.getElementById("btn-again").addEventListener("click", () => {
  audio.click();
  startRun();
});
document.getElementById("btn-submit").addEventListener("click", submitAnswer);
document.getElementById("btn-clear").addEventListener("click", clearWord);
document.getElementById("btn-hustle").addEventListener("click", submitHustle);
document.getElementById("btn-swap").addEventListener("click", swapTiles);
document.getElementById("btn-mute").addEventListener("click", () => {
  ui.setMute(audio.toggleMute());
});
document.getElementById("btn-pause").addEventListener("click", () => {
  if (game.screen !== "play" || game.over) return;
  game.paused = !game.paused;
  document.getElementById("btn-pause").textContent = game.paused ? "RESUME" : "PAUSE";
});
document.getElementById("btn-help").addEventListener("click", () => setHelp(true));
document.getElementById("btn-close-help").addEventListener("click", () => setHelp(false));
document.getElementById("help-overlay").addEventListener("click", (e) => {
  if (e.target.id === "help-overlay") setHelp(false);
});

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const helpOpen = game.helpOpen;
  if (e.key === "Escape" && helpOpen) {
    setHelp(false);
    return;
  }
  // "?" toggles help on any screen. H and M are letters first — they type,
  // they never toggle anything (a word with H or M must be typeable).
  if (e.key === "?") {
    setHelp(!helpOpen);
    return;
  }
  if (game.screen === "title" && e.key === "Enter") {
    startRun();
    return;
  }
  if (game.screen === "over" && e.key === "Enter") {
    startRun();
    return;
  }
  if (game.screen !== "play" || game.over || helpOpen || game.busy) return;
  if (e.key === "Enter") submitAnswer();
  else if (e.key === "Backspace") {
    e.preventDefault();
    refundLast();
  } else if (/^[a-zA-Z]$/.test(e.key)) {
    const letter = e.key.toUpperCase();
    if (!takeLetter(letter)) {
      // A typed letter that is not in the bank is a miss, not a mystery.
      ui.shakeSlots();
      ui.feedback(`No ${letter} left in your bank.`, "bad");
    }
  }
});

// ---- boot ----
ui.setBest(loadBest());
ui.showScreen("title");

// Screenshot mode (?shot=start|play|end): shots.js drives the game into a
// fixed state for the dossier screenshots. Exposed for debugging too.
const api = {
  game, startRun, takeLetter, submitAnswer, submitHustle, endRun, renderAll,
  setSeed(s) {
    game.rng = makeRng(s);
  },
};
window.__wordbank = api;
if (params.has("shot")) {
  import("./shots.js").then((m) => m.setupShot(api, params.get("shot"), seed));
}
