"""Download Open Images (CC BY 2.0) validation photos, crop square, save small webp + attribution CSV."""
import csv, io, os, random, sys, requests
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

base = sys.argv[1]
target = int(sys.argv[2])
out = os.path.join(base, "img")
os.makedirs(out, exist_ok=True)
rows = [r for r in csv.DictReader(open(os.path.join(base, "val.csv"), encoding="utf-8"))
        if "licenses/by/2.0" in r["License"]]
random.seed(11)
random.shuffle(rows)
rows = rows[: int(target * 1.08)]
S = requests.Session()
S.headers["User-Agent"] = "memory-gym-builder/1.0"

def job(r):
    dst = os.path.join(out, r["ImageID"] + ".webp")
    if os.path.exists(dst):
        return r
    try:
        resp = S.get(f"https://open-images-dataset.s3.amazonaws.com/validation/{r['ImageID']}.jpg", timeout=60)
        resp.raise_for_status()
        im = Image.open(io.BytesIO(resp.content)).convert("RGB")
        rot = r.get("Rotation") or "0"
        if rot not in ("", "0", "0.0"):
            im = im.rotate(-float(rot), expand=True)
        w, h = im.size
        if min(w, h) < 200:
            return None
        s = min(w, h)
        im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((320, 320), Image.LANCZOS)
        im.save(dst, "WEBP", quality=70, method=5)
        return r
    except Exception as e:
        return None

ok = []
with ThreadPoolExecutor(32) as ex:
    for i, r in enumerate(ex.map(job, rows)):
        if r:
            ok.append(r)
        if i % 1000 == 0:
            print(i, len(ok), flush=True)
with open(os.path.join(base, "attribution.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["file", "title", "author", "author_url", "source_url", "license"])
    for r in ok:
        w.writerow([r["ImageID"] + ".webp", r["Title"], r["Author"], r["AuthorProfileURL"], r["OriginalLandingURL"], r["License"]])
print("total", len(ok), flush=True)
