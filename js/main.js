import { EVENTS, ORDER, STANDARD, ICONS, levelInfo } from './events.js';
import * as S from './store.js';
import { makeTrial, seedFrom, loadNameIndex, loadIntlIndex, loadManifest, imageURL } from './data.js';
import { startTrial, reviewHTML, activeTrial, abortTrial } from './trial.js';
import { $, $$, esc, icon, fmtDur, fmtTime, fmtDay, fmtSec, toast, stepper, download, buzz } from './ui.js';

const app = $('#app');
let lastResult = null;

// ---------------------------------------------------------------- router
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [page, arg] = h.split('/');
  if (activeTrial() && page !== 'trial') { if (!confirm('Leave this trial? It will not be saved.')) { history.replaceState(null, '', '#/trial'); return; } abortTrial(); }
  document.body.classList.remove('in-trial');
  app.style.removeProperty('--ev'); app.style.removeProperty('--ev-glow'); app.style.removeProperty('--c');
  window.scrollTo(0, 0);
  if (page === 'event' && EVENTS[arg]) return eventScreen(arg);
  if (page === 'result') return resultScreen();
  if (page === 'stats') return statsScreen(arg);
  if (page === 'settings') return settingsScreen();
  if (page === 'about') return aboutScreen();
  if (page === 'trial') { if (!activeTrial()) location.hash = '#/'; return; }
  return homeScreen();
}
window.addEventListener('hashchange', route);

function shell(inner, tab) {
  app.innerHTML = `<div class="page">${inner}</div>
  <nav class="tabbar">
    <a href="#/" class="${tab === 'home' ? 'on' : ''}">${ICONS.home}<span>Train</span></a>
    <a href="#/stats" class="${tab === 'stats' ? 'on' : ''}">${ICONS.stats}<span>Progress</span></a>
    <a href="#/settings" class="${tab === 'settings' ? 'on' : ''}">${ICONS.gear}<span>Settings</span></a>
  </nav>`;
}

// ---------------------------------------------------------------- home
function bestFor(ev, results) {
  const rs = results.filter((r) => r.event === ev);
  if (!rs.length) return null;
  return rs.reduce((b, r) => (r.score > b.score || (r.score === b.score && r.memoTime < b.memoTime) ? r : b));
}

function homeScreen() {
  const results = S.getResults();
  const today = S.todayKey();
  const todays = results.filter((r) => S.todayKey(new Date(r.ts)) === today);
  const streak = S.streak();
  const dailyDots = ORDER.map((ev) => `<i class="dd ${S.dailyDone(ev) ? 'on' : ''}" style="--c:${EVENTS[ev].color}" title="${EVENTS[ev].name}"></i>`).join('');
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const tiles = ORDER.map((ev) => {
    const e = EVENTS[ev]; const lv = S.getLevel(ev); const li = levelInfo(ev, lv); const best = bestFor(ev, results);
    const last = results.filter((r) => r.event === ev).slice(-1)[0];
    return `<a class="tile" href="#/event/${ev}" style="--c:${e.color};--g:${e.glow}">
      <div class="tile-ico">${ICONS[ev]}</div>
      <div class="tile-name">${esc(e.short || e.name)}</div>
      <div class="tile-meta"><span class="lv">Lv ${lv}</span><span>${li.items} ${e.unit}</span></div>
      <div class="tile-foot">${best ? `${icon('trophy')}${best.score}/${best.items}` : '<span class="muted">New</span>'}${last ? `<span class="muted"> · ${fmtDay(last.ts)}</span>` : ''}</div>
      <div class="tile-lvbar"><i style="width:${lv * 10}%"></i></div>
    </a>`;
  }).join('');
  shell(`
    <header class="home-head">
      <div><div class="eyebrow">${greet}</div><h1 class="brand">Engram</h1></div>
      <div class="streak ${streak ? 'hot' : ''}">${ICONS.flame}<b>${streak}</b><span>day${streak === 1 ? '' : 's'}</span></div>
    </header>
    <section class="hero">
      <div class="hero-stat"><b>${todays.length}</b><span>sessions today</span></div>
      <div class="hero-stat"><b>${Math.round(todays.reduce((s, r) => s + (r.memoTime || 0) + (r.recallTime || 0), 0) / 60)}</b><span>minutes</span></div>
      <a class="hero-daily" href="#/stats"><span class="hd-label">${ICONS.calendar} Daily challenge</span><span class="hd-dots">${dailyDots}</span></a>
    </section>
    <h2 class="sec">Train</h2>
    <section class="tiles">${tiles}</section>
  `, 'home');
}

// ---------------------------------------------------------------- event setup
function eventScreen(ev) {
  const e = EVENTS[ev];
  const ui = S.getUI();
  const mode = ui.mode[ev] || 'standard';
  const prefs = S.getPrefs();
  const lv = S.getLevel(ev); const li = levelInfo(ev, lv);
  const cust = S.getCustom(ev);
  const daily = S.dailyDone(ev);
  const recent = S.getResults().filter((r) => r.event === ev).slice(-4).reverse();

  const ladder = e.levels.map((l, i) => `<i class="${i + 1 < lv ? 'past' : i + 1 === lv ? 'on' : ''}"></i>`).join('');
  const standard = `<div class="panel">
      <div class="lv-row">
        <button class="round-btn" data-lv="-1" ${lv <= 1 ? 'disabled' : ''}>${ICONS.minus}</button>
        <div class="lv-big"><span>Level</span><b>${lv}</b></div>
        <button class="round-btn" data-lv="1" ${lv >= 10 ? 'disabled' : ''}>${ICONS.plus}</button>
      </div>
      <div class="ladder">${ladder}</div>
      <div class="facts"><div><b>${li.items}</b><span>${e.unit}</span></div><div><b>1:00</b><span>memorize</span></div><div><b>4:00</b><span>recall</span></div></div>
      <p class="muted small">${li.need != null ? `Score ${li.need}/${li.items} to reach level ${lv + 1}.` : 'Top level. Chase a faster time.'} ${e.rule}</p>
    </div>`;
  const custom = `<div class="panel">
      <label class="fld"><span>${e.unit[0].toUpperCase() + e.unit.slice(1)} to memorize</span>${stepper('items', cust.items, e.range[0], e.range[1])}</label>
      <label class="fld"><span>Max memorization time</span>${stepper('memo', cust.memo, 5, 1800, fmtSec, 5)}</label>
      <label class="fld"><span>Max recall time</span>${stepper('recall', cust.recall, 10, 1800, fmtSec, 10)}</label>
      <label class="fld"><span>Auto-advance total <em class="muted">(0 = off)</em></span>${stepper('auto', +cust.auto || 0, 0, 1800, (v) => (v ? fmtSec(v) : 'Off'), 5)}</label>
      <div class="presets">${[[30, 'Sprint 30s'], [60, '1 min'], [120, '2 min'], [300, '5 min']].map(([v, l]) => `<button class="chip" data-memo="${v}">${l}</button>`).join('')}</div>
    </div>`;
  const dailyP = `<div class="panel">
      <div class="facts"><div><b>${e.dailyItems}</b><span>${e.unit}</span></div><div><b>1:00</b><span>memorize</span></div><div><b>4:00</b><span>recall</span></div></div>
      <p class="muted small">Same ${e.unit} all day (UTC). One attempt per day.</p>
      ${daily ? `<div class="done-badge">${ICONS.check} Done today: <b>${daily.score}/${daily.items}</b> in ${fmtDur(daily.memoTime)}</div>` : ''}
    </div>`;

  shell(`
    <header class="ev-head" style="--c:${e.color};--g:${e.glow}">
      <a class="back" href="#/" aria-label="Back">${ICONS.back}</a>
      <div class="ev-ico">${ICONS[ev]}</div>
      <div><h1>${esc(e.name)}</h1><p class="muted">${esc(e.blurb)}</p></div>
    </header>
    <div class="seg" role="tablist">
      ${['standard', 'custom', 'daily'].map((m) => `<button class="${m === mode ? 'on' : ''}" data-mode="${m}">${{ standard: 'Levels', custom: 'Custom', daily: 'Daily' }[m]}</button>`).join('')}
    </div>
    ${mode === 'standard' ? standard : mode === 'custom' ? custom : dailyP}
    <details class="acc" ${ui.prefsOpen ? 'open' : ''} id="prefs-acc"><summary>${icon('gear')} Preferences</summary><div class="acc-body" id="prefs-body">${prefsForm(ev, prefs)}</div></details>
    <details class="acc"><summary>${icon('info')} How it works</summary><div class="acc-body small">${howTo(ev)}</div></details>
    ${recent.length ? `<h2 class="sec">Recent</h2><div class="list">${recent.map(resultRow).join('')}</div>` : ''}
    <div class="cta-space"></div>
    <div class="cta-bar"><button class="cta" id="start" style="--c:${e.color};--g:${e.glow}" ${mode === 'daily' && daily ? 'disabled' : ''}>${ICONS.play}<span>${mode === 'daily' && daily ? 'Done for today' : 'Start'}</span></button></div>
  `, 'home');
  app.style.setProperty('--c', e.color);

  $$('.seg button').forEach((b) => b.onclick = () => { ui.mode[ev] = b.dataset.mode; S.setUI(ui); eventScreen(ev); });
  $$('[data-lv]').forEach((b) => b.onclick = () => { S.setLevel(ev, lv + +b.dataset.lv); eventScreen(ev); });
  bindSteppers((name, v) => { const c = S.getCustom(ev); c[name] = name === 'auto' ? (v ? String(v) : '') : v; if (name === 'auto' && v && v > c.memo) { c.auto = String(c.memo); } S.setCustom(ev, c); });
  $$('[data-memo]').forEach((b) => b.onclick = () => { const c = S.getCustom(ev); c.memo = +b.dataset.memo; S.setCustom(ev, c); eventScreen(ev); });
  $('#prefs-acc').ontoggle = (x) => { const u = S.getUI(); u.prefsOpen = x.target.open; S.setUI(u); };
  bindPrefs(ev);
  $('#start').onclick = () => launch(ev, mode);
}

function bindSteppers(onChange) {
  $$('.stepper').forEach((st) => {
    const name = st.dataset.name, min = +st.dataset.min, max = +st.dataset.max, step = +st.dataset.step;
    const numEl = $('.st-num', st);
    const fmt = { memo: fmtSec, recall: fmtSec, auto: (v) => (v ? fmtSec(v) : 'Off') }[name] || ((v) => v);
    let val = null;
    const getVal = () => (val ?? parseFloat(st.dataset.val ?? NaN));
    const apply = (d) => {
      const cur = val ?? (name === 'items' ? +numEl.textContent : parseClock(numEl.textContent));
      let s = step; if ((name === 'memo' || name === 'recall' || name === 'auto') && cur + d * step > 300) s = 30;
      val = Math.max(min, Math.min(max, cur + d * s));
      if (name === 'auto' && val > 0 && val < 5) val = d > 0 ? 5 : 0;
      numEl.textContent = fmt(val); onChange(name, val); buzz(5);
    };
    $$('.st-btn', st).forEach((b) => {
      let timer, rep;
      const go = () => apply(+b.dataset.d);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); go(); timer = setTimeout(() => { rep = setInterval(go, 80); }, 400); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => b.addEventListener(t, () => { clearTimeout(timer); clearInterval(rep); }));
    });
    void getVal;
  });
}
function parseClock(t) { if (t === 'Off') return 0; const [m, s] = t.split(':').map(Number); return m * 60 + s; }

const SUIT_PERMS = (() => { const s = ['♣', '♦', '♥', '♠']; const out = []; const p = (arr, rest) => { if (!rest.length) out.push(arr.join('')); rest.forEach((x, i) => p([...arr, x], rest.filter((_, j) => j !== i))); }; p([], s); return out; })();

function sel(name, value, options) {
  return `<select data-pref="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}
function prefsForm(ev, prefs) {
  const p = prefs[ev]; const e = EVENTS[ev];
  let rows = '';
  if (ev === 'cards') {
    rows += row('Card style', sel('style', p.style, [['english', 'English (J, Q, K)'], ['fourColor', 'English · 4-color'], ['german', 'German (B, D, K)'], ['arabic', 'Numerals (1–13)']]));
    rows += row('Direction', sel('direction', p.direction, [['ltr', 'Left → right'], ['rtl', 'Right → left']]));
    rows += row('Card spacing', sel('spacing', p.spacing, [['regular', 'Regular'], ['compact', 'Compact']]));
    rows += row('Recall deck suits', sel('suits', p.suits, SUIT_PERMS.map((s) => [s, s])));
    rows += row('Recall deck values', sel('values', p.values, [['A-K', 'A → K'], ['K-A', 'K → A'], ['2-A', '2 → A'], ['A-2', 'A → 2']]));
  }
  if (e.groupsPref) rows += row(`Groups ${ev === 'images' ? '(1–5)' : ''}`, `<input data-pref="groups" value="${esc(p.groups)}" inputmode="numeric" placeholder="e.g. 2 or 3 2" pattern="[0-9 ]*">`, ev === 'cards' ? "Cards per view, e.g. '1', '2' or '2 1'." : ev === 'numbers' ? "Digits per view, e.g. '2', '3' or '3 2'." : ev === 'images' ? 'Images shown together.' : 'Words per view.');
  if (ev === 'words') rows += row('Language', sel('language', 'English', [['English', 'English']]), 'English only for now.');
  if (ev === 'names') rows += row('Language', `<select data-pref="language" id="name-lang"><option>${esc(p.language)}</option></select>`);
  if (ev === 'intl') rows += row('Script', `<select data-pref="script" id="intl-script"><option>${esc(p.script)}</option></select>`);
  rows += row('Preparation time', `<select data-pref="prepTime" data-global="1">${[0, 5, 10, 20].map((v) => `<option value="${v}" ${v === prefs.prepTime ? 'selected' : ''}>${v ? `${v} seconds` : 'None'}</option>`).join('')}</select>`);
  rows += row('Hide timer while memorizing', `<label class="switch"><input type="checkbox" data-pref="hideTimer" ${p.hideTimer ? 'checked' : ''}><i></i></label>`);
  return rows;
}
const row = (label, ctl, hint = '') => `<div class="prow"><div class="plabel">${label}${hint ? `<small>${hint}</small>` : ''}</div><div class="pctl">${ctl}</div></div>`;

async function bindPrefs(ev) {
  const prefs = S.getPrefs();
  if (ev === 'names') { const idx = await loadNameIndex(); const s = $('#name-lang'); if (s) s.innerHTML = Object.keys(idx).sort((a, b) => (a === 'English' ? -1 : b === 'English' ? 1 : a.localeCompare(b))).map((k) => `<option ${k === prefs.names.language ? 'selected' : ''}>${k}</option>`).join(''); }
  if (ev === 'intl') { const idx = await loadIntlIndex(); const s = $('#intl-script'); if (s) s.innerHTML = Object.keys(idx).sort().map((k) => `<option ${k === prefs.intl.script ? 'selected' : ''}>${k}</option>`).join(''); }
  $$('[data-pref]').forEach((el) => {
    el.onchange = () => {
      const p = S.getPrefs(); const k = el.dataset.pref;
      let v = el.type === 'checkbox' ? el.checked : el.value;
      if (k === 'groups') {
        const max = EVENTS[ev].maxGroup || 52;
        const parts = String(v).trim().split(/\s+/).map(Number);
        if (!parts.length || parts.some((x) => !Number.isInteger(x) || x < 1 || x > max)) { toast(`Groups must be numbers from 1 to ${max}`); el.value = p[ev].groups; return; }
        v = parts.join(' ');
      }
      if (el.dataset.global) p[k] = +v; else p[ev][k] = v;
      S.setPrefs(p); toast('Saved', 900);
    };
  });
}

function howTo(ev) {
  const e = EVENTS[ev];
  const recall = {
    cards: 'Tap a slot, then pick its card from the deck below. The next empty slot is selected automatically. Insert and Delete shift everything after the selected slot.',
    numbers: 'Type digits on the keypad. The cursor moves on by itself; tap any cell to jump to it. ⌫ clears the digit before the cursor.',
    images: 'Tap a slot, then tap the image that belongs there. Tapping an image already placed moves it to the selected slot.',
    words: 'Type each word in its numbered box. Return moves to the next box. Insert and Delete shift the list at the box you are in.',
    names: 'Faces come back shuffled. Type the first name under each face. Case and accents do not matter.',
    intl: 'Faces come back shuffled. Type each name under its face, in the same script. Case and accents do not matter.',
  }[ev];
  return `<p><b>Score:</b> 1 point for each ${e.unit.replace(/s$/, '')} in the right place. Score beats time: 10 in 60s beats 9 in 30s.</p>
    <p><b>Memorize:</b> tap the right side or swipe left to advance; tap the left side or swipe right to go back. ⏮ returns to the start. Tap <b>Done</b> (or Finish at the end) to stop the clock.</p>
    <p><b>Recall:</b> ${recall} Tap <b>Submit</b> twice when finished.</p>
    <p><b>Levels:</b> ${e.rule}</p>`;
}

// ---------------------------------------------------------------- launch / finish
async function launch(ev, mode) {
  const e = EVENTS[ev]; const prefs = S.getPrefs();
  let n, memoLimit, recallLimit, autoTotal = 0, level = null, seed, dailyKey = null;
  if (mode === 'standard') { level = S.getLevel(ev); n = levelInfo(ev, level).items; memoLimit = STANDARD.memo; recallLimit = STANDARD.recall; }
  else if (mode === 'custom') { const c = S.getCustom(ev); n = c.items; memoLimit = c.memo; recallLimit = c.recall; autoTotal = +c.auto || 0; if (autoTotal && autoTotal < 5) autoTotal = 0; if (autoTotal > memoLimit) autoTotal = memoLimit; }
  else { if (S.dailyDone(ev)) return toast('Already done today'); n = e.dailyItems; memoLimit = STANDARD.memo; recallLimit = STANDARD.recall; dailyKey = S.utcDayKey(); seed = seedFrom(`${dailyKey}:${ev}:${prefs.names.language}:${prefs.intl.script}`); }
  const btn = $('#start'); if (btn) { btn.disabled = true; btn.querySelector('span').textContent = 'Loading…'; }
  let data;
  try { data = await makeTrial(ev, n, prefs, seed); } catch (err) { toast('Could not load the pool. Check your connection.'); if (btn) { btn.disabled = false; btn.querySelector('span').textContent = 'Start'; } return; }
  await preload(ev, data);
  history.pushState(null, '', '#/trial');
  startTrial({ ev, mode, level, n, memoLimit, recallLimit, autoTotal, prefs, data, dailyKey }, onTrialDone);
}

function preload(ev, data) {
  let urls = [];
  if (ev === 'images') urls = data.items.map(imageURL);
  if (ev === 'names' || ev === 'intl') urls = data.items.map((it) => it.face);
  if (!urls.length) return Promise.resolve();
  return Promise.race([Promise.all(urls.map((u) => new Promise((res) => { const i = new Image(); i.onload = i.onerror = res; i.src = u; }))), new Promise((r) => setTimeout(r, 8000))]);
}

function onTrialDone(res) {
  const e = EVENTS[res.ev];
  let levelMsg = null;
  if (res.mode === 'standard') {
    const li = levelInfo(res.ev, res.level);
    if (li.need != null && res.score >= li.need) { S.setLevel(res.ev, res.level + 1); levelMsg = `Level ${res.level + 1} unlocked`; }
  }
  const variant = res.ev === 'names' ? res.prefs.language : res.ev === 'intl' ? res.prefs.script : res.ev === 'cards' ? res.prefs.style : res.ev === 'words' ? 'English' : null;
  const rec = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, ts: Date.now(), event: res.ev, mode: res.mode, level: res.level,
    items: res.n, score: res.score, memoTime: Math.round(res.memoTime * 100) / 100, recallTime: Math.round(res.recallTime * 10) / 10,
    memoLimit: res.memoLimit, recallLimit: res.recallLimit, autoTotal: res.autoTotal, groups: res.groups, variant, dailyKey: res.dailyKey, cond: {},
  };
  S.addResult(rec);
  lastResult = { rec, res, levelMsg, prevBest: null };
  location.replace('#/result');
}

// ---------------------------------------------------------------- results
function resultScreen() {
  if (!lastResult) { location.hash = '#/'; return; }
  const { rec, res, levelMsg } = lastResult; const e = EVENTS[rec.event];
  const pct = rec.score / rec.items;
  const all = S.getResults().filter((r) => r.event === rec.event && r.items === rec.items && r.id !== rec.id);
  const pb = all.length && rec.score > Math.max(...all.map((r) => r.score));
  const pbTime = all.length && rec.score === rec.items && all.filter((r) => r.score === r.items).every((r) => rec.memoTime < r.memoTime) && all.some((r) => r.score === r.items);
  const R = 54, C = 2 * Math.PI * R;
  const cond = rec.cond || {};
  const chips = (key, opts) => `<div class="chips" data-cond="${key}">${opts.map((o) => `<button class="chip ${cond[key] === o ? 'on' : ''}" data-v="${o}">${o}</button>`).join('')}</div>`;
  app.innerHTML = `<div class="page result" style="--c:${e.color};--g:${e.glow}">
    <header class="res-head"><span class="ev-pill" style="--c:${e.color}">${ICONS[rec.event]}${esc(e.name)}</span><span class="muted">${rec.mode === 'standard' ? `Level ${rec.level}` : rec.mode === 'daily' ? 'Daily challenge' : 'Custom'}</span></header>
    <section class="score-hero">
      <svg class="ring" viewBox="0 0 128 128"><circle cx="64" cy="64" r="${R}" class="ring-bg"/><circle cx="64" cy="64" r="${R}" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>
      <div class="score-num"><b>${rec.score}</b><span>/ ${rec.items}</span></div>
    </section>
    ${levelMsg ? `<div class="banner up">${ICONS.trophy}<b>${levelMsg}</b></div>` : ''}
    ${pb ? `<div class="banner pb">${ICONS.flame}<b>New best at ${rec.items} ${e.unit}</b></div>` : pbTime ? `<div class="banner pb">${ICONS.flame}<b>Fastest perfect run at ${rec.items}</b></div>` : ''}
    <div class="facts big"><div><b>${fmtDur(rec.memoTime)}</b><span>memorize</span></div><div><b>${fmtDur(rec.recallTime)}</b><span>recall</span></div><div><b>${Math.round(pct * 100)}%</b><span>accuracy</span></div></div>
    <section class="cond card">
      <div class="cond-title">How were you? <span class="muted small">(optional, saved with this score)</span></div>
      <div class="cond-row"><span>Sleep</span>${chips('sleep', ['Poor', 'OK', 'Great'])}</div>
      <div class="cond-row"><span>Energy</span>${chips('energy', ['Low', 'OK', 'High'])}</div>
      <div class="cond-row"><span>Where</span>${chips('place', ['Bath', 'Bed', 'Desk', 'Out'])}</div>
      <input class="note" id="note" placeholder="Note (e.g. coffee, after workout)" value="${esc(rec.note || '')}">
    </section>
    <h2 class="sec">Review</h2>
    ${reviewHTML(res)}
    <div class="cta-space"></div>
    <div class="cta-bar two">
      <a class="cta ghost" href="#/event/${rec.event}">Done</a>
      <button class="cta" id="again" style="--c:${e.color};--g:${e.glow}" ${rec.mode === 'daily' ? 'disabled' : ''}>${ICONS.play}<span>Again</span></button>
    </div>
  </div>`;
  $$('.chips[data-cond] .chip').forEach((b) => b.onclick = () => {
    const key = b.parentElement.dataset.cond; const c = { ...(rec.cond || {}) };
    c[key] = c[key] === b.dataset.v ? undefined : b.dataset.v; rec.cond = c; S.updateResult(rec.id, { cond: c });
    $$('.chip', b.parentElement).forEach((x) => x.classList.toggle('on', x.dataset.v === c[key])); buzz(5);
  });
  $('#note').onchange = (ev) => { rec.note = ev.target.value; S.updateResult(rec.id, { note: rec.note }); toast('Note saved', 900); };
  $('#again').onclick = () => { const u = S.getUI(); launch(rec.event, rec.mode); void u; };
  if (pb || levelMsg) confetti(e.color);
}

function confetti(color) {
  const n = 28; const wrap = document.createElement('div'); wrap.className = 'confetti';
  for (let i = 0; i < n; i++) { const s = document.createElement('i'); s.style.left = `${Math.random() * 100}%`; s.style.background = i % 3 ? color : '#fff'; s.style.animationDelay = `${Math.random() * 0.4}s`; s.style.transform = `rotate(${Math.random() * 360}deg)`; wrap.appendChild(s); }
  document.body.appendChild(wrap); setTimeout(() => wrap.remove(), 2600);
}

// ---------------------------------------------------------------- stats
function resultRow(r) {
  const e = EVENTS[r.event];
  const mode = r.mode === 'standard' ? `Lv ${r.level}` : r.mode === 'daily' ? 'Daily' : 'Custom';
  const condTxt = [r.cond?.place, r.cond?.sleep && `sleep ${r.cond.sleep.toLowerCase()}`].filter(Boolean).join(' · ');
  return `<div class="rrow" style="--c:${e.color}"><span class="rdot"></span>
    <div class="rmain"><b>${esc(e.short || e.name)}</b><span class="muted small">${mode} · ${fmtDay(r.ts)} ${fmtTime(r.ts)}${condTxt ? ` · ${esc(condTxt)}` : ''}</span></div>
    <div class="rscore"><b>${r.score}<small>/${r.items}</small></b><span class="muted small">${fmtDur(r.memoTime)}</span></div></div>`;
}

function lineChart(points, { yMax = 100, yFmt = (v) => `${v}%`, color, label }) {
  if (points.length < 2) return `<div class="chart-empty muted small">${points.length ? 'One session so far. The trend line appears after two.' : 'No sessions yet.'}</div>`;
  const W = 340, H = 150, P = { l: 34, r: 10, t: 12, b: 22 };
  const xs = (i) => P.l + (i * (W - P.l - P.r)) / (points.length - 1);
  const ys = (v) => P.t + (1 - v / yMax) * (H - P.t - P.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.y).toFixed(1)}`).join('');
  const grid = [0, 0.5, 1].map((f) => `<line x1="${P.l}" x2="${W - P.r}" y1="${ys(yMax * f)}" y2="${ys(yMax * f)}" class="grid"/><text x="${P.l - 6}" y="${ys(yMax * f) + 4}" class="axis" text-anchor="end">${yFmt(Math.round(yMax * f))}</text>`).join('');
  const dots = points.map((p, i) => `<circle cx="${xs(i)}" cy="${ys(p.y)}" r="4" class="pt" style="fill:${color}"/><rect x="${xs(i) - 10}" y="${P.t}" width="20" height="${H - P.t - P.b}" class="hit" data-i="${i}"/>`).join('');
  const first = new Date(points[0].ts), last = new Date(points[points.length - 1].ts);
  const fd = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `<div class="chart" data-points='${esc(JSON.stringify(points.map((p) => p.tip)))}'>
    <div class="chart-label">${label}</div>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)} trend">${grid}<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}
      <text x="${P.l}" y="${H - 6}" class="axis">${fd(first)}</text><text x="${W - P.r}" y="${H - 6}" class="axis" text-anchor="end">${fd(last)}</text></svg>
    <div class="tip" hidden></div></div>`;
}

function bindCharts() {
  $$('.chart').forEach((ch) => {
    const tips = JSON.parse(ch.dataset.points || '[]'); const tip = $('.tip', ch);
    $$('.hit', ch).forEach((h) => { const show = () => { tip.hidden = false; tip.textContent = tips[+h.dataset.i]; $$('.pt', ch).forEach((p, k) => p.classList.toggle('sel', k === +h.dataset.i)); }; h.addEventListener('pointerenter', show); h.addEventListener('click', show); });
  });
}

function activityGrid(results) {
  const days = {}; results.forEach((r) => { const k = S.todayKey(new Date(r.ts)); days[k] = (days[k] || 0) + 1; });
  const cells = []; const d = new Date(); d.setDate(d.getDate() - 7 * 12 + 1);
  while (d.getDay() !== 1) d.setDate(d.getDate() - 1);
  const end = new Date();
  while (d <= end) { const k = S.todayKey(d); const n = days[k] || 0; cells.push(`<i class="a${Math.min(4, n === 0 ? 0 : n < 2 ? 1 : n < 4 ? 2 : n < 7 ? 3 : 4)}" title="${k}: ${n}"></i>`); d.setDate(d.getDate() + 1); }
  return `<div class="act-grid">${cells.join('')}</div><div class="act-legend muted small"><span>Less</span><i class="a0"></i><i class="a1"></i><i class="a2"></i><i class="a3"></i><i class="a4"></i><span>More</span></div>`;
}

function statsScreen(sel) {
  const results = S.getResults();
  const ev = EVENTS[sel] ? sel : null;
  const chips = `<div class="filter">${[['', 'All'], ...ORDER.map((k) => [k, EVENTS[k].short || EVENTS[k].name])].map(([k, l]) => `<a class="chip ${(ev || '') === k ? 'on' : ''}" href="#/stats${k ? `/${k}` : ''}" ${k ? `style="--c:${EVENTS[k].color}"` : ''}>${l}</a>`).join('')}</div>`;
  let body = '';
  if (!ev) {
    const summary = ORDER.map((k) => {
      const rs = results.filter((r) => r.event === k); const e = EVENTS[k];
      const last10 = rs.slice(-10); const avg = last10.length ? Math.round((100 * last10.reduce((s, r) => s + r.score / r.items, 0)) / last10.length) : null;
      const b = bestFor(k, results);
      return `<a class="srow" href="#/stats/${k}" style="--c:${e.color}"><span class="s-ico">${ICONS[k]}</span><div class="rmain"><b>${esc(e.short || e.name)}</b><span class="muted small">${rs.length} session${rs.length === 1 ? '' : 's'} · Lv ${S.getLevel(k)}</span></div>
        <div class="rscore"><b>${b ? `${b.score}<small>/${b.items}</small>` : '–'}</b><span class="muted small">${avg != null ? `avg ${avg}%` : 'best'}</span></div></a>`;
    }).join('');
    const daily = ORDER.map((k) => { const d = S.dailyDone(k); const e = EVENTS[k]; return `<div class="drow" style="--c:${e.color}"><span class="s-ico">${ICONS[k]}</span><span>${esc(e.short || e.name)}</span><b>${d ? `${d.score}/${d.items} · ${fmtDur(d.memoTime)}` : '<a href="#/event/' + k + '" class="muted">Not yet</a>'}</b></div>`; }).join('');
    body = `<section class="card"><div class="kpis"><div><b>${results.length}</b><span>sessions</span></div><div><b>${S.streak()}</b><span>day streak</span></div><div><b>${new Set(results.map((r) => S.todayKey(new Date(r.ts)))).size}</b><span>days trained</span></div></div>${activityGrid(results)}</section>
      <h2 class="sec">Events</h2><div class="list">${summary}</div>
      <h2 class="sec">Today's daily challenge</h2><div class="list">${daily}</div>
      <h2 class="sec">History</h2><div class="list">${results.slice(-30).reverse().map(resultRow).join('') || '<p class="muted">No sessions yet. Go train.</p>'}</div>`;
  } else {
    const e = EVENTS[ev]; const rs = results.filter((r) => r.event === ev);
    const recent = rs.slice(-40);
    const pts = recent.map((r) => ({ ts: r.ts, y: Math.round((100 * r.score) / r.items), tip: `${fmtDay(r.ts)} ${fmtTime(r.ts)} · ${r.score}/${r.items} (${Math.round((100 * r.score) / r.items)}%) · ${fmtDur(r.memoTime)}` }));
    const maxMemo = Math.max(60, ...recent.map((r) => r.memoTime || 0));
    const tpts = recent.map((r) => ({ ts: r.ts, y: r.memoTime, tip: `${fmtDay(r.ts)} · memorized in ${fmtDur(r.memoTime)} · ${r.score}/${r.items}` }));
    const bySize = {}; rs.forEach((r) => { const b = bySize[r.items]; if (!b || r.score > b.score || (r.score === b.score && r.memoTime < b.memoTime)) bySize[r.items] = r; });
    const pbs = Object.values(bySize).sort((a, b) => b.items - a.items).slice(0, 8);
    body = `<section class="card"><div class="kpis"><div><b>${rs.length}</b><span>sessions</span></div><div><b>Lv ${S.getLevel(ev)}</b><span>level</span></div><div><b>${rs.length ? Math.round((100 * rs.slice(-10).reduce((s, r) => s + r.score / r.items, 0)) / Math.min(10, rs.length)) : '–'}${rs.length ? '%' : ''}</b><span>avg last 10</span></div></div></section>
      <section class="card">${lineChart(pts, { color: e.color, label: 'Accuracy per session' })}</section>
      <section class="card">${lineChart(tpts, { yMax: Math.ceil(maxMemo / 30) * 30, yFmt: (v) => fmtSec(v), color: e.color, label: 'Memorization time per session' })}</section>
      ${pbs.length ? `<h2 class="sec">Personal bests</h2><div class="list">${pbs.map((r) => `<div class="drow" style="--c:${e.color}"><span>${r.items} ${e.unit}</span><b>${r.score}/${r.items} · ${fmtDur(r.memoTime)}</b><span class="muted small">${fmtDay(r.ts)}</span></div>`).join('')}</div>` : ''}
      <h2 class="sec">Sessions</h2><div class="list">${rs.slice().reverse().map(resultRow).join('') || `<p class="muted">No ${e.name} sessions yet.</p>`}</div>`;
  }
  shell(`<header class="page-head"><h1>Progress</h1></header>${chips}${body}`, 'stats');
  bindCharts();
}

// ---------------------------------------------------------------- settings
async function settingsScreen() {
  const prefs = S.getPrefs();
  let persisted = null; try { persisted = await navigator.storage?.persisted?.(); } catch { /* */ }
  const man = await loadManifest().catch(() => null);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  shell(`<header class="page-head"><h1>Settings</h1></header>
    <section class="card">
      <div class="prow"><div class="plabel">Preparation time<small>Countdown before memorizing</small></div><div class="pctl"><select id="prep">${[0, 5, 10, 20].map((v) => `<option value="${v}" ${v === prefs.prepTime ? 'selected' : ''}>${v ? `${v} seconds` : 'None'}</option>`).join('')}</select></div></div>
    </section>
    <h2 class="sec">Your data</h2>
    <section class="card">
      <p class="small muted">Results are saved on this device only. ${S.getResults().length} sessions stored. ${persisted ? 'Storage is marked persistent.' : 'Tip: add Engram to your Home Screen so iOS keeps the data.'}</p>
      ${!standalone ? '<p class="small warn-text">You are in a browser tab. The Home Screen app keeps its own separate storage, so pick one and stick with it.</p>' : ''}
      <div class="btn-row"><button class="btn" id="exp-json">Export JSON</button><button class="btn" id="exp-csv">Export CSV</button></div>
      <div class="btn-row"><label class="btn">Import JSON<input type="file" id="imp" accept="application/json,.json" hidden></label><button class="btn" id="persist">Keep data safe</button></div>
    </section>
    <h2 class="sec">Levels</h2>
    <section class="card"><div class="lv-list">${ORDER.map((k) => `<div class="drow" style="--c:${EVENTS[k].color}"><span class="s-ico">${ICONS[k]}</span><span>${esc(EVENTS[k].short || EVENTS[k].name)}</span><b>Lv ${S.getLevel(k)}</b></div>`).join('')}</div>
      <div class="btn-row"><button class="btn danger" id="reset-lv">Reset all levels to 1</button></div></section>
    <h2 class="sec">About</h2>
    <section class="card small">
      <p><b>Engram</b> is a personal memory gym. Its mechanics follow the standard memory-sport training events. All art, pools and code are its own.</p>
      ${man ? `<p class="muted">Pools: ${man.images.toLocaleString()} photos · ${(man.faces.m + man.faces.f).toLocaleString()} faces · ${man.words.toLocaleString()} words.</p>` : ''}
      <p><a href="#/about">Sources & licenses</a></p>
    </section>`, 'settings');
  $('#prep').onchange = (e) => { const p = S.getPrefs(); p.prepTime = +e.target.value; S.setPrefs(p); toast('Saved', 900); };
  $('#exp-json').onclick = () => download(`engram-${S.todayKey()}.json`, S.exportJSON(), 'application/json');
  $('#exp-csv').onclick = () => download(`engram-${S.todayKey()}.csv`, S.exportCSV(), 'text/csv');
  $('#imp').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const n = S.importJSON(await f.text()); toast(`Imported. ${n} sessions on file.`); settingsScreen(); } catch (err) { toast(`Import failed: ${err.message}`); } };
  $('#persist').onclick = async () => { try { const ok = await navigator.storage?.persist?.(); toast(ok ? 'Storage marked persistent' : 'The browser declined. Add to the Home Screen instead.'); } catch { toast('Not supported here'); } };
  $('#reset-lv').onclick = () => { if (confirm('Reset every event to level 1?')) { ORDER.forEach((k) => S.setLevel(k, 1)); settingsScreen(); } };
}

function aboutScreen() {
  shell(`<header class="page-head"><a class="back inline" href="#/settings">${ICONS.back}</a><h1>Sources & licenses</h1></header>
    <section class="card small">
      <p><b>Photos (Images event).</b> Open Images Dataset V4 validation set (Google). Each photo is licensed CC BY 2.0 by its Flickr author, and the per-file author and source links are in <a href="assets/images-attribution.csv">images-attribution.csv</a>. Photos were cropped and resized.</p>
      <p><b>Faces (Names events).</b> SFHQ-T2I synthetic face dataset (D. Beniaguev). These are AI-generated people who do not exist. The images are labelled CC0 on Kaggle and the repository is MIT-licensed. Per-file sources are in <a href="assets/faces-sources.csv">faces-sources.csv</a>.</p>
      <p><b>English first names.</b> US Social Security Administration baby-name data (public domain), via the CC0 <i>babynames</i> package.</p>
      <p><b>World names (all other languages and scripts).</b> Wikidata given-name items, native labels (CC0).</p>
      <p><b>English words.</b> Selected using word frequencies from <i>wordfreq</i> (data CC BY-SA 4.0, R. Speer) and filtered against Princeton WordNet (WordNet licence).</p>
      <p><b>Playing cards, icons, UI.</b> Engram's own.</p>
    </section>`, 'settings');
}

// ---------------------------------------------------------------- boot
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
try { navigator.storage?.persist?.(); } catch { /* */ }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && activeTrial()) import('./ui.js').then((m) => m.keepAwake(true)); });
route();
