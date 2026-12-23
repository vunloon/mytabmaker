import type { DetectedNote } from './types';

/** Semitones from a string's note to its 2nd to 6th harmonics, the overtones a guitar sounds most strongly. */
const OVERTONE_INTERVALS = [12, 19, 24, 28, 31];
const SAME_ONSET_SECONDS = 0.05;
const MAX_OVERTONE_LOUDNESS = 0.6;

/** Removes quiet notes that are really overtones of a louder note starting at the same moment. */
export function removeOvertones<T extends DetectedNote & { amplitude: number }>(notes: T[]): T[] {
  return notes.filter(
    (candidate) =>
      !notes.some(
        (base) =>
          OVERTONE_INTERVALS.includes(candidate.pitchMidi - base.pitchMidi) &&
          Math.abs(candidate.startSeconds - base.startSeconds) <= SAME_ONSET_SECONDS &&
          candidate.amplitude < base.amplitude * MAX_OVERTONE_LOUDNESS,
      ),
  );
}
