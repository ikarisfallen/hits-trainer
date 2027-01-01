// What each hit was: on time, early or late, missed; and the notes that were played where nothing was written.
// As Slowdowner grades a take: + is late, − is early, and with the phone's delay not measured everything is judged
// against the player's own average.
(function (root) {
  'use strict';
  const RP = (root.RP = root.RP || {});
  const PASS = 90; // per cent, as in Practice Tracker
  const median = (a) => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length ? (s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : 0; };

  // Pairs hits and notes in order, as close together as can be; none further apart than `reach`.
  function pair(hits, notes, reach) {
    const n = hits.length, m = notes.length, W = m + 1, D = new Float64Array((n + 1) * W), T = new Uint8Array((n + 1) * W), GAP = 0.6;
    for (let i = 1; i <= n; i++) { D[i * W] = i * GAP; T[i * W] = 1; }
    for (let j = 1; j <= m; j++) { D[j] = j * GAP; T[j] = 2; }
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
      const d = Math.abs(notes[j - 1] - hits[i - 1]), up = D[(i - 1) * W + j] + GAP, left = D[i * W + j - 1] + GAP;
      let v = d <= reach ? D[(i - 1) * W + j - 1] + d / reach : Infinity, t = 0;
      if (up < v) { v = up; t = 1; } if (left < v) { v = left; t = 2; }
      D[i * W + j] = v; T[i * W + j] = t;
    }
    const of = new Array(n).fill(-1); let i = n, j = m;
    while (i || j) { const t = T[i * W + j]; if (t === 0) { of[i - 1] = j - 1; i--; j--; } else if (t === 1) i--; else j--; }
    return of;
  }
  // How far apart a hit and a note may be and still be each other's: a little over half the way to the next hit.
  function reachOf(times) { let g = Infinity; for (let i = 1; i < times.length; i++) g = Math.min(g, times[i] - times[i - 1]); return Math.min(0.18, Math.max(0.07, 0.6 * g)); }

  // o: { hits: [s], notes: [s, as they came in], tol (ms), delay (s), known, until (s: later hits are not judged yet), free: [[from, to]] (plain time: play anything) }
  // -> { hits: [{ state: 'on' | 'early' | 'late' | 'missed' | null, dt (ms), note (which of `notes` it was) }], extra: [s], shift (s: what was taken off the notes) }
  function grade(o) {
    const until = o.until === undefined ? Infinity : o.until, H = o.hits.filter((t) => t <= until), reach = reachOf(o.hits), notes = o.notes.slice().sort((a, b) => a - b);
    let shift = o.delay;
    if (!o.known && notes.length >= 3) { // the delay that fits best, near the guess
      let best = -1;
      for (let s = Math.max(0, o.delay - 0.12); s <= o.delay + 0.25; s += 0.005) {
        let score = -0.1 * H.length * Math.abs(s - o.delay), j = 0;
        for (const h of H) { while (j < notes.length - 1 && Math.abs(notes[j + 1] - s - h) <= Math.abs(notes[j] - s - h)) j++; score += Math.max(0, 1 - Math.abs(notes[j] - s - h) / 0.06); }
        if (score > best) { best = score; shift = s; }
      }
    }
    const at = (s) => notes.map((t) => t - s), dts = (N, of) => H.map((h, i) => (of[i] < 0 ? null : (N[of[i]] - h) * 1000));
    let N = at(shift), of = pair(H, N, reach), d = dts(N, of);
    if (!o.known) { const mid = median(d.filter((x) => x !== null)); if (mid) { shift += mid / 1000; N = at(shift); of = pair(H, N, reach); d = dts(N, of); } }
    const used = new Set(of), EDGE = 0.1; // (by the edge of the plain time, a note may belong to that)
    const extra = N.filter((t, j) => !used.has(j) && t <= until && t > -EDGE && !o.free.some(([a, b]) => t > a - EDGE && t < b + EDGE));
    return { shift, extra, hits: o.hits.map((_, i) => (i >= H.length ? { state: null, dt: null } : d[i] === null ? { state: 'missed', dt: null } : { note: notes[of[i]], state: Math.abs(d[i]) <= o.tol ? 'on' : d[i] < 0 ? 'early' : 'late', dt: d[i] })) };
  }

  // The score: a hit on time is 1, one up to twice as far out a half. A note where nothing was written counts as one more
  // hit, missed: the rests are half of it.
  function tally(g, tol) {
    const H = g.hits.filter((h) => h.state), dts = H.filter((h) => h.dt !== null).map((h) => h.dt), on = H.filter((h) => h.state === 'on').length, half = H.filter((h) => h.dt !== null && h.state !== 'on' && Math.abs(h.dt) <= 2 * tol).length;
    const n = H.length + g.extra.length, mean = dts.length ? dts.reduce((a, b) => a + b, 0) / dts.length : 0;
    return { n: H.length, on, early: H.filter((h) => h.state === 'early').length, late: H.filter((h) => h.state === 'late').length, missed: H.filter((h) => h.state === 'missed').length, extra: g.extra.length, pct: n ? Math.floor((100 * (on + half / 2)) / n) : 0, mean, spread: dts.length ? Math.sqrt(dts.reduce((a, b) => a + (b - mean) ** 2, 0) / dts.length) : 0 };
  }
  // The same sorted by something: ks says of each hit which heap it goes on (which hit of the rhythm it is, or its place in the beat).
  function byHit(g, ks) {
    const out = [];
    g.hits.forEach((h, i) => { if (!h.state) return; const o = (out[ks[i]] = out[ks[i]] || { n: 0, on: 0, missed: 0, dts: [] }); o.n++; if (h.state === 'on') o.on++; if (h.dt === null) o.missed++; else o.dts.push(h.dt); });
    return out.map((o) => ({ ...o, dt: o.dts.length ? median(o.dts) : null }));
  }
  RP.grade = { PASS, grade, tally, byHit, median };
})(typeof window === 'undefined' ? globalThis : window);
