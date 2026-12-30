"""Build Engram's data pools: words, names (per language), international names (per script), faces."""
import csv, json, os, re, sys, unicodedata, random
import numpy as np
from PIL import Image

DL = sys.argv[1]; APP = sys.argv[2]
DATA = os.path.join(APP, "data"); os.makedirs(DATA, exist_ok=True)
random.seed(42)

# ---------- words ----------
import nltk
nltk.data.path.insert(0, os.path.join(DL, "words", "nltk_data"))
try:
    from nltk.corpus import stopwords; stop = set(stopwords.words("english"))
except LookupError:
    nltk.download("stopwords", download_dir=os.path.join(DL, "words", "nltk_data"), quiet=True)
    from nltk.corpus import stopwords; stop = set(stopwords.words("english"))
extra_stop = set("""are have all one can will just like about out get would could should also much many more most such than then them they their there these those very what when where which while who whom whose why yes yet you your yours ours ourselves myself himself herself itself themselves another anyone anything anybody everyone everything everybody nobody nothing someone something somebody however although though unless until upon whether within without onto into across among around before behind below beneath beside between beyond during except inside outside since through toward towards under unlike via etc mr mrs ms dr pm am lol omg ok okay hey hi hello gonna wanna gotta yeah yep nope""".split())
bad = set("""sex sexy porn fuck shit damn hell bitch ass rape nazi penis vagina nude naked cocaine heroin whore slut negro bastard crap dick cock pussy boob boobs tits nigger fag faggot retard terrorist hitler genocide suicide masturbate orgasm erotic anal semen sperm""".split())
words = json.load(open(os.path.join(DL, "words", "words_en.json")))
from nltk.corpus import wordnet as wn
def base_form(w):
    for pos in ("n", "v", "a"):
        m = wn.morphy(w, pos)
        if m and m != w: return False
    return True
bad |= set("sexist sexism racist racism slavery torture abuse abortion".split())
pool = [w for w, z, p in words if 3.0 <= z <= 6.0 and w not in stop and w not in extra_stop and w not in bad and len(w) >= 3 and base_form(w)]
json.dump(pool, open(os.path.join(DATA, "words-en.json"), "w"), separators=(",", ":"))
print("words", len(pool))

# ---------- names: English (SSA, public domain) ----------
import pandas as pd
ssa = pd.read_csv(os.path.join(DL, "names", "ssa_agg.csv"))
tot = ssa.groupby("name")["n"].sum()
best = ssa.sort_values("n", ascending=False).drop_duplicates("name")
best = best.assign(share=best.apply(lambda r: r.n / tot[r["name"]], axis=1))
best = best[best.share >= 0.8]
en = {"m": best[best.sex == "M"].head(2200)["name"].tolist(), "f": best[best.sex == "F"].head(2200)["name"].tolist()}

# ---------- names: Wikidata native labels (CC0) ----------
def clean(n):
    n = unicodedata.normalize("NFC", n.strip())
    if not n or len(n) > 18 or re.search(r"[\(\)\[\],/0-9\.\?!]", n): return None
    if " " in n and len(n.split()) > 2: return None
    return n

rows = list(csv.DictReader(open(os.path.join(DL, "names", "wd_names.csv"), encoding="utf-8")))
by_lang = {}
for r in rows:
    n = clean(r["name"])
    if not n: continue
    lang = r["lang"].lower()
    by_lang.setdefault(lang, {"m": set(), "f": set()})[r["g"]].add(n)

NAME_LANGS = {  # display name -> wikidata lang codes
    "Arabic": ["ar"], "Bengali": ["bn"], "Chinese": ["zh", "zh-hans", "zh-hant", "zh-cn", "zh-tw"], "Czech": ["cs"], "Danish": ["da"],
    "Dutch": ["nl"], "Finnish": ["fi"], "French": ["fr"], "German": ["de"], "Greek": ["el"], "Hebrew": ["he"], "Hindi": ["hi"],
    "Hungarian": ["hu"], "Irish": ["ga"], "Italian": ["it"], "Japanese": ["ja"], "Korean": ["ko"], "Norwegian": ["no", "nb", "nn"],
    "Persian": ["fa"], "Polish": ["pl"], "Portuguese": ["pt", "pt-br"], "Russian": ["ru"], "Serbian": ["sr", "sr-cyrl", "sr-el"],
    "Spanish": ["es", "es-419"], "Swedish": ["sv"], "Thai": ["th"], "Turkish": ["tr"], "Ukrainian": ["uk"], "Uzbek": ["uz"],
    "Indonesian": ["id", "ms"], "Azerbaijani": ["az"], "Icelandic": ["is"], "Lithuanian": ["lt"], "Slovenian": ["sl"],
    "Vietnamese": ["vi"], "Mongolian": ["mn"], "Slovak": ["sk"], "Nepali": ["ne"],
}
names_out = {"English": en}
for disp, codes in NAME_LANGS.items():
    m, f = set(), set()
    for c in codes:
        if c in by_lang: m |= by_lang[c]["m"]; f |= by_lang[c]["f"]
    both = m & f; m -= both; f -= both
    if len(m) >= 30 and len(f) >= 30:
        names_out[disp] = {"m": sorted(m), "f": sorted(f)}
os.makedirs(os.path.join(DATA, "names"), exist_ok=True)
index = {}
for disp, d in names_out.items():
    fn = re.sub(r"[^a-z]", "", disp.lower())
    json.dump(d, open(os.path.join(DATA, "names", fn + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    index[disp] = {"file": fn, "m": len(d["m"]), "f": len(d["f"])}
json.dump(index, open(os.path.join(DATA, "names", "index.json"), "w"), indent=1)
print("names langs", len(index), {k: (v["m"], v["f"]) for k, v in index.items()})

# ---------- international names by script ----------
def script_of(s):
    cats = set()
    for ch in s:
        if ch in " -'’": continue
        o = ord(ch)
        if 0x0600 <= o <= 0x06FF or 0x0750 <= o <= 0x077F or 0xFB50 <= o <= 0xFEFF: cats.add("Arabic")
        elif 0x0400 <= o <= 0x04FF: cats.add("Cyrillic")
        elif 0x0900 <= o <= 0x097F: cats.add("Devanagari")
        elif 0x0590 <= o <= 0x05FF: cats.add("Hebrew")
        elif 0x3040 <= o <= 0x30FF: cats.add("Kana")
        elif 0x4E00 <= o <= 0x9FFF or 0x3400 <= o <= 0x4DBF: cats.add("Han")
        elif 0xAC00 <= o <= 0xD7AF or 0x1100 <= o <= 0x11FF: cats.add("Korean")
        elif 0x0E00 <= o <= 0x0E7F: cats.add("Thai")
        elif ch.isalpha() and (o < 0x250 or 0x1E00 <= o <= 0x1EFF): cats.add("Latin")
        else: cats.add("Other")
    return cats

intl = {}
def add(script, lang, g, n):
    intl.setdefault(script, {}).setdefault(lang, {"m": set(), "f": set()})[g].add(n)
for lang, d in by_lang.items():
    for g in ("m", "f"):
        for n in d[g]:
            c = script_of(n)
            if len(c) != 1:
                if c <= {"Han", "Kana"} and lang.startswith("ja"): add("Japanese", "ja", g, n)
                continue
            c = c.pop()
            if c == "Arabic": add("Persian" if lang == "fa" else "Arabic", lang, g, n)
            elif c == "Han": add("Japanese" if lang.startswith("ja") else "Chinese", lang, g, n)
            elif c == "Kana": add("Japanese", lang, g, n)
            elif c == "Latin":
                if lang in ("en", "en-us", "en-gb"): continue
                add("Latin", lang, g, n)
            elif c in ("Cyrillic", "Devanagari", "Hebrew", "Korean", "Thai"): add(c, lang, g, n)
os.makedirs(os.path.join(DATA, "intl"), exist_ok=True)
iidx = {}
for script, langs in intl.items():
    flat = {"m": set(), "f": set()}
    groups = []
    for lang, d in langs.items():
        flat["m"] |= d["m"]; flat["f"] |= d["f"]
    both = flat["m"] & flat["f"]
    if script == "Latin":
        # keep per-language groups so draws are international, not dominated by one language
        for lang, d in langs.items():
            m = sorted(d["m"] - both); f = sorted(d["f"] - both)
            random.shuffle(m); random.shuffle(f); m = sorted(m[:300]); f = sorted(f[:300])
            if len(m) >= 8 and len(f) >= 8: groups.append({"lang": lang, "m": m, "f": f})
        out = {"groups": groups}
        cm = sum(len(g["m"]) for g in groups); cf = sum(len(g["f"]) for g in groups)
    else:
        m = sorted(flat["m"] - both); f = sorted(flat["f"] - both)
        out = {"groups": [{"lang": "*", "m": m, "f": f}]}; cm, cf = len(m), len(f)
    if cm >= 30 and cf >= 30:
        fn = script.lower()
        json.dump(out, open(os.path.join(DATA, "intl", fn + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        iidx[script] = {"file": fn, "m": cm, "f": cf}
json.dump(iidx, open(os.path.join(DATA, "intl", "index.json"), "w"), indent=1)
print("intl", iidx)

# ---------- faces ----------
tags = json.load(open(os.path.join(DL, "t2i", "tags.json")))
files = json.load(open(os.path.join(DL, "t2i", "tags.json.files.json")))
E = np.load(os.path.join(DL, "t2i", "tags.json.emb.npy"))
idx = {f: i for i, f in enumerate(files)}
keep = {"m": [], "f": []}
chosen = []
for f in files:
    v = tags[f]
    if v["real"][0] <= 0.5 or v["single"][0] <= 0.5: continue
    g = "m" if v["gender"][0] > 0.85 else ("f" if v["gender"][0] < 0.15 else None)
    if not g: continue
    e = E[idx[f]]
    if chosen and max(float(e @ E[idx[c]]) for c in chosen[-400:]) > 0.95: continue
    chosen.append(f); keep[g].append(f)
fd = os.path.join(APP, "assets", "faces");
attrib = []
for g in ("m", "f"):
    os.makedirs(os.path.join(fd, g), exist_ok=True)
    for i, f in enumerate(keep[g], 1):
        dst = os.path.join(fd, g, f"{i:04d}.webp")
        if not os.path.exists(dst):
            Image.open(os.path.join(DL, "t2i", "raw", f)).resize((288, 288), Image.LANCZOS).save(dst, "WEBP", quality=72, method=5)
        attrib.append([f"faces/{g}/{i:04d}.webp", "SFHQ-T2I/" + f])
json.dump({"m": len(keep["m"]), "f": len(keep["f"])}, open(os.path.join(DATA, "faces.json"), "w"))
with open(os.path.join(APP, "assets", "faces-sources.csv"), "w", newline="") as fh:
    w = csv.writer(fh); w.writerow(["file", "source"]); w.writerows(attrib)
print("faces", {g: len(v) for g, v in keep.items()})
