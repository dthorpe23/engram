"""Embed every Images-pool photo with CLIP (for subject grouping). Usage: clip_embed.py <clip_dir> <img_dir> <out.npy>"""
import os, sys, numpy as np, onnxruntime as ort
from PIL import Image
C, src, outp = sys.argv[1:4]
vis = ort.InferenceSession(f"{C}/vision_model_quantized.onnx")
MEAN = np.array([0.48145466, 0.4578275, 0.40821073]); STD = np.array([0.26862954, 0.26130258, 0.27577711])
def prep(p):
    im = Image.open(p).convert("RGB").resize((224, 224), Image.BICUBIC)
    return ((np.asarray(im, dtype=np.float32) / 255 - MEAN) / STD).transpose(2, 0, 1).astype(np.float32)
files = sorted(f for f in os.listdir(src) if f.endswith(".webp"))
out = []
for i in range(0, len(files), 64):
    x = np.stack([prep(os.path.join(src, f)) for f in files[i:i + 64]])
    o = dict(zip([n.name for n in vis.get_outputs()], vis.run(None, {"pixel_values": x})))["image_embeds"]
    out.append(o / np.linalg.norm(o, axis=1, keepdims=True))
    if i % 1280 == 0: print(i, flush=True)
np.save(outp, np.concatenate(out).astype(np.float32)); print("done", len(files))
