// Hits: read the hits over a chord chart and play them in time. Which note is played does not matter, only when.
// rhythms.js makes the hits and lays them over a tune, notation.js draws them, band.js keeps the time, attacks.js hears
// when a string is struck, and grade.js says how close that was.
(function () {
  'use strict';
  const BUILD = '1 Jan b';
  const R = RP.rhythms, G = RP.grade, P = RP.pitch, N = RP.notation, { getCtx } = RP.band;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const FLAGS = new URLSearchParams(location.search), SIM = FLAGS.has('sim'), ANY_INPUT = FLAGS.has('any');
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }; // (full or blocked: this visit only)

  const TEMPOS = { swing: [60, 80, 100, 120, 140, 160], straight: [50, 60, 70, 80, 90, 100, 110, 120] }; // (swing: the drum loops there are)
  const ENOUGH = 12; // hits in a run, for it to pass a tempo
  const { name: _n, about: _a, ...FIRST } = R.LEVELS[0];
  const prefs = { how: 'read', mine: FIRST, pattern: 'new', keep: '1', feel: 'swing', mix: ['w-char', 'w-rev', 'w-24'], one: 'chart', part: 0, tune: 'b:blues', tempo: 60, length: '16', gap: '0', backing: 'drums', help: 'none', tones: false, tol: '30', vol: 70, bandVol: 70, ...load('hits-prefs', {}) };
  const keep = () => save('hits-prefs', prefs);
  let runs = load('hits-runs', []); // one a run: { t, key (what was played, see plan), label, tempo, tune, whole, pass, help, and the tally of grade.js, per: { place in the beat: [hits, on time, sum of ms, heard] } }
  let own = load('hits-own', []).filter(R.isRhythm); // the player's own rhythms, as in rhythms.js
  const all = () => own.concat(R.LIST), byId = (id) => all().find((r) => r.id === id);

  let toastT = 0;
  function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 7000); }
  const ms = (x) => { const r = Math.round(x); return (r > 0 ? '+' : r < 0 ? '−' : '') + Math.abs(r); };
  const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');
  const shortDate = (t) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  /* ---------------- tunes ---------------- */

  const seventh = (s) => s.split(' | ').map((b) => b.split(' ').map((c, i, l) => { const m = /^([A-G][b#]?)(m?)7$/.exec(c); return [i * 4 / l.length, m[1], m[2] ? 'minor-seventh' : 'dominant']; }));
  const BUILT = [
    { id: 'b:blues', name: 'Blues in B♭', beats: 4, bars: seventh('Bb7 | Eb7 | Bb7 | Bb7 | Eb7 | Eb7 | Bb7 | G7 | Cm7 | F7 | Bb7 G7 | Cm7 F7') },
    { id: 'b:chart', name: 'The chart’s own changes', beats: 4, bars: [[[0, 'A', 'dominant']], [[0, 'F#', 'minor-seventh'], [3, 'G', 'dominant'], [3.25, 'G#', 'dominant'], [3.75, 'A', 'dominant']], [[1, 'F#', 'minor-seventh']], [[0, 'F', 'minor-ninth'], [2, 'E', 'dominant', '9#']]] },
    { id: 'b:one', name: 'One chord', beats: 4, bars: [[[0, 'A', 'dominant']], [], [], []] },
  ];
  // The songbook's charts as kept on this device: this app's copy or Practice Tracker's, whichever was read last.
  let book = null, tunes = [], busy = '', said = '';
  function readBook() {
    book = [load('hits-songbook', null), load('tracker-songbook', null)].filter((b) => b && Array.isArray(b.tunes)).sort((a, b) => b.at - a.at)[0] || null;
    tunes = BUILT.concat((book ? book.tunes : []).filter((t) => t.beats === 4 && t.bars.length).map((t) => ({ id: 's:' + t.name, name: t.name, beats: 4, bars: t.bars })));
  }
  const tune = () => tunes.find((t) => t.id === prefs.tune) || tunes[0];
  // Asks Drive what is there and fetches the charts that are new or changed, as Practice Tracker does. Nothing is written there.
  async function updateBook() {
    if (busy) return;
    const D = RP.songbook, tell = (t) => { busy = t; renderBook(); };
    said = ''; tell('Connecting to Google Drive…');
    try {
      if (!D.connected()) await D.connect();
      tell('Looking for the songbook…');
      const files = await D.list(true), END = / - Chords\.(musicxml|xml)$/, had = (book && book.tunes) || [], charts = {}, got = [], failed = [];
      files.filter((f) => END.test(f.name)).forEach((f) => { const n = f.name.replace(END, ''); if (!charts[n] || (f.at || '') > (charts[n].at || '')) charts[n] = f; }); // (two of a name: the one saved last)
      const names = Object.keys(charts); let next = 0, done = 0;
      if (!names.length) throw Error('there are no chord charts in the songbook');
      await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
        while (next < names.length) {
          const i = next++, n = names[i], f = charts[n], old = had.find((x) => x.id === f.id);
          if (old && f.at && old.v === f.at) got[i] = old;
          else try {
            const c = RP.chart.read(await D.read(f.id));
            if (!c.bars.flat().length) throw Error('no chords');
            got[i] = { name: n, k: (c.fifths * 7 % 12 + 12) % 12, minor: c.minor, beats: c.beats, id: f.id, v: f.at, bars: c.bars };
          } catch (e) { if (!D.connected()) throw e; failed.push(n); got[i] = old; }
          tell('Reading the charts: ' + ++done + ' of ' + names.length);
        }
      }));
      const list = got.filter(Boolean), fresh = list.filter((x) => !had.includes(x)).length;
      if (save('hits-songbook', { at: Date.now(), tunes: list })) { readBook(); said = fresh ? plural(fresh, 'chart') + ' new or changed.' : 'Nothing has changed.'; } else said = 'There was no room to keep the charts on this device.';
      if (failed.length) said += ' Could not read ' + failed.join(', ') + '.';
    } catch (e) { said = 'Not updated: ' + ((e && e.message) || e) + '.'; }
    busy = ''; renderBook(); renderTunes();
  }
  function renderBook() {
    const n = book ? book.tunes.length : 0, out = book ? book.tunes.filter((t) => t.beats !== 4).length : 0, id = RP.songbook.clientId();
    $('book-text').textContent = busy || ((said ? said + ' ' : '') + (n ? n + ' charts from your songbook, read ' + shortDate(book.at) + '.' + (out ? ' ' + plural(out, 'tune') + ' not in 4/4 ' + (out === 1 ? 'is' : 'are') + ' left out.' : '') : id ? 'Your songbook has not been read on this device yet.' : 'Connect Google Drive once in Practice Tracker or Slowdowner on this device, and your songbook opens here too.'));
    $('book-go').textContent = n ? 'Update from Google Drive' : 'Open the songbook'; $('book-go').disabled = !!busy; $('book-go').hidden = !id;
  }
  const plain = (x) => x.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').toLowerCase();
  function renderTunes() {
    const want = plain($('tune-filter').value), list = tunes.filter((t) => plain(t.name).includes(want));
    $('tune-list').replaceChildren(...list.map((t) => { const b = el('button', 'item' + (t.id === tune().id ? ' on' : '')), s = el('span'); s.append(el('b', '', t.name), el('small', '', plural(t.bars.length, 'bar'))); b.append(s); b.onclick = () => { prefs.tune = t.id; keep(); history.back(); }; return b; }));
    if (!list.length) $('tune-list').append(el('p', 'note', 'No tune by that name.'));
  }

  /* ---------------- what is to be played ---------------- */

  const fast16 = (o) => o.notes.includes(1) || o.notes.includes(3); // 16ths: played straight
  const mixed = () => { const l = prefs.mix.map(byId).filter(Boolean); return l.length ? l : [byId('w-char')]; };
  const single = () => byId(prefs.one) || R.LIST[0];
  const part = () => { const r = single(); return prefs.part && prefs.part <= r.bars.length && r.bars.length > 1 ? prefs.part : 0; };
  const feelNow = () => (prefs.how === 'read' ? (fast16(prefs.mine) ? 'straight' : prefs.feel) : prefs.how === 'mix' ? mixed()[0].feel : single().feel);
  const tempoNow = () => TEMPOS[feelNow()].reduce((a, b) => (Math.abs(b - prefs.tempo) < Math.abs(a - prefs.tempo) ? b : a));
  const timesKept = () => (prefs.pattern === 'new' ? 1 : +prefs.keep);
  const levelName = () => { const l = R.levelOf(prefs.mine); return l < 0 ? 'Your own mixture' : 'Level ' + (l + 1); };
  // The key a pass is kept under: the same kind of hits, whatever the tune.
  function keyNow() {
    if (prefs.how === 'read') { const o = prefs.mine, l = R.levelOf(o); return ['read', l < 0 ? [o.notes.slice().sort((a, b) => a - b).join('.'), o.rests, o.off, +o.tie].join('/') : l + 1, feelNow(), prefs.pattern + (prefs.pattern === 'new' ? '' : timesKept())].join(':'); }
    return prefs.how === 'mix' ? 'mix:' + mixed().map((r) => r.id).sort().join('.') : 'one:' + single().id + (part() ? ':' + part() : '');
  }
  const labelNow = () => (prefs.how === 'read' ? levelName() + (prefs.pattern === 'new' ? '' : ', ' + R.PATTERNS[prefs.pattern].name) : prefs.how === 'mix' ? 'A mix of ' + mixed().length : single().name + (part() ? ', bar ' + part() : ''));
  const barsNow = () => { const n = tune().bars.length; return prefs.length !== 'all' ? +prefs.length : n < 12 ? 16 : n; }; // (a short one goes round until there are 16)
  function hitsNow(n, seed) { // -> [bars of 16 signs, how many of them belong together]
    const rnd = R.random(seed);
    if (prefs.how === 'read') return [R.phrases(prefs.mine, n, prefs.pattern, timesKept(), rnd), R.barsOf(prefs.pattern)];
    if (prefs.how === 'mix') return [R.shuffle(mixed(), n, rnd), 1];
    const r = single(), bars = (part() ? [r.bars[part() - 1]] : r.bars).map(R.wide); return [bars, bars.length];
  }
  const newSeed = () => Math.floor(Math.random() * 2e9);
  const passed = (key) => new Set(runs.filter((r) => r.pass && r.key === key).map((r) => r.tempo));

  /* ---------------- views ---------------- */

  const VIEWS = ['home', 'rhythms', 'edit', 'tunes', 'play', 'progress', 'settings'];
  let view = 'home';
  function show(v, title, back) { // back: this was the way back
    if (!back && v !== 'home') history.pushState({ v }, '');
    view = v;
    VIEWS.forEach((x) => { $(x).hidden = x !== v; const f = $(x + '-foot'); if (f) f.hidden = x !== v; });
    $('back').hidden = v === 'home';
    ['progress-btn', 'settings-btn'].forEach((b) => { $(b).hidden = v !== 'home'; });
    $('title').textContent = title || 'Hits';
    document.body.classList.toggle('wide', v === 'play');
    $(v).scrollTop = 0;
  }
  window.addEventListener('popstate', () => {
    if (run || starting) finish(false, true);
    if (view === 'edit') { show('rhythms', rhythmsTitle(), true); renderRhythms(); return; }
    show('home', '', true); renderHome();
  });
  $('back').onclick = () => history.back();

  /* ---------------- home ---------------- */

  function chips(box, list, on, pick) { // list: [[value, text, small text]]
    $(box).replaceChildren(...list.map(([v, text, small]) => { const b = el('button', on(v) ? 'on' : '', text); if (small) b.append(el('small', '', small)); b.setAttribute('aria-pressed', on(v)); b.onclick = () => { pick(v); keep(); renderHome(); }; return b; }));
  }
  function renderPrefs() {
    document.querySelectorAll('.seg[data-pref]').forEach((s) => s.querySelectorAll('button').forEach((b) => { const on = String(prefs[s.dataset.pref]) === b.dataset.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
  }
  const ABOUT = { read: 'Hits you have not seen before, so you have to read them.', mix: 'The bars of a few rhythms you choose, in no order.', one: 'One rhythm all the way through the changes, to learn it.' };
  let sampleSeed = newSeed();
  function pickText(b, big, small) { b.replaceChildren(document.createTextNode(big), el('small', '', small)); }
  function renderHome() {
    const how = prefs.how, o = prefs.mine, t = tune(), lv = R.levelOf(o);
    renderPrefs();
    $('about').textContent = ABOUT[how];
    $('read-box').hidden = how !== 'read'; $('pick-box').hidden = how === 'read';
    if (how === 'read') {
      chips('levels', R.LEVELS.map((l, i) => [i, String(i + 1)]), (v) => v === lv, (v) => { const { name, about, ...rest } = R.LEVELS[v]; prefs.mine = { ...rest, notes: rest.notes.slice() }; });
      $('level-about').textContent = lv < 0 ? 'Your own mixture.' : R.LEVELS[lv].name + '. ' + R.LEVELS[lv].about;
      chips('g-notes', [[8, 'Halves'], [6, 'Dotted quarters'], [4, 'Quarters'], [3, 'Dotted 8ths'], [2, '8ths'], [1, '16ths']], (v) => o.notes.includes(v), (v) => { const n = o.notes.includes(v) ? o.notes.filter((x) => x !== v) : o.notes.concat(v); if (n.length) prefs.mine = { ...o, notes: n }; else toast('At least one kind of note.'); });
      chips('g-rests', [15, 30, 35, 45, 55, 70, 80].map((v) => [v, v + '%']), (v) => v === o.rests, (v) => { prefs.mine = { ...o, rests: v }; });
      chips('g-off', [[0, 'Never'], [1, 'Sometimes'], [2, 'Often']], (v) => v === o.off, (v) => { prefs.mine = { ...o, off: v }; });
      $('g-tie').setAttribute('aria-checked', o.tie);
      chips('patterns', Object.keys(R.PATTERNS).map((k) => [k, R.PATTERNS[k].name]), (v) => v === prefs.pattern, (v) => { prefs.pattern = v; });
      $('pattern-about').textContent = R.PATTERNS[prefs.pattern].about + (prefs.pattern === 'new' ? '' : { 1: ' Then new motifs.', 2: ' Heard twice, then new motifs.', 4: ' Heard four times, then new motifs.', 0: ' The same motifs to the end.' }[prefs.keep]);
      $('keep-row').hidden = prefs.pattern === 'new'; $('feel-row').hidden = fast16(o);
    } else {
      const r = single(), m = mixed(), bars = how === 'one' ? r.bars.length : 1;
      $('pick-head').textContent = how === 'mix' ? 'Rhythms' : 'Rhythm';
      if (how === 'mix') pickText($('pick'), m.map((x) => x.name).join(', '), plural(m.length, 'rhythm') + ', ' + (m[0].feel === 'swing' ? 'swung 8ths' : 'straight 16ths')); else pickText($('pick'), r.name, r.about || 'Your own.');
      $('parts-row').hidden = bars < 2;
      if (bars > 1) chips('parts', [[0, 'All']].concat(r.bars.map((_, i) => [i + 1, 'Bar ' + (i + 1)])), (v) => v === part(), (v) => { prefs.part = v; });
    }
    pickText($('tune'), t.name, plural(t.bars.length, 'bar'));
    const key = keyNow(), ok = passed(key), tempo = tempoNow(), list = TEMPOS[feelNow()];
    $('tempos').style.gridTemplateColumns = 'repeat(' + (list.length > 6 ? 4 : list.length) + ', 1fr)';
    chips('tempos', list.map((v) => [v, String(v), ok.has(v) ? '✓' : '']), (v) => v === tempo, (v) => { prefs.tempo = v; });
    $('tones').setAttribute('aria-checked', prefs.tones);
    drawSample();
    const n = barsNow(), sec = Math.round(n * 240 / tempo);
    $('opts').textContent = plural(n, 'bar') + ' at ' + tempo + ' bpm, about ' + (sec < 90 ? sec + ' seconds' : Math.round(sec / 60) + ' minutes') + '. ' + (prefs.help === 'none' ? G.PASS + '% passes the tempo.' : (prefs.help === 'count' ? 'The count is written under each hit' : 'A piano plays the hits with you') + ': practice only, it passes nothing.');
    const mine = runs.filter((r) => r.key === key && r.whole && !r.help), last = mine[mine.length - 1];
    $('last').textContent = last ? 'Last time ' + last.pct + '% at ' + last.tempo + '. Best ' + Math.max(...mine.filter((r) => r.tempo === last.tempo).map((r) => r.pct)) + '% there.' : 'Not played yet.';
  }
  function drawSample() {
    const n = prefs.how === 'one' ? Math.max(1, part() ? 1 : single().bars.length) : prefs.how === 'read' && R.barsOf(prefs.pattern) === 4 ? 4 : 2, [hits] = hitsNow(n, sampleSeed), w = $('home').clientWidth;
    const L = R.lay({ bars: tune().bars, feel: feelNow(), hits, gap: 0, length: n });
    $('sample').innerHTML = prefs.how === 'one' ? '' : '<h2>Something like this</h2>';
    for (let i = 0; i < n; i += 2) $('sample').insertAdjacentHTML('beforeend', N.system({ bars: L.bars, hits: L.hits, from: i, to: Math.min(n, i + 2), w, ticks: false }).svg);
  }
  $('sample').onclick = () => { if (prefs.how !== 'one') { sampleSeed = newSeed(); drawSample(); } };
  document.querySelectorAll('.seg[data-pref] button').forEach((b) => { b.onclick = () => { prefs[b.parentElement.dataset.pref] = b.dataset.v; keep(); if (view === 'home') renderHome(); else renderPrefs(); }; });
  $('g-tie').onclick = () => { prefs.mine = { ...prefs.mine, tie: !prefs.mine.tie }; keep(); renderHome(); };
  $('tones').onclick = () => { prefs.tones = !prefs.tones; keep(); renderHome(); };
  $('pick').onclick = () => { show('rhythms', rhythmsTitle()); renderRhythms(); };
  $('tune').onclick = () => { readBook(); $('tune-filter').value = ''; show('tunes', 'Tunes'); renderBook(); renderTunes(); const on = document.querySelector('#tune-list .on'); if (on) on.scrollIntoView({ block: 'center' }); };
  $('tune-filter').oninput = renderTunes;
  $('book-go').onclick = updateBook;

  /* ---------------- the rhythms, and writing your own ---------------- */

  const rhythmsTitle = () => (prefs.how === 'mix' ? 'Rhythms to mix' : 'Choose a rhythm');
  const figure = (r, w, marks) => { // a rhythm by itself, two bars a line
    const hits = r.bars.map(R.wide), L = R.lay({ bars: hits.map(() => []), feel: r.feel, hits, gap: 0, length: hits.length }); let out = '';
    for (let i = 0; i < hits.length; i += 2) { const S = N.system({ bars: L.bars, hits: L.hits, from: i, to: Math.min(hits.length, i + 2), first: hits.length > 1 ? 2 : 1, w, ticks: false }); out += marks ? S.svg.replace('<g class="marks"></g>', '<g class="marks">' + N.marks(L.hits.filter((h) => h.bar >= i && h.bar < i + 2).map((h) => marks(h, S.x(h.p))).filter(Boolean)) + '</g>') : S.svg; }
    return out;
  };
  function renderRhythms() {
    const box = $('rhythms'), mix = prefs.how === 'mix', w = box.clientWidth - 24 - (mix ? 34 : 0), out = [];
    if (mix) out.push(el('p', 'note', 'Tick the ones to mix. Swung and straight rhythms do not go together.'));
    [['Your own', own], ['Swung 8ths', R.LIST.filter((r) => r.feel === 'swing')], ['Straight 16ths', R.LIST.filter((r) => r.feel === 'straight')]].forEach(([head, list]) => {
      if (!list.length) return;
      out.push(el('h2', '', head));
      list.forEach((r) => {
        const on = mix ? mixed().includes(r) : single() === r, b = el('button', 'item' + (on ? ' on' : '')), s = el('span'), row = el('div', 'pair');
        b.setAttribute('aria-pressed', on);
        s.append(el('b', '', r.name)); if (r.about) s.append(el('small', '', r.about));
        s.insertAdjacentHTML('beforeend', figure(r, own.includes(r) ? w - 68 : w));
        if (mix) b.append(el('i', 'box', on ? '✓' : '')); b.append(s);
        b.onclick = () => {
          if (!mix) { prefs.one = r.id; prefs.part = 0; keep(); history.back(); return; }
          const was = mixed();
          if (on) { if (was.length === 1) { toast('At least one rhythm.'); return; } prefs.mix = was.filter((x) => x !== r).map((x) => x.id); }
          else { const same = was.filter((x) => x.feel === r.feel); if (!same.length) toast('That one is ' + (r.feel === 'swing' ? 'swung' : 'straight') + ', so the ones before it are off.'); prefs.mix = same.concat(r).map((x) => x.id); }
          const at = box.scrollTop; keep(); renderRhythms(); box.scrollTop = at;
        };
        row.append(b);
        if (own.includes(r)) { const e = el('button', 'edit', 'Edit'); e.onclick = () => openEdit(r); row.append(e); }
        out.push(row);
      });
    });
    out.forEach((x) => { if (x.firstChild && x.className === 'pair') x.firstChild.style.marginBottom = '8px'; });
    box.replaceChildren(...out);
  }
  $('rhythms-done').onclick = () => history.back();
  $('own-new').onclick = () => openEdit(null);

  let E = null; // the rhythm being written: { id, name, feel, bars: [16 signs or 8] }
  function openEdit(r) {
    E = r ? { ...r, bars: r.bars.slice(), was: true } : { id: 'own-' + Date.now().toString(36), name: '', about: '', feel: prefs.how === 'mix' ? mixed()[0].feel : single().feel, bars: null };
    if (!E.bars) E.bars = ['.'.repeat(E.feel === 'swing' ? 8 : 16)];
    show('edit', r ? 'Edit' : 'Your own rhythm'); $('e-name').value = E.name; $('e-delete').hidden = !r; renderEdit();
  }
  function renderEdit() {
    const n = E.feel === 'swing' ? 8 : 16, per = n / 4;
    [['e-feel', E.feel], ['e-bars', String(E.bars.length)]].forEach(([id, v]) => $(id).querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); }));
    $('e-score').innerHTML = figure(E, $('edit').clientWidth);
    $('e-grid').replaceChildren(...E.bars.flatMap((bar, b) => {
      const out = [el('h2', '', 'Bar ' + (b + 1))];
      for (let from = 0; from < n; from += 8) {
        const row = el('div', 'cells');
        for (let i = from; i < from + 8; i++) {
          const q = i * 16 / n, c = bar[i], k = el('button', (c === 'x' ? 'x' : c === '-' ? 'h' : '') + (i % per ? '' : ' beat'), c === '-' ? '–' : R.count(q).slice(q % 4 ? 1 : 0));
          k.setAttribute('aria-label', 'Bar ' + (b + 1) + ', ' + R.say(q) + ': ' + (c === 'x' ? 'a hit' : c === '-' ? 'held' : 'nothing'));
          k.onclick = () => { const s = [...bar]; s[i] = c === '.' ? 'x' : c === 'x' ? '-' : '.'; E.bars[b] = s.join(''); renderEdit(); };
          row.append(k);
        }
        out.push(row);
      }
      return out;
    }));
  }
  $('e-feel').querySelectorAll('button').forEach((b) => { b.onclick = () => { if (b.dataset.v === E.feel) return; E.feel = b.dataset.v; E.bars = E.bars.map((s) => (E.feel === 'swing' ? [...s].filter((_, i) => i % 2 === 0).join('') : R.wide(s))); renderEdit(); }; }); // (to 8ths: what is on the e and the a goes)
  $('e-bars').querySelectorAll('button').forEach((b) => { b.onclick = () => { const n = +b.dataset.v, none = '.'.repeat(E.feel === 'swing' ? 8 : 16); E.bars = Array.from({ length: n }, (_, i) => E.bars[i] || none); renderEdit(); }; });
  $('e-save').onclick = () => {
    const r = { id: E.id, feel: E.feel, name: $('e-name').value.trim() || 'Rhythm ' + (own.length + (E.was ? 0 : 1)), about: '', bars: E.bars };
    if (!r.bars.some((b) => b.includes('x'))) { toast('There is no hit in it yet.'); return; }
    const changed = E.was && JSON.stringify(own.find((x) => x.id === r.id).bars) !== JSON.stringify(r.bars);
    if (changed) { r.id = 'own-' + Date.now().toString(36); if (prefs.one === E.id) prefs.one = r.id; prefs.mix = prefs.mix.map((x) => (x === E.id ? r.id : x)); } // (another rhythm now: what was passed on the old one does not count for it)
    own = E.was ? own.map((x) => (x.id === E.id ? r : x)) : own.concat(r);
    if (!E.was && prefs.how === 'one') { prefs.one = r.id; prefs.part = 0; }
    const same = prefs.mix.map(byId).filter(Boolean); if (same.some((x) => x.feel !== same[0].feel)) prefs.mix = same.filter((x) => x.feel === same[0].feel).map((x) => x.id);
    if (!save('hits-own', own)) toast('There was no room to keep it on this device.'); keep(); history.back();
  };
  $('e-delete').onclick = () => { if (!confirm('Delete “' + E.name + '”? This cannot be undone.')) return; own = own.filter((x) => x.id !== E.id); save('hits-own', own); prefs.mix = prefs.mix.filter((x) => x !== E.id); keep(); history.back(); };

  /* ---------------- the delay ---------------- */

  // From a beat sounding in the phone to a note on it being heard: the way out and the way in. Kept for each input, and
  // only good while the sound goes out the same way ('out'). Slowdowner measures the same thing and keeps it on the same site.
  const outDelay = () => { const c = getCtx(); const d = (c.baseLatency || 0) + (c.outputLatency || 0); return d < 1 ? d : 0; }; // (counted as Slowdowner does, so that its measurement can be used)
  const inputId = () => (usb.now() && usb.now().id) || 'default';
  function delayNow() { // -> { delay (s), known, from }
    const out = outDelay(), good = (d) => d && Math.abs(d.out - out) < 0.03;
    const a = load('hits-delays', {})[inputId()], b = load('gradeDelays', {})[inputId()];
    if (good(a)) return { delay: a.delay, known: true, from: 'here' };
    if (good(b)) return { delay: b.delay, known: true, from: 'Slowdowner' };
    return { delay: out + 0.01, known: false };
  }
  const setDelay = (d) => save('hits-delays', { ...load('hits-delays', {}), [inputId()]: { delay: d, out: outDelay() } });
  function renderDelay() {
    const d = delayNow(), t = Math.round(d.delay * 1000) + ' ms';
    $('delay-text').textContent = measuring ? 'Listening for the chirps…' : d.known ? t + (d.from === 'here' ? ', measured on this device.' : ', as measured in Slowdowner.') : 'Not measured. Each run is judged against your own average, so it shows an uneven hit but not that you are always early or always late.';
    $('d-measure').disabled = !!measuring; $('d-less').disabled = $('d-more').disabled = !!measuring || !d.known;
  }
  let measuring = null; // the input's blocks while it listens: [{ t, d }]
  async function measure() {
    await getCtx().resume();
    if (!usb.now()) { toast('Connect the input first.'); connect(); return; }
    measuring = []; renderDelay();
    const q = RP.band.chirps(), c = getCtx();
    await new Promise((ok) => setTimeout(ok, 1000 * (q.t0 - c.currentTime + q.count * q.every + 0.4)));
    const got = measuring; measuring = null;
    let d = null;
    if (got.length) { const x = new Float32Array(got.reduce((a, b) => a + b.d.length, 0)); let i = 0; got.forEach((b) => { x.set(b.d, i); i += b.d.length; }); d = RP.band.findChirps(x, got[0].t, q); }
    if (d === null) toast('The chirps were not heard clearly, so nothing was changed. Turn the volume up, hold the headphone closer and try again.'); else { setDelay(d); toast('Measured: ' + Math.round(d * 1000) + ' ms.'); }
    renderDelay();
  }
  $('d-measure').onclick = measure;
  $('d-less').onclick = () => { setDelay(delayNow().delay - 0.005); renderDelay(); };
  $('d-more').onclick = () => { setDelay(delayNow().delay + 0.005); renderDelay(); };

  /* ---------------- playing ---------------- */

  let run = null, last = null, starting = 0; // run: { L (laid out), B (the band), times, free, notes, push, lines, key ... }; last: the run on show when it is over
  const secs = (L, spb) => L.hits.map((h) => R.beatAt(h.p, L.feel) * spb);
  // Where a moment is on the page, in 16ths: the other way round from beatAt
  function placeOf(s, r) { const b = s / r.spb, q = Math.floor(b), f = b - q; return 4 * q + (r.L.feel !== 'swing' ? 4 * f : f < 2 / 3 ? 3 * f : 2 + 6 * (f - 2 / 3)); }

  // again: the same hits once more, which is practice
  async function start(again) {
    const input = !!usb.now();
    if (!input && !SIM && prefs.help !== 'band') { getCtx().resume(); toast('Plug in the Mustang, then tap the plug. Without a bass, set Help to Band to see and hear the chart.'); connect(); return; }
    const me = ++startId; starting = me;
    const n = barsNow(), seed = again && last ? last.seed : newSeed(), t = tune(), [hits, group] = hitsNow(n, seed), tempo = tempoNow();
    const L = R.lay({ bars: t.bars, feel: feelNow(), hits, gap: +prefs.gap, group, length: n }), spb = 60 / tempo, countBars = tempo >= 120 ? 2 : 1;
    if (!L.hits.length) { starting = 0; return; }
    const r = { L, hits, spb, tempo, countBars, seed, seen: !!again && prefs.how !== 'one', key: keyNow(), label: labelNow(), how: prefs.how, tune: t.name, help: prefs.help === 'none' ? '' : prefs.help, deaf: !input && !SIM, times: secs(L, spb), total: n * 4 * spb, notes: [], tones: prefs.tones, reads: new Map(), push: null, beat: -99, tol: +prefs.tol, free: L.bars.map((b, i) => (b.fig === null ? [i * 4 * spb, (i + 1) * 4 * spb] : null)).filter(Boolean) };
    if (view === 'play') { $('title').textContent = t.name; $('play').scrollTop = 0; } else show('play', t.name);
    $('play').classList.remove('done'); $('result').hidden = true; $('top').hidden = false; $('stop').hidden = false; $('after').hidden = true;
    $('where').textContent = 'Getting ready…'; $('tally').textContent = '';
    last = r; drawScore(r);
    try {
      if (SIM) await simWire();
      const B = await RP.band.play({ tempo, feel: L.feel, hits: L.hits, beats: n * 4, countBars, backing: prefs.backing, band: prefs.help === 'band', vol: prefs.vol / 100, bandVol: prefs.bandVol / 100 });
      if (starting !== me) { B.stop(); return; }
      r.B = B;
    } catch (e) { if (starting === me) { starting = 0; toast('The ' + (prefs.help === 'band' ? 'sounds' : 'drums') + ' did not load. Check the connection and try again.'); history.back(); } return; }
    starting = 0;
    if (usb.now()) { r.push = RP.attacks(getCtx().sampleRate); if (r.tones) r.read = P.reader(getCtx().sampleRate); }
    r.delay = delayNow(); run = r;
    if (SIM) simPlay(r);
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then((w) => { if (run === r) r.wake = w; else w.release(); }).catch(() => {});
    r.timer = setInterval(tick, 30);
  }
  let startId = 0;

  function drawScore(r) {
    const box = $('score'), w = Math.floor(box.clientWidth || $('play').clientWidth), per = w < 640 ? 2 : 4; r.w = w;
    r.lines = []; box.replaceChildren();
    for (let i = 0; i < r.L.bars.length; i += per) {
      const to = Math.min(r.L.bars.length, i + per), S = N.system({ bars: r.L.bars, hits: r.L.hits, from: i, to, first: per, w, names: r.tones }), d = el('div', 'line'); d.innerHTML = S.svg; box.append(d);
      r.lines.push({ from: i, to, x: S.x, el: d, marks: d.querySelector('.marks'), drawn: '' });
    }
    r.beat = -99; mark(r, r.graded || null);
  }
  // What was heard, under each line. Before a hit is judged, its count if that is asked for.
  function mark(r, g) {
    r.graded = g;
    r.lines.forEach((l) => {
      const list = [], cls = [], names = [];
      r.L.hits.forEach((h, i) => {
        if (h.bar < l.from || h.bar >= l.to) return;
        const s = g && g.hits[i].state, x = l.x(h.p);
        if (s) { const c = s === 'on' ? 'on' : s === 'missed' ? 'no-hit' : 'off'; cls.push([i, c]); list.push({ x, text: s === 'on' ? '●' : s === 'missed' ? '✕' : ms(g.hits[i].dt), cls: c }); }
        const o = s && r.tones && toneOf(r, g, i); if (o) names.push({ x, text: o.name, cls: o.ok ? 'on' : 'no-hit' });
        if (!s && r.help === 'count') list.push({ x, text: R.count(h.p), cls: 'count' });
      });
      if (g) g.extra.forEach((t) => { const p = Math.max(0, placeOf(t, r)), b = Math.floor(p / 16); if (b >= l.from && b < l.to) list.push({ x: l.x(p), text: '!', cls: 'no-hit' }); });
      const s = N.marks(list.sort((a, b) => a.x - b.x)) + N.names(names); if (s === l.drawn) return;
      l.drawn = s; l.marks.innerHTML = s;
      cls.forEach(([i, c]) => l.el.querySelectorAll('.hit[data-h="' + i + '"]').forEach((e) => e.setAttribute('class', 'hit ' + c)));
    });
  }
  // Was this hit a note of its chord? -> { ok, name }, or null: not read, or no chord there. Just ahead of a change, the chord
  // that is coming and the one still written there are both right.
  function toneOf(r, g, i) {
    const at = g.hits[i].note, midi = at === undefined ? null : r.reads.get(r.notes.find((t) => t - r.B.start === at)), h = r.L.hits[i], pcs = [h.chord, h.under].map(P.tones).filter(Boolean);
    return midi === null || midi === undefined || !pcs.length ? null : { ok: pcs.some((p) => P.inChord(midi, p)), name: P.noteName(midi, h.chord) };
  }
  const gradeNow = (r, until) => G.grade({ hits: r.times, notes: r.notes.map((t) => t - r.B.start), tol: r.tol, delay: r.delay.delay, known: r.delay.known, until, free: r.free });
  const LAG = 0.45; // a note is known of this long after it at the latest

  function tick() {
    const r = run; if (!r) return;
    const at = getCtx().currentTime - r.B.start, heard = at - outDelay(), beat = Math.floor(heard / r.spb);
    if (beat !== r.beat) {
      r.beat = beat;
      document.querySelectorAll('#score .now').forEach((e) => e.classList.remove('now'));
      if (beat < 0) $('where').textContent = r.countBars === 2 && beat < -4 ? (beat % 2 === 0 ? String((beat + 8) / 2 + 1) : $('where').textContent) : beat < -4 * r.countBars ? 'Ready' : String(beat + 5);
      else if (beat < r.L.bars.length * 4) {
        const bar = beat >> 2, l = r.lines.find((x) => bar < x.to);
        l.el.querySelector('.bar[data-b="' + bar + '"]').classList.add('now'); l.el.querySelector('.sl[data-q="' + beat + '"]').classList.add('now');
        $('where').textContent = 'Bar ' + (bar + 1) + ' of ' + r.L.bars.length;
        if (l !== r.line) { r.line = l; $('score').scrollTo({ top: l.el.offsetTop - $('score').offsetTop, behavior: 'smooth' }); }
      }
    }
    if (r.push && at > 0 && (!r.next || at > r.next)) {
      r.next = at + 0.15;
      const g = gradeNow(r, at - r.delay.delay - LAG), y = G.tally(g, r.tol);
      if (y.n) { mark(r, g); $('tally').textContent = y.pct + '%'; }
    }
    if (at > r.total + r.delay.delay + LAG + 0.15 + (r.read ? 0.5 : 0)) finish(true);
  }

  function finish(whole, quiet) {
    if (starting) starting = 0;
    const r = run; if (!r) { if (!quiet) history.back(); return; }
    run = null; clearInterval(r.timer); r.B.stop();
    if (r.wake) r.wake.release().catch(() => {});
    if (r.read) r.read(null, 0, [], true).forEach((x) => r.reads.set(x.t, x.midi));
    document.querySelectorAll('#score .now').forEach((e) => e.classList.remove('now'));
    const until = whole ? r.total : getCtx().currentTime - r.B.start - r.delay.delay - LAG, g = gradeNow(r, until), y = G.tally(g, r.tol);
    if (quiet && (r.deaf || y.n < 4)) return;
    if (!r.deaf && y.n < 4) { history.back(); return; }
    let rec = null;
    if (!r.deaf) {
      const per = {}; G.byHit(g, r.L.hits.map((h) => h.p % 4)).forEach((o, k) => { if (o) per[k] = [o.n, o.on, Math.round(o.dts.reduce((a, b) => a + b, 0)), o.dts.length]; });
      const { mean, spread, ...rest } = y;
      rec = { t: Date.now(), key: r.key, label: r.label, tempo: r.tempo, tune: r.tune, whole, help: r.help, seen: r.seen, known: r.delay.known, ...rest, mean: Math.round(mean), spread: Math.round(spread), per };
      if (r.tones) { const l = g.hits.map((_, i) => toneOf(r, g, i)).filter(Boolean); rec.tones = [l.length, l.filter((o) => o.ok).length, y.n - y.missed]; } // (read, in the chord, played)
      rec.pass = whole && !r.help && !r.seen && y.n >= ENOUGH && y.pct >= G.PASS;
      runs.push(rec); runs = runs.slice(-1000); save('hits-runs', runs);
    }
    if (!quiet) report(r, g, y, rec, whole);
  }

  /* ---------------- after a run ---------------- */

  const PLACES = ['On the beat', 'The e', 'The &', 'The a'];
  function lean(x, known) { return Math.abs(x) < 5 ? 'centred' : Math.abs(Math.round(x)) + ' ms ' + (x > 0 ? 'late' : 'early'); }
  function placeTable(per) {
    const t = el('table'), h = el('tr'); ['Where', '', 'On time', 'On average'].forEach((x) => h.append(el('th', '', x))); t.append(h);
    PLACES.forEach((name, k) => { const p = per[k]; if (!p) return; const tr = el('tr'), bar = el('td', 'wide'), s = el('span', 'share'), i = el('i'); i.style.width = Math.round(100 * p[1] / p[0]) + '%'; s.append(i); bar.append(s); tr.append(el('td', '', name), bar, el('td', '', p[1] + ' of ' + p[0]), el('td', '', p[3] ? lean(p[2] / p[3]) : '–')); t.append(tr); });
    return t;
  }
  function suggest(r, rec) { // the one thing to do next: [text, what it sets]
    const list = TEMPOS[r.L.feel], i = list.indexOf(r.tempo), lv = prefs.how === 'read' ? R.levelOf(prefs.mine) : -1, level = (k) => () => { const { name, about, ...rest } = R.LEVELS[k]; prefs.mine = { ...rest, notes: rest.notes.slice() }; prefs.tempo = TEMPOS[feelNow()].find((v) => v >= 60); };
    if (rec.help && rec.pct >= G.PASS) return ['Now without the help', () => { prefs.help = 'none'; }];
    if (rec.pass) {
      if (lv >= 0 && lv < 6 && r.tempo >= 100) return ['Next: level ' + (lv + 2) + ', from 60', level(lv + 1)];
      return i < list.length - 1 ? ['Next: ' + list[i + 1] + ' bpm', () => { prefs.tempo = list[i + 1]; }] : null;
    }
    if (rec.pct >= 70 || rec.help) return null;
    if (i > 0) return ['Slower: ' + list[i - 1] + ' bpm', () => { prefs.tempo = list[i - 1]; }];
    return lv > 0 ? ['Easier: level ' + lv, level(lv - 1)] : ['With the count written in', () => { prefs.help = 'count'; }];
  }
  function report(r, g, y, rec, whole) {
    const box = $('result'), out = [];
    $('play').classList.add('done'); $('top').hidden = true; $('stop').hidden = true; $('after').hidden = false; box.hidden = false;
    mark(r, r.deaf ? null : g);
    let next = null;
    if (r.deaf) out.push(el('p', 'big', 'Listened'), el('p', 'note', 'No input was connected, so nothing was judged.'));
    else {
      const big = el('p', 'big' + (rec.pass ? ' pass' : ''), y.pct + '%'); big.append(el('small', '', rec.pass ? ' ✓ ' + r.tempo + ' bpm passed' : ' at ' + r.tempo + ' bpm'));
      out.push(big, el('p', 'note', r.label + '. ' + y.on + ' of ' + y.n + ' hits within ' + r.tol + ' ms' + [[y.early, ' early'], [y.late, ' late'], [y.missed, ' missed']].filter(([n]) => n).map(([n, t]) => ', ' + n + t).join('') + '.' + (y.extra ? ' ' + plural(y.extra, 'note') + ' where nothing is written.' : '')));
      const why = !whole ? 'Stopped early, so it passes nothing.' : r.help ? 'Practice: with help it passes nothing.' : r.seen ? 'Practice: you had seen these hits before. New hits can pass.' : y.pct >= G.PASS && y.n < ENOUGH ? 'Too few hits to pass: play more bars.' : '';
      if (why) out.push(el('p', 'note', why));
      const heard = y.n - y.missed;
      if (rec.tones && heard) {
        const [n, ok] = rec.tones, c = el('p', 'tones', n ? Math.floor(100 * ok / n) + '%' : '–'); c.append(el('small', '', ' chord tones')); out.push(c);
        out.push(el('p', 'note', n ? ok + ' of ' + n + ' notes were in the chord.' + (n < heard ? ' ' + plural(heard - n, 'other') + ' could not be read clearly (or had no chord), and ' + (heard - n === 1 ? 'is' : 'are') + ' left out.' : '') : 'No note could be read clearly.'));
      }
      if (heard) out.push(el('p', '', (r.delay.known ? 'On average ' + lean(y.mean) + '. ' : '') + 'Spread ' + Math.round(y.spread) + ' ms.' + (r.delay.known ? '' : ' The delay is not measured, so this is against your own average: see Settings.')));
      else out.push(el('p', '', 'Not one note was heard. Is the bass’s volume up?'));
      if (heard) out.push(placeTable(rec.per));
      if (r.how === 'one') { // the figure, with how each of its hits usually went
        const by = G.byHit(g, r.L.hits.map((h) => h.k)), fig = { feel: r.L.feel, bars: r.hits };
        const d = el('div'); d.innerHTML = '<h2>Each hit, over all the times round</h2>' + figure(fig, $('play').clientWidth, (h, x) => { const o = by[h.k]; return o ? { x, text: o.dt === null ? '✕' : Math.abs(o.dt) <= r.tol && o.on >= o.n / 2 ? '●' : o.missed > o.n / 2 ? '✕' : ms(o.dt), cls: o.on >= 0.9 * o.n ? 'on' : o.missed > o.n / 2 ? 'no-hit' : 'off' } : null; }); out.push(d);
        if (r.hits.length > 1 && whole) { // the bar that went worst
          const bars = G.byHit(g, r.L.hits.map((h) => h.fig)).map((o, b) => (o ? [o.on / o.n, b + 1] : null)).filter(Boolean).sort((a, b) => a[0] - b[0]);
          if (bars.length > 1 && bars[0][0] < 0.8 && bars[0][0] < bars[bars.length - 1][0]) next = ['Work on bar ' + bars[0][1], () => { prefs.part = bars[0][1]; }];
        }
      }
      if (!rec.pass || !next) next = next || suggest(r, rec); else next = suggest(r, rec);
      const key = el('p', 'key'); key.innerHTML = '<b class="good-t">●</b> on time &nbsp; <b class="warn-t">+30</b> ms late &nbsp; <b class="warn-t">−30</b> ms early &nbsp; <b class="bad-t">✕</b> not heard &nbsp; <b class="bad-t">!</b> nothing written here'; out.push(key);
    }
    box.replaceChildren(...out);
    $('next').hidden = !next; if (next) { $('next').textContent = next[0]; $('next').onclick = () => { next[1](); keep(); start(); }; }
    $('fresh').hidden = r.how === 'one'; $('fresh').textContent = r.how === 'mix' ? 'New order' : 'New hits'; $('again').classList.toggle('main', r.how === 'one'); $('again').textContent = r.how === 'one' ? 'Again' : 'Same again';
    $('play').scrollTop = 0;
  }
  function renderProgress() {
    const box = $('progress'), list = runs.filter((r) => r.t >= Date.now() - 30 * 864e5), out = [];
    if (!runs.length) { box.replaceChildren(el('p', 'note', 'Nothing yet. Play some hits and it shows here.')); return; }
    const best = {}; runs.filter((r) => r.pass).forEach((r) => { const b = best[r.key] = best[r.key] || { label: r.label + (r.key.startsWith('read') ? (r.key.includes(':swing') ? ', swung' : ', straight') : ''), at: [], t: 0 }; if (!b.at.includes(r.tempo)) b.at.push(r.tempo); b.t = r.t; });
    out.push(el('h2', '', 'Passed'));
    if (!Object.keys(best).length) out.push(el('p', 'note', G.PASS + '% on hits you have not seen, without help, passes a tempo.'));
    else { const t = el('table'); Object.values(best).sort((a, b) => b.t - a.t).forEach((b) => { const tr = el('tr'); tr.append(el('td', '', b.label), el('td', '', b.at.sort((x, y) => x - y).join(', '))); t.append(tr); }); out.push(t); }
    if (list.length) {
      const per = {}; list.forEach((r) => Object.keys(r.per).forEach((k) => { const p = per[k] = per[k] || [0, 0, 0, 0]; r.per[k].forEach((v, i) => { p[i] += v; }); }));
      out.push(el('h2', '', 'Where in the beat, the last 30 days'), placeTable(per));
      const T = list.filter((r) => r.tones).reduce((a, r) => [a[0] + r.tones[0], a[1] + r.tones[1]], [0, 0]); if (T[0]) out.push(el('h2', '', 'Chord tones, the last 30 days'), el('p', '', Math.floor(100 * T[1] / T[0]) + '%: ' + T[1] + ' of ' + T[0] + ' notes.'));
      out.push(el('h2', '', 'Latest'));
      const t = el('table'); list.slice(-15).reverse().forEach((r) => { const tr = el('tr'); tr.append(el('td', '', r.label), el('td', '', String(r.tempo)), el('td', '', r.pct + '%' + (r.pass ? ' ✓' : '')), el('td', '', shortDate(r.t))); t.append(tr); }); out.push(t);
    }
    box.replaceChildren(...out);
  }

  /* ---------------- the input ---------------- */

  const usb = RP.usb.input({
    ctx: getCtx, any: ANY_INPUT,
    show(label, on) {
      const bad = !on && label !== 'Connect USB';
      $('input-label').textContent = label; $('input').title = label;
      $('input').classList.toggle('on', on); $('input').classList.toggle('bad', bad);
      if (bad) toast(label === 'Allow the mic' ? 'The app needs permission to use the microphone input.' : label + '.');
      if (view === 'settings') renderDelay();
    },
    listen: () => (d, t) => { if (measuring) measuring.push({ t, d }); else if (run && run.push) { const r = run, got = r.push(d, t); r.notes.push(...got); if (r.read) r.read(d, t, got).forEach((x) => r.reads.set(x.t, x.midi)); } },
    unplugged() { if (run && !run.deaf) finish(false); },
  }), connect = () => { if (!SIM) usb.connect(); };

  /* ---------------- wiring ---------------- */

  $('go').onclick = () => start();
  $('fresh').onclick = () => start();
  $('again').onclick = () => start(true);
  $('stop').onclick = () => finish(false);
  $('input').onclick = connect;
  $('progress-btn').onclick = () => { show('progress', 'Progress'); renderProgress(); };
  $('settings-btn').onclick = () => { show('settings', 'Settings'); renderPrefs(); renderDelay(); ['vol', 'bandVol'].forEach((k) => { $('v-' + k).value = prefs[k]; }); };
  ['vol', 'bandVol'].forEach((k) => { $('v-' + k).oninput = () => { prefs[k] = +$('v-' + k).value; keep(); }; });
  $('clear').onclick = () => { if (!runs.length) toast('There is no history yet.'); else if (confirm('Clear all ' + runs.length + ' runs? This cannot be undone.')) { runs = []; save('hits-runs', runs); toast('Cleared.'); } };
  $('build').textContent = 'Version ' + BUILD;
  window.addEventListener('resize', () => { if (view === 'play' && last && $('score').clientWidth !== last.w) { last.line = null; drawScore(last); } else if (view === 'home') drawSample(); });

  // Out of sight: a run ends there (the time cannot wait), and is reported.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (run && !SIM) finish(false); return; }
    if (usb.ended()) { usb.close(); connect(); }
  });
  // A new version on the server is loaded when the app comes back on screen with nothing being played.
  const FILES = ['index.html', 'styles.css', 'app.js', 'listen.js', 'attacks.js', 'pitch.js', 'usb.js', 'samples.js', 'songbook.js', 'chart.js', 'rhythms.js', 'grade.js', 'notation.js', 'band.js'];
  const latest = () => Promise.all(FILES.map((f) => fetch(f, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : Promise.reject())))).then((t) => t.join('')).catch(() => null);
  let loaded = null; latest().then((t) => { loaded = t; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'home' && loaded) latest().then((t) => { if (t && t !== loaded && view === 'home') location.reload(); }); });
  // The browser only lets sound run after a touch.
  document.addEventListener('pointerdown', () => { if (usb.now() || run) getCtx().resume(); });
  if (navigator.mediaDevices && !SIM) {
    navigator.mediaDevices.addEventListener('devicechange', () => { if (usb.now() || $('input-label').textContent !== 'Connect USB') connect(); });
    if (navigator.permissions) navigator.permissions.query({ name: 'microphone' }).then((p) => { if (p.state === 'granted') connect(); }).catch(() => {}); // allowed on an earlier visit
  }
  if ('serviceWorker' in navigator && !SIM) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

  // ?sim: no instrument needed. Plucked strings go through the same input path as the bass, one for each hit.
  // sim.note(hit, i) says which note (MIDI), the root if nothing else;
  // sim.plan(hit, i) says how many ms late it is played (− early), null for not at all; sim.more: [16ths] notes nobody wrote.
  let simDest = null, string = null;
  async function simWire() { const c = getCtx(); await c.resume(); if (!simDest) { simDest = c.createMediaStreamDestination(); await usb.use(simDest.stream, 'sim', 'Simulated'); } }
  function simPlay(r) {
    const c = getCtx();
    if (!string) { string = c.createBuffer(1, 2 * c.sampleRate, c.sampleRate); const d = string.getChannelData(0); for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate; for (let h = 1; h <= 14; h++) d[i] += 0.25 / h * Math.sin(2 * Math.PI * 65.4 * h * t) * Math.exp(-t * (0.8 + 0.7 * h)); d[i] *= Math.min(1, t / 0.002); } }
    const pluck = (t, len, midi) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = string; s.playbackRate.value = Math.pow(2, (midi - 36) / 12); g.gain.setValueAtTime(1, t); g.gain.setTargetAtTime(0, t + len, 0.008); s.connect(g); g.connect(simDest); s.start(t); s.stop(t + len + 0.08); };
    const at = (s) => r.B.start + s + r.delay.delay;
    r.L.hits.forEach((h, i) => { const late = window.sim.plan(h, i); if (late === null) return; const next = r.times[i + 1] === undefined ? 9 : r.times[i + 1] - r.times[i]; pluck(at(r.times[i] + late / 1000), Math.min(1.2, next - 0.06, h.len * r.spb / 4 * 0.8), window.sim.note(h, i)); });
    window.sim.more.forEach((p) => pluck(at(R.beatAt(p, r.L.feel) * r.spb), 0.1, 36));
  }
  if (SIM) window.sim = { plan: () => 0, note: (h) => 29 + ((P.tones(h.chord) || [0])[0] + 7) % 12, more: [], run: () => run, last: () => last, delay: delayNow, prefs };

  if (history.state) history.replaceState(null, '');
  readBook(); show('home', '', true); renderHome(); usb.meter($('level'));
})();
