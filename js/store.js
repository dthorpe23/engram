// Local persistence: results, levels, prefs, custom settings. Everything stays on the device.
import { EVENTS, ORDER } from './events.js';

const K = { results: 'engram.results.v1', levels: 'engram.levels.v1', prefs: 'engram.prefs.v1', custom: 'engram.custom.v1', ui: 'engram.ui.v1' };

const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const DEFAULT_PREFS = {
  prepTime: 5,
  cards: { style: 'english', direction: 'ltr', groups: '2', spacing: 'regular', suits: '♠♥♦♣', values: 'A-K', hideTimer: false },
  numbers: { groups: '2', hideTimer: false },
  images: { groups: '1', hideTimer: false },
  words: { groups: '1', language: 'English', hideTimer: false },
  names: { language: 'English', hideTimer: false },
  intl: { script: 'Latin', hideTimer: false },
};

export function getPrefs() {
  const p = read(K.prefs, {});
  const out = { ...DEFAULT_PREFS, ...p };
  for (const ev of ORDER) out[ev] = { ...DEFAULT_PREFS[ev], ...(p[ev] || {}) };
  return out;
}
export function setPrefs(p) { write(K.prefs, p); }

export function getCustom(ev) {
  const all = read(K.custom, {});
  const e = EVENTS[ev];
  return { items: e.levels[4].items, memo: 120, recall: 300, auto: '', ...(all[ev] || {}) };
}
export function setCustom(ev, c) { const all = read(K.custom, {}); all[ev] = c; write(K.custom, all); }

export function getLevel(ev) { return read(K.levels, {})[ev] || 1; }
export function setLevel(ev, lv) { const all = read(K.levels, {}); all[ev] = Math.max(1, Math.min(10, lv)); write(K.levels, all); }

export function getResults() { return read(K.results, []); }
export function addResult(r) { const all = getResults(); all.push(r); write(K.results, all); }
export function updateResult(id, patch) {
  const all = getResults(); const i = all.findIndex((r) => r.id === id);
  if (i >= 0) { all[i] = { ...all[i], ...patch }; write(K.results, all); }
}
export function deleteResult(id) { write(K.results, getResults().filter((r) => r.id !== id)); }

export function getUI() { return read(K.ui, { mode: {} }); }
export function setUI(u) { write(K.ui, u); }

export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const utcDayKey = (d = new Date()) => d.toISOString().slice(0, 10);

export function dailyDone(ev) {
  const k = utcDayKey();
  return getResults().find((r) => r.event === ev && r.mode === 'daily' && r.dailyKey === k) || null;
}

export function streak() {
  const days = new Set(getResults().map((r) => todayKey(new Date(r.ts))));
  let n = 0; const d = new Date();
  if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1); // streak survives until tonight
  while (days.has(todayKey(d))) { n += 1; d.setDate(d.getDate() - 1); }
  return n;
}

export function exportJSON() {
  return JSON.stringify({ app: 'engram', version: 1, exportedAt: new Date().toISOString(), results: getResults(), levels: read(K.levels, {}), prefs: read(K.prefs, {}), custom: read(K.custom, {}) }, null, 1);
}
export function exportCSV() {
  const cols = ['date', 'time', 'event', 'mode', 'level', 'items', 'score', 'pct', 'memoTime', 'memoLimit', 'recallTime', 'recallLimit', 'groups', 'variant', 'sleep', 'energy', 'place', 'note'];
  const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = getResults().map((r) => {
    const d = new Date(r.ts);
    return [todayKey(d), d.toTimeString().slice(0, 5), EVENTS[r.event]?.name || r.event, r.mode, r.level ?? '', r.items, r.score, Math.round((100 * r.score) / r.items),
      r.memoTime != null ? Math.round(r.memoTime * 100) / 100 : '', r.memoLimit, r.recallTime, r.recallLimit, r.groups ?? '', r.variant ?? '', r.cond?.sleep ?? '', r.cond?.energy ?? '', r.cond?.place ?? '', r.note ?? ''].map(esc).join(',');
  });
  return [cols.join(','), ...rows].join('\n');
}
export function importJSON(text) {
  const d = JSON.parse(text);
  if (d.app !== 'engram' || !Array.isArray(d.results)) throw new Error('Not an Engram export');
  const have = new Set(getResults().map((r) => r.id));
  const merged = [...getResults(), ...d.results.filter((r) => !have.has(r.id))].sort((a, b) => a.ts - b.ts);
  write(K.results, merged);
  if (d.levels) { const lv = read(K.levels, {}); for (const [k, v] of Object.entries(d.levels)) lv[k] = Math.max(lv[k] || 1, v); write(K.levels, lv); }
  return merged.length;
}
