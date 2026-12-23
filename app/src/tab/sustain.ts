import type { HeardNote } from './types';

/** How close to the end of a ringing note a repeat must start to count as possibly the same note. */
const TOUCHING_SECONDS = 0.03;
/** A repeat quieter than this share of the previous detection is the string fading, not a new pluck. */
const FADING_LOUDNESS = 0.9;
/** Notes starting this close together were plucked at the same moment. */
const SAME_ONSET_SECONDS = 0.05;

/**
 * Merges re-detections of a string that is still ringing into the original note. In fingerstyle playing the
 * detector often reports ringing strings again when another string is plucked. A repeat counts as a
 * re-detection when it is fading, or when a louder note on another string starts at the same moment.
 */
export function mergeRingingRepeats<T extends HeardNote>(notes: T[]): T[] {
  const sorted = [...notes].sort((a, b) => a.startSeconds - b.startSeconds);
  const kept: T[] = [];
  const lastLoudness = new Map<T, number>();

  for (const note of sorted) {
    const ringing = kept.findLast(
      (k) => k.pitchMidi === note.pitchMidi && k.startSeconds + k.durationSeconds >= note.startSeconds - TOUCHING_SECONDS,
    );
    const fading = ringing !== undefined && note.amplitude < lastLoudness.get(ringing)! * FADING_LOUDNESS;
    const ridingOnLouderPluck = sorted.some(
      (other) =>
        other.pitchMidi !== note.pitchMidi &&
        Math.abs(other.startSeconds - note.startSeconds) <= SAME_ONSET_SECONDS &&
        other.amplitude > note.amplitude,
    );
    if (!ringing || !(fading || ridingOnLouderPluck)) {
      const copy = { ...note };
      kept.push(copy);
      lastLoudness.set(copy, note.amplitude);
      continue;
    }
    const end = Math.max(ringing.startSeconds + ringing.durationSeconds, note.startSeconds + note.durationSeconds);
    ringing.durationSeconds = end - ringing.startSeconds;
    lastLoudness.set(ringing, note.amplitude);
  }
  return kept;
}
