import { toAlphaTex } from './alphatex';
import { chordShape, labelBeats } from './chords';
import { assignFrets } from './fretboard';
import { removeOvertones } from './harmonics';
import { quantise, TICKS_PER_BEAT } from './quantise';
import { foldTempo } from './tempo';
import type { HeardNote, TabBeat } from './types';

/**
 * Turns detected notes and tempo into an alphaTex tab.
 * In chord mode every strum is drawn as the standard shape of its beat's chord, named when the chord changes.
 */
export function buildTab(
  notes: HeardNote[],
  detectedBpm: number,
  firstBeatSeconds: number,
  title: string,
  chordMode: boolean,
): string {
  const bpm = foldTempo(detectedBpm);
  const events = quantise(removeOvertones(notes), bpm, firstBeatSeconds);
  const shapes = assignFrets(events.map((e) => e.pitches));
  const labels = chordMode ? labelBeats(events) : [];
  let shownChord: string | undefined;

  const beats = events.map((e, i): TabBeat => {
    const timing = { startTick: e.startTick, durationTicks: e.durationTicks };
    const chord = labels[Math.floor(e.startTick / TICKS_PER_BEAT)];
    if (!chord || e.pitches.length < 2) return { ...timing, notes: shapes[i] };
    const chordName = chord.name === shownChord ? undefined : chord.name;
    shownChord = chord.name;
    return { ...timing, notes: chordShape(chord), chordName };
  });
  return toAlphaTex(beats, bpm, title);
}
