// Event definitions. Mechanics mirror Memory League's training area (see docs/SURVEY.md);
// all assets, pools and UI are Engram's own.

const L = (pairs) => pairs.map(([items, need]) => ({ items, need }));

export const EVENTS = {
  cards: {
    id: 'cards', name: 'Cards', unit: 'cards', color: '#ff5d73', glow: 'rgba(255,93,115,.35)',
    blurb: 'Memorize a shuffled deck in order.',
    levels: L([[4, 4], [8, 8], [12, 12], [16, 16], [21, 21], [26, 26], [32, 32], [38, 38], [44, 44], [52, null]]),
    rule: 'Recall them all correctly to level up.',
    range: [4, 52], dailyItems: 52, groupsPref: true, defaultGroups: '2',
  },
  numbers: {
    id: 'numbers', name: 'Numbers', unit: 'digits', color: '#ffb547', glow: 'rgba(255,181,71,.35)',
    blurb: 'Memorize random digits in order.',
    levels: L([[8, 8], [12, 12], [18, 18], [24, 24], [30, 30], [40, 40], [50, 50], [60, 60], [70, 70], [80, null]]),
    rule: 'Recall them all correctly to level up.',
    range: [8, 80], dailyItems: 80, groupsPref: true, defaultGroups: '2',
  },
  images: {
    id: 'images', name: 'Images', unit: 'images', color: '#3ddc97', glow: 'rgba(61,220,151,.35)',
    blurb: 'Memorize the order of random photos.',
    levels: L([[6, 6], [8, 8], [10, 10], [12, 12], [14, 14], [16, 16], [18, 18], [22, 22], [26, 26], [30, null]]),
    rule: 'Recall them all correctly to level up.',
    range: [6, 30], dailyItems: 30, groupsPref: true, defaultGroups: '1', maxGroup: 5,
  },
  words: {
    id: 'words', name: 'Words', unit: 'words', color: '#5ab0ff', glow: 'rgba(90,176,255,.35)',
    blurb: 'Memorize a list of random words in order.',
    levels: L([[6, 4], [10, 7], [14, 10], [18, 12], [22, 15], [26, 18], [30, 20], [35, 24], [42, 28], [50, null]]),
    rule: 'Recall at least 2/3 correctly to level up.',
    range: [6, 50], dailyItems: 50, groupsPref: true, defaultGroups: '1',
  },
  names: {
    id: 'names', name: 'Names', unit: 'names', color: '#b18cff', glow: 'rgba(177,140,255,.35)',
    blurb: 'Put first names to faces.',
    levels: L([[6, 4], [8, 6], [10, 7], [12, 8], [14, 10], [16, 11], [18, 12], [22, 15], [26, 18], [30, null]]),
    rule: 'Recall at least 2/3 correctly to level up.',
    range: [6, 30], dailyItems: 30, groupsPref: false,
  },
  intl: {
    id: 'intl', name: 'International Names', short: 'Intl Names', unit: 'names', color: '#ff8ad8', glow: 'rgba(255,138,216,.35)',
    blurb: 'Names from around the world, in the script you choose.',
    levels: L([[6, 3], [8, 4], [10, 5], [12, 6], [14, 7], [16, 8], [18, 9], [22, 11], [26, 13], [30, null]]),
    rule: 'Recall at least half correctly to level up.',
    range: [6, 30], dailyItems: 30, groupsPref: false,
  },
};

export const ORDER = ['cards', 'numbers', 'images', 'words', 'names', 'intl'];
export const STANDARD = { memo: 60, recall: 240 };
export const PRE_RECALL = 10;

export const ICONS = {
  cards: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="11" height="15" rx="2" transform="rotate(-8 8.5 12.5)"/><rect x="9" y="4" width="11" height="15" rx="2" transform="rotate(8 14.5 11.5)"/><path d="M14.6 9.4c-.9-1-2.6-.4-2.4 1 .2 1.2 2.1 2.4 2.1 2.4s1.9-1 2.3-2.2c.4-1.4-1.2-2.2-2-1.2z"/></svg>',
  numbers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 7 20M17 4l-2 16M4 9h16M3 15h16"/></svg>',
  images: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  words: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V5h12v2M10 5v14M7 19h6M14 12h6M17 12v7M15.5 19h3"/></svg>',
  names: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  intl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3.5 5 5.5 5 10.5A5 5 0 0 1 12 18a5 5 0 0 1-5-5.5c0-2 1-3.5 2-4.5.2 1.5 1 2.5 2 3 0-3 .5-6 1-9z"/><path d="M12 22a6.5 6.5 0 0 1-6.5-6.5c0-.6.1-1.2.2-1.7A6.5 6.5 0 0 0 12 20a6.5 6.5 0 0 0 6.3-6.2c.1.5.2 1.1.2 1.7A6.5 6.5 0 0 1 12 22z" opacity=".5"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10-6.5a1 1 0 0 0 0-1.8l-10-6.5A1 1 0 0 0 8 5.5z"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  first: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 5l-7 7 7 7M7 5v14"/></svg>',
  trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  backspace: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1zM17 9l-5 6M12 9l5 6"/></svg>',
};

export function levelInfo(ev, level) {
  const e = EVENTS[ev]; const i = Math.max(1, Math.min(10, level)) - 1;
  return { level: i + 1, items: e.levels[i].items, need: e.levels[i].need };
}

// "2 1" -> group sizes covering n items
export function parseGroups(pattern, n, maxGroup = 99) {
  const parts = String(pattern || '1').trim().split(/\s+/).map(Number).filter((x) => x >= 1 && x <= maxGroup);
  const sizes = parts.length ? parts : [1];
  const groups = []; let start = 0, k = 0;
  while (start < n) {
    const size = Math.min(sizes[k % sizes.length], n - start);
    groups.push({ start, size }); start += size; k += 1;
  }
  return groups;
}
