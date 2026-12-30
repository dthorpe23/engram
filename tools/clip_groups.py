"""Group Images-pool photos by subject so a trial never shows two of the same kind of thing.
1) Zero-shot CLIP labels each photo against a list of distinctive subjects (dog, car, flower...). Every photo of one
   subject family (all road vehicles, all sweets...) goes in one group, however varied.
2) Every photo also carries its best-guess subject family (even at low confidence) as a "tag"; a trial never
   repeats a tag, which catches the car parked in a street scene.
3) Photos that match only a generic catch-all (people, buildings, objects, scenery) are split into look-alike groups
   with spherical k-means; groups with close centres are listed as "near" so a trial skips them too.
Usage: clip_groups.py <clip_dir> <emb.npy> <K_generic> <near_threshold> <out.json>"""
import sys, json, numpy as np, onnxruntime as ort
from tokenizers import Tokenizer
Cdir, embp, K, thr, outp = sys.argv[1], sys.argv[2], int(sys.argv[3]), float(sys.argv[4]), sys.argv[5]
emb = np.load(embp)
txt = ort.InferenceSession(f"{Cdir}/text_model_quantized.onnx"); tok = Tokenizer.from_file(f"{Cdir}/tokenizer.json")
def tenc(texts):
    ids = [tok.encode(t).ids[:77] for t in texts]; L = max(map(len, ids))
    feeds = {"input_ids": np.array([i + [49407] * (L - len(i)) for i in ids], dtype=np.int64)}
    if "attention_mask" in [i.name for i in txt.get_inputs()]:
        feeds["attention_mask"] = np.array([[1] * len(i) + [0] * (L - len(i)) for i in ids], dtype=np.int64)
    e = dict(zip([o.name for o in txt.get_outputs()], txt.run(None, feeds)))["text_embeds"]
    return e / np.linalg.norm(e, axis=1, keepdims=True)
SUBJECTS = ("dog|cat|bird|horse|cow|sheep|pig|goat|chicken|duck|fish|insect|butterfly|spider|snake|lizard|frog|turtle|"
  "monkey|elephant|giraffe|zebra|lion or tiger|bear|deer|rabbit|squirrel|camel|car|truck|bus|train|airplane|helicopter|"
  "boat|ship|bicycle|motorcycle|tractor|flower|cactus|mushroom|tree|food dish|sandwich or burger|pizza|cake|cookies|"
  "bread|fruit|vegetables|cheese|coffee|beer|wine|cocktail|bottle|shoes|hat|dress|jewelry|watch|eyeglasses|handbag|"
  "doll|teddy bear|toy|lego|guitar|piano|drum|violin|microphone|camera|phone|computer|television|book|clock|lamp|"
  "chair|bed|sofa|bathtub|knife|scissors|umbrella|balloon|kite|ball|skateboard|surfboard|skis|tent|candle|flag|"
  "sculpture or statue|painting|stained glass|graffiti|church|castle|lighthouse|bridge|windmill|tower|fountain|"
  "skyscraper|beach|waterfall|mountain|snow|desert|forest|lake|sunset|moon|fireworks|baby|bride and groom|"
  "soldier|police|firefighter|doctor or nurse|chef|musician|dancer|football or soccer|basketball|baseball|tennis|"
  "swimming|running race|cyclist|horse rider|motor racing|costume or mask|clown").split("|")
GENERIC = ["people", "a person", "a building", "a street", "a room", "an object", "a landscape", "a crowd"]
T = tenc([f"a photo of a {s}" for s in SUBJECTS] + [f"a photo of {g}" for g in GENERIC])
logits = 100 * emb @ T.T
p = np.exp(logits - logits.max(1, keepdims=True)); p /= p.sum(1, keepdims=True)
best = p.argmax(1); conf = p.max(1)
nS = len(SUBJECTS)
subj = np.where((best < nS) & (conf > 0.35), best, -1)
# related subjects share one family, so e.g. cars, trucks and racing count as one kind of thing
FAMILY = {"road vehicles": "car|truck|bus|tractor|motor racing|motorcycle", "aircraft": "airplane|helicopter",
  "boats": "boat|ship", "horses": "horse|horse rider", "farm animals": "cow|sheep|pig|goat|chicken|duck", "big wild animals": "elephant|giraffe|zebra|lion or tiger|bear|camel|deer|monkey",
  "small critters": "insect|butterfly|spider", "reptiles": "snake|lizard|frog|turtle", "meals": "food dish|sandwich or burger|pizza|bread|cheese",
  "sweets": "cake|cookies", "produce": "fruit|vegetables", "drinks": "coffee|beer|wine|cocktail|bottle", "toys": "doll|teddy bear|toy|lego",
  "instruments": "guitar|piano|drum|violin|microphone|musician", "screens": "phone|computer|television|camera", "furniture": "chair|bed|sofa|lamp",
  "ball sports": "football or soccer|basketball|baseball|tennis|ball", "board sports": "skateboard|surfboard|skis", "art": "painting|graffiti|stained glass",
  "landmarks": "castle|tower|lighthouse|windmill|fountain|skyscraper", "water scenery": "beach|lake|waterfall", "sky": "sunset|moon|fireworks",
  "uniforms": "soldier|police|firefighter|doctor or nurse|chef", "clothing": "shoes|hat|dress|handbag", "small accessories": "jewelry|watch|eyeglasses"}
fam_of = {sub: f for f, subs in FAMILY.items() for sub in subs.split("|")}
groups, names = [], []
for fam in dict.fromkeys(fam_of.get(x, x) for x in SUBJECTS):
    members = [i for i, x in enumerate(SUBJECTS) if fam_of.get(x, x) == fam]
    ids = np.where(np.isin(subj, members))[0]
    if len(ids) >= 15: groups.append(ids); names.append(fam)
    else: subj[ids] = -1
rest = np.where(subj == -1)[0]; E = emb[rest]
rs = np.random.default_rng(7)
C = [E[rs.integers(len(E))]]; d = 1 - E @ C[0]
for _ in range(K - 1):
    q = np.maximum(d, 0) ** 2; C.append(E[rs.choice(len(E), p=q / q.sum())]); d = np.minimum(d, 1 - E @ C[-1])
C = np.stack(C)
for _ in range(30):
    lab = (E @ C.T).argmax(1)
    newC = np.stack([E[lab == k].mean(0) if (lab == k).any() else C[k] for k in range(K)]); newC /= np.linalg.norm(newC, axis=1, keepdims=True)
    if np.allclose(newC, C, atol=1e-5): break
    C = newC
for k in range(K):
    ids = rest[lab == k]
    if len(ids): groups.append(ids); names.append(f"misc{k}")
cent = np.stack([emb[g].mean(0) for g in groups]); cent /= np.linalg.norm(cent, axis=1, keepdims=True)
S = cent @ cent.T
near = [set(int(j) for j in np.where(S[i] > thr)[0] if j != i) for i in range(len(groups))]
# a look-alike group where 15%+ of photos lean towards a subject (e.g. dogs at the park) is "near" that subject's group
sidx = {n: i for i, n in enumerate(names)}
for gi, (g, n) in enumerate(zip(groups, names)):
    if not n.startswith("misc"): continue
    lean = best[g][best[g] < nS]
    for s_, c in zip(*np.unique(lean, return_counts=True)):
        f_ = fam_of.get(SUBJECTS[s_], SUBJECTS[s_])
        if c / len(g) >= 0.15 and f_ in sidx:
            near[gi].add(sidx[f_]); near[sidx[f_]].add(gi)
near = [sorted(x) for x in near]
# per-photo family tag from its best subject match at any confidence (-1 = generic); a trial never repeats a tag
fams = list(dict.fromkeys(fam_of.get(x, x) for x in SUBJECTS))
famidx = np.array([fams.index(fam_of.get(x, x)) for x in SUBJECTS])
ls = logits[:, :nS]; ps = np.exp(ls - ls.max(1, keepdims=True)); ps /= ps.sum(1, keepdims=True)  # subjects only
pf = ps @ np.eye(len(fams))[famidx]          # probability summed per family (car 0.20 + truck 0.13 = road vehicles 0.33)
o = np.argsort(-pf, axis=1)
tag = [int(o[i, 0]) if pf[i, o[i, 0]] > 0.25 else -1 for i in range(len(emb))]
# second family too (a model car is "toys" first, "road vehicles" second)
tag2 = [int(o[i, 1]) if pf[i, o[i, 1]] > 0.15 else -1 for i in range(len(emb))]
# drop excluded photos from every group (see tools/exclude-images.json)
import os
ex = set(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "exclude-images.json")))["ids"])
groups = [np.array([i for i in g if int(i) + 1 not in ex]) for g in groups]
json.dump({"tagNames": fams, "tag": tag, "tag2": tag2, "names": names, "groups": [[int(i) + 1 for i in g] for g in groups], "near": near}, open(outp, "w"), separators=(",", ":"))
nsub = sum(1 for n in names if not n.startswith("misc"))
print(f"{len(groups)} groups ({nsub} subject families, {len(groups)-nsub} generic); photos in subject groups: {len(emb)-len(rest)}; avg near {np.mean([len(n) for n in near]):.1f}")
print("biggest subjects:", sorted(((len(g), n) for g, n in zip(groups, names) if not n.startswith('misc')), reverse=True)[:15])
