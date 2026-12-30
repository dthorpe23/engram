"""Read individual members out of a remote zip using HTTP range requests (zip64 aware)."""
import struct, zlib, requests, sys, json, os

URL = "https://huggingface.co/datasets/bitmind/SyntheticFacesHQ/resolve/main/SyntheticFacesHighQuality-T2I.zip"
S = requests.Session()
S.headers["User-Agent"] = "memory-gym-builder/1.0"

def rng(url, start, end):
    r = S.get(url, headers={"Range": f"bytes={start}-{end}"}, timeout=120)
    r.raise_for_status()
    return r.content

def size(url):
    r = S.head(url, allow_redirects=True, timeout=60)
    return int(r.headers["Content-Length"]), r.url

def central_directory(url):
    total, final = size(url)
    tail = rng(final, total - 65536 - 22, total - 1)
    i = tail.rfind(b"PK\x05\x06")
    cd_size, cd_off = struct.unpack("<II", tail[i + 12:i + 20])
    nent = struct.unpack("<H", tail[i + 10:i + 12])[0]
    j = tail.rfind(b"PK\x06\x06")
    if j != -1:
        nent, cd_size, cd_off = struct.unpack("<QQQ", tail[j + 32:j + 56])
    cd = rng(final, cd_off, cd_off + cd_size - 1)
    out, p = {}, 0
    while p < len(cd) and cd[p:p + 4] == b"PK\x01\x02":
        (method,) = struct.unpack("<H", cd[p + 10:p + 12])
        csize, usize = struct.unpack("<II", cd[p + 20:p + 28])
        nlen, elen, clen = struct.unpack("<HHH", cd[p + 28:p + 34])
        (loff,) = struct.unpack("<I", cd[p + 42:p + 46])
        name = cd[p + 46:p + 46 + nlen].decode("utf-8", "replace")
        extra = cd[p + 46 + nlen:p + 46 + nlen + elen]
        q = 0
        while q < len(extra):
            hid, hl = struct.unpack("<HH", extra[q:q + 4])
            if hid == 1:
                vals = extra[q + 4:q + 4 + hl]; k = 0
                if usize == 0xFFFFFFFF: usize = struct.unpack("<Q", vals[k:k + 8])[0]; k += 8
                if csize == 0xFFFFFFFF: csize = struct.unpack("<Q", vals[k:k + 8])[0]; k += 8
                if loff == 0xFFFFFFFF: loff = struct.unpack("<Q", vals[k:k + 8])[0]; k += 8
            q += 4 + hl
        out[name] = (loff, csize, method)
        p += 46 + nlen + elen + clen
    return final, out

def read_member(final, info):
    loff, csize, method = info
    hdr = rng(final, loff, loff + 29)
    nlen, elen = struct.unpack("<HH", hdr[26:30])
    start = loff + 30 + nlen + elen
    data = rng(final, start, start + csize - 1)
    if method == 8:
        data = zlib.decompress(data, -15)
    return data

if __name__ == "__main__":
    final, cd = central_directory(URL)
    json.dump({k: v for k, v in cd.items()}, open(sys.argv[1], "w"))
    json.dump({"final": final}, open(sys.argv[1] + ".url.json", "w"))
    print(len(cd), [k for k in cd if not k.lower().endswith((".jpg", ".png"))][:20])
