import { del, get, set } from "idb-keyval";

const LS_RECENT = "cue_recent_searches";
const LS_HISTORY = "cue_history";
const LS_LIBRARY = "cue_library_meta";

export interface HistoryEntry {
  id: string;
  query: string;
  createdAt: number;
  synthesizedPrompt?: string;
  audioKey?: string;
  mimeType?: string;
}

export interface LibraryMeta {
  id: string;
  title: string;
  query: string;
  createdAt: number;
  audioKey: string;
  mimeType: string;
  mood?: string;
  useCase?: string;
  durationSec?: number;
}

export function readRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(LS_RECENT);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter((x): x is string => typeof x === "string").slice(0, 4);
  } catch {
    return [];
  }
}

export function notifyRecentUpdated() {
  window.dispatchEvent(new Event("cue-recent-updated"));
}

export function pushRecentSearch(query: string) {
  const q = query.trim();
  if (!q) return;
  const prev = readRecentSearches().filter((s) => s !== q);
  const next = [q, ...prev].slice(0, 4);
  localStorage.setItem(LS_RECENT, JSON.stringify(next));
  notifyRecentUpdated();
}

export function readHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(LS_HISTORY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as HistoryEntry[];
    if (!Array.isArray(arr)) return [];
    return arr;
  } catch {
    return [];
  }
}

export function appendHistory(entry: HistoryEntry) {
  const list = readHistory().filter((h) => h.id !== entry.id);
  list.unshift(entry);
  localStorage.setItem(LS_HISTORY, JSON.stringify(list.slice(0, 200)));
  window.dispatchEvent(new Event("cue-history-updated"));
}

export function updateHistoryAudio(
  id: string,
  audioKey: string,
  mimeType: string,
) {
  const list = readHistory();
  const idx = list.findIndex((h) => h.id === id);
  if (idx === -1) return;
  list[idx] = { ...list[idx], audioKey, mimeType };
  localStorage.setItem(LS_HISTORY, JSON.stringify(list));
}

export function readLibrary(): LibraryMeta[] {
  try {
    const raw = localStorage.getItem(LS_LIBRARY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as LibraryMeta[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function writeLibrary(items: LibraryMeta[]) {
  localStorage.setItem(LS_LIBRARY, JSON.stringify(items));
}

export function addLibraryItem(item: LibraryMeta) {
  const items = readLibrary().filter((i) => i.id !== item.id);
  items.unshift(item);
  writeLibrary(items);
  window.dispatchEvent(new Event("cue-library-updated"));
}

export function removeLibraryItem(id: string) {
  writeLibrary(readLibrary().filter((i) => i.id !== id));
}

export async function saveAudioToIdb(
  key: string,
  base64: string,
  mime: string,
) {
  await set(key, { base64, mime });
}

export async function loadAudioFromIdb(
  key: string,
): Promise<{ base64: string; mime: string } | undefined> {
  const v = await get<{ base64: string; mime: string }>(key);
  return v ?? undefined;
}

export async function deleteAudioFromIdb(key: string) {
  await del(key);
}

export function audioKeyFor(kind: "history" | "library", id: string) {
  return `${kind}-audio:${id}`;
}
