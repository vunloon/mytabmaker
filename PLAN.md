# Plan: Music-to-Guitar-Tab app

## Goal
Upload a song (or record from the mic), get back playable guitar tab, with playback so you can play along. Acoustic guitar first, tab only.

## How it works (pipeline)
1. **Input**: upload MP3/WAV/M4A, or record from the microphone in the browser.
2. **Isolate the guitar** (Phase 2): Demucs `htdemucs_6s` splits a full song so the transcription only hears the guitar.
3. **Transcribe notes**: Spotify's Basic Pitch (handles chords) turns the guitar audio into notes (pitch, start, length).
4. **Tempo and beats**: detect BPM and beat positions so notes snap to bars and a sensible rhythm grid.
5. **Chords**: label chords above the tab (e.g. Am, G, C).
6. **Notes → tab**: assign each note to a string and fret in standard tuning, picking positions that keep the hand still (shortest-path over fret choices, max fret span about 4 frets, prefer open strings for acoustic).
7. **Display and play**: alphaTab renders the tab only (score hidden), with playback, a cursor, a tempo slider and looping of a section.
8. **Export**: Guitar Pro (.gp), MIDI and PDF.

## Architecture: web app (not desktop)
- Static web app hosted on Vercel or Cloudflare Pages; Phase 1 has no backend and audio never leaves the device.
- Why not desktop: nothing to install, works on a phone or tablet on the music stand, one-click updates. A desktop app only helps if Demucs runs locally, and bundling PyTorch makes an installer of about 2 GB.
- Phase 2 separation: pay-per-use GPU job on Replicate or Modal, called from the web app; free while idle.

## Technology stack
- App: TypeScript + React, built with Vite; Web Audio API for decoding and mic; Web Workers for heavy analysis.
- Notes: Basic Pitch (`@spotify/basic-pitch`, TensorFlow.js).
- Tempo and beats: Essentia.js (WebAssembly). Chords: our own TypeScript, matched from the detected notes.
- Fret assignment and quantisation: our own TypeScript.
- Display, playback, export: alphaTab (`@coderline/alphatab`).
- Tests: Vitest (unit, Given/When/Then), Playwright (end-to-end).
- Phase 2: Python + Demucs on Replicate or Modal.

## Build phases
- **Phase 1 (MVP)**: upload a clean solo acoustic recording → tab shown in the browser with playback. Done, plus chord mode brought forward (strums drawn as standard chord shapes with chord names; tempo above 120 BPM halved), because strummed recordings lose strings in note detection.
- **Phase 2**: full songs via Demucs separation; looping a section.
- **Phase 3**: mic recording, alternate tunings (Drop D, capo), electric guitar, exports.

## Testing
- Known acoustic songs/riffs with an existing correct tab as reference; measure how many notes match.
- Unit tests on the fret-assignment logic (Given/When/Then).

## Honest limits
- Good for clean solo acoustic; weaker on dense mixes and fast strumming; expect to tidy up some notes by ear.
- Only use songs you own; the app is for personal practice.
