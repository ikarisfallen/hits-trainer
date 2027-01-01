# Hits

Read the hits over a chord chart and play them in time, on a fretless bass or cello in fifths through a USB input. Part of
the player's practice suite (Practice Tracker, i-trainer, Slowdowner). Only the timing counts; a second score for chord
tones is optional and never changes the first.

Static page, no build: `python -m http.server 4188`, or the `hits-trainer` entry in `.claude/launch.json`.
`?sim` plays a pretend instrument through the real input path (`sim.plan`, `sim.note`, `sim.more`, see the end of app.js);
`?any` takes any input, not only USB.

## Files
- `rhythms.js` the list of rhythms, the levels, the motif patterns (A A B...), and laying hits over a tune
- `notation.js` draws it. `band.js` count-in, drums, click, piano, and the chirps that measure the delay
- `attacks.js` when a string was struck. `pitch.js` which note it was, and the notes of a chord
- `grade.js` on time, early, late, missed, extra, as Slowdowner grades
- `app.js` the screens
- SHARED, never edit here (change them in cellobass-tools-utils): `listen.js` `usb.js` `samples.js` `songbook.js` `chart.js`
  `drums/` `piano/` `tools/listen-test.js`. `node sync.js` there copies them here and runs `tools/check.js`. After a new
  `listen.js`, run `tools/attack-check.js` too: `attacks.js` and `pitch.js` are built on it, and the sync does not check them.

## Rules
- The default is hits that change all the time: one rhythm repeated gets memorised, not read.
- 90% in one run passes a tempo. Help, or hits seen before ("Same again"), is practice and passes nothing.
- Raise `BUILD` in app.js on each change, and `CACHE` in sw.js when its file list changes. A new file goes in both `FILES` (app.js) and sw.js.
- Check layouts at 412x860. Page text: plain sentences, British spelling, ♭ ♯ △ ø.
- Stored: `hits-prefs`, `hits-runs`, `hits-own`, `hits-delays`, `hits-songbook`. Read only: `tracker-songbook` (Practice
  Tracker's charts), `gradeDelays` (Slowdowner's delay). The Drive songbook is never written to.

## Checks
- `node tools/check.js` rhythms, notation, levels, patterns, grading, chord tones
- `node tools/attack-check.js <take.wav> [bpm ...]` attacks and notes on real plucks (takes are in cellobass-tools-utils/listener/takes,
  not in git). Run one process a tempo and take, side by side. 1 Jan 2027, at 80, 100 and 120 bpm together: short hits
  8 of 396 missed (all at 120), replucked 7 of 198, over a ringing string 20 of 198 and 17 extra; notes 746 right, 9 wrong.
