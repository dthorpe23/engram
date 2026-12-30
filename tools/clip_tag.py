"""Zero-shot tag faces with CLIP (ONNX): gender, photoreal, age band. Also returns embeddings for dedupe."""
import os, sys, json, numpy as np, onnxruntime as ort
from PIL import Image
from tokenizers import Tokenizer

C = sys.argv[1]; src = sys.argv[2]; outp = sys.argv[3]
vis = ort.InferenceSession(f"{C}/vision_model_quantized.onnx")
txt = ort.InferenceSession(f"{C}/text_model_quantized.onnx")
tok = Tokenizer.from_file(f"{C}/tokenizer.json")
print([i.name for i in vis.get_inputs()], [o.name for o in vis.get_outputs()])
print([i.name for i in txt.get_inputs()], [o.name for o in txt.get_outputs()])

def tenc(texts):
    ids = [tok.encode(t).ids[:77] for t in texts]
    L = max(len(i) for i in ids)
    arr = np.array([i + [49407] * (L - len(i)) for i in ids], dtype=np.int64)
    feeds = {"input_ids": arr}
    names = [i.name for i in txt.get_inputs()]
    if "attention_mask" in names:
        feeds["attention_mask"] = np.array([[1] * len(i) + [0] * (L - len(i)) for i in ids], dtype=np.int64)
    outs = dict(zip([o.name for o in txt.get_outputs()], txt.run(None, feeds)))
    e = outs.get("text_embeds")
    e = e / np.linalg.norm(e, axis=1, keepdims=True)
    return e

MEAN = np.array([0.48145466, 0.4578275, 0.40821073]); STD = np.array([0.26862954, 0.26130258, 0.27577711])
def prep(p):
    im = Image.open(p).convert("RGB").resize((224, 224), Image.BICUBIC)
    a = (np.asarray(im, dtype=np.float32) / 255 - MEAN) / STD
    return a.transpose(2, 0, 1).astype(np.float32)

prompts = {
    "gender": ["a photo of a man", "a photo of a woman"],
    "real": ["a realistic photograph of a person's face", "a painting, illustration, cartoon or 3D render of a face"],
    "age": ["a photo of a child", "a photo of a young adult", "a photo of a middle-aged person", "a photo of an elderly person"],
    "single": ["a portrait photo of one person", "a photo of two or more people"],
}
T = {k: tenc(v) for k, v in prompts.items()}
files = sorted(f for f in os.listdir(src) if f.endswith(".jpg"))
res = {}; embs = []
B = 32
for i in range(0, len(files), B):
    batch = files[i:i + B]
    x = np.stack([prep(os.path.join(src, f)) for f in batch])
    outs = dict(zip([o.name for o in vis.get_outputs()], vis.run(None, {"pixel_values": x})))
    e = outs["image_embeds"]; e = e / np.linalg.norm(e, axis=1, keepdims=True)
    embs.append(e)
    for j, f in enumerate(batch):
        r = {}
        for k, t in T.items():
            logits = 100 * e[j] @ t.T
            p = np.exp(logits - logits.max()); p /= p.sum()
            r[k] = [round(float(v), 3) for v in p]
        res[f] = r
    if i % 640 == 0:
        print(i, flush=True)
json.dump(res, open(outp, "w"))
np.save(outp + ".emb.npy", np.concatenate(embs)); json.dump(files, open(outp + ".files.json", "w"))
print("done", len(res))
