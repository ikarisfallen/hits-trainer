// The attack finder on real plucks: cuts single notes out of a take and lays them on the 16ths of a figure.
//   node tools/attack-check.js <take.wav> [bpm ...]      (a tempo a process runs them side by side)
// The listeners pace themselves by the clock; here every look is made to cost 30 ms, as on a slow phone, so that the
// result does not depend on how busy this computer is.
'use strict';
const fs = require('fs'), path = require('path');
globalThis.window = globalThis;
let now = 0; globalThis.performance = { now: () => (now += 30) };
require('../listen.js'); require('../attacks.js'); require('../pitch.js'); require('./listen-test.js');
const buf = fs.readFileSync(process.argv[2]), { x, sr } = ListenTest.unwav(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
let named = []; // what each attack was read as: [{ t, midi }]
const hear = (y) => { const push = RP.attacks(sr), read = RP.pitch.reader(sr), out = []; named = []; for (let i = 0; i + 2048 <= y.length; i += 2048) { const d = y.slice(i, i + 2048), got = push(d, i / sr); out.push(...got); named.push(...read(d, i / sr, got)); } named.push(...read(null, 0, [], true)); return out; };
const on = hear(x);
console.log(path.basename(process.argv[2]) + ': ' + on.length + ' attacks in the take itself: ' + on.map((t) => t.toFixed(2)).join(' '));
const good = on.filter((t, i) => (on[i + 1] || x.length / sr) - t > 0.8 && t > 0.3); // notes with room after them
const truth = good.map((t) => RP.analysis.pitchOver(x, sr, t, t + 0.6).midi); // read over the whole note
const FIG = [0, 1, 7, 15, 28, 29, 31, 39, 47, 55, 57]; // attacks of a four-bar figure, in 16ths
let bad = 0;
for (const bpm of (process.argv.slice(3).length ? process.argv.slice(3) : [60, 80, 100, 120]).map(Number)) {
  const s = 15 / bpm, T = []; FIG.forEach((p) => T.push(1 + p * s));
  // short: stopped after 0.1 s. replucked: the same string, stopped by the finger 30 ms before its next pluck.
  // over a ring: another string each time, the one before left ringing under it for 0.75 s.
  for (const [name, pick, hold, ring] of [['same note, short', () => 3, 0.1], ['same note, replucked', () => 3, 0.75], ['moving, short', (i) => i * 3, 0.1], ['moving, over a ring', (i) => i * 3, 0.75, true]]) {
    const y = new Float32Array(Math.round((T[T.length - 1] + 1.5) * sr)), PRE = 0.004, GAP = 0.03;
    T.forEach((t, i) => {
      const a = Math.round((good[pick(i) % good.length] - PRE) * sr), n = Math.round((PRE + (ring ? hold : Math.min(hold, (T[i + 1] || 9e9) - t - GAP))) * sr), o = Math.round((t - PRE) * sr), f = Math.round(0.003 * sr), e = Math.round(0.015 * sr);
      for (let k = 0; k < n + e && a + k < x.length && o + k < y.length; k++) y[o + k] += x[a + k] * Math.min(1, k / f) * (k < n ? 1 : 1 - (k - n) / e);
    });
    const h = hear(y), used = new Set(), err = [], note = [0, 0, 0]; // right, wrong, not read
    T.forEach((t, i) => { const j = h.findIndex((u, k) => !used.has(k) && Math.abs(u - t) < 0.05); if (j >= 0) { used.add(j); err.push((h[j] - t) * 1000); const n = named.find((u) => u.t === h[j]), d = n && n.midi !== null ? n.midi - truth[pick(i) % good.length] : null; note[d === null ? 2 : Math.abs(((d + 6) % 12 + 12) % 12 - 6) <= 0.6 ? 0 : 1]++; } });
    const e = err.slice().sort((a, b) => a - b), missed = T.length - err.length, extra = h.length - err.length;
    if (missed + extra > 1) bad++;
    console.log(`${bpm} bpm, ${name}: missed ${missed} of ${T.length}, extra ${extra}, read at ${e[0].toFixed(0)} to ${e[e.length - 1].toFixed(0)} ms, middle ${e[e.length >> 1].toFixed(0)}; notes: ${note[0]} right, ${note[1]} wrong, ${note[2]} not read`);
  }
}
process.exit(bad ? 1 : 0);
