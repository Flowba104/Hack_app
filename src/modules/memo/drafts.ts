const KEY = 'memo-drafts';

function load(): [string, string][] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

const map = new Map<string, string>(load());

function persist() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...map]));
  } catch {
    // Storage is full or blocked: the draft still lives in memory.
  }
}

/** Unsaved text. IndexedDB writes can be cut off by a reload; sessionStorage writes are not. */
export const drafts = {
  get: (key: string) => map.get(key),
  set(key: string, value: string) {
    map.set(key, value);
    persist();
  },
  delete(key: string) {
    if (map.delete(key)) persist();
  },
};
