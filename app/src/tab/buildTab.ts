import { toAlphaTex } from './alphatex';
import { chordName, chordShape, labelBeats } from './chords';
import { assignFrets, suggestCapo } from './fretboard';
import { removeOvertones } from './harmonics';
import { GUITAR, type Instrument, type InstrumentId } from './instruments';
import { quantise, TICKS_PER_BEAT } from './quantise';
import { mergeRingingRepeats } from './sustain';
import { foldBeats } from './tempo';
import type { HeardNote, TabBeat } from './types';

export type CapoSetting = number | 'auto';

/**
 * Turns detected notes and beat times into tab beats for the instrument at a comfortable tempo, frets counted from the capo.
 * In chord mode every strum is drawn as the standard shape of its beat's chord, named by its shape when the chord changes.
 */
export function buildBeats(
  notes: HeardNote[],
  detectedBeats: number[],
  chordMode: boolean,
  capoSetting: CapoSetting,
  instrument: Instrument = GUITAR,
): { bpm: number; capo: number; instrument: InstrumentId; beats: TabBeat[] } {
  const cleaned = removeOvertones(mergeRingingRepeats(notes));
  const { beats: songBeats, bpm } = foldBeats(detectedBeats, cleaned);
  const events = quantise(cleaned, songBeats);
  const chords = events.map((e) => e.pitches);
  const capo = capoSetting === 'auto' ? suggestCapo(chords, instrument) : Math.min(capoSetting, instrument.maxCapo);
  const shapes = assignFrets(chords, capo, instrument);
  const labels = chordMode ? labelBeats(events) : [];
  let shownChord: string | undefined;

  const beats = events.map((e, i): TabBeat => {
    const timing = { startTick: e.startTick, durationTicks: e.durationTicks };
    const chord = labels[Math.floor(e.startTick / TICKS_PER_BEAT)];
    if (!chord || e.pitches.length < 2) return { ...timing, notes: shapes[i] };
    const asPlayed = { root: (chord.root - capo + 12) % 12, minor: chord.minor };
    const name = chordName(asPlayed);
    const shownName = name === shownChord ? undefined : name;
    shownChord = name;
    return { ...timing, notes: chordShape(asPlayed, instrument), chordName: shownName };
  });
  return { bpm, capo, instrument: instrument.id, beats };
}

/** Turns detected notes and beat times into an alphaTex tab, and reports the capo it is written for. */
export function buildTab(
  notes: HeardNote[],
  detectedBeats: number[],
  title: string,
  chordMode: boolean,
  capoSetting: CapoSetting,
  instrument: Instrument = GUITAR,
): { tex: string; capo: number; bpm: number } {
  const { bpm, capo, beats } = buildBeats(notes, detectedBeats, chordMode, capoSetting, instrument);
  return { tex: toAlphaTex(beats, bpm, title, capo, instrument), capo, bpm };
}
