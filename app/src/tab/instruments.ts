export type InstrumentId = 'guitar' | 'ukulele' | 'ukulele-low-g';

export interface Instrument {
  id: InstrumentId;
  name: string;
  /** Label beside the tab, which has little room. */
  trackName: string;
  /** Open-string pitches, string 1 (the top line of the tab) first. */
  tuning: number[];
  maxFret: number;
  maxCapo: number;
  /** Move notes below the lowest string up by octaves instead of dropping them, to play another instrument's part. */
  foldLowNotes: boolean;
  /** General MIDI sound for playback. */
  midiProgram: number;
}

const NYLON_GUITAR = 24;
const STEEL_GUITAR = 25;

export const GUITAR: Instrument = {
  id: 'guitar',
  name: 'Guitar',
  trackName: 'Guitar',
  tuning: [64, 59, 55, 50, 45, 40],
  maxFret: 19,
  maxCapo: 7,
  foldLowNotes: false,
  midiProgram: STEEL_GUITAR,
};

export const UKULELE: Instrument = {
  id: 'ukulele',
  name: 'Ukulele (GCEA)',
  trackName: 'Ukulele',
  tuning: [69, 64, 60, 67],
  maxFret: 15,
  maxCapo: 5,
  foldLowNotes: true,
  midiProgram: NYLON_GUITAR,
};

export const UKULELE_LOW_G: Instrument = { ...UKULELE, id: 'ukulele-low-g', name: 'Ukulele (low G)', tuning: [69, 64, 60, 55] };

export const INSTRUMENTS = [GUITAR, UKULELE, UKULELE_LOW_G];

export const instrumentById = (id: InstrumentId | undefined) => INSTRUMENTS.find((i) => i.id === id) ?? GUITAR;

/** Recognises the instrument from a staff's open-string pitches, string 1 first; anything else is treated as guitar. */
export const instrumentByTuning = (tuning: number[]) =>
  INSTRUMENTS.find((i) => i.tuning.length === tuning.length && i.tuning.every((p, k) => p === tuning[k])) ?? GUITAR;
