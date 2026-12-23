import { describe, expect, it } from 'vitest';
import { forgetTab, loadTab, saveTab, savedTabKey, type SavedTab } from './savedTabs';

class MemoryStorage {
  items = new Map<string, string>();
  getItem = (key: string) => this.items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.items.set(key, value);
  removeItem = (key: string) => void this.items.delete(key);
}

const tab: SavedTab = {
  title: 'Song',
  bpm: 74,
  capo: 3,
  chordMode: false,
  beats: [{ startTick: 0, durationTicks: 2, notes: [{ string: 2, fret: 0 }] }],
};

describe('saved tabs', () => {
  it('gives back an edited tab for the same recording', () => {
    // Given an edited tab saved for a recording
    const storage = new MemoryStorage();
    const key = savedTabKey({ name: 'song.mp3', size: 1234 });
    saveTab(storage, key, tab);

    // When the same recording is opened again
    const loaded = loadTab(storage, savedTabKey({ name: 'song.mp3', size: 1234 }));

    // Then the edited tab comes back
    expect(loaded).toEqual(tab);
  });

  it('has nothing for a different recording, or after the edits are discarded', () => {
    // Given an edited tab saved for one recording
    const storage = new MemoryStorage();
    const key = savedTabKey({ name: 'song.mp3', size: 1234 });
    saveTab(storage, key, tab);

    // When another file is opened, and then the saved edits are discarded
    const other = loadTab(storage, savedTabKey({ name: 'song.mp3', size: 999 }));
    forgetTab(storage, key);

    // Then neither has a saved tab
    expect(other).toBeNull();
    expect(loadTab(storage, key)).toBeNull();
  });

  it('ignores a damaged saved tab', () => {
    // Given unreadable saved data
    const storage = new MemoryStorage();
    storage.setItem(savedTabKey({ name: 'song.mp3', size: 1 }), '{not json');

    // When it is loaded
    const loaded = loadTab(storage, savedTabKey({ name: 'song.mp3', size: 1 }));

    // Then there is no saved tab instead of an error
    expect(loaded).toBeNull();
  });
});
