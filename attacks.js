// When a string was struck, and nothing else: no pitch is read, as any note will do here.
// The listener the other apps share (listen.js) names notes, and to do that it lets the same note heard again within
// 0.15 s go by as one. Two 16ths at 100 bpm are 0.15 s apart, so this keeps its own count, on that file's detectOnsets.
// What it cannot tell, a new note struck softly over another string still ringing, that listener can (a new pitch came
// in), so its notes are added to these.
//   RP.attacks(rate) -> push(samples, time of the first) -> the times of the attacks found since, in seconds
(function (RP) {
  'use strict';
  const KEEP = 1.2, LEAD = 0.25, NEED = 0.09; // seconds of sound kept; needed before an attack, and after it
  const FLOOR = 0.002;  // quieter than this is silence (as in listen.js)
  const TWICE = 0.075;  // two attacks closer than this are one (the closest two hits here are 0.125 apart: 16ths at 120)
  RP.attacks = function (sr) {
    let buf = new Float32Array(0), nextAt = -Infinity;
    const done = [], named = RP.analysis.liveListener(sr, 0.5);
    const level = (from, to, diff) => { // loudness of a stretch; diff: of its high overtones (sample to sample differences)
      const a = Math.max(1, Math.round(from * sr)), b = Math.min(buf.length, Math.round(to * sr)); let e = 0;
      for (let i = a; i < b; i++) { const v = diff ? buf[i] - buf[i - 1] : buf[i]; e += v * v; }
      return b > a ? Math.sqrt(e / (b - a)) : 0;
    };
    const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    return function push(data, t) {
      const keep = Math.min(buf.length, Math.round(KEEP * sr) - data.length), all = new Float32Array(keep + data.length);
      all.set(buf.subarray(buf.length - keep)); all.set(data, keep); buf = all;
      const t0 = t - keep / sr, len = buf.length / sr, out = [];
      const add = (abs) => { if (done.some((d) => Math.abs(d - abs) < TWICE)) return; done.push(abs); if (done.length > 40) done.shift(); out.push(abs); };
      named.push(data, t).forEach((n) => add(n.t));
      if (len < LEAD + NEED || t < nextAt) return out;
      let loud = 0; for (let i = Math.max(0, buf.length - Math.round(0.5 * sr)); i < buf.length; i += 2) loud = Math.max(loud, Math.abs(buf[i]));
      if (loud < FLOOR) return out;
      const began = clock();
      for (const o of RP.analysis.detectOnsets(buf, sr, 0.5, true)) {
        const on = o.t, abs = t0 + on;
        if (on < LEAD || on > len - NEED || done.some((d) => Math.abs(d - abs) < TWICE)) continue;
        // A pluck brings the high overtones back; a swell, or a finger lifting, does not. Plucked again, a string is first
        // stopped by the finger for a few hundredths of a second: so against the quietest 25 ms just before it (a whole
        // turn of the low F), not against the ring before that.
        let dull = Infinity, before = Infinity;
        for (const k of [0.06, 0.045, 0.032]) { dull = Math.min(dull, level(on - k, on - k + 0.025, true)); before = Math.min(before, level(on - k, on - k + 0.025)); }
        const after = level(on + 0.002, on + 0.06);
        const bright = level(on - 0.002, on + 0.04, true) / (dull || 1e-9);
        // (o.strong: the level rose too. Then less will do: real swells were measured at 1.13 and under, see listen.js)
        if (after < FLOOR || !((o.strong && after >= before * 1.25 && bright >= 1.17) || (after >= before * 0.5 && bright >= 1.7))) continue;
        add(abs);
      }
      // (never more than a third of the time: on a slow phone the looks thin out instead of piling up)
      nextAt = t + Math.min(0.25, (3 * (clock() - began)) / 1000) - data.length / sr;
      return out.sort((a, b) => a - b);
    };
  };
})(window.RP = window.RP || {});
