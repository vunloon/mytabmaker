import type { InstrumentId } from './instruments';
import type { TabBeat } from './types';

export interface SavedTab {
  title: string;
  bpm: number;
  capo: number;
  chordMode: boolean;
  /** Missing in tabs saved before ukulele support, which were all guitar. */
  instrument?: InstrumentId;
  beats: TabBeat[];
}

type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Identifies a recording by its file name and size, so its edits come back when the same file is opened. */
export const savedTabKey = (file: { name: string; size: number }) => `guitar-tab:${file.name}:${file.size}`;

export function saveTab(storage: TabStorage, key: string, tab: SavedTab) {
  storage.setItem(key, JSON.stringify(tab));
}

/** Returns the saved tab for a key, or null if there is none or it cannot be read. */
export function loadTab(storage: TabStorage, key: string): SavedTab | null {
  try {
    const value = storage.getItem(key);
    return value ? (JSON.parse(value) as SavedTab) : null;
  } catch {
    return null;
  }
}

export function forgetTab(storage: TabStorage, key: string) {
  storage.removeItem(key);
}
