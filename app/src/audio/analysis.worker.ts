import { addPitchBendsToNoteEvents, BasicPitch, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import { EssentiaWASM } from 'essentia.js/dist/essentia-wasm.es.js';
import Essentia from 'essentia.js/dist/essentia.js-core.es.js';
import type { HeardNote } from '../tab/types';

export type AnalysisRequest = { pitchAudio: Float32Array; rhythmAudio: Float32Array };
export type AnalysisMessage =
  | { type: 'progress'; stage: 'notes' | 'rhythm'; percent: number }
  | { type: 'done'; notes: HeardNote[]; bpm: number; firstBeatSeconds: number }
  | { type: 'error'; message: string };

const ONSET_THRESHOLD = 0.5;
const FRAME_THRESHOLD = 0.3;
const MIN_NOTE_FRAMES = 11;
const GUITAR_MIN_HZ = 75;
const GUITAR_MAX_HZ = 1400;

const post = (message: AnalysisMessage) => self.postMessage(message);

// TensorFlow.js 3.x (bundled with Basic Pitch) reads the global `window` in nextFrame(), which workers lack.
(self as unknown as { window: typeof self }).window = self;

self.onunhandledrejection = (e) => post({ type: 'error', message: String(e.reason?.message ?? e.reason) });

async function detectNotes(audio: Float32Array): Promise<HeardNote[]> {
  const basicPitch = new BasicPitch(`${self.location.origin}/basic-pitch/model.json`);
  const frames: number[][] = [];
  const onsets: number[][] = [];
  const contours: number[][] = [];
  await basicPitch.evaluateModel(
    audio,
    (f, o, c) => {
      frames.push(...f);
      onsets.push(...o);
      contours.push(...c);
    },
    (p) => post({ type: 'progress', stage: 'notes', percent: Math.round(p * 100) }),
  );
  const events = outputToNotesPoly(frames, onsets, ONSET_THRESHOLD, FRAME_THRESHOLD, MIN_NOTE_FRAMES, true, GUITAR_MAX_HZ, GUITAR_MIN_HZ);
  return noteFramesToTime(addPitchBendsToNoteEvents(contours, events)).map((n) => ({
    startSeconds: n.startTimeSeconds,
    durationSeconds: n.durationSeconds,
    pitchMidi: n.pitchMidi,
    amplitude: n.amplitude,
  }));
}

function detectRhythm(audio: Float32Array): { bpm: number; firstBeatSeconds: number } {
  const essentia = new Essentia(EssentiaWASM);
  const signal = essentia.arrayToVector(audio);
  const result = essentia.RhythmExtractor2013(signal);
  const beats: number[] = Array.from(essentia.vectorToArray(result.ticks));
  signal.delete();
  return { bpm: result.bpm, firstBeatSeconds: beats[0] ?? 0 };
}

self.onmessage = async (event: MessageEvent<AnalysisRequest>) => {
  try {
    const notes = await detectNotes(event.data.pitchAudio);
    post({ type: 'progress', stage: 'rhythm', percent: 0 });
    const { bpm, firstBeatSeconds } = detectRhythm(event.data.rhythmAudio);
    post({ type: 'done', notes, bpm, firstBeatSeconds });
  } catch (e) {
    post({ type: 'error', message: e instanceof Error ? e.message : String(e) });
  }
};
