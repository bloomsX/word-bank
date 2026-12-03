# WORD BANK — design notes + gate log

## The game in one line

Your letters are money. A run is 5 clues in 150 seconds. Every word you
spell **spends** its tiles; correct words pay interest (fresh tiles back,
more on a streak). A Side Hustle earns tiles for any valid word. SWAP trades
3 tiles for 3 new ones. 3 strikes, an empty bank, or the timer ends the run.

## Why this twist (vs the judging criteria)

The judge ranks on: (1) a complete game, shown in screenshots; (2) fun and
originality — a fresh twist beats a familiar game with a new skin; (3) feel
and polish; (4) look and originality, readable at a glance; (5) structure.

- **Originality:** this is not Wordle, Boggle, Scrabble, or an anagram
  reskin. The core verb is *spending*: letters are a budget, and the whole
  run is a resource decision (spend rare letters for points, or save them?
  hustle for tiles, or swap?). No existing commercial word game plays this
  way. All clues, names, art, and sounds are original to this entry.
- **Complete:** title -> 5 rounds -> game over with score, rank title, and
  stats. One mode, done end to end. No half-built extras.
- **Readable feedback:** every guess answers at once — correct words flash
  green with a coin arpeggio and the interest tiles named; wrong guesses
  shake red, refund their tiles, and count a visible strike; the bank count,
  streak, timer, and round are always on screen.
- **The rules are on screen:** the title screen states the twist in three
  lines, and the help overlay (H / HOW TO PLAY) repeats them mid-game, so
  the screenshots carry the rules to the judge.

## Economy (verified by simulation, 300 runs)

- Start: 36 tiles, >= 10 vowels guaranteed.
- Interest: +3 tiles per correct word, +4 on a streak of 3+.
- Side Hustle: +2 tiles, +25 pts, for any valid English word (2,738-word
  dictionary); a wrong hustle refunds and rests 5 s (button disabled during
  the cooldown so the click is never silently swallowed).
- SWAP: 3 tiles for 3 new ones, -20 pts.
- Result: bank never drops below ~21 tiles mid-run; an unspellable round
  happens in 0.2% of rounds (fallback: step down one difficulty, then the
  player can SWAP/Hustle). Perfect-run scores land ~700-1,300 (measured:
  300-run sim p10/p50/p90 733/845/983, max 1,300; a seeded instant-answer
  speed-run scores 1,213); rank titles are calibrated to that band (1,000+
  Word Tycoon is a strong run, not an everyday one).
- Clues: 148 original clues, 6 categories, difficulty ramps 1 -> 2 -> 3
  across the 5 rounds. Each round's clue is picked against the live bank so
  the round is spellable whenever any clue of the difficulty is.

## Files (one job each)

- `game/index.html` — shell: title / play / game-over screens + help overlay
- `game/style.css` — vault theme (deep navy, gold coin, cream paper)
- `game/data/words.js` — 148 clues + 2,100-word dictionary
- `game/src/main.js` — state machine, input, timer, economy
- `game/src/bank.js` — draw / spend / earn interest / swap
- `game/src/words.js` — per-round clue picking vs the live bank
- `game/src/score.js` — letter values, streak multiplier, speed bonus, ranks
- `game/src/audio.js` — synthesized WebAudio sounds (no audio files)
- `game/src/ui.js` — all rendering (screens, tiles, feedback)
- `game/src/random.js` — seeded PRNG (`?seed=` reproduces a run)
- `game/src/shots.js` — drives the real game into screenshot states
- `main.ts` — house hand-in (starter copy, unchanged); `vendor/` byte-identical to kit starter

## Gate log

- [x] Dossier build (`MAKEFUN_OUTPUT_DIR=out node main.ts`) — exit 0; dossier
  488,061 B (cap 1.5 MiB); text 70,760 B (cap 160 KiB); 4 screenshots
  1280x720 JPEG, 52-93 KiB each (cap 256 KiB); game/ 69,991 B (cap 48 MiB).
- [x] Browser playtest (real Chrome, CDP-driven, 17 checks): title -> start
  -> keyboard typing -> wrong answer (strike + refund) -> backspace/clear
  -> swap refused when poor -> swap -20 pts -> mouse tile click -> timer
  countdown -> hustle valid (+25/+2 tiles) -> hustle invalid (refund, no
  strike). 17/17 pass after fixes; zero console errors in every run.
- [x] Economy simulation (300 runs, pre-fix; 200-run re-check post-fix):
  unspellable rounds 0.2% -> 0%, min bank 21-22, perfect-run scores ~700-1,300.
- [x] Detector review — FAIL on 1 P1 (feedback green #1e7d46 on #dcf5e3 =
  4.47:1, just under WCAG AA 4.5:1) + 2 P2 nits. FIXED: --green -> #1b6e3e
  (5.44:1), disabled-tile opacity 0.35 -> 0.55, tile values + stat labels
  11px -> 12px. Screenshots 2-4 re-taken after the fix.
- [x] Impeccable design review — verdict FIX, 26/40 Nielsen, 7 cognitive-load
  failures: 2 P0 (H/M keys hijacked by shortcuts so words with H or M were
  untypeable; stale round-1 feedback persisted under the round-2 clue),
  10 P1, 7 P2. ALL FIXED (see below); re-verified by playtest + fresh
  screenshots.
  - P0-1: H/M now type letters; help moved to "?" (mute is button-only).
  - P0-2: nextRound replaces stale feedback with a "Round N — spell the new
    clue." line after a 1.5 s read beat (guarded so newer feedback wins).
  - P1-1: persistent STRIKES 0/3 stat in the top bar.
  - P1-2: timer pauses while help is open (helpOpen flag) + a PAUSE/RESUME
    button in the top bar.
  - P1-3: hustle button disabled during the 5 s cooldown AND relabelled
    "HUSTLE RESTS — 5s…".
  - P1-4: typing a letter not in the bank shakes the slots + says so.
  - P1-5: SWAP labelled "3 random tiles" (button + help).
  - P1-6: live word-hint line above the slots (answer match / real word /
    keep going).
  - P1-7: top-bar stats hidden on the title screen.
  - P1-8: title/end screens vertically centred; title gains a sample bank
    strip (MOON with values) + "e.g. MOON costs 4 tiles, pays 3 back".
  - P1-9: game-over top bar shows TIME USED instead of time remaining.
  - P1-10: economy line under the bank panel (streak 3+ +4 interest,
    leftover tiles +5 each).
  - P2-2: filled word slots are clickable to take that letter back.
  - P2-3: "short breather" -> "5-second breather" (help matches the game).
  - P2-4: DESIGN.md calibration corrected to ~700-1,300 (measured).
  - P2-5: controls line / hint colour #9fb0c3 -> #c3d0de.
  - P2-7: correct-answer feedback now shows the net bank delta.
  - P2-6 (keyboard shortcuts for Hustle/Swap): intentionally skipped —
    click-only is documented and H/M are letters now.
- [x] Local judge (self-grade vs RULES.txt criteria 1-5) — 47/50 (see below).
- [x] DeepSeek V4.1 Flash pre-submit review — round 1 found 3 real P1s
  (all fixed + verified live) and round 2 VERIFIED all fixes, no P0/P1.
  - Round 1: (a) SEED BUG — every unseeded run used seed 0 (Number(null)
    is 0), so all players got the identical game; fixed with
    params.has("seed") guards; verified live (two unseeded runs differ:
    FIRE vs SHOE). (b) Double-submit in the 240 ms spend-animation window
    could re-score a round and mutate state after timer expiry; fixed with
    a game.busy flag + game.over guard in the animation callbacks; verified
    live (words=1 after hammering Enter). (c) SWAP could yank reserved
    tiles from an in-progress word; fixed by clearing game.word before
    bank.swap(). (d) Hustle cooldown silently swallowed the correct answer;
    fixed by moving the answer-match branch before the cooldown check.
    (e) pickClue empty-pool guard added. (f) Placeholder bank-count 30
    corrected to 36. Non-findings (reviewer misreads, no change): negative
    score (swap guard prevents it), canSpell vs reserved tiles (pickClue
    only runs with an empty word), hustle cooldown vs paused timer
    (wall-clock breather, harmless).
  - Round 2 (re-review of main.js/words.js/index.html): all 6 fixes
    VERIFIED; no P0/P1; one P2 noted (failed swap cleared the typed word
    before the null check) — fixed after review by pre-checking bank size
    < 3 before clearing the word; regression playtest 27/27 PASS after it.
- [ ] GitHub repo under bloomsX, public, pushed — BLOCKED, see REPO_SETUP.md
  (connector cannot create a personal-account repo: 403; bloomsX is a user,
  not an org. Repo does not exist yet. Parent creates it in the browser,
  then pushes text files via the connector + uploads the 4 JPEGs — the
  connector is UTF-8-only and cannot carry binary files.)
- [ ] Parent submits (NOT this builder)

## Local judge self-grade (vs RULES.txt criteria, /50)

| Criterion | Score | Notes |
|---|---|---|
| 1. Complete playable game, shown in screenshots | 10/10 | Full loop title -> 5 rounds -> game over + stats + ranks + play again; keyboard + mouse; help overlay; sound toggle; timer / strikes / bank-empty endings. 4 screenshots cover title, play, help, end. |
| 2. Fun + originality | 9/10 | The twist is genuinely new: letters are money, words are spending, interest/hustle/swap form a real economy. Not a reskin of Wordle/Boggle/Scrabble. -1: the clue-answer mechanic itself is a familiar quiz format. |
| 3. Feel + polish | 9/10 | Instant feedback on every guess (green flash + coin arpeggio + named interest tiles; red shake + refund on a miss), streak multiplier, speed bonus, synthesized SFX, mute toggle. -1: no background music, no tile drag (click/type only). |
| 4. Look + originality, readable at a glance | 9/10 | Vault theme (navy/gold/cream) is consistent and original; contact-sheet test: title, clue, tiles, buttons all stay legible at 1/3 scale. -1: the play screen is dense by design (36 tiles). |
| 5. Structure | 10/10 | 9 source files, one job each, named for what they do; data separated; shots.js isolated; main.ts + vendor/ untouched starter copies. |
| **Total** | **47/50** | |
- [ ] DeepSeek V4.1 Flash pre-submit review — P0/P1 fixed + re-review
- [ ] GitHub repo under bloomsX, public, pushed (repo URL + commit SHA)
- [ ] Parent submits (NOT this builder)
