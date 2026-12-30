# Memory League training-area survey (2026-12-30)

Source: memoryleague.com/#!/train, logged in with a user account, read from the site's own templates and app bundle (no account data captured). Trials are generated server-side, so item pools are not visible; estimates below.

## Events (Solo Training)
Cards · Images · International Names · Names · Numbers · Words

## Modes per event
- **Standard**: level ladder 1–10, 60 s memorization, 240 s recall.
- **Custom**: items (dropdown), max memo time 1–1800 s, max recall time 1–1800 s, auto-advance total time (blank or 5 s..max memo).
- **Daily Challenge**: one attempt per event per day (day starts midnight GMT), standard times.

## Level tables (items presented / score to reach next)
- Cards: 4/4, 8/8, 12/12, 16/16, 21/21, 26/26, 32/32, 38/38, 44/44, 52 (all correct)
- Numbers (digits): 8,12,18,24,30,40,50,60,70,80 (all correct)
- Images: 6,8,10,12,14,16,18,22,26,30 (all correct)
- Words: 6/4,10/7,14/10,18/12,22/15,26/18,30/20,35/24,42/28,50 (2/3)
- Names: 6/4,8/6,10/7,12/8,14/10,16/11,18/12,22/15,26/18,30 (2/3)
- International Names: 6/3,8/4,10/5,12/6,14/7,16/8,18/9,22/11,26/13,30 (1/2)

## Custom item ranges
Cards 4–52 · Images 6–30 · Names 6–30 · Numbers 8–80 · Words 6–50 · International Names (no item dropdown; level-based)

## Preferences
- All: Preparation time (None, 5, 10, 20 s); Hide timer during memorization.
- Cards: style (Arabic, English J/Q/K, English 4-color, German B/D/K); direction (→/←); groups pattern ("1", "2", "2 1"); spacing (regular/compact); recall deck suit order (24 permutations + Special); recall deck value order (A–K, K–A, 2–A, A–2).
- Numbers: groups pattern ("2", "2 2 2", "3 2").
- Images: groups (1–5 shown together).
- Words: language (40), groups pattern.
- Names: language (41).
- International Names: script (Arabic, Chinese, Cyrillic, Devanagari, Hebrew, Japanese, Korean, Latin, Persian, Thai).

## Mechanics
Phases: prep countdown → memorize (can finish early; ← → nav, return to start) → 10 s pre-recall → recall → score. Score = 1 per item in the right position (cards, images, numbers, words) or per face named correctly. Score beats time. Recall supports insert/delete shifting. Images recall = reorder all images into sequence.

## Pool size estimates
- Images: ML announced 12,000+ new photos in Nov 2018 → pool ≥12k. Ours: ~16k (Open Images, CC BY 2.0).
- Faces: unknown; ours ~3.6k synthetic (SFHQ-T2I).
- Words (English): unknown, likely several thousand; ours ~10k.
- Names (English): unknown; ours ~4k (US SSA, public domain).
