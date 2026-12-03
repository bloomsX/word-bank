// audio.js — one job: every sound in WORD BANK, synthesized live.
// No audio files: small WebAudio blips, so the game stays fully offline.
// All sounds are short and quiet; the player can mute them.

export function makeAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    click() {
      tone(660, 0.06, "triangle", 0.05);
    },
    spend() {
      tone(520, 0.07, "triangle", 0.06);
    },
    refund() {
      tone(420, 0.07, "triangle", 0.05);
    },
    // Coin arpeggio on a correct word.
    coin() {
      tone(880, 0.09, "sine", 0.09);
      tone(1174, 0.09, "sine", 0.09, 0.07);
      tone(1568, 0.16, "sine", 0.09, 0.14);
    },
    error() {
      tone(220, 0.14, "sawtooth", 0.05);
      tone(174, 0.18, "sawtooth", 0.05, 0.08);
    },
    hustle() {
      tone(784, 0.08, "sine", 0.07);
      tone(1046, 0.12, "sine", 0.07, 0.06);
    },
    swap() {
      tone(392, 0.08, "triangle", 0.06);
      tone(523, 0.1, "triangle", 0.06, 0.06);
    },
    tick() {
      tone(980, 0.04, "square", 0.03);
    },
    // Little fanfare for the end of a run.
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, "sine", 0.09, i * 0.11));
    },
  };
}
