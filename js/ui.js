// Small UI helpers.
import { ICONS } from './events.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const icon = (name, cls = '') => `<span class="ico ${cls}">${ICONS[name] || ''}</span>`;

export function fmtSec(s) {
  s = Math.max(0, Math.round(s));
  const m = Math.floor(s / 60), r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
export function fmtDur(s) {
  if (s == null) return '–';
  if (s < 60) return `${(Math.round(s * 10) / 10).toFixed(s < 10 ? 1 : 0)}s`;
  return fmtSec(s);
}
export function fmtTime(ts) {
  const d = new Date(ts); let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'p' : 'a'; h = h % 12 || 12; return `${h}:${m}${ap}`;
}
export function fmtDay(ts) {
  const d = new Date(ts); const today = new Date(); const y = new Date(); y.setDate(today.getDate() - 1);
  const same = (a, b) => a.toDateString() === b.toDateString();
  if (same(d, today)) return 'Today';
  if (same(d, y)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

let toastTimer;
export function toast(msg, ms = 2200) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

export function buzz(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* iOS has no vibrate */ } }

export function stepper(name, value, min, max, fmt = (v) => v, step = 1) {
  return `<div class="stepper" data-name="${name}" data-min="${min}" data-max="${max}" data-step="${step}">
    <button class="st-btn" data-d="-1" aria-label="decrease">${ICONS.minus}</button>
    <div class="st-val"><span class="st-num">${fmt(value)}</span></div>
    <button class="st-btn" data-d="1" aria-label="increase">${ICONS.plus}</button>
  </div>`;
}

let wakeLock = null;
export async function keepAwake(on) {
  try {
    if (on && 'wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen');
    else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { /* not supported */ }
}

export function download(name, text, type) {
  const blob = new Blob([text], { type });
  const file = new File([blob], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name }).catch(() => {});
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
