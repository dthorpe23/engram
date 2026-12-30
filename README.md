# Engram: a phone-first memory gym

A personal training app for the six standard memory-sport training events. Each has levels, custom settings and a daily challenge, and results are saved on the device.

| Event | Items | Pool |
|---|---|---|
| Cards | 4–52 | a 52-card deck (Engram's own card design) |
| Numbers | 8–80 digits | random digits |
| Images | 6–30 | **15,110** photos (Open Images, CC BY 2.0) |
| Words | 6–50 | **12,278** English base-form words |
| Names | 6–30 | **3,663** synthetic faces × first names in 32 languages (4,400 English) |
| International Names | 6–30 | same faces × names in 10 scripts (Latin, Arabic, Chinese, Cyrillic, Devanagari, Hebrew, Japanese, Korean, Persian, Thai) |

Each trial runs prep countdown → memorize → 10-second pause → recall → score and review. The modes are:
- **Levels** (10 per event, 1:00 to memorize and 4:00 to recall, with Memory-League-style level-up rules).
- **Custom** (items, memorize time 5 s–30 min, recall time, auto-advance).
- **Daily** (one attempt per day, the same items all day, by UTC day).

Preferences cover card style (English, 4-color, German, numerals), direction, spacing, recall-deck suit and value order, group patterns ("2", "3 2"…), names language, international script, prep time and hide timer. The full spec, taken from a survey of Memory League's training area, is in [docs/SURVEY.md](docs/SURVEY.md).

## Results
Every session saves its event, mode, level, items, score, memorization time, recall time, limits, groups, variant and date/time. After each score you can tag sleep, energy and place, and add a note, so conditions can be compared with scores later. The **Progress** tab shows streaks, an activity grid, per-event accuracy and memorization-time trends, and personal bests by item count.

Data lives in the browser's `localStorage` on the phone. **Settings → Export JSON / CSV** saves a backup (on iPhone it opens the share sheet, where you can pick Save to Files). **Import JSON** merges a backup back in.

## Use it on iPhone
1. Open the site URL in **Safari**.
2. Tap **Share → Add to Home Screen → Add**.
3. Launch Engram from the Home Screen icon from then on. It opens full screen, works offline for anything already loaded, and iOS keeps the Home Screen app's storage. **The Home Screen app and a Safari tab have separate storage**, so use one, ideally the icon.

## Run locally
No build step. Serve the folder with any static server:

```
python -m http.server 8791 --directory .
```

Then open http://127.0.0.1:8791.

## Deploy
**First time:** run `gh auth login --web` (a token that can create repos), then `powershell -ExecutionPolicy Bypass -File tools\deploy.ps1`. That creates the public repo `dthorpe23/engram`, pushes it and turns on Pages at **https://dthorpe23.github.io/engram/**.

**After that:** GitHub Pages serves the `main` branch root. Push to `main` and Pages redeploys in a minute or two. After changing app files, bump `VERSION` in `sw.js` (and the `?v=` query strings in `index.html` if css/main.js changed) so phones pick up the update.

## Rebuilding the pools
The scripts in `tools/` rebuild everything from public sources:
- `pull_images.py`: downloads Open Images validation photos, crops them square and writes per-file attribution.
- `clip_images.py`: CLIP screen that drops unsuitable, text-heavy and blank photos and near-duplicates.
- `clip_embed.py` + `clip_groups.py`: group photos by subject into `data/img-groups.json` so a trial shows at most one dog, one car, one plate of food and so on. Run `clip_embed.py <clip_dir> assets/img emb.npy`, then `clip_groups.py <clip_dir> emb.npy 80 0.84 data/img-groups.json`. `tools/exclude-images.json` lists photos never used in trials.
- `rzip.py` + `pull_faces.py`: extract faces from the SFHQ-T2I zip on Hugging Face with HTTP range requests (no 23 GB download).
- `clip_tag.py`: CLIP zero-shot tags for faces (gender, photo vs. illustration).
- `build_pools.py`: words, names per language, international names per script, faces.

## Sources and licenses
- **Photos:** Open Images Dataset V4 validation set. Each photo is CC BY 2.0 from its Flickr author, and per-file credits are in `assets/images-attribution.csv`. Cropped and resized.
- **Faces:** SFHQ-T2I synthetic faces (D. Beniaguev). These are AI-generated, not real people. The images are labelled CC0 on Kaggle and the repo is MIT. Per-file sources are in `assets/faces-sources.csv`.
- **English first names:** US SSA baby-name data (public domain), via the CC0 `babynames` package.
- **Other names:** Wikidata given-name native labels (CC0).
- **Words:** selected with `wordfreq` frequencies (data CC BY-SA 4.0) and Princeton WordNet.
- **Cards, icons, UI, code:** Engram's own. Mechanics follow memory-sport conventions; no assets, word lists or name lists come from any memory-training site.
