import type { DetectedNote } from './types';

/** Semitones from a string's note to its 2nd to 6th harmonics, the overtones a guitar sounds most strongly. */
const OVERTONE_INTERVALS = [12, 19, 24, 28, 31];
const SAME_ONSET_SECONDS = 0.05;
const MAX_OVERTONE_LOUDNESS = 0.6;

const isSounding = (base: DetectedNote, at: number) =>
  base.startSeconds <= at + SAME_ONSET_SECONDS && base.startSeconds + base.durationSeconds >= at;

/** Removes quiet notes that are really overtones of a louder note sounding at the same moment. */
export function removeOvertones<T extends DetectedNote & { amplitude: number }>(notes: T[]): T[] {
  return notes.filter(
    (candidate) =>
      !notes.some(
        (base) =>
          OVERTONE_INTERVALS.includes(candidate.pitchMidi - base.pitchMidi) &&
          isSounding(base, candidate.startSeconds) &&
          candidate.amplitude < base.amplitude * MAX_OVERTONE_LOUDNESS,
      ),
  );
}
