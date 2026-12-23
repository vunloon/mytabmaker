/**
 * Runs the app's note and beat detection on a recording outside the browser and saves the result as JSON,
 * so tab accuracy can be measured repeatably. Needs the dev server running (it serves the Basic Pitch model).
 *
 * Usage: npx tsx scripts/transcribe.ts <mono-22050.wav> <mono-44100.wav> <out.json> [--keep-raw]
 */
import { BasicPitch } from '@spotify/basic-pitch';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { framesToNotes } from '../src/audio/basicPitchNotes.ts';

const require = createRequire(import.meta.url);
const { Essentia, EssentiaWASM } = require('essentia.js');

function readMonoPcm16(path: string): Float32Array {
  const bytes = readFileSync(path);
  let offset = 12;
  while (bytes.toString('ascii', offset, offset + 4) !== 'data') offset += 8 + bytes.readUInt32LE(offset + 4);
  const length = bytes.readUInt32LE(offset + 4) / 2;
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) samples[i] = bytes.readInt16LE(offset + 8 + i * 2) / 32768;
  return samples;
}

const [pitchWav, rhythmWav, outPath] = process.argv.slice(2);

const essentia = new Essentia(EssentiaWASM);
const rhythm = essentia.RhythmExtractor2013(essentia.arrayToVector(readMonoPcm16(rhythmWav)));
const beats: number[] = Array.from(essentia.vectorToArray(rhythm.ticks));

const frames: number[][] = [];
const onsets: number[][] = [];
const contours: number[][] = [];
await new BasicPitch('http://localhost:5179/basic-pitch/model.json').evaluateModel(
  readMonoPcm16(pitchWav),
  (f, o, c) => {
    frames.push(...f);
    onsets.push(...o);
    contours.push(...c);
  },
  () => {},
);

const notes = framesToNotes(frames, onsets, contours);
writeFileSync(outPath, JSON.stringify({ bpm: rhythm.bpm, beats, notes }));
if (process.argv.includes('--keep-raw')) {
  const round = (rows: number[][]) => rows.map((r) => r.map((v) => Math.round(v * 1000) / 1000));
  writeFileSync(outPath.replace(/\.json$/, '.raw.json'), JSON.stringify({ frames: round(frames), onsets: round(onsets), contours: round(contours) }));
}
console.log(`bpm ${rhythm.bpm.toFixed(1)}, ${beats.length} beats, ${notes.length} notes -> ${outPath}`);
