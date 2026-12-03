// ui.js — one job: everything the player sees.
// Owns the DOM: screens, top bar, clue card, word slots, bank tiles,
// feedback banner and the game-over summary. main.js owns the rules and
// calls these render functions; ui.js never decides game logic.

import { letterValue } from "./score.js";

const $ = (id) => document.getElementById(id);

const els = {
  score: $("score"),
  streak: $("streak"),
  strikes: $("strikes"),
  timer: $("timer"),
  timerLabel: $("timer-label"),
  topStats: $("top-stats"),
  round: $("round"),
  title: $("screen-title"),
  play: $("screen-play"),
  over: $("screen-over"),
  help: $("help-overlay"),
  bestLine: $("best-line"),
  clueCat: $("clue-cat"),
  clueRound: $("clue-round"),
  clueText: $("clue-text"),
  clueHint: $("clue-hint"),
  wordHint: $("word-hint"),
  slots: $("word-slots"),
  feedback: $("feedback"),
  bankCount: $("bank-count"),
  bankGrid: $("bank-grid"),
  overTitle: $("over-title"),
  overRank: $("over-rank"),
  finalScore: $("final-score"),
  overStats: $("over-stats"),
  btnMute: $("btn-mute"),
  btnPause: $("btn-pause"),
};

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const ui = {
  showScreen(name) {
    els.title.classList.toggle("hidden", name !== "title");
    els.play.classList.toggle("hidden", name !== "play");
    els.over.classList.toggle("hidden", name !== "over");
    // Pre-game stats are meaningless on the title screen — hide them there.
    els.topStats.classList.toggle("hidden", name === "title");
    // PAUSE only exists during a run.
    els.btnPause.classList.toggle("hidden", name !== "play");
  },

  showHelp(show) {
    els.help.classList.toggle("hidden", !show);
  },

  setBest(score) {
    els.bestLine.textContent =
      score > 0 ? `Best run so far: ${score} points — can you beat it?` : "";
  },

  setMute(muted) {
    els.btnMute.textContent = muted ? "SOUND OFF" : "SOUND ON";
  },

  renderTop({ score, streak, strikes, secondsLeft, round, roundsTotal, timeLabel }) {
    els.score.textContent = String(score);
    els.streak.textContent = String(streak);
    if (typeof strikes === "number") els.strikes.textContent = `${strikes}/3`;
    els.timerLabel.textContent = timeLabel || "TIME";
    els.timer.textContent = fmtTime(Math.max(0, secondsLeft));
    // The red "low time" cue only applies to the live countdown, never to
    // the TIME USED value shown on the game-over screen.
    els.timer.classList.toggle("low", !timeLabel && secondsLeft <= 30 && secondsLeft > 0);
    els.round.textContent = round > 0 ? `${round}/${roundsTotal}` : "–/5";
  },

  renderClue(clue, round, roundsTotal) {
    els.clueCat.textContent = clue.cat;
    els.clueRound.textContent = `Round ${round} of ${roundsTotal}`;
    els.clueText.textContent = clue.c;
    els.clueHint.textContent = `${"_ ".repeat(clue.a.length).trim()} · ${clue.a.length} letters`;
  },

  // Slots: one box per letter of the answer, plus extra boxes when the
  // typed word runs longer (Side Hustle words can be any length).
  // Filled slots are clickable: clicking one takes that letter back.
  renderSlots(word, answerLength, onRemove) {
    const n = Math.max(answerLength, word.length);
    els.slots.innerHTML = "";
    for (let i = 0; i < n; i += 1) {
      const box = document.createElement("div");
      box.className = "slot" + (i < word.length ? " filled pop" : "");
      box.textContent = i < word.length ? word[i] : "";
      if (i < word.length && onRemove) {
        box.title = "Click to take this letter back";
        box.addEventListener("click", () => onRemove(i));
      }
      els.slots.appendChild(box);
    }
  },

  setHint(text) {
    els.wordHint.textContent = text;
  },

  shakeSlots() {
    els.slots.classList.remove("shake");
    void els.slots.offsetWidth; // restart the animation
    els.slots.classList.add("shake");
  },

  // Bank tiles. onSpend(index) fires when the player clicks a tile.
  // Disabled tiles (no letters to type from keyboard) are shown dimmed.
  renderBank(tiles, onSpend, disabledSet) {
    els.bankCount.textContent = String(tiles.length);
    els.bankGrid.innerHTML = "";
    if (tiles.length === 0) {
      const p = document.createElement("p");
      p.className = "bank-empty";
      p.textContent = "Your bank is empty.";
      els.bankGrid.appendChild(p);
      return;
    }
    tiles.forEach((letter, i) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.textContent = letter;
      const val = document.createElement("span");
      val.className = "val";
      val.textContent = String(letterValue(letter));
      tile.appendChild(val);
      tile.disabled = disabledSet ? disabledSet.has(i) : false;
      tile.addEventListener("click", () => onSpend(i));
      els.bankGrid.appendChild(tile);
    });
  },

  // Animate the spent tiles flying out, then re-render.
  animateSpent(indices, done) {
    const children = [...els.bankGrid.children];
    indices.forEach((i) => {
      if (children[i]) children[i].classList.add("used");
    });
    window.setTimeout(done, 240);
  },

  feedback(text, kind) {
    els.feedback.textContent = text;
    els.feedback.className = `feedback ${kind || ""}`;
  },

  clearFeedback() {
    els.feedback.textContent = "";
    els.feedback.className = "feedback";
  },

  fillGameOver({ title, rank, score, wordsSpelled, bestWord, bestWordScore, leftover, leftoverBonus, strikes }) {
    els.overTitle.textContent = title;
    els.overRank.textContent = rank;
    els.finalScore.textContent = String(score);
    const rows = [
      ["Words spelled", wordsSpelled],
      ["Best word", bestWord ? `${bestWord} (+${bestWordScore})` : "—"],
      ["Tiles left in the bank", `${leftover} (+${leftoverBonus})`],
      ["Strikes", String(strikes)],
    ];
    els.overStats.innerHTML = rows
      .map(([k, v]) => `<p>${k}<b>${v}</b></p>`)
      .join("");
  },
};
