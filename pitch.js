// The optional check on the notes: which note each attack was, and whether it is in the chord. Timing never depends on it.
// How well in tune a note is does not matter here: it counts as the nearest note of the chord within 0.6 of a semitone.
(function (root) {
  'use strict';
  const RP = (root.RP = root.RP || {});
  // The notes of each chord, in semitones over its root: 1 3 5 and the 6 or 7, and whatever more its symbol names.
  const TONES = { major: [0, 4, 7], minor: [0, 3, 7], 'major-sixth': [0, 4, 7, 9], 'minor-sixth': [0, 3, 7, 9], augmented: [0, 4, 8], diminished: [0, 3, 6], dominant: [0, 4, 7, 10], 'major-seventh': [0, 4, 7, 11], 'minor-seventh': [0, 3, 7, 10], 'half-diminished': [0, 3, 6, 10], 'diminished-seventh': [0, 3, 6, 9], 'major-minor': [0, 3, 7, 11], 'augmented-seventh': [0, 4, 8, 10], 'suspended-fourth': [0, 5, 7], 'dominant-ninth': [0, 4, 7, 10, 2], 'dominant-13th': [0, 4, 7, 10, 2, 9], 'minor-ninth': [0, 3, 7, 10, 2], 'major-ninth': [0, 4, 7, 11, 2] };
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, STEP = { 5: 7, 6: 9, 7: 10, 9: 2, 11: 5, 13: 9 };
  const rootOf = (c) => (PC[c[1][0]] + [...c[1].slice(1)].reduce((a, x) => a + (x === '#' ? 1 : -1), 0) + 12) % 12;
  function tones(c) { // a chord of chart.js -> its pitch classes, or null where there is none to go by
    if (!c || c[2] === 'none' || !TONES[c[2]]) return null;
    let t = TONES[c[2]].slice(); const d = (c[3] || '').split(',').filter(Boolean);
    if (d.some((x) => /^5[b#]/.test(x))) t = t.filter((x) => x !== 7);
    d.forEach((x) => { const m = /^(\d+)([b#]*)$/.exec(x); if (m && STEP[m[1]] !== undefined) t.push(STEP[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0)); });
    return [...new Set(t.map((x) => (rootOf(c) + x) % 12))];
  }
  const inChord = (midi, pcs) => pcs.some((p) => Math.abs(((midi - p + 6) % 12 + 12) % 12 - 6) <= 0.6);
  const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
  const noteName = (midi, c) => (c && /^([DAEB]$|.#)/.test(c[1]) ? SHARPS : FLATS)[((Math.round(midi) % 12) + 12) % 12];

  // Reads the note after each attack. On the player's six takes, cut up and laid on a figure at 80 and 120 bpm (notes from
  // 0.1 s, some over a string still ringing), listen.js named 522 of 528 right. How sure it says it is does not tell the
  // wrong ones apart (they were as sure as the rest), so only a reading with no winner at all is left out.
  const LONG = 0.3, WAIT = 0.75, KEEP = 2.2, SURE = 0.5; // seconds of a note read at most; until the attack after it is known of; kept
  function reader(sr) {
    let buf = new Float32Array(0), end = 0; const wait = [];
    const level = (t) => { const a = Math.max(0, Math.round((t - end) * sr) + buf.length), b = Math.min(buf.length, a + Math.round(0.025 * sr)); let e = 0; for (let i = a; i < b; i++) e += buf[i] * buf[i]; return b > a ? Math.sqrt(e / (b - a)) : 0; };
    function read(t, next) {
      let to = Math.min(t + LONG, next, end), top = 0;
      for (let u = t + 0.01; u < to - 0.025; u += 0.0125) { const v = level(u); top = Math.max(top, v); if (u > t + 0.06 && v < 0.2 * top) { to = u; break; } } // (stopped short)
      const at0 = end - buf.length / sr, p = t - at0 > 0.02 && to - t > 0.06 ? RP.analysis.pitchOver(buf, sr, t - at0, to - at0) : null;
      return { t, midi: p && p.conf >= SURE ? p.midi : null };
    }
    return function push(data, t, attacks, last) { // -> [{ t, midi or null }] for the attacks that could be read by now. last: read what is left
      if (data) { const n = Math.max(0, Math.min(buf.length, Math.round(KEEP * sr) - data.length)), all = new Float32Array(n + data.length); all.set(buf.subarray(buf.length - n)); all.set(data, n); buf = all; end = t + data.length / sr; }
      wait.push(...attacks); wait.sort((a, b) => a - b);
      const out = [];
      while (wait.length && (last || end > wait[0] + WAIT)) out.push(read(wait.shift(), wait.length ? wait[0] - 0.005 : Infinity));
      return out;
    };
  }
  RP.pitch = { tones, inChord, noteName, reader };
})(typeof window === 'undefined' ? globalThis : window);
