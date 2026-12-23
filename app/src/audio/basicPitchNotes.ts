import { addPitchBendsToNoteEvents, noteFramesToTime, outputToNotesPoly } from '@spotify/basic-pitch';
import type { HeardNote } from '../tab/types';

const ONSET_THRESHOLD = 0.75;
const FRAME_THRESHOLD = 0.45;
const MIN_NOTE_FRAMES = 11;
const GUITAR_MIN_HZ = 75;
const GUITAR_MAX_HZ = 1400;

/** Turns Basic Pitch model output into notes within the guitar's range. */
export function framesToNotes(frames: number[][], onsets: number[][], contours: number[][]): HeardNote[] {
  const events = outputToNotesPoly(frames, onsets, ONSET_THRESHOLD, FRAME_THRESHOLD, MIN_NOTE_FRAMES, true, GUITAR_MAX_HZ, GUITAR_MIN_HZ);
  return noteFramesToTime(addPitchBendsToNoteEvents(contours, events)).map((n) => ({
    startSeconds: n.startTimeSeconds,
    durationSeconds: n.durationSeconds,
    pitchMidi: n.pitchMidi,
    amplitude: n.amplitude,
  }));
}
