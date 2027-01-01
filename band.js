// Everything that sounds: the count-in, the drums or the click, and the band playing the hits on a piano.
(function (RP) {
  'use strict';
  let ctx = null;
  const getCtx = () => { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); return ctx; };
  const made = {};
  // Short sounds worked out once. f(seconds) -> -1 to 1
  function sound(name, dur, f) { if (!made[name]) { const c = getCtx(), n = Math.round(dur * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / c.sampleRate) * Math.min(1, (n - i) / 100); made[name] = b; } return made[name]; }
  const SOUNDS = {
    tick: () => sound('tick', 0.05, (t) => Math.sin(2 * Math.PI * 1400 * t) * Math.exp(-t * 90)),
    tock: () => sound('tock', 0.05, (t) => Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 90)),
    kick: () => sound('kick', 0.22, (t) => Math.sin(2 * Math.PI * (48 * t + 3.2 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 16)),
    snare: () => sound('snare', 0.18, (t) => ((Math.random() * 2 - 1) * 0.75 + Math.sin(2 * Math.PI * 190 * t) * 0.5) * Math.exp(-t * 24)),
    hat: () => { let was = 0; return sound('hat', 0.05, (t) => { const v = Math.random() * 2 - 1, h = v - was; was = v; return h * 0.6 * Math.exp(-t * 90); }); },
  };
  const piano = RP.samples.piano(getCtx, { base: 'piano/', from: 42, to: 78, even: true });

  // A chord in the middle of the piano without its root, which is the bass's
  const TONES = { major: [4, 7, 2], minor: [3, 7, 2], 'major-sixth': [4, 7, 9], 'minor-sixth': [3, 7, 9], augmented: [4, 8, 0], diminished: [3, 6, 0], dominant: [4, 10, 2], 'major-seventh': [4, 11, 2], 'minor-seventh': [3, 10, 2], 'half-diminished': [3, 6, 10], 'diminished-seventh': [3, 6, 9], 'major-minor': [3, 11, 2], 'augmented-seventh': [4, 10, 8], 'suspended-fourth': [5, 10, 2], 'dominant-ninth': [4, 10, 2], 'dominant-13th': [4, 10, 9], 'minor-ninth': [3, 10, 2], 'major-ninth': [4, 11, 2] };
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, ALT = { '9b': 1, '9#': 3, '5b': 6, '5#': 8, '11#': 6, '13b': 8 };
  function voicing(c) {
    if (!c || c[2] === 'none') return [];
    const root = PC[c[1][0]] + [...c[1].slice(1)].reduce((a, x) => a + (x === '#' ? 1 : -1), 0), d = (c[3] || '').split(',').map((x) => ALT[x]).filter((x) => x !== undefined);
    let t = (TONES[c[2]] || TONES.major).slice(); if (d.length) t = t.filter((x) => !(x === 2 && d.some((y) => y === 1 || y === 3))).concat(d);
    return [...new Set(t.map((iv) => 54 + ((root + iv - 54) % 12 + 12) % 12))];
  }

  // o: { tempo, feel, hits (rhythms.js lay), beats (in all), countBars, backing: 'drums' | 'click' | '24', band: play the hits too, vol, bandVol }
  // -> { start (the first beat of bar 1), stop() }
  async function play(o) {
    const c = getCtx(); await c.resume();
    const loop = o.backing === 'drums' && o.feel === 'swing' ? await RP.samples.drumLoop(getCtx, o.tempo) : null;
    const keys = o.band ? await piano.ready([...new Set(o.hits.flatMap((h) => voicing(h.chord)))]) : null;
    const out = c.createGain(), spb = 60 / o.tempo, start = c.currentTime + 0.25 + o.countBars * 4 * spb, end = start + o.beats * spb, list = [], live = [];
    out.connect(c.destination);
    const hit = (t, name, v) => list.push([t, () => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = SOUNDS[name](); g.gain.value = v * o.vol; s.connect(g); g.connect(out); s.start(t); live.push(s); }]);
    for (let b = -4 * o.countBars; b < 0; b++) { const two = o.countBars === 2 && b < -4; if (!two || b % 2 === 0) hit(start + b * spb, b % 4 === 0 ? 'tock' : 'tick', 0.6); } // (two bars: 1 . 2 . | 1 2 3 4)
    if (loop) RP.samples.drums(getCtx, out, loop, o.tempo, 0.9 * o.vol, start, end, 0);
    else for (let b = 0; b < o.beats; b++) {
      const t = start + b * spb;
      if (o.backing === 'click') hit(t, b % 4 ? 'tick' : 'tock', 0.5);
      else if (o.backing === '24') { if (b % 2) hit(t, 'tick', 0.5); }
      else { hit(t, b % 2 ? 'snare' : 'kick', b % 2 ? 0.35 : 0.8); for (let i = 0; i < 4; i++) hit(t + i * spb / 4, 'hat', i ? (i === 2 ? 0.2 : 0.11) : 0.3); }
    }
    if (keys) o.hits.forEach((h) => { const at = RP.rhythms.beatAt(h.p, o.feel) * spb, to = RP.rhythms.beatAt(h.p + h.len, o.feel) * spb; voicing(h.chord).forEach((m) => list.push([start + at, () => piano.strike(out, keys, m, start + at, Math.max(0.08, (to - at) * 0.8), 0.22 * o.bandVol)])); });
    list.sort((a, b) => a[0] - b[0]);
    let i = 0;
    const feed = () => { const to = c.currentTime + 0.3; while (i < list.length && list[i][0] < to) { if (list[i][0] > c.currentTime - 0.02) list[i][1](); i++; } };
    feed(); const timer = setInterval(feed, 60);
    return { start, end, spb, stop() { clearInterval(timer); out.gain.setTargetAtTime(0, c.currentTime, 0.01); setTimeout(() => out.disconnect(), 150); } };
  }

  // Short chirps, for measuring the delay (as Slowdowner does it): -> { chirp (samples), t0, every, count }
  function chirps() {
    const c = getCtx(), n = Math.round(0.012 * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), t0 = c.currentTime + 0.4, count = 8, every = 0.5;
    for (let i = 0; i < n; i++) { const t = i / c.sampleRate; d[i] = 0.7 * Math.sin(Math.PI * i / n) ** 2 * Math.sin(2 * Math.PI * (1000 * t + 125000 * t * t)); } // 1 to 4 kHz
    for (let k = 0; k < count; k++) { const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(t0 + k * every); }
    return { chirp: d, t0, every, count };
  }
  // x: what came in, its first sample at `start`. -> the delay in seconds, or null if they were not heard clearly
  function findChirps(x, start, q) {
    const rate = getCtx().sampleRate, n = q.chirp.length, found = [];
    for (let k = 0; k < q.count; k++) {
      const a = Math.round((q.t0 + k * q.every - start) * rate), span = Math.round(0.46 * rate); let best = 0, at = 0, sum = 0;
      for (let d = 0; d < span; d++) { let v = 0; for (let i = 0; i < n; i++) v += (x[a + d + i] || 0) * q.chirp[i]; v = Math.abs(v); sum += v; if (v > best) { best = v; at = d; } }
      if (best > 12 * (sum / span)) found.push(at / rate);
    }
    found.sort((p, r) => p - r); const mid = found[found.length >> 1];
    return found.filter((d) => Math.abs(d - mid) < 0.004).length >= 5 ? mid : null;
  }
  RP.band = { getCtx, play, voicing, chirps, findChirps };
})(window.RP = window.RP || {});
