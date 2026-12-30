// Trial engine: prep -> memorize -> pre-recall -> recall -> results.
import { EVENTS, PRE_RECALL, parseGroups, ICONS } from './events.js';
import { cardHTML, cardLabel, deckOrder, SUITS, imageURL, nameMatches, wordMatches } from './data.js';
import { $, $$, esc, fmtSec, icon, buzz, toast, keepAwake } from './ui.js';

let T = null;          // active trial
let tick = null;
let onFinish = null;

export const activeTrial = () => T;

export function startTrial(cfg, finishCb) {
  // cfg: { ev, mode, level, n, memoLimit, recallLimit, autoTotal, prefs, data, dailyKey }
  const e = EVENTS[cfg.ev];
  const p = cfg.prefs[cfg.ev];
  let groupsPattern = e.groupsPref ? p.groups : '1';
  const groups = parseGroups(groupsPattern, cfg.n, e.maxGroup || 99);
  T = {
    ...cfg, e, p, groups, groupsPattern,
    phase: 'prep', phaseStart: performance.now(), prepTime: cfg.prefs.prepTime,
    cursor: 0, memoTime: null, recallTime: null,
    recall: Array(cfg.n).fill(null), rcursor: 0, suitTab: 0,
    autoTimer: null, finishArmed: false, submitArmed: false,
  };
  onFinish = finishCb;
  keepAwake(true);
  render();
  clearInterval(tick); tick = setInterval(update, 200);
  if (!T.prepTime) toPhase('memo');
}

export function abortTrial() {
  clearInterval(tick); stopAuto(); keepAwake(false); T = null;
}

function phaseLimit() {
  return { prep: T.prepTime, memo: T.memoLimit, pre: PRE_RECALL, recall: T.recallLimit }[T.phase] ?? 0;
}
const elapsed = () => (performance.now() - T.phaseStart) / 1000;

function update() {
  if (!T || T.phase === 'done') return;
  const left = phaseLimit() - elapsed();
  const tEl = $('#timer');
  if (tEl) {
    const hide = T.phase === 'memo' && T.p.hideTimer;
    tEl.textContent = hide ? '' : fmtSec(Math.ceil(left));
    tEl.classList.toggle('warn', (T.phase === 'memo' || T.phase === 'recall') && left < 10 && !hide);
  }
  const big = $('#countdown');
  if (big) big.textContent = Math.max(1, Math.ceil(left));
  const bar = $('#phasebar');
  if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, left / phaseLimit()))})`;
  if (left <= 0) advancePhase();
}

function advancePhase() {
  if (T.phase === 'prep') toPhase('memo');
  else if (T.phase === 'memo') { T.memoTime = Math.min(T.memoLimit, elapsed()); toPhase('pre'); }
  else if (T.phase === 'pre') toPhase('recall');
  else if (T.phase === 'recall') { T.recallTime = Math.min(T.recallLimit, elapsed()); finish(); }
}

function toPhase(ph) {
  stopAuto();
  T.phase = ph; T.phaseStart = performance.now(); T.finishArmed = false; T.submitArmed = false;
  if (ph === 'memo') {
    T.cursor = 0;
    if (T.autoTotal) { const per = (T.autoTotal / T.groups.length) * 1000; T.autoTimer = setInterval(() => memoMove(1, true), per); }
  }
  if (ph === 'recall') { T.rcursor = 0; }
  buzz(20);
  render();
}

function stopAuto() { if (T?.autoTimer) { clearInterval(T.autoTimer); T.autoTimer = null; } }

// ---------- rendering ----------
function phaseLabel() {
  return { prep: 'Get ready', memo: 'Memorize', pre: 'Recall starts', recall: 'Recall' }[T.phase];
}

function render() {
  const root = $('#app');
  document.body.classList.add('in-trial');
  root.style.setProperty('--ev', T.e.color); root.style.setProperty('--ev-glow', T.e.glow);
  const top = `<div class="t-top">
      <button class="t-x" id="t-exit" aria-label="Exit">${ICONS.close}</button>
      <div class="t-title"><span class="t-ev">${esc(T.e.short || T.e.name)}</span><span class="t-phase">${phaseLabel()}</span></div>
      <div class="t-timer" id="timer"></div>
      ${T.phase === 'memo' ? `<button class="t-done" id="t-done">Done</button>` : ''}
      ${T.phase === 'recall' ? `<button class="t-done ${T.submitArmed ? 'armed' : ''}" id="t-submit">${T.submitArmed ? 'Sure?' : 'Submit'}</button>` : ''}
      ${T.phase === 'prep' || T.phase === 'pre' ? `<button class="t-done ghost" id="t-skip">Skip</button>` : ''}
    </div><div class="t-bar"><div id="phasebar"></div></div>`;
  let body = '';
  if (T.phase === 'prep' || T.phase === 'pre') {
    body = `<div class="countdown-wrap"><div class="cd-label">${T.phase === 'prep' ? `${T.n} ${T.e.unit}` : `Memorized in ${(Math.round(T.memoTime * 100) / 100).toFixed(2)}s`}</div>
      <div class="countdown" id="countdown"></div><div class="cd-sub">${T.phase === 'prep' ? 'Memorization starts' : 'Recall starts'}</div></div>`;
  } else if (T.phase === 'memo') body = memoView();
  else if (T.phase === 'recall') body = recallView();
  root.innerHTML = `<div class="trial ev-${T.ev} ph-${T.phase}">${top}<div class="t-stage">${body}</div></div>`;
  bindTop();
  if (T.phase === 'memo') bindMemo();
  if (T.phase === 'recall') bindRecall();
  update();
}

function bindTop() {
  $('#t-exit').onclick = () => { if (confirm('Leave this trial? It will not be saved.')) { abortTrial(); location.hash = '#/'; } };
  const sk = $('#t-skip'); if (sk) sk.onclick = () => { if (T.phase === 'pre') T.memoTime = T.memoTime ?? 0; advancePhase(); };
  const dn = $('#t-done'); if (dn) dn.onclick = () => { T.memoTime = Math.min(T.memoLimit, elapsed()); toPhase('pre'); };
  const sb = $('#t-submit');
  if (sb) sb.onclick = () => {
    if (!T.submitArmed) { T.submitArmed = true; sb.textContent = 'Sure?'; sb.classList.add('armed'); setTimeout(() => { if (T && T.phase === 'recall') { T.submitArmed = false; const b = $('#t-submit'); if (b) { b.textContent = 'Submit'; b.classList.remove('armed'); } } }, 2500); return; }
    T.recallTime = Math.min(T.recallLimit, elapsed()); finish();
  };
}

// ----- memorization -----
function currentGroup() { return T.groups[T.cursor]; }
function memoItems() { const g = currentGroup(); return T.data.items.slice(g.start, g.start + g.size); }

function memoView() {
  const g = currentGroup(); const last = T.cursor === T.groups.length - 1;
  const pos = g.size > 1 ? `${g.start + 1}–${g.start + g.size}` : `${g.start + 1}`;
  let main = '';
  const items = memoItems();
  if (T.ev === 'cards') {
    const size = g.size === 1 ? 'xl' : g.size === 2 ? 'lg' : g.size === 3 ? 'md' : 'sm';
    const order = T.p.direction === 'rtl' ? items.slice().reverse() : items;
    main = `<div class="memo-cards ${T.p.spacing === 'compact' ? 'compact' : ''}">${order.map((c) => cardHTML(c, T.p.style, size)).join('')}</div>`;
  } else if (T.ev === 'numbers') {
    const all = T.data.items;
    const grid = all.map((d, i) => `<span class="ncell ${i >= g.start && i < g.start + g.size ? 'on' : ''} ${i < g.start ? 'past' : ''}">${d}</span>`).join('');
    main = `<div class="memo-num-big">${items.join('')}</div><div class="num-grid">${grid}</div>`;
  } else if (T.ev === 'images') {
    main = `<div class="memo-imgs n${g.size}">${items.map((id) => `<img src="${imageURL(id)}" alt="" draggable="false">`).join('')}</div>`;
  } else if (T.ev === 'words') {
    const list = T.data.items.map((w, i) => `<li class="${i >= g.start && i < g.start + g.size ? 'on' : ''} ${i < g.start ? 'past' : ''}"><b>${i + 1}</b>${esc(w)}</li>`).join('');
    main = `<div class="memo-words-big">${items.map((w) => `<div>${esc(w)}</div>`).join('')}</div><ol class="word-list">${list}</ol>`;
  } else {
    const it = items[0];
    main = `<div class="memo-face"><img src="${it.face}" alt="" draggable="false"><div class="face-name ${T.ev === 'intl' ? 'intl' : ''}" dir="auto">${esc(it.name)}</div></div>`;
  }
  const dots = T.groups.length <= 40
    ? `<div class="dots">${T.groups.map((_, i) => `<i class="${i === T.cursor ? 'on' : i < T.cursor ? 'past' : ''}"></i>`).join('')}</div>`
    : `<div class="progress"><div style="width:${(100 * (T.cursor + 1)) / T.groups.length}%"></div></div>`;
  return `<div class="memo">
    <div class="memo-pos"><span>${T.e.unit[0].toUpperCase() + T.e.unit.slice(1)} ${pos}</span><span class="muted">of ${T.n}</span></div>
    <div class="memo-main" id="memo-main">${main}</div>
    ${dots}
    <div class="memo-nav">
      <button class="nav-btn" id="m-first" aria-label="Back to start">${ICONS.first}</button>
      <button class="nav-btn" id="m-prev" aria-label="Previous">${ICONS.prev}</button>
      <button class="nav-btn primary ${last ? 'finish' : ''}" id="m-next" aria-label="Next">${last ? `${ICONS.check}<span>Finish</span>` : ICONS.next}</button>
    </div>
  </div>`;
}

function memoMove(d, auto = false) {
  if (!T || T.phase !== 'memo') return;
  if (!auto) stopAuto();
  const n = T.cursor + d;
  if (n >= T.groups.length) {
    if (auto) { stopAuto(); return; }
    T.memoTime = Math.min(T.memoLimit, elapsed()); toPhase('pre'); return;
  }
  T.cursor = Math.max(0, n);
  const st = $('.t-stage'); if (st) { st.innerHTML = memoView(); bindMemo(); }
  if (T.ev === 'words') $('.word-list li.on')?.scrollIntoView({ block: 'nearest' });
  if (T.ev === 'numbers') $('.ncell.on')?.scrollIntoView({ block: 'nearest' });
}

function bindMemo() {
  $('#m-next').onclick = () => { buzz(); memoMove(1); };
  $('#m-prev').onclick = () => { buzz(); memoMove(-1); };
  $('#m-first').onclick = () => { stopAuto(); T.cursor = 0; memoMove(0); };
  const main = $('#memo-main');
  let sx = null, sy = null;
  main.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  main.addEventListener('touchend', (e) => {
    if (sx == null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { memoMove(dx < 0 ? 1 : -1); e.preventDefault(); }
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { const r = main.getBoundingClientRect(); memoMove(e.changedTouches[0].clientX - r.left < r.width * 0.33 ? -1 : 1); e.preventDefault(); }
  });
  main.addEventListener('click', (e) => { if (e.pointerType === 'touch' || e.detail === 0) return; const r = main.getBoundingClientRect(); memoMove(e.clientX - r.left < r.width * 0.33 ? -1 : 1); });
}

// keyboard support (desktop testing)
document.addEventListener('keydown', (e) => {
  if (!T) return;
  if (T.phase === 'memo') {
    if (e.key === 'ArrowRight') memoMove(1); else if (e.key === 'ArrowLeft') memoMove(-1);
    else if (e.key === 'Enter') { T.memoTime = Math.min(T.memoLimit, elapsed()); toPhase('pre'); }
  } else if (T.phase === 'recall' && T.ev === 'numbers' && /^[0-9]$/.test(e.key)) { numInput(+e.key); }
  else if (T.phase === 'recall' && T.ev === 'numbers' && e.key === 'Backspace') { numBack(); }
});

// ----- recall -----
function recallView() {
  if (T.ev === 'cards') return cardsRecall();
  if (T.ev === 'images') return imagesRecall();
  if (T.ev === 'numbers') return numbersRecall();
  if (T.ev === 'words') return wordsRecall();
  return namesRecall();
}

function editTools() {
  return `<div class="rtools">
    <button class="tool" data-tool="ins">${ICONS.plus}<span>Insert</span></button>
    <button class="tool" data-tool="del">${ICONS.minus}<span>Delete</span></button>
    <button class="tool" data-tool="clr">${ICONS.backspace}<span>Clear</span></button>
  </div>`;
}

function slotNum(i) { return `<span class="slot-n">${i + 1}</span>`; }

function cardsRecall() {
  const { suits, vals } = deckOrder(T.p.suits, T.p.values);
  const used = new Set(T.recall.filter((x) => x != null));
  const slots = T.recall.map((c, i) => `<button class="slot cslot ${i === T.rcursor ? 'cur' : ''} ${c != null ? 'filled' : ''}" data-i="${i}">${slotNum(i)}${c != null ? cardHTML(c, T.p.style, 'xs') : ''}</button>`).join('');
  const s = suits[T.suitTab];
  const tabs = suits.map((si, k) => `<button class="suit-tab ${k === T.suitTab ? 'on' : ''} s${si}" data-k="${k}">${SUITS[si]}</button>`).join('');
  const valBtns = vals.map((v) => { const id = s * 13 + v; return `<button class="pick-card ${used.has(id) ? 'used' : ''}" data-id="${id}">${cardHTML(id, T.p.style, 'pick')}</button>`; }).join('');
  return `<div class="recall split">
    <div class="slots-wrap"><div class="slots cards-slots">${slots}</div></div>
    <div class="picker">${editTools()}<div class="suit-tabs">${tabs}</div><div class="pick-grid">${valBtns}</div></div>
  </div>`;
}

function imagesRecall() {
  const used = new Set(T.recall.filter((x) => x != null));
  const slots = T.recall.map((id, i) => `<button class="slot islot ${i === T.rcursor ? 'cur' : ''} ${id != null ? 'filled' : ''}" data-i="${i}">${slotNum(i)}${id != null ? `<img src="${imageURL(id)}" alt="">` : ''}</button>`).join('');
  const pool = T.data.recallPool.map((id) => `<button class="pick-img ${used.has(id) ? 'used' : ''}" data-id="${id}"><img src="${imageURL(id)}" alt=""></button>`).join('');
  return `<div class="recall split">
    <div class="slots-wrap"><div class="slots img-slots">${slots}</div></div>
    <div class="picker">${editTools()}<div class="pick-imgs">${pool}</div></div>
  </div>`;
}

function numbersRecall() {
  const cells = T.recall.map((d, i) => `<button class="slot nslot ${i === T.rcursor ? 'cur' : ''} ${d != null ? 'filled' : ''} ${groupEdge(i)}" data-i="${i}">${d ?? ''}</button>`).join('');
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => `<button class="key" data-k="${k}">${k}</button>`).join('');
  return `<div class="recall split">
    <div class="slots-wrap"><div class="slots num-slots">${cells}</div></div>
    <div class="picker">${editTools()}<div class="keypad">${keys}<button class="key fn" data-k="back">${ICONS.backspace}</button><button class="key" data-k="0">0</button><button class="key fn" data-k="next">${ICONS.next}</button></div></div>
  </div>`;
}
function groupEdge(i) { return T.groups.some((g) => g.start === i && i > 0) ? 'gstart' : ''; }

function wordsRecall() {
  const rows = T.recall.map((w, i) => `<li><span class="wn">${i + 1}</span><input class="winp" data-i="${i}" value="${esc(w ?? '')}" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next" inputmode="text"></li>`).join('');
  return `<div class="recall"><div class="rtools-row">${editTools()}</div><ol class="word-inputs">${rows}</ol><div class="spacer"></div></div>`;
}

function namesRecall() {
  const cards = T.data.recallOrder.map((k) => { const it = T.data.items[k];
    return `<div class="name-card"><img src="${it.face}" alt=""><input class="ninp" data-k="${k}" value="${esc(T.recall[k] ?? '')}" placeholder="Name" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" dir="auto"></div>`; }).join('');
  return `<div class="recall"><div class="names-grid">${cards}</div><div class="spacer"></div></div>`;
}

function nextEmpty(from) {
  for (let k = 1; k <= T.n; k++) { const i = (from + k) % T.n; if (T.recall[i] == null) return i; }
  return Math.min(from + 1, T.n - 1);
}
function placeItem(val) {
  const existing = T.recall.indexOf(val);
  if (existing >= 0) T.recall[existing] = null;
  T.recall[T.rcursor] = val;
  T.rcursor = nextEmpty(T.rcursor);
  buzz(8);
  rerenderRecall();
}
function shiftInsert(at) { T.recall.splice(at, 0, null); T.recall.length = T.n; }
function shiftDelete(at) { T.recall.splice(at, 1); T.recall.push(null); }

function rerenderRecall() {
  const st = $('.t-stage'); const sw = $('.slots-wrap'); const pk = $('.pick-imgs');
  const s1 = sw?.scrollTop, s2 = pk?.scrollTop;
  st.innerHTML = recallView(); bindRecall();
  const sw2 = $('.slots-wrap'); if (sw2 && s1 != null) sw2.scrollTop = s1;
  const pk2 = $('.pick-imgs'); if (pk2 && s2 != null) pk2.scrollTop = s2;
  $('.slot.cur')?.scrollIntoView({ block: 'nearest' });
}

function numInput(d) { T.recall[T.rcursor] = d; T.rcursor = Math.min(T.rcursor + 1, T.n - 1); buzz(6); rerenderRecall(); }
function numBack() {
  if (T.recall[T.rcursor] != null && (T.rcursor === T.n - 1)) { T.recall[T.rcursor] = null; }
  else if (T.rcursor > 0) { T.rcursor -= 1; T.recall[T.rcursor] = null; }
  rerenderRecall();
}

function bindRecall() {
  $$('.slot').forEach((b) => b.onclick = () => { T.rcursor = +b.dataset.i; rerenderRecall(); });
  $$('.tool').forEach((b) => b.onclick = () => {
    const t = b.dataset.tool;
    if (T.ev === 'words') {
      const i = +(document.activeElement?.dataset?.i ?? T.rcursor);
      syncWords();
      if (t === 'ins') shiftInsert(i); else if (t === 'del') shiftDelete(i); else T.recall[i] = null;
      T.rcursor = i; rerenderRecall(); $(`.winp[data-i="${i}"]`)?.focus(); return;
    }
    if (t === 'ins') shiftInsert(T.rcursor); else if (t === 'del') shiftDelete(T.rcursor); else T.recall[T.rcursor] = null;
    rerenderRecall();
  });
  $$('.suit-tab').forEach((b) => b.onclick = () => { T.suitTab = +b.dataset.k; rerenderRecall(); });
  $$('.pick-card').forEach((b) => b.onclick = () => placeItem(+b.dataset.id));
  $$('.pick-img').forEach((b) => b.onclick = () => placeItem(+b.dataset.id));
  $$('.key').forEach((b) => b.onclick = () => {
    const k = b.dataset.k;
    if (k === 'back') numBack(); else if (k === 'next') { T.rcursor = Math.min(T.rcursor + 1, T.n - 1); rerenderRecall(); } else numInput(+k);
  });
  $$('.winp').forEach((inp) => {
    inp.oninput = () => { T.recall[+inp.dataset.i] = inp.value; };
    inp.onfocus = () => { T.rcursor = +inp.dataset.i; };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const nx = $(`.winp[data-i="${+inp.dataset.i + 1}"]`); if (nx) nx.focus(); else inp.blur(); } };
  });
  const ninps = $$('.ninp');
  ninps.forEach((inp, idx) => {
    inp.oninput = () => { T.recall[+inp.dataset.k] = inp.value; };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const nx = ninps[idx + 1]; if (nx) nx.focus(); else inp.blur(); } };
  });
}
function syncWords() { $$('.winp').forEach((inp) => { T.recall[+inp.dataset.i] = inp.value || null; }); }

// ---------- scoring ----------
function finish() {
  if (T.ev === 'words') syncWords();
  if (T.ev === 'names' || T.ev === 'intl') $$('.ninp').forEach((inp) => { T.recall[+inp.dataset.k] = inp.value; });
  clearInterval(tick); stopAuto(); keepAwake(false);
  const items = T.data.items;
  let correct;
  if (T.ev === 'words') correct = items.map((w, i) => wordMatches(T.recall[i], w));
  else if (T.ev === 'names' || T.ev === 'intl') correct = items.map((it, i) => nameMatches(T.recall[i], it.name));
  else correct = items.map((v, i) => T.recall[i] === v);
  const score = correct.filter(Boolean).length;
  const out = {
    ev: T.ev, mode: T.mode, level: T.level, n: T.n, score, correct,
    memoTime: T.memoTime ?? T.memoLimit, recallTime: T.recallTime ?? T.recallLimit,
    memoLimit: T.memoLimit, recallLimit: T.recallLimit, autoTotal: T.autoTotal || null,
    groups: T.e.groupsPref ? T.groupsPattern : null, items, recall: T.recall.slice(), data: T.data, prefs: T.p, dailyKey: T.dailyKey,
  };
  T.phase = 'done';
  const cb = onFinish; T = null; document.body.classList.remove('in-trial');
  cb?.(out);
}

// ---------- review rendering (used by results screen) ----------
export function reviewHTML(res) {
  const { ev, items, recall, correct, prefs } = res;
  if (ev === 'cards') {
    return `<div class="rv-grid cards">${items.map((c, i) => `<div class="rv ${correct[i] ? 'ok' : 'bad'}"><span class="rv-n">${i + 1}</span>${cardHTML(c, prefs.style, 'xs')}${correct[i] ? '' : `<span class="rv-you">${recall[i] != null ? esc(cardLabel(recall[i], prefs.style)) : '—'}</span>`}</div>`).join('')}</div>`;
  }
  if (ev === 'numbers') {
    return `<div class="rv-grid nums">${items.map((d, i) => `<div class="rv ${correct[i] ? 'ok' : 'bad'}"><b>${d}</b>${correct[i] ? '' : `<span class="rv-you">${recall[i] ?? '·'}</span>`}</div>`).join('')}</div>`;
  }
  if (ev === 'images') {
    return `<div class="rv-grid imgs">${items.map((id, i) => `<div class="rv ${correct[i] ? 'ok' : 'bad'}"><span class="rv-n">${i + 1}</span><img src="${imageURL(id)}" alt="">${correct[i] ? '' : (recall[i] != null ? `<img class="rv-youimg" src="${imageURL(recall[i])}" alt="">` : '<span class="rv-you">—</span>')}</div>`).join('')}</div>`;
  }
  if (ev === 'words') {
    return `<ol class="rv-words">${items.map((w, i) => `<li class="${correct[i] ? 'ok' : 'bad'}"><b>${esc(w)}</b>${correct[i] ? '' : `<span class="rv-you">${esc(recall[i] || '—')}</span>`}</li>`).join('')}</ol>`;
  }
  return `<div class="rv-names">${items.map((it, i) => `<div class="rv ${correct[i] ? 'ok' : 'bad'}"><img src="${it.face}" alt=""><b dir="auto">${esc(it.name)}</b>${correct[i] ? '' : `<span class="rv-you" dir="auto">${esc(recall[i] || '—')}</span>`}</div>`).join('')}</div>`;
}
