// Pools and trial generation.
const cache = {};
async function json(path) {
  if (!cache[path]) cache[path] = fetch(path).then((r) => { if (!r.ok) throw new Error(path); return r.json(); });
  return cache[path];
}
export const loadManifest = () => json('data/manifest.json');
export const loadWords = () => json('data/words-en.json');
export const loadNameIndex = () => json('data/names/index.json');
export const loadIntlIndex = () => json('data/intl/index.json');
const loadImgGroups = () => json('data/img-groups.json');

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const seedFrom = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const randSeed = () => (crypto.getRandomValues(new Uint32Array(1))[0]) || 7;

function shuffle(arr, r) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function sampleRange(count, n, r) { // n distinct ints in [1..count]
  const s = new Set(); while (s.size < n) s.add(1 + Math.floor(r() * count)); return [...s];
}

// ---------- cards ----------
export const SUITS = ['♣', '♦', '♥', '♠'];
const RANKS = { english: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], german: ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K'], arabic: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13'] };
export function cardParts(id, style) {
  const s = Math.floor(id / 13), v = id % 13;
  const rk = (RANKS[style === 'fourColor' ? 'english' : style] || RANKS.english)[v];
  let color = s === 1 || s === 2 ? 'red' : 'black';
  if (style === 'fourColor') color = ['green', 'blue', 'red', 'black'][s];
  return { suit: SUITS[s], rank: rk, color, s, v };
}
export function cardHTML(id, style, size = 'md') {
  if (id == null) return '';
  const c = cardParts(id, style);
  return `<div class="pcard pcard-${size} c-${c.color}"><span class="pc-rank">${c.rank}</span><span class="pc-suit">${c.suit}</span><span class="pc-pip">${c.suit}</span></div>`;
}
export function cardLabel(id, style) { const c = cardParts(id, style); return c.rank + c.suit; }
export function deckOrder(suitsPref, valuesPref) {
  const suits = [...suitsPref].map((ch) => SUITS.indexOf(ch)).filter((x) => x >= 0);
  const base = [...Array(13).keys()];
  const vals = { 'A-K': base, 'K-A': base.slice().reverse(), '2-A': [...base.slice(1), 0], 'A-2': [0, ...base.slice(1).reverse()] }[valuesPref] || base;
  return { suits: suits.length === 4 ? suits : [3, 2, 1, 0], vals };
}

// ---------- names ----------
function normName(s) { return s.normalize('NFKC').trim().toLocaleLowerCase(); }
export function stripMarks(s) { return s.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC'); }
export function nameMatches(answer, truth) {
  if (!answer) return false;
  const a = normName(answer), t = normName(truth);
  return a === t || stripMarks(a) === stripMarks(t);
}
export function wordMatches(answer, truth) {
  if (!answer) return false;
  return answer.trim().toLowerCase().replace(/\s+/g, ' ') === truth.toLowerCase();
}

// ---------- images: one photo per subject group ----------
// Photos are grouped by subject (tools/clip_groups.py). A trial takes at most one photo per group and skips
// groups that look like ones already chosen, so you don't get three dogs in one session.
async function pickImages(count, n, r) {
  let G;
  try { G = await loadImgGroups(); } catch { return sampleRange(count, n, r); }
  // weighted shuffle (weight = sqrt of group size): big groups come up a bit more, so small groups' photos don't repeat too often
  const order = G.groups.map((g, i) => [-Math.log(r() || 1e-9) / Math.sqrt(g.length), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const out = [], usedGroups = new Set(), blocked = new Set(), usedTags = new Set();
  const tagsOf = (id) => [G.tag[id - 1], G.tag2[id - 1]].filter((k) => k >= 0);
  const take = (g, id) => { out.push(id); usedGroups.add(g); G.near[g].forEach((x) => blocked.add(x)); tagsOf(id).forEach((k) => usedTags.add(k)); };
  // pass 1: new group, not a look-alike of a chosen group, and a photo whose subject isn't in the trial yet
  for (const g of order) {
    if (out.length === n) break;
    if (blocked.has(g)) continue;
    const pool = G.groups[g];
    for (let t = 0; t < 40; t++) { const id = pool[Math.floor(r() * pool.length)]; if (!tagsOf(id).some((k) => usedTags.has(k))) { take(g, id); break; } }
  }
  // pass 2 (only for very long trials): relax the rules, still one photo per group
  for (const g of order) { if (out.length === n) break; if (!usedGroups.has(g)) take(g, G.groups[g][Math.floor(r() * G.groups[g].length)]); }
  return out;
}

// ---------- trial generation ----------
export async function makeTrial(ev, n, prefs, seed) {
  const r = rng(seed ?? randSeed());
  const man = await loadManifest();
  if (ev === 'cards') return { items: shuffle([...Array(52).keys()], r).slice(0, n) };
  if (ev === 'numbers') return { items: Array.from({ length: n }, () => Math.floor(r() * 10)) };
  if (ev === 'images') {
    const items = await pickImages(man.images, n, r);
    return { items, recallPool: shuffle(items, r) };
  }
  if (ev === 'words') {
    const words = await loadWords();
    const idx = new Set(); while (idx.size < n) idx.add(Math.floor(r() * words.length));
    return { items: [...idx].map((i) => words[i]) };
  }
  // names + intl
  const faces = { m: sampleRange(man.faces.m, n, r), f: sampleRange(man.faces.f, n, r) };
  let pools;
  if (ev === 'names') {
    const idx = await loadNameIndex();
    const lang = idx[prefs.names.language] ? prefs.names.language : 'English';
    const d = await json(`data/names/${idx[lang].file}.json`);
    pools = [{ m: d.m, f: d.f }];
  } else {
    const idx = await loadIntlIndex();
    const sc = idx[prefs.intl.script] ? prefs.intl.script : 'Latin';
    const d = await json(`data/intl/${idx[sc].file}.json`);
    pools = d.groups;
  }
  const used = new Set(); const items = []; let fi = { m: 0, f: 0 };
  for (let i = 0; i < n; i++) {
    const g = r() < 0.5 ? 'm' : 'f';
    let name, tries = 0;
    do { const p = pools[Math.floor(r() * pools.length)]; const list = p[g]; name = list[Math.floor(r() * list.length)]; tries++; }
    while ((used.has(normName(name)) || used.has(stripMarks(normName(name)))) && tries < 200);
    used.add(normName(name)); used.add(stripMarks(normName(name)));
    items.push({ face: `assets/faces/${g}/${String(faces[g][fi[g]++]).padStart(4, '0')}.webp`, name, g });
  }
  return { items, recallOrder: shuffle([...Array(n).keys()], r) };
}

export const imageURL = (id) => `assets/img/${String(id).padStart(5, '0')}.webp`;
