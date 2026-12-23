# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**My Tab Maker**: a client-only web app that listens to a solo guitar or ukulele recording and writes a playable, editable tab. Product plan and phases: `PLAN.md`. All code lives in `app/` (Vite 8, React 19, TypeScript 7, Vitest 5); run commands from there.

## Commands

```bash
cd app
npm run dev                    # dev server (scripts below expect port 5179: npx vite --port 5179 --strictPort)
npm test                       # all tests (vitest run)
npx vitest run src/tab/edit.test.ts          # one file
npx vitest run -t "uses the open shape for C major"   # one test by name
npx tsc -b                     # type check
npm run build                  # type check + production build
npm run lint                   # oxlint
```

## Pipeline

Audio → notes and beats (in a Web Worker) → tab beats (pure functions) → alphaTex → alphaTab renders, plays and edits.

1. `src/audio/decode.ts`: decodes the file twice, 22 050 Hz mono for pitch and 44 100 Hz mono for rhythm.
2. `src/audio/analysis.worker.ts`: Basic Pitch (TF.js, model served from `public/basic-pitch/`) finds notes; Essentia.js `RhythmExtractor2013` finds beat times. The worker needs the `self.window = self` shim (TF.js reads `window`) and reports unhandled rejections, or failures hang silently.
3. `src/audio/basicPitchNotes.ts`: note thresholds (onset 0.75, frame 0.45), shared by the browser and `scripts/transcribe.ts`. They were tuned against a reference tab; frame above 0.45 breaks block chords.
4. `src/tab/buildTab.ts` `buildBeats()` is the core, in this order:
   - `mergeRingingRepeats` (sustain.ts) and `removeOvertones` (harmonics.ts) clean re-detected ringing strings and overtones;
   - `foldBeats` (tempo.ts) halves double-time beat tracks;
   - `quantise` snaps notes to a sixteenth grid that follows the detected beat times, not a fixed tempo;
   - `suggestCapo` / `assignFrets` (fretboard.ts) choose strings and frets with a Viterbi search over playable shapes;
   - chord mode replaces strums with `chordShape` (chords.ts).
5. `src/tab/alphatex.ts` `toAlphaTex()` writes the tab; gaps become rests.

## Conventions that span files

- **String numbering:** in the app's model (`FrettedNote`, alphaTex) string 1 is the top tab line (high E, or A on ukulele). In alphaTab's model (`note.string`) string 1 is the bottom line. Convert with `stringCount + 1 - n`; see `fromScore.ts` and `editor/layout.ts`.
- **Frets are relative to the capo**; alphaTab's `realValue` includes it.
- **Ticks** are sixteenths (`TICKS_PER_BEAT` 4, `TICKS_PER_BAR` 16, 4/4 only). alphaTab uses 960 MIDI ticks per quarter, so divide by 240.
- **Instruments** (`src/tab/instruments.ts`) carry tuning, max fret and capo, and whether out-of-range low notes fold up by octaves (ukulele) or are dropped (guitar). Anything that assumes six strings is a bug.
- **`SavedTab`** (`savedTabs.ts`) is the editable document: title, bpm, capo, instrument, chordMode and beats. `App.tsx` keeps it in state. Every edit (`tab/edit.ts`) re-renders through `toAlphaTex`, auto-saves to localStorage under `guitar-tab:<file name>:<size>` (don't rename the prefix: it would orphan saved edits), and pushes to an undo history. Capo, chord mode and instrument rebuild from the analysis, so they are locked while edits exist.
- **`.gp` files:** download uses alphaTab's `Gp7Exporter`; opening one goes through `fromScore()`, which also recognises the instrument from the tuning.
- **Editor geometry** (`editor/layout.ts`) fits each staff system's string-line positions from alphaTab's note bounds (`includeNoteBounds: true`). That lets the cursor sit on empty strings and turns clicks into a string and beat.
- alphaTab follow-scroll is switched on only while playing, otherwise a redraw after an edit scrolls to bar 1. `scrollOffsetY` keeps the playing row clear of the sticky edit bar.

## Measuring transcription accuracy

Judge changes to detection or tab building by score, not by eye. `app/private-audio/` (git-ignored; personal recordings) holds a test recording, its saved detections and a hand-typed reference tab.

```bash
npx tsx scripts/transcribe.ts <mono-22050.wav> <mono-44100.wav> <out.json> [--keep-raw]   # needs the dev server on 5179; ~3–4 min
npx tsx scripts/score.ts <analysis.json> <reference.json> [--misses] [--extras] [--classify]
```

- Make the WAVs with `afconvert -f WAVE -d LEI16@22050 -c 1 in.mp3 out.wav` (and `@44100`); there is no ffmpeg.
- `score.ts` reports notes found, real notes written, string/fret match and rhythm against the reference. `--keep-raw` saves the raw model output, so thresholds can be re-tried without re-running the model.
- The browser's model output differs slightly from Node's, so confirm in the browser before trusting a gain.
- Reference format: `{ capo, bars: [[[tickInBar, [[string, fret], ...]], ...], ...] }`.

## Testing

Tests use Given/When/Then comments. `*.integration.test.ts` files run the real pipeline and parse the output with alphaTab in Node (`importer.ScoreLoader.loadAlphaTex`, `Gp7Exporter`). `test-fixtures/riff-am-100bpm.wav` is a synthetic riff for end-to-end checks in the browser.
