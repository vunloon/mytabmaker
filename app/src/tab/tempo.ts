const MAX_COMFORTABLE_BPM = 120;

/** Halves a beat-tracker tempo until it is in the range songs are usually written in. */
export function foldTempo(bpm: number): number {
  let folded = bpm;
  while (folded > MAX_COMFORTABLE_BPM) folded /= 2;
  return folded;
}
