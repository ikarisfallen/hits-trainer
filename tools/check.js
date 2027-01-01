// The rhythms, how they are written, and the grading.   node tools/check.js
'use strict';
const assert = require('assert');
require('../rhythms.js'); require('../grade.js'); require('../pitch.js');
const { LIST, LEVELS, levelOf, make, phrases, shuffle, random, isRhythm, pieces, lay, tidy, wide, beatAt, count } = RP.rhythms, { grade, tally, byHit } = RP.grade;
const ok = (name, f) => { f(); console.log('ok  ' + name); };
const chart = LIST[0], put = (cells, on) => pieces(cells, on).map((x) => (x.from ? '~' : '') + (x.rest ? 'r' : 'n') + x.len).join(' ');

ok('every rhythm in the list can be read', () => { LIST.forEach((r) => assert(isRhythm(r), r.id)); assert.strictEqual(new Set(LIST.map((r) => r.id)).size, LIST.length); });
ok('the chart is written as in the picture', () => {
  assert.strictEqual(put(chart.bars[0], true), 'n1 n1 r2 r3 n1 r4 r3 n1');
  assert.strictEqual(put(chart.bars[1]), 'r8 r4 n1 n1 r1 n1');
  assert.strictEqual(put(chart.bars[2], true), 'r4 r3 n1 r4 r3 n1');
  assert.strictEqual(put(chart.bars[3]), '~n7 n1 r1 n3 ~n4');
});
ok('8ths are written as on a jazz chart', () => {
  assert.strictEqual(put(wide('x--x....')), 'n6 n2 r8');
  assert.strictEqual(put(wide('.x--x...')), 'r2 n6 n2 r2 r4');
  assert.strictEqual(put(wide('xx--xx--')), 'n2 n6 n2 n6');
});
ok('every bar that can be written adds up', () => { for (let s = 1; s < 4000; s++) { let v = s * 7919, c = ''; for (let i = 0; i < 16; i++) { c += 'x.-'[v % 3]; v = Math.floor(v / 3) + s * i; } c = tidy(c); let p = 0; for (const x of pieces(c)) { assert.strictEqual(x.p, p); assert(x.len > 0); p += x.len; } assert.strictEqual(p, 16); } });
ok('swing moves the & and nothing else', () => { assert.strictEqual(beatAt(4, 'swing'), 1); assert(Math.abs(beatAt(6, 'swing') - 5 / 3) < 1e-9); assert.strictEqual(beatAt(6, 'straight'), 1.5); assert.strictEqual(count(7), '2a'); });

const tune = [[[0, 'C', 'dominant']], [[0, 'F', 'dominant'], [2, 'G', 'dominant']], [[0, 'C', 'dominant']]];
ok('laid over a tune: bars, hits, chords', () => {
  ok('made-up hits keep to their level', () => {
  LEVELS.forEach((o, lv) => {
    assert.strictEqual(levelOf(o), lv);
    const B = make(o, 400, random(lv + 5)), line = tidy(B.join('')), has = (n) => o.notes.includes(n), quiet = [...line].filter((c) => c === '.').length / line.length;
    B.forEach((b, i) => { assert.strictEqual(b.length, 16); assert(b.includes('x')); assert(i === 0 || b !== B[i - 1], 'the same bar twice'); if (!o.tie) assert(b[0] !== '-'); });
    for (let p = 0; p < line.length; p++) if (line[p] === 'x') {
      if (!has(1) && !has(3)) assert(p % 2 === 0, 'a 16th in level ' + (lv + 1)); if (!has(1) && !has(2) && !has(6)) assert(p % 4 === 0);
      if (!o.off && p % 4) assert(line[p - 1] !== '.' || line.slice(p - p % 4, p).includes('x'), 'off the beat after a rest in level ' + (lv + 1));
    }
    const off = [...line].filter((c, p) => c === 'x' && p % 4).length / [...line].filter((c) => c === 'x').length;
    console.log(`    level ${lv + 1}: ${Math.round(100 * quiet)}% silent (asked ${o.rests}%), ${([...line].filter((c) => c === 'x').length / 400).toFixed(1)} hits a bar, ${Math.round(100 * off)}% off the beat, ${new Set(B).size} different bars in 400   ${B.slice(0, 3).join(' | ')}`);
    assert(Math.abs(quiet * 100 - o.rests) < 15);
  });
  assert.deepStrictEqual(make(LEVELS[3], 20, random(9)), make(LEVELS[3], 20, random(9))); assert.notDeepStrictEqual(make(LEVELS[3], 20, random(9)), make(LEVELS[3], 20, random(10)));
});
ok('any mixture of settings makes bars', () => { const all = [8, 6, 4, 3, 2, 1]; for (let m = 1; m < 64; m++) for (const rests of [0, 40, 80]) for (const off of [0, 1, 2]) { const B = make({ notes: all.filter((_, i) => m >> i & 1), rests, off, tie: !!(m & 1) }, 12, random(m)); B.forEach((b) => { assert.strictEqual(b.length, 16); assert(b.includes('x')); pieces(tidy(b)); }); } });
ok('A A B: the call twice and a two-bar answer, new ones when asked', () => {
  const same = (a, b) => assert.deepStrictEqual(a, b), A = phrases(LEVELS[2], 32, 'aab', 1, random(7));
  for (let i = 0; i < 32; i += 4) { assert.strictEqual(A[i], A[i + 1]); assert.notStrictEqual(A[i + 2], A[i]); if (i) assert.notStrictEqual(A[i], A[i - 4]); }
  const B = phrases(LEVELS[2], 32, 'aab', 2, random(7)); same(B.slice(0, 4), B.slice(4, 8)); assert.notStrictEqual(B[8], B[0]); same(B.slice(8, 12), B.slice(12, 16));
  const C = phrases(LEVELS[2], 32, 'aab', 0, random(7)); for (let i = 4; i < 32; i++) assert.strictEqual(C[i], C[i - 4]);
  const D = phrases(LEVELS[2], 16, 'abac', 1, random(7)); for (let i = 0; i < 16; i += 4) { assert.strictEqual(D[i], D[i + 2]); assert.notStrictEqual(D[i + 1], D[i + 3]); }
  assert.strictEqual(phrases(LEVELS[0], 34, 'aab', 1, random(1)).length, 34);
});
ok('a mix: every bar once before any comes again, never twice running', () => { const B = shuffle([chart], 40, random(4)); assert.strictEqual(new Set(B.slice(0, 4)).size, 4); B.forEach((b, i) => assert(!i || b !== B[i - 1])); assert.strictEqual(shuffle([LIST[1]], 3, random(1)).length, 3); });

const L = lay({ bars: tune, feel: 'straight', hits: chart.bars, group: 4, gap: 0, length: 8 });
  assert.strictEqual(L.hits.length, 22); assert.deepStrictEqual(L.bars.map((b) => b.no), [1, 2, 3, 1, 2, 3, 1, 2]);
  assert.strictEqual(L.hits[3].chord[1], 'F', 'the a of 4 is the next bar’s chord, early');
  assert.strictEqual(L.hits[1].chord[1], 'C'); assert.strictEqual(L.hits[8].len, 8, 'held over the bar line');
  assert.deepStrictEqual(L.hits.slice(11, 15).map((h) => h.k), [0, 1, 2, 3]);
});
ok('with plain time before it', () => {
  const L = lay({ bars: tune, feel: 'straight', hits: ['----...........x'], gap: 3, length: 8 });
  assert.deepStrictEqual(L.bars.map((b) => b.fig), [null, null, null, 0, null, null, null, 0]); assert.deepStrictEqual(L.hits.map((h) => h.p), [63, 127]); assert.strictEqual(L.bars[3].cells, '...............x');
});
ok('one bar of it alone', () => { const L = lay({ bars: tune, feel: 'straight', hits: [chart.bars[3]], gap: 0, length: 4 }); assert.strictEqual(L.hits.length, 8); assert.strictEqual(L.hits[0].p, 7); assert.deepStrictEqual(L.hits.map((h) => h.k), [0, 1, 0, 1, 0, 1, 0, 1]); });

const L = lay({ bars: tune, feel: 'straight', hits: chart.bars, group: 4, gap: 0, length: 16 }), spb = 0.6, H = L.hits.map((h) => beatAt(h.p, L.feel) * spb); // 100 bpm
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, base = { hits: H, tol: 30, free: [] };
const judge = (notes, o) => { const g = grade({ ...base, notes, delay: 0.08, known: true, ...o }); return { g, t: tally(g, 30) }; };
ok('played right', () => { const { t } = judge(H.map((h) => h + 0.08 + (rnd() - 0.5) * 0.03)); assert.strictEqual(t.pct, 100); assert.strictEqual(t.extra, 0); });
ok('all 45 ms late: known delay says so, unknown judges against your own average', () => {
  const late = H.map((h) => h + 0.08 + 0.045), a = judge(late).t, b = judge(late, { known: false, delay: 0.05 }).t;
  assert.strictEqual(a.late, H.length); assert(Math.abs(a.mean - 45) < 0.01); assert.strictEqual(a.pct, 50); assert.strictEqual(b.pct, 100);
});
ok('an unknown delay is found up to 200 ms past the guess', () => { for (const d of [0.02, 0.1, 0.2, 0.25]) { const r = judge(H.map((h) => h + d + (rnd() - 0.5) * 0.02), { known: false, delay: 0.05 }); assert.strictEqual(r.t.pct, 100, 'delay ' + d); assert(Math.abs(r.g.shift - d) < 0.01); } });
ok('the first of a pair left out: it is that one that is missed', () => { const { g } = judge(H.filter((_, i) => i !== 0).map((h) => h + 0.08)); assert.strictEqual(g.hits[0].state, 'missed'); assert.strictEqual(g.hits[1].state, 'on'); });
ok('notes in the rests cost; in plain time they do not', () => {
  const two = H.concat([H[3] + 1, H[9] + 0.45]).map((h) => h + 0.08); assert.strictEqual(judge(two).t.extra, 2); assert(judge(two).t.pct < 100);
  assert.strictEqual(judge(two, { free: [[0, 99]] }).t.extra, 0);
});
ok('nothing played', () => { const { t } = judge([]); assert.strictEqual(t.pct, 0); assert.strictEqual(t.missed, H.length); });
ok('hits still to come are not judged', () => { const g = grade({ ...base, notes: [], delay: 0, known: true, until: H[4] + 0.001 }); assert.strictEqual(g.hits.filter((h) => h.state).length, 5); });
ok('by hit of the rhythm', () => { const ks = L.hits.map((h) => h.k), b = byHit(judge(H.map((h, i) => h + 0.08 + (ks[i] === 2 ? 0.04 : 0))).g, ks); assert.strictEqual(b.length, 11); assert(Math.abs(b[2].dt - 40) < 0.01); assert.strictEqual(b[2].n, 4); assert.strictEqual(b[1].on, 4); });
ok('chord tones', () => {
  const { tones, inChord } = RP.pitch, of = (...c) => tones([0, ...c]).sort((a, b) => a - b).join(' ');
  assert.strictEqual(of('A', 'dominant'), '1 4 7 9'); assert.strictEqual(of('Bb', 'minor-seventh'), '1 5 8 10');
  assert.strictEqual(of('E', 'dominant', '9#'), '2 4 7 8 11'); assert.strictEqual(of('C', 'dominant', '5#'), '0 4 8 10'); assert.strictEqual(of('D', 'half-diminished'), '0 2 5 8');
  assert.strictEqual(tones([0, 'C', 'none']), null);
  const a7 = tones([0, 'A', 'dominant']); assert(inChord(33, a7)); assert(inChord(45.4, a7)); assert(inChord(36.5, a7)); assert(!inChord(38, a7)); assert(!inChord(36.2, a7));
  const early = lay({ bars: [[[0, 'A', 'dominant']], [[0, 'D', 'dominant']]], feel: 'straight', hits: ['x.............x.', 'x...............'], gap: 0, length: 2 }).hits[1];
  assert.strictEqual(early.chord[1], 'D'); assert.strictEqual(early.under[1], 'A');
});
