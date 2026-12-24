// Which reality the visitor is in, whether they've found the way through, and what they've discovered.
// Everything stays in this browser: no accounts, no backend. Discoveries only make the world stranger;
// they never lock away any of the professional content.

const MODE_KEY = 'reality';            // 'normal' | 'other' (localStorage: the visitor's preference)
const FOUND_KEY = 'reality-found';     // '1' once the mirror has been found (localStorage)
const FINDS_KEY = 'reality-finds';     // discoveries during this visit (sessionStorage)

const read = (store, key) => { try { return store.getItem(key); } catch { return null; } };
const write = (store, key, value) => { try { store.setItem(key, value); } catch { /* private mode etc. */ } };

/** The mode asked for by the URL (?reality=other / ?reality=normal), if any. */
export function urlMode() {
  const q = new URLSearchParams(location.search).get('reality');
  return q === 'other' || q === 'normal' ? q : null;
}

export function getMode() {
  return document.documentElement.dataset.reality === 'other' ? 'other' : 'normal';
}

export function savedMode() { return read(localStorage, MODE_KEY) === 'other' ? 'other' : 'normal'; }
export function saveMode(mode) { write(localStorage, MODE_KEY, mode); if (mode === 'other') markFound(); }

export function isFound() { return read(localStorage, FOUND_KEY) === '1'; }
export function markFound() { write(localStorage, FOUND_KEY, '1'); }

/** Discoveries made during this visit. The depth level (1-4) grows with them. */
export function discoveries() {
  try { return new Set(JSON.parse(read(sessionStorage, FINDS_KEY) || '[]')); } catch { return new Set(); }
}
const listeners = new Set();
export function onDiscover(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function discover(id) {
  const found = discoveries();
  if (found.has(id)) return depth();
  found.add(id);
  write(sessionStorage, FINDS_KEY, JSON.stringify([...found]));
  const level = depth();
  for (const fn of listeners) fn(id, level, found);
  return level;
}
/** 1: familiar but wrong · 2: the environment is alive · 3: reality breaks · 4: the deepest layer */
export function depth() {
  const n = discoveries().size;
  return n >= 7 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
}
