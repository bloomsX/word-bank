// shots.js — one job: drive the game into fixed states for screenshots.
// Loaded only when the page opens with ?shot=start|play|end&seed=N.
// It plays the REAL game through the REAL inputs (typing letters, pressing
// SPELL IT), so every screenshot is a genuine render of the app's code —
// nothing is staged by hand. The seed makes the run reproducible.

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function playOneRound(api) {
  const { game } = api;
  if (game.over || game.screen !== "play") return false;
  const answer = game.clue.a;
  for (const ch of answer) {
    api.takeLetter(ch);
    await sleep(60);
  }
  api.submitAnswer();
  await sleep(500); // let the tile animation and round change settle
  return true;
}

export async function setupShot(api, shot, seed) {
  const { game } = api;
  if (shot === "start") {
    // Title screen is the boot state already; nothing to drive.
    document.title = "WORD BANK — title";
    return;
  }
  if (shot === "play") {
    api.startRun();
    await sleep(300);
    await playOneRound(api); // answer round 1, land on round 2 with a streak
    await sleep(300);
    return;
  }
  if (shot === "help") {
    api.startRun();
    await sleep(300);
    await playOneRound(api); // a real round in progress behind the panel
    await sleep(300);
    document.getElementById("btn-help").click(); // open the rules overlay
    return;
  }
  if (shot === "end") {
    api.startRun();
    await sleep(300);
    // Play the whole run correctly, round by round.
    for (let i = 0; i < 5; i += 1) {
      const ok = await playOneRound(api);
      if (!ok || game.over) break;
    }
    await sleep(600);
    return;
  }
  // Unknown shot: leave the title screen.
}
