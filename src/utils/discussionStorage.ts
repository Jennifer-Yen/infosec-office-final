// Only completed, privacy-filtered turns are retained. Drafts are never stored.
const prefix = 'infosec-discussion:';
export function readDiscussion<T>(key: string, fallback: T, storage?: Storage): T {
  try { return JSON.parse((storage ?? sessionStorage).getItem(prefix + key) ?? 'null') ?? fallback; } catch { return fallback; }
}
export function writeDiscussion(key: string, value: unknown, storage?: Storage) {
  try { (storage ?? sessionStorage).setItem(prefix + key, JSON.stringify(value)); } catch { /* Current view remains usable. */ }
}
export function clearDiscussions(storage?: Storage) {
  try {
  storage ??= sessionStorage;
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key?.startsWith(prefix)) storage.removeItem(key);
  }
  } catch { /* Storage may be unavailable in private browser configurations. */ }
}
