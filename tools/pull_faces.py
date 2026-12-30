import json, random, io, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
import rzip

base = sys.argv[1]
N_DEV = int(sys.argv[2]) if len(sys.argv) > 2 else 2300
cd = json.load(open(f"{base}/cd.json"))
final = json.load(open(f"{base}/cd.json.url.json"))["final"]
pro = sorted(k for k in cd if "FLUX1_pro" in k)
dev = sorted(k for k in cd if "FLUX1_dev" in k)
random.seed(7)
pick = pro + random.sample(dev, N_DEV)
out = f"{base}/raw"
os.makedirs(out, exist_ok=True)

def job(k):
    dst = os.path.join(out, os.path.basename(k).replace(".jpg", ".jpg"))
    if os.path.exists(dst):
        return 1
    for attempt in range(3):
        try:
            data = rzip.read_member(final, tuple(cd[k]))
            im = Image.open(io.BytesIO(data)).convert("RGB")
            im = im.resize((384, 384), Image.LANCZOS)
            im.save(dst, quality=90)
            return 1
        except Exception as e:
            err = e
    print("fail", k, err, flush=True)
    return 0

done = 0
with ThreadPoolExecutor(16) as ex:
    for i, r in enumerate(ex.map(job, pick)):
        done += r
        if i % 250 == 0:
            print(i, done, flush=True)
print("total", done, flush=True)
