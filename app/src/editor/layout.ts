import type { AlphaTabApi, model } from '@coderline/alphatab';
import type { Slot } from '../tab/edit';

const MIDI_TICKS_PER_SIXTEENTH = 240;

type Lookup = NonNullable<AlphaTabApi['boundsLookup']>;
type System = Lookup['staffSystems'][number];
export type Rect = { x: number; y: number; w: number; h: number };

const stringCount = (score: model.Score) => score.tracks[0].staves[0].tuning.length;

/** Every drawn beat and rest of the first track, in order. */
export const drawnBeats = (score: model.Score) => score.tracks[0].staves[0].bars.flatMap((bar) => bar.voices[0].beats);

const tickOf = (beat: model.Beat) => Math.round(beat.absoluteDisplayStart / MIDI_TICKS_PER_SIXTEENTH);

const slotOf = (beat: model.Beat, string: number): Slot => ({
  tick: tickOf(beat),
  durationTicks: Math.round(beat.playbackDuration / MIDI_TICKS_PER_SIXTEENTH),
  string,
});

/** The drawn beat or rest at a tick, or the one the tick falls inside. */
const beatAt = (score: model.Score, tick: number) => drawnBeats(score).findLast((b) => tickOf(b) <= tick) ?? null;

/** Where a staff system's string lines sit, fitted from the fret numbers drawn on it (string 1 = high E). */
function stringLines(lookup: Lookup, system: System, strings: number) {
  const points = (s: System) =>
    s.bars.flatMap((master) =>
      master.bars.flatMap((bar) =>
        bar.beats.flatMap((beat) =>
          (beat.notes ?? []).map((n) => ({
            string: strings + 1 - n.note.string,
            y: n.noteHeadBounds.y + n.noteHeadBounds.h / 2 - s.realBounds.y,
          })),
        ),
      ),
    );
  const spread = (ps: { string: number }[]) => new Set(ps.map((p) => p.string)).size;
  let fitted = points(system);
  if (spread(fitted) < 2) fitted = lookup.staffSystems.flatMap(points);
  const n = fitted.length;
  const meanS = fitted.reduce((sum, p) => sum + p.string, 0) / n;
  const meanY = fitted.reduce((sum, p) => sum + p.y, 0) / n;
  const spacing =
    fitted.reduce((sum, p) => sum + (p.string - meanS) * (p.y - meanY), 0) /
    fitted.reduce((sum, p) => sum + (p.string - meanS) ** 2, 0);
  const top = system.realBounds.y + meanY - spacing * meanS;
  return { spacing, yOf: (string: number) => top + spacing * string, stringAt: (y: number) => (y - top) / spacing };
}

function placeOf(api: AlphaTabApi, beat: model.Beat) {
  const lookup = api.boundsLookup;
  const bounds = lookup?.findBeat(beat);
  const system = bounds?.barBounds.masterBarBounds.staffSystemBounds;
  if (!lookup || !bounds || !system || !api.score) return null;
  return { bounds, lines: stringLines(lookup, system, stringCount(api.score)) };
}

/** The slot under a point on the rendered tab, or null if the point is not on a string. */
export function slotAtPoint(api: AlphaTabApi, x: number, y: number): Slot | null {
  const beat = api.boundsLookup?.getBeatAtPos(x, y);
  const place = beat && placeOf(api, beat);
  if (!beat || !place) return null;
  const string = Math.round(place.lines.stringAt(y));
  return string >= 1 && string <= stringCount(api.score!) ? slotOf(beat, string) : null;
}

/** The box to draw around a slot on the rendered tab. */
export function slotRect(api: AlphaTabApi, slot: Slot): Rect | null {
  const beat = api.score && beatAt(api.score, slot.tick);
  const place = beat && placeOf(api, beat);
  if (!place) return null;
  const size = Math.abs(place.lines.spacing);
  const x = place.bounds.notes?.length ? place.bounds.onNotesX : place.bounds.visualBounds.x + place.bounds.visualBounds.w / 2;
  return { x: x - size * 0.8, y: place.lines.yOf(slot.string) - size / 2, w: size * 1.6, h: size };
}

/** The slot one beat to the left or right, or one string up or down, staying inside the tab. */
export function moveSlot(score: model.Score, slot: Slot, key: 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'): Slot {
  if (key === 'ArrowUp') return { ...slot, string: Math.max(1, slot.string - 1) };
  if (key === 'ArrowDown') return { ...slot, string: Math.min(stringCount(score), slot.string + 1) };
  const beats = drawnBeats(score);
  const current = beatAt(score, slot.tick);
  const index = current ? beats.indexOf(current) : 0;
  const next = beats[Math.min(beats.length - 1, Math.max(0, index + (key === 'ArrowRight' ? 1 : -1)))];
  return slotOf(next, slot.string);
}

/** Lines a slot up with the drawn beat it falls in, after the tab has been redrawn. */
export function snapSlot(score: model.Score, slot: Slot): Slot | null {
  const beat = beatAt(score, slot.tick);
  return beat ? slotOf(beat, slot.string) : null;
}
