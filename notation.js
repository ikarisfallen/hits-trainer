// Draws the chart as SVG: chord symbols, the hits above the stave in small notes with slash heads, four slashes a bar on it,
// and a row underneath for what was played. The symbols are Bravura's (SIL Open Font License), 100 units to a stave space.
(function (RP) {
  'use strict';
  const GLYPH = {
    flag8: 'M95 316C95 316 106 278 106 247C106 197 85 150 60 110C39 78 23 44 16 5C15 -1 12 -4 8 -4C3 -4 0 -2 0 3L0 98C26 103 64 157 79 191C85 205 88 228 88 251C88 269 86 288 79 306C78 308 78 310 78 312C78 318 82 322 84 324C86 325 93 323 95 316Z',
    flag16: 'M109 318C110 316 112 294 112 274L112 266C112 249 107 233 100 218C100 216 100 216 100 214C100 213 100 213 100 211C101 209 110 185 110 160C110 155 110 151 109 146C105 119 94 108 66 76C44 53 22 47 15 4C14 0 9 -1 7 -1C4 -1 0 0 0 3L0 158L2 158C27 159 55 160 83 216C92 235 96 255 96 276C96 287 94 299 93 311C92 313 92 314 92 315C92 320 95 325 101 325C104 325 106 324 109 318ZM84 184C77 174 70 166 62 156C43 134 25 125 16 92C16 92 16 91 16 91C16 89 18 87 22 87L25 87C49 87 71 109 84 129C91 139 95 152 95 164C95 167 95 170 94 173C94 176 94 180 92 183C91 184 88 185 86 185C85 185 84 185 84 184Z',
    r2: 'M54 -43C54 -57 42 -70 27 -70C12 -70 0 -57 0 -43C0 -34 5 -27 11 -22C17 -18 25 -16 33 -16C38 -16 44 -17 48 -18C54 -20 57 -22 63 -24C63 -25 64 -25 64 -25C66 -25 66 -23 66 -21C66 -20 66 -18 66 -17C65 -11 36 69 29 95C29 100 38 100 40 100C45 100 50 100 54 96C56 96 95 -45 95 -45C96 -52 98 -58 99 -60C99 -64 95 -66 94 -67C93 -67 92 -67 90 -65C87 -63 67 -39 54 -39Z',
    r1: 'M83 -44C83 -60 71 -72 56 -72C41 -72 29 -60 29 -44C29 -28 46 -17 61 -17C72 -17 83 -21 92 -26C93 -26 94 -27 95 -27C96 -27 97 -26 97 -24C97 -17 76 42 74 48C70 56 60 60 54 60C54 59 54 58 54 56C54 41 42 29 27 29C12 29 0 41 0 56C0 73 17 84 32 84C43 84 53 80 62 75C63 75 64 76 64 78L63 78C63 78 63 78 63 78L25 192C25 192 25 192 25 192L25 193C25 196 28 200 37 200C49 200 51 195 53 191L99 38C109 4 117 -22 117 -22C117 -22 127 -57 128 -63C128 -64 128 -64 128 -64C128 -67 125 -68 124 -69C122 -69 121 -68 120 -67C117 -65 97 -41 83 -40Z',
    r4: 'M31 15C38 23 43 31 48 39C49 41 51 44 51 45C51 45 51 46 50 46C50 48 48 48 46 48C44 48 41 48 40 47C39 47 38 47 38 47L35 46C14 46 0 65 0 84C0 104 18 124 47 146C50 149 54 150 57 150C60 150 63 149 63 148C64 146 64 146 64 145C64 141 61 138 58 135C53 135 48 124 47 121C46 118 46 114 46 110C46 94 54 81 71 81C83 81 96 86 103 88L103 88C104 89 105 89 106 89C107 89 108 88 108 87C108 83 98 69 93 64C78 46 66 31 66 9C66 8 66 8 66 8L66 5C66 4 66 4 66 4C68 -20 82 -39 93 -55C94 -57 94 -59 94 -61C94 -65 93 -69 93 -69C93 -69 33 -139 26 -146C24 -148 22 -149 19 -149C15 -149 11 -146 11 -141C11 -139 12 -137 13 -134C14 -130 37 -110 37 -81C37 -66 31 -49 13 -30C9 -26 8 -22 8 -18C8 -13 12 -9 12 -9Z',
    r8: 'M113 -10L113 -46C113 -52 108 -57 103 -57L10 -57C4 -57 0 -52 0 -46L0 -10C0 -4 4 1 10 1L103 1C108 1 113 -4 113 -10Z',
    r16: 'M113 44L113 7C113 1 108 -4 103 -4L10 -4C4 -4 0 1 0 7L0 44C0 49 4 54 10 54L103 54C108 54 113 49 113 44Z'
  };
  const SP = 6.4, HEAD = 46, TOP = 25, STAFF = 62, LOW = STAFF + 4 * 5.5, HEIGHT = LOW + 30, NAMES = 13; // heads, stem tops, the stave's first and last line, the whole line
  const r = (n) => Math.round(n * 10) / 10, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const glyph = (k, x, y) => `<path transform="translate(${r(x)} ${r(y)}) scale(${SP / 100})" d="${GLYPH[k]}"/>`;
  const line = (x1, y1, x2, y2, w, c) => `<path${c ? ` class="${c}"` : ''} d="M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}" stroke-width="${w}"/>`;

  /* chord symbols: as the songbook writes them */
  const KIND = { major: '', minor: 'm', 'major-sixth': '6', 'minor-sixth': 'm6', augmented: '+', diminished: '°', dominant: '7', 'major-seventh': '△7', 'minor-seventh': 'm7', 'half-diminished': 'ø7', 'diminished-seventh': '°7', 'major-minor': 'm△7', 'augmented-seventh': '7♯5', 'suspended-fourth': 'sus', 'dominant-ninth': '9', 'dominant-13th': '13', 'minor-ninth': 'm9', 'major-ninth': '△9' };
  const sign = (s) => s.replace(/b/g, '♭').replace(/#/g, '♯');
  function chordName(c) { // -> [root and kind, what is written small]
    if (c[2] === 'none') return ['N.C.', ''];
    const root = c[1][0] + sign(c[1].slice(1)), d = (c[3] || '').split(',').filter(Boolean);
    if (c[2] === 'suspended-fourth') return [root + (d.includes('9') ? '9sus' : d.includes('7') ? '7sus' : 'sus'), ''];
    if (c[2] === 'minor-sixth' && d.includes('9')) return [root + 'm6', '9'];
    return [root + (KIND[c[2]] === undefined ? '' : KIND[c[2]]), d.map((x) => sign(x.replace(/^(\d+)(.*)$/, '$2$1'))).join('')];
  }
  const wide = (c) => { const [a, b] = chordName(c); return a.length * 8 + b.length * 6; };

  // o: { bars (rhythms.js lay), from, to (not with it), w, hits, first (bars a line, for a short last one), ticks: false leaves out bar numbers, names: room for the notes' names under it }
  // -> { svg, x(p): where a 16th sits }
  function system(o) {
    const M = 1, per = o.first || o.to - o.from, bw = (o.w - 2 * M) / per, PAD = Math.min(13, bw * 0.06), W = bw * (o.to - o.from) + 2 * M;
    const x = (p) => { const b = Math.floor(p / 16) - o.from; return M + b * bw + PAD + ((p % 16) + 0.25) / 16 * (bw - PAD); };
    let s = '', back = '';
    for (let i = 0; i < 5; i++) s += line(M, STAFF + i * 5.5, W - M, STAFF + i * 5.5, 0.8, 'st');
    s += line(M, STAFF, M, LOW, 1.2, 'st');
    const hitAt = {}; o.hits.forEach((h, i) => { hitAt[h.p] = i; });
    for (let b = o.from; b < o.to; b++) {
      const B = o.bars[b], x0 = M + (b - o.from) * bw, p0 = b * 16, last = b === o.bars.length - 1;
      back += `<rect class="bar${B.fig === null ? ' plain' : ''}" data-b="${b}" x="${r(x0)}" y="${STAFF}" width="${r(bw)}" height="${LOW - STAFF}"/>`;
      s += line(x0 + bw - (last ? 4 : 0), STAFF, x0 + bw - (last ? 4 : 0), LOW, 1.2, 'st') + (last ? line(x0 + bw - 1, STAFF, x0 + bw - 1, LOW, 2.6, 'st') : '');
      if (o.ticks !== false) s += `<text class="no" x="${r(x0 + 2)}" y="${LOW + 10}">${B.no}</text>`;
      for (let q = 0; q < 4; q++) { const sx = x(p0 + 4 * q); s += `<path class="sl" data-q="${b * 4 + q}" d="M${r(sx - 5)} ${LOW - 4}l10 -14v-3.6l-10 14z"/>`; }
      const C = B.chords.map((c) => ({ n: chordName(c), w: wide(c), x: x(p0 + c[0] * 4) - 5 })); // chords: where they start, but not over each other, nor past the bar
      C.forEach((c, i) => { if (i) c.x = Math.max(c.x, C[i - 1].x + C[i - 1].w + 4); });
      for (let i = C.length - 1, edge = x0 + bw; i >= 0; i--) { C[i].x = Math.max(x0, Math.min(C[i].x, edge - C[i].w)); edge = C[i].x - 4; }
      C.forEach(({ n: [a, d], x: cx }) => { s += `<text class="ch" x="${r(cx)}" y="14">${esc(a)}${d ? `<tspan class="alt" dy="-3">${esc(d)}</tspan>` : ''}</text>`; });
      if (B.fig === null) { s += `<text class="time" x="${r(x0 + bw / 2)}" y="${HEAD + 3}" text-anchor="middle">time</text>`; continue; }
      const next = o.bars[b + 1], P = RP.rhythms.pieces(B.cells, !!next && next.cells[0] === '-');
      const short = (n) => !n.rest && n.len < 4, beamed = new Set(); let now = null;
      for (let q = 0; q < 4; q++) { // what has flags inside one beat is joined, over a rest between too
        const g = P.filter((n) => short(n) && Math.floor(n.p / 4) === q); if (g.length < 2) continue;
        const X = g.map((n) => x(p0 + n.p) + 4); g.forEach((n) => beamed.add(n));
        s += line(X[0] - 0.6, TOP + 1.4, X[X.length - 1] + 0.6, TOP + 1.4, 2.8);
        g.forEach((n, i) => { if (n.len !== 1) return; const on = g[i + 1] && g[i + 1].len === 1, was = g[i - 1] && g[i - 1].len === 1; if (on) s += line(X[i] - 0.6, TOP + 6, X[i + 1] + 0.6, TOP + 6, 2.8); else if (!was) s += i ? line(X[i] - 5, TOP + 6, X[i] + 0.6, TOP + 6, 2.8) : line(X[i] - 0.6, TOP + 6, X[i] + 5, TOP + 6, 2.8); });
      }
      for (const n of P) {
        const nx = x(p0 + n.p), dots = n.len === 7 ? 2 : [3, 6, 12].includes(n.len) ? 1 : 0; let g = '';
        if (n.rest) {
          const k = n.len === 16 ? 'r16' : n.len === 8 ? 'r8' : n.len === 4 ? 'r4' : n.len === 1 ? 'r1' : 'r2', was = P[P.indexOf(n) - 1], mid = n.len >= 8 ? nx + (n.len - 4) / 32 * (bw - PAD) : was && short(was) && !beamed.has(was) ? nx + 3.5 : nx; // (clear of the flag before it)
          s += '<g class="rest">' + glyph(k, mid - 3.5, k === 'r16' ? HEAD - 7 : HEAD - 3) + (dots ? `<circle cx="${r(mid + 7.5)}" cy="${HEAD - 4.5}" r="1.3"/>` : '') + '</g>'; continue;
        }
        if (!n.from) now = hitAt[p0 + n.p];
        g += n.len >= 8 ? `<path class="open" d="M${r(nx - 5)} ${HEAD + 5}l4 0l6 -10l-4 0z" stroke-width="1.5"/>` : line(nx - 4, HEAD + 5, nx + 4, HEAD - 5, 2.4);
        if (n.len < 16) g += line(nx + 4, HEAD - 5, nx + 4, TOP, 1.1);
        if (short(n) && !beamed.has(n)) g += glyph(n.len === 1 ? 'flag16' : 'flag8', nx + 3.5, TOP);
        for (let d = 0; d < dots; d++) g += `<circle cx="${r(nx + 8 + 4 * d)}" cy="${HEAD + 3}" r="1.3"/>`;
        if (n.to) { const i = P.indexOf(n), to = P[i + 1] ? x(p0 + P[i + 1].p) - 4 : x0 + bw + (b + 1 < o.to ? PAD - 2 : 0), a = nx + 5; g += `<path class="tie" d="M${r(a)} ${HEAD + 7}Q${r((a + to) / 2)} ${HEAD + 12} ${r(to)} ${HEAD + 7}"/>`; }
        s += `<g class="hit" data-h="${now}">${g}</g>`;
      }
    }
    const H = HEIGHT + (o.names ? NAMES : 0);
    return { x, svg: `<svg class="sys" viewBox="0 0 ${r(o.w)} ${H}" width="${r(o.w)}" height="${H}" role="img" aria-label="Bars ${o.bars[o.from].no} to ${o.bars[o.to - 1].no}">${back}${s}<g class="marks"></g></svg>` };
  }
  // The row of marks under a line: [{ x, text, cls }]. One that would run into the one before it goes a row lower.
  function marks(list) {
    let end = -Infinity, low = false;
    return list.map((m) => { const w = m.text.length * 6.2; low = m.x - w / 2 < end + 1 && !low; end = m.x + w / 2; return `<text class="${m.cls}" x="${r(m.x)}" y="${LOW + (low ? 25 : 14)}" text-anchor="middle">${esc(m.text)}</text>`; }).join('');
  }
  // The notes' names, in a row of their own under those.
  const names = (list) => list.map((m) => `<text class="${m.cls}" x="${r(m.x)}" y="${LOW + 38}" text-anchor="middle">${esc(m.text)}</text>`).join('');
  RP.notation = { system, marks, names, chordName };
})(window.RP = window.RP || {});
