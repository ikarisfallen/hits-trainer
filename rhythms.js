// The rhythms, and laying one over a tune's changes. Nothing here draws or makes a sound.
//
// A rhythm is written a bar a string: x a hit, - held on, . nothing. Sixteen signs are 16ths, played straight; eight are
// 8ths, swung. A bar that begins with - is tied over from the bar before it.
// Inside the app everything is in 16ths: a place in a tune is a number of 16ths from its first beat.
(function (root) {
  'use strict';
  const RP = (root.RP = root.RP || {});
  const BAR = 16;

  const LIST = [
    { id: 'chart', feel: 'straight', name: 'The chart', about: 'The four-bar figure of the chart this app was made for. Take it a bar at a time first.', bars: ['xx.....x.......x', '............xx.x', '.......x.......x', '-------x.x------'] },
    { id: 's-a24', feel: 'straight', name: 'The a of 2 and 4', about: 'One 16th before beats 3 and 1. Nothing on a beat.', bars: ['.......x.......x'] },
    { id: 's-11e', feel: 'straight', name: 'Two 16ths on 1', about: 'In and out at once, and then three beats of nothing.', bars: ['xx..............'] },
    { id: 's-push', feel: 'straight', name: 'Push into 1', about: 'The a of 4, held over the bar line. The next beat 1 is not played again.', bars: ['----...........x'] },
    { id: 's-4', feel: 'straight', name: 'Pick-up on 4', about: 'Three 16ths of beat 4, with a hole in them.', bars: ['............xx.x'] },
    { id: 's-and', feel: 'straight', name: 'All the &s', about: 'Halfway between the beats, and never on one.', bars: ['..x...x...x...x.'] },
    { id: 's-a', feel: 'straight', name: 'All the a’s', about: 'The last 16th of every beat.', bars: ['...x...x...x...x'] },
    { id: 's-e', feel: 'straight', name: 'All the e’s', about: 'The second 16th of every beat: the one that gets lost most easily.', bars: ['.x...x...x...x..'] },
    { id: 's-3', feel: 'straight', name: 'Threes', about: 'A hit every three 16ths, until the bar runs out.', bars: ['x..x..x..x..x...'] },

    { id: 'w-1', feel: 'swing', name: 'Stop time on 1', about: 'One short hit a bar. The time goes on in the three beats after it.', bars: ['x.......'] },
    { id: 'w-char', feel: 'swing', name: 'Charleston', about: '1 and the & of 2.', bars: ['x--x....'] },
    { id: 'w-rev', feel: 'swing', name: 'Charleston, half a beat on', about: 'The same shape from the & of 1: then 3.', bars: ['.x--x...'] },
    { id: 'w-push', feel: 'swing', name: 'Push into 1', about: 'The & of 4, held over the bar line.', bars: ['--.....x'] },
    { id: 'w-24', feel: 'swing', name: 'The & of 2 and 4', about: 'Half a beat ahead of 3 and of 1.', bars: ['...x...x'] },
    { id: 'w-and', feel: 'swing', name: 'All the &s', about: 'Every swung upbeat, and never a beat.', bars: ['.x.x.x.x'] },
    { id: 'w-rb', feel: 'swing', name: 'Ray Brown’s Phase I', about: 'From his Bass Method: an 8th on the beat and a long note on the &, on 1 and 3. Beats 2 and 4 are not struck.', bars: ['xx--xx--'] },
    { id: 'w-34', feel: 'swing', name: 'Three over four', about: 'A hit every beat and a half, across two bars.', bars: ['x--x--x-', '-x--x--.'] },
    { id: 'w-two', feel: 'swing', name: 'On it, then off it', about: '1, the & of 2 and 4; then the & of 1, 3 and the & of 4.', bars: ['x..x..x.', '.x..x..x'] },
  ];

  const wide = (s) => (s.length === 8 ? [...s].map((c) => c + (c === '.' ? '.' : '-')).join('') : s); // 8ths as 16ths
  const isRhythm = (r) => !!r && Array.isArray(r.bars) && [1, 2, 4].includes(r.bars.length) && r.bars.every((b) => typeof b === 'string' && /^[x.-]+$/.test(b) && b.length === (r.feel === 'swing' ? 8 : 16)) && r.bars.some((b) => b.includes('x'));

  // What is held with nothing struck before it is no note: a rest.
  function tidy(s) { let on = false; return [...s].map((c) => { if (c === 'x') on = true; else if (c !== '-') on = false; else if (!on) return '.'; return c; }).join(''); }

  // Where a 16th falls, in beats. Swung, the & is two thirds into the beat (the drum loops measure 0.667 to 0.680).
  const SWING = 2 / 3;
  function beatAt(p, feel) {
    const b = Math.floor(p / 4), f = p / 4 - b;
    return b + (feel !== 'swing' ? f : f < 0.5 ? f * 2 * SWING : SWING + (f - 0.5) * 2 * (1 - SWING));
  }
  const COUNT = ['', 'e', '&', 'a'];
  const count = (p) => (Math.floor(p / 4) % 4) + 1 + COUNT[p % 4]; // '2a'
  const say = (p) => (p % 4 ? 'the ' + COUNT[p % 4] + ' of ' : 'beat ') + ((Math.floor(p / 4) % 4) + 1);

  /* ---------------- hits made up as you go, at a level ---------------- */

  // What a level may use. notes: lengths in 16ths (8 a half, 6 a dotted quarter, 4, 3 a dotted 8th, 2, 1). rests: the
  // share of the time that is silent, in per cent. off: how readily a hit comes after a rest off the beat (0 never, 1
  // sometimes, 2 often). tie: notes may be held over the bar line.
  const LEVELS = [
    { name: 'Quarters and halves', about: 'Everything on a beat.', notes: [8, 4], rests: 30, off: 0, tie: false },
    { name: '8ths, from the beat', about: '8ths that start on a beat, with quarters and rests.', notes: [8, 4, 2], rests: 30, off: 0, tie: false },
    { name: 'Dotted quarters and pushes', about: 'Off the beat: the &s, the Charleston, notes held over the bar line.', notes: [6, 4, 2], rests: 35, off: 1, tie: true },
    { name: 'Short hits, on and off', about: '8ths with holes between them, as often off the beat as on it.', notes: [6, 2], rests: 55, off: 2, tie: true },
    { name: '16ths, from the beat', about: 'Groups of 16ths that start on a beat, with 8ths and rests.', notes: [4, 2, 1], rests: 35, off: 0, tie: false },
    { name: '16ths off the beat', about: 'Dotted 8ths, and the e and the a.', notes: [4, 3, 2, 1], rests: 45, off: 1, tie: true },
    { name: 'Hits, as in the chart', about: 'Mostly silence, and single 16ths where you least expect them.', notes: [3, 1], rests: 70, off: 2, tie: true },
  ];
  const sameNotes = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const levelOf = (o) => LEVELS.findIndex((l) => sameNotes(l.notes, o.notes) && l.rests === o.rests && l.off === o.off && l.tie === o.tie); // -1: the player's own mixture

  // One bar at a level. held: the bar before is held into this one. -> 16 signs
  function makeBar(o, rnd, held) {
    const has = (n) => o.notes.includes(n), grid = has(1) || has(3) ? 1 : has(2) || has(6) ? 2 : 4, of = (a) => a[Math.floor(rnd() * a.length)], short = grid === 1 ? 1 : 2;
    let s = '', quiet = 0;
    if (held) s = '-'.repeat(of(grid === 1 && o.off ? [4, 4, 7, 2] : grid < 4 && o.off ? [4, 4, 2] : [4]));
    while (s.length < BAR) {
      const p = s.length, q = p % 4, left = BAR - p, want = o.rests / 100 + (o.rests / 100 * p - quiet) / 8; // (a bar that has had few rests gets more)
      if (rnd() < want) {
        let l = q ? 4 - q : 4; // to the next beat
        if (!q && p % 8 === 0 && o.rests >= 50 && rnd() < 0.3) l = 8;
        if (grid < 4 && o.off && rnd() < [0, 0.45, 0.75][o.off]) { const c = [1, 2, 3].filter((x) => x % grid === 0 && q + x < 4); if (c.length) l = of(c); } // or to a place off it
        s += '.'.repeat(l); quiet += l; continue;
      }
      const c = o.notes.filter((l) => l <= left && (q === 0 ? l <= 4 || p % 8 === 0 || (l === 8 && p === 4 && o.off > 0) : q === 2 ? l <= 2 || (o.off > 0 && p % 8 === 2 && l <= 6 && l !== 3) : q + l <= 4));
      const l = c.length ? of(c) : Math.min(short, 4 - q); // (off the beat with nothing that fits: as short as the level goes)
      s += 'x' + '-'.repeat(l - 1);
    }
    return s;
  }
  // `n` bars of it, no bar like the one before. rnd: 0 to 1, as Math.random
  function make(o, n, rnd) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const was = out[i - 1], held = !!was && o.tie && was[BAR - 1] !== '.' && rnd() < 0.5; let bar = '';
      for (let k = 0; k < 30; k++) { bar = makeBar(o, rnd, held); if (bar.includes('x') && bar !== was) break; }
      out.push(bar.includes('x') ? bar : 'x' + (o.notes.includes(1) ? '...' : '---') + '............');
    }
    return out;
  }
  // Motifs that come back: a phrase is its motifs in this order, [which, bars]. A A B is a call, the call again, and an
  // answer twice as long.
  const PATTERNS = {
    new: { name: 'All new', about: 'Every bar is a new one.', parts: [['A', 1]] },
    aa: { name: 'A A', about: 'Each bar comes twice.', parts: [['A', 1], ['A', 1]] },
    abac: { name: 'A B A C', about: 'The same call, with another answer each time.', parts: [['A', 1], ['B', 1], ['A', 1], ['C', 1]] },
    aab: { name: 'A A B', about: 'Call and response: a bar, the same bar again, and a two-bar answer.', parts: [['A', 1], ['A', 1], ['B', 2]] },
  };
  const barsOf = (pattern) => PATTERNS[pattern].parts.reduce((a, [, n]) => a + n, 0);
  // `n` bars at a level in a pattern. keep: how many times a phrase is played before its motifs are new (0: always the same)
  function phrases(o, n, pattern, keep, rnd) {
    if (pattern === 'new' && keep === 1) return make(o, n, rnd);
    const parts = PATTERNS[pattern].parts, long = barsOf(pattern), out = [];
    for (let i = 0, M = null; i * long < n; i++) {
      if (!M || (keep && i % keep === 0)) {
        const was = M; M = {};
        for (const [name, bars] of parts) for (let k = 0; !M[name] && k < 20; k++) { const m = make(o, bars, rnd), others = Object.values(M).concat(was ? Object.values(was) : []); if (k === 19 || !others.some((x) => x[0] === m[0])) M[name] = m; }
      }
      parts.forEach(([name]) => out.push(...M[name]));
    }
    return out.slice(0, n);
  }
  // Bars of the rhythms given, in no order, never the same one twice running (if there are two).
  function shuffle(rhythms, n, rnd) {
    const pool = [...new Set(rhythms.flatMap((r) => r.bars.map(wide)))], out = []; let bag = [];
    for (let i = 0; i < n; i++) { // (each once before any comes again)
      if (!bag.length) bag = pool.slice();
      const c = bag.filter((b) => b !== out[i - 1]), from = c.length ? c : pool.filter((b) => b !== out[i - 1]), b = from.length ? from[Math.floor(rnd() * from.length)] : bag[0], at = bag.indexOf(b);
      if (at >= 0) bag.splice(at, 1); out.push(b);
    }
    return out;
  }
  const random = (seed) => { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }; // (the same seed, the same hits)

  /* ---------------- over a tune ---------------- */

  // o: { bars: the tune's chords (chart.js: [[at, root, kind, degrees]] a bar), feel,
  //      hits: bars of 16 signs, taken in turn and round again, gap: bars of plain time before each `group` of them, length: how many bars to play }
  //   -> { bars: [{ chords, fig: which of `hits` is here or null, cells, no }], hits: [{ p, len, bar, fig, k, chord, under }], feel }
  //   A tune shorter than `length` goes round again. k: which hit it is, counted through `hits`.
  function lay(o) {
    const group = o.group || 1, cycle = o.gap + group, N = o.length, bars = []; let next = 0;
    for (let i = 0; i < N; i++) bars.push({ no: i % o.bars.length + 1, chords: o.bars[i % o.bars.length], fig: i % cycle < o.gap ? null : next++ % o.hits.length, cells: '' });
    // (a plain bar ends whatever was held into it)
    const line = tidy(bars.map((b) => (b.fig === null ? '_'.repeat(BAR) : o.hits[b.fig])).join('')), hits = [], ks = {};
    let k = 0; o.hits.forEach((h, f) => [...h].forEach((c, i) => { if (c === 'x') ks[f + ':' + i] = k++; }));
    bars.forEach((b, i) => { b.cells = line.slice(i * BAR, (i + 1) * BAR); });
    for (let p = 0; p < line.length; p++) if (line[p] === 'x') {
      let len = 1; while (line[p + len] === '-') len++;
      const bar = Math.floor(p / BAR);
      hits.push({ p, len, bar, fig: bars[bar].fig, k: ks[bars[bar].fig + ':' + (p % BAR)], chord: chordAt(bars, p), under: chordAt(bars, p, true) });
    }
    return { bars, hits, feel: o.feel };
  }
  // The chord a hit belongs to. Off the beat and half a beat or less ahead of a change, it is the new chord, early.
  // under: the one written there, for a hit that is early.
  function chordAt(bars, p, under) {
    const list = []; bars.forEach((b, i) => b.chords.forEach((c) => list.push([i * BAR + c[0] * 4, c])));
    let now = null;
    for (const [at, c] of list) if (at <= p || (!under && p % 4 && at - p <= 2)) now = c; else break;
    return now || (list[0] && list[0][1]) || null;
  }

  // How a bar is written: [{ p, len, rest, from (tied from the piece before), to (tied on) }]. Notes and rests are cut so
  // that the beats, and the middle of the bar, can be seen.
  const sizes = (p, rest) => {
    if (p % 4 === 0) return rest ? (p === 0 ? [16, 8, 4, 3, 2, 1] : p === 8 ? [8, 4, 3, 2, 1] : [4, 3, 2, 1]) : p === 0 ? [16, 12, 8, 7, 6, 4, 3, 2, 1] : p === 8 ? [8, 7, 6, 4, 3, 2, 1] : p === 4 ? [12, 8, 4, 3, 2, 1] : [4, 3, 2, 1];
    if (p % 4 === 2) return !rest && p % 8 === 2 ? [6, 4, 2, 1] : [2, 1];
    if (p % 4 === 1) return rest ? [1] : [3, 2, 1];
    return [1];
  };
  function pieces(cells, heldOn) { // heldOn: its last note goes on in the next bar
    const out = [];
    for (let i = 0; i < cells.length;) {
      const rest = cells[i] === '.'; let end = i + 1;
      while (end < cells.length && (rest ? cells[end] === '.' : cells[end] === '-')) end++;
      let from = cells[i] === '-';
      for (let p = i; p < end;) { const len = sizes(p, rest).find((s) => p + s <= end); out.push({ p, len, rest, from: !rest && from, to: !rest && (p + len < end || (end === cells.length && !!heldOn)) }); from = true; p += len; }
      i = end;
    }
    return out;
  }

  RP.rhythms = { BAR, LIST, LEVELS, PATTERNS, barsOf, levelOf, make, phrases, shuffle, random, wide, tidy, isRhythm, beatAt, count, say, lay, chordAt, pieces };
})(typeof window === 'undefined' ? globalThis : window);
