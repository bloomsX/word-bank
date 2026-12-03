# WORD BANK — repo setup (parent-side, browser)

The game is complete and gated. The repo does NOT exist yet because the
GitHub connector cannot create it from here — two hard blockers, both
verified live on 4 Dec 2026:

1. **Repo creation fails.** `create_repository` with `organization:
   "bloomsX"` returns `404` (bloomsX is a personal user account, not an
   org). Without `organization` it returns `403 Resource not accessible by
   integration` — the connector authenticates as a GitHub App installation,
   which cannot create a repository under a personal account. Verified:
   `get_me` → login `bloomsX`, id 357481945, 25 public repos.
2. **Binary upload fails.** The connector's only upload paths
   (`push-files` CLI and the `push_files` / `create_or_update_file` MCP
   tools) are UTF-8 text only — `create_or_update_file` base64-encodes the
   content string itself, so a JPEG would land double-encoded and corrupt.
   The 4 screenshots (JPEG, required by `buildDossier`) cannot go through
   the connector.

## Steps (browser, ~5 minutes)

1. Create the repo: https://github.com/new — owner `bloomsX`, name
   `word-bank`, Public, do NOT initialise with a README (leave it empty).
   Description: `WORD BANK — a browser word game where your letters are
   money. Spend tiles to spell words, earn interest, hustle for more.`
2. Push the text files. From this workdir
   (`~/workspace/makefun/word-game-20261204/`), run the connector:
   `github push-files --owner bloomsX --repo word-bank --branch main
   --message "WORD BANK: spend letters, spell words, don't go broke"
   --source-dir <workdir> --paths-file <manifest>` where the manifest is
   the NUL-delimited output of:
   `git -C <workdir> ls-files --cached --others --exclude-standard -z -- .
   ':(glob,exclude)**/*.muse-github-snapshot-sync.json'`
   (exclude `out/` — it is a generated local dossier build, not source;
   exclude the 4 JPEGs — they go in step 3). The text files:
   `.makefun/freshness.json`, `.makefun/owner.json`, `DESIGN.md`,
   `LICENSE`, `README.md`, `prompt.txt`, `shots.json`, `main.ts`,
   `serve.ts`, `vendor/makefun-game.ts`, `game/index.html`,
   `game/style.css`, `game/data/words.js`, `game/src/*.js` (9 files).
   If the connector reports the App is not installed on the new repo, add
   `word-bank` to the Muse GitHub App installation first (repo Settings →
   GitHub Apps) — or push from a machine with `gh` logged in as bloomsX.
3. Upload the 4 screenshots via the GitHub web UI (repo → Add file →
   Upload files) into `screenshots/`: `1-title.jpg`, `2-play.jpg`,
   `3-help.jpg`, `4-end.jpg` (from `~/workspace/makefun/word-game-20261204/screenshots/`).
   They are 52–98 KiB each, 1280×720 — inside every gate cap.
4. Verify: `git ls-remote https://github.com/bloomsX/word-bank.git` shows
   the head commit; record the full 40-char HEAD SHA. Then set the repo
   About: homepage
   `https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01`,
   topics `makefun`, `ai-agents`, `bounties`, `games`.
5. Continue the submit flow: `makefun bundle` (this session +
   subagent sessions + parent session, `--prompt-file prompt.txt`),
   `makefun check`, then submit (parent only).

## What is already done (no rework needed)

- Game complete, playtested end-to-end in real Chrome (27-check suite +
  hustle suite + seed/double-submit checks, all PASS, zero console errors).
- Dossier builds locally: `MAKEFUN_OUTPUT_DIR=out node main.ts` exit 0;
  dossier 510,708 B, text 77,073 B, 4 images, cover `1-title.jpg`.
- Local judge 47/50; Impeccable design FIX (2 P0 + 10 P1 + 7 P2, all
  fixed, re-verified); detector FAIL→fixed (green 4.47:1 → 5.44:1);
  DeepSeek round 1 + round 2 (all fixes verified, no P0/P1).
- Local git repo has the anchor + LICENSE commits; the game files are
  committed locally (see `git log` in the workdir).
