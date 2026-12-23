/**
 * Scores the app's tab for a recording against a hand-written reference tab.
 *
 * Usage: node scripts/score.ts <analysis.json from transcribe.ts> <reference.json>
 * Reference format: { capo, bars: [[[tickInBar, [[string, fret], ...]], ...], ...] }, string 1 = high E.
 */
import { readFileSync } from 'node:fs';
import { buildBeats } from '../src/tab/buildTab.ts';
import type { HeardNote } from '../src/tab/types.ts';

const OPEN_STRINGS = [64, 59, 55, 50, 45, 40];
const SEARCH_BARS = 10;

type Note = { string: number; fret: number; pitch: number };
type Event = { tick: number; notes: Note[] };

const [analysisPath, referencePath] = process.argv.slice(2);
const analysis: { bpm: number; beats: number[]; notes: HeardNote[] } = JSON.parse(readFileSync(analysisPath, 'utf8'));
const reference: { capo: number; bars: [number, [number, number][]][][] } = JSON.parse(readFileSync(referencePath, 'utf8'));

const sounding = (string: number, fret: number, capo: number) => OPEN_STRINGS[string - 1] + fret + capo;

const ref: Event[] = reference.bars.flatMap((bar, b) =>
  bar.map(([tick, notes]) => ({
    tick: b * 16 + tick,
    notes: notes.map(([string, fret]) => ({ string, fret, pitch: sounding(string, fret, reference.capo) })),
  })),
);

const { bpm, capo: appCapo, beats } = buildBeats(analysis.notes, analysis.beats, false, 'auto');
const played = beats.filter((b) => b.notes.length > 0);
const firstTick = played[0].startTick;
const app: Event[] = played
  .filter((b) => b.startTick < firstTick + SEARCH_BARS * 16)
  .map((b) => ({ tick: b.startTick, notes: b.notes.map((n) => ({ ...n, pitch: sounding(n.string, n.fret, appCapo) })) }));

const overlap = (a: Event, b: Event) => a.notes.filter((n) => b.notes.some((m) => m.pitch === n.pitch)).length;

// Order-preserving alignment that maximises shared pitches; skipping either side is free.
const best = Array.from({ length: ref.length + 1 }, () => new Array(app.length + 1).fill(0));
for (let i = 1; i <= ref.length; i++)
  for (let j = 1; j <= app.length; j++)
    best[i][j] = Math.max(best[i - 1][j], best[i][j - 1], best[i - 1][j - 1] + overlap(ref[i - 1], app[j - 1]));

const pairs: [Event, Event][] = [];
for (let i = ref.length, j = app.length; i > 0 && j > 0; ) {
  const shared = overlap(ref[i - 1], app[j - 1]);
  if (shared > 0 && best[i][j] === best[i - 1][j - 1] + shared) {
    pairs.unshift([ref[i - 1], app[j - 1]]);
    i--;
    j--;
  } else if (best[i][j] === best[i - 1][j]) i--;
  else j--;
}

const refNotes = ref.reduce((s, e) => s + e.notes.length, 0);
const lastMatched = pairs.at(-1)![1];
const appNotesInSpan = app.filter((e) => e.tick <= lastMatched.tick).reduce((s, e) => s + e.notes.length, 0);
const matched = best[ref.length][app.length];
let sameFret = 0;
for (const [r, a] of pairs)
  for (const n of r.notes) {
    const m = a.notes.find((x) => x.pitch === n.pitch);
    if (m && m.string === n.string && m.fret === n.fret) sameFret++;
  }
let rhythmOk = 0;
for (let k = 1; k < pairs.length; k++)
  if (pairs[k][0].tick - pairs[k - 1][0].tick === pairs[k][1].tick - pairs[k - 1][1].tick) rhythmOk++;

const pct = (x: number, of: number) => `${((100 * x) / of).toFixed(0)}% (${x}/${of})`;
console.log(`tempo used: ${bpm.toFixed(1)} BPM, app capo ${appCapo}, reference capo ${reference.capo}`);
console.log(`note recall:      ${pct(matched, refNotes)}`);
console.log(`note precision:   ${pct(matched, appNotesInSpan)}`);
console.log(`same string/fret: ${pct(sameFret, matched)}`);
console.log(`rhythm gaps:      ${pct(rhythmOk, pairs.length - 1)}`);

const show = (e: Event) => e.notes.map((n) => `${n.fret}.${n.string}`).join('+');
console.log('\nfirst 2 bars, reference -> app (matched pairs only):');
for (const [r, a] of pairs.filter(([r]) => r.tick < 32)) console.log(`  t${String(r.tick).padStart(2)} ${show(r).padEnd(10)} -> t${a.tick - firstTick} ${show(a)}`);

if (process.argv.includes('--misses')) {
  console.log('\nreference notes not found:');
  const matchedRef = new Set(pairs.map(([r]) => r));
  for (const r of ref) {
    const pair = pairs.find(([x]) => x === r);
    const missing = r.notes.filter((n) => !pair || !pair[1].notes.some((m) => m.pitch === n.pitch));
    if (missing.length) console.log(`  bar ${Math.floor(r.tick / 16) + 1} t${r.tick % 16}: ${missing.map((n) => `${n.fret}.${n.string} (pitch ${n.pitch})`).join(', ')}${matchedRef.has(r) ? '' : ' [whole event unmatched]'}`);
  }
}

if (process.argv.includes('--extras')) {
  console.log('\napp notes with no reference match (first 2 bars of the reference):');
  const lastRefTick = pairs.filter(([r]) => r.tick < 32).at(-1)![1].tick;
  for (const a of app.filter((e) => e.tick <= lastRefTick)) {
    const pair = pairs.find(([, x]) => x === a);
    const extra = a.notes.filter((n) => !pair || !pair[0].notes.some((m) => m.pitch === n.pitch));
    if (extra.length) console.log(`  t${a.tick - firstTick}: ${extra.map((n) => `pitch ${n.pitch}`).join(', ')}${pair ? '' : ' [whole event extra]'}`);
  }
}

if (process.argv.includes('--classify')) {
  // What is ringing in the reference at each tick: the last note played on each string.
  const ringingAt = (tick: number) => {
    const last = new Map<number, number>();
    for (const r of ref) if (r.tick <= tick) for (const n of r.notes) last.set(n.string, n.pitch);
    return [...last.values()];
  };
  const kinds = { ringingRepeat: 0, overtoneOfRinging: 0, neighbourOfRinging: 0, other: 0 };
  const others: string[] = [];
  const lastRefTick = pairs.at(-1)![1].tick;
  for (const a of app.filter((e) => e.tick <= lastRefTick)) {
    const pair = pairs.find(([, x]) => x === a);
    const refTick = pair ? pair[0].tick : ref.findLast((r) => r.tick <= a.tick - firstTick)?.tick ?? 0;
    const ringing = ringingAt(refTick);
    for (const n of a.notes) {
      if (pair && pair[0].notes.some((m) => m.pitch === n.pitch)) continue;
      if (ringing.includes(n.pitch)) kinds.ringingRepeat++;
      else if (ringing.some((p) => [12, 19, 24, 28, 31].includes(n.pitch - p))) kinds.overtoneOfRinging++;
      else if (ringing.some((p) => Math.abs(n.pitch - p) <= 2)) kinds.neighbourOfRinging++;
      else {
        kinds.other++;
        others.push(`${n.pitch}@t${a.tick - firstTick}`);
      }
    }
  }
  console.log('\nextra notes by kind:', kinds);
  console.log('other:', others.join(' '));
}
