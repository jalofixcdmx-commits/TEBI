const STORAGE_KEY = 'tebi:volume';
let volume = 1;
const listeners = new Set<() => void>();

export function getVolume() { return volume; }
export function subscribeVolume(listener: () => void) {
 listeners.add(listener);
 return () => { listeners.delete(listener); };
}
export function setVolume(value: number) {
 if (!Number.isFinite(value)) return;
 volume = Math.max(0, Math.min(1, value));
 try { localStorage.setItem(STORAGE_KEY, String(volume)); } catch {}
 listeners.forEach(listener => listener());
}
export function restoreVolume() {
 try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved !== null) setVolume(Number(saved));
 } catch {}
}