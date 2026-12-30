"""CLIP screen for the Images pool: flag unsuitable / text-heavy / blank, and find near-duplicates."""
import os, sys, json, numpy as np, onnxruntime as ort
from PIL import Image
from tokenizers import Tokenizer

C, src, outp = sys.argv[1:4]
vis = ort.InferenceSession(f"{C}/vision_model_quantized.onnx")
txt = ort.InferenceSession(f"{C}/text_model_quantized.onnx")
tok = Tokenizer.from_file(f"{C}/tokenizer.json")

def tenc(texts):
    ids = [tok.encode(t).ids[:77] for t in texts]
    L = max(len(i) for i in ids)
    arr = np.array([i + [49407] * (L - len(i)) for i in ids], dtype=np.int64)
    feeds = {"input_ids": arr}
    if "attention_mask" in [i.name for i in txt.get_inputs()]:
        feeds["attention_mask"] = np.array([[1] * len(i) + [0] * (L - len(i)) for i in ids], dtype=np.int64)
    outs = dict(zip([o.name for o in txt.get_outputs()], txt.run(None, feeds)))
    e = outs["text_embeds"]; return e / np.linalg.norm(e, axis=1, keepdims=True)

MEAN = np.array([0.48145466, 0.4578275, 0.40821073]); STD = np.array([0.26862954, 0.26130258, 0.27577711])
def prep(p):
    im = Image.open(p).convert("RGB").resize((224, 224), Image.BICUBIC)
    a = (np.asarray(im, dtype=np.float32) / 255 - MEAN) / STD
    return a.transpose(2, 0, 1).astype(np.float32)

neutral = "an ordinary everyday photo"
bad = {"nsfw": "a photo containing nudity or sexual content", "gore": "a photo of blood, injury, gore or a dead body",
       "text": "a scan of a document, page of text, sign or screenshot", "blank": "a blank, blurry or almost completely dark photo",
       "weapon": "a photo of a gun or weapon"}
T = tenc([neutral] + list(bad.values()))
files = sorted(f for f in os.listdir(src) if f.endswith(".webp"))
embs, flags = [], {}
B = 64
for i in range(0, len(files), B):
    batch = files[i:i + B]
    x = np.stack([prep(os.path.join(src, f)) for f in batch])
    outs = dict(zip([o.name for o in vis.get_outputs()], vis.run(None, {"pixel_values": x})))
    e = outs["image_embeds"]; e = e / np.linalg.norm(e, axis=1, keepdims=True)
    embs.append(e)
    for j, f in enumerate(batch):
        sims = 100 * e[j] @ T.T
        r = {}
        for k, (name, _) in enumerate(bad.items()):
            pair = np.array([sims[0], sims[k + 1]]); p = np.exp(pair - pair.max()); p /= p.sum()
            r[name] = round(float(p[1]), 3)
        flags[f] = r
    if i % 1280 == 0: print(i, flush=True)
E = np.concatenate(embs).astype(np.float32)
dup = set()
for i in range(0, len(files), 1024):
    S = E[i:i + 1024] @ E.T
    for a in range(S.shape[0]):
        gi = i + a
        if files[gi] in dup: continue
        hits = np.where(S[a, gi + 1:] > 0.94)[0]
        for h in hits: dup.add(files[gi + 1 + h])
json.dump({"flags": flags, "dups": sorted(dup)}, open(outp, "w"))
print("done", len(files), "dups", len(dup))
