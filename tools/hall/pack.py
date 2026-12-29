"""Turns build/*.png and build/*.npz into the files the site loads.

    python pack.py [name,name]        # shell, tall, city, monsters, pictures

Geometry goes into gzipped .pack files: header length (uint32), a JSON header,
then the raw arrays. The reader is client/src/hall/pack.js. Pictures become WebP,
plus a half-size copy (_s) for small screens.
"""

import gzip
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "..", "client", "public", "hall")
PACKS = {
    "shell": ["F0", "LW", "R1", "BR", "R2", "PH", "R3", "AS", "R4", "R5"],
    "tall": ["F0_p", "LP_p"],
    "city": ["CT"],
    "monsters": [f"MO_{i}" for i in range(1, 8)],
}
# Dark rooms show compression blocks first, so they get more quality.
QUALITY = {"R3": 93, "LW": 82, "LP_p": 82, "MO": 84}
ONLY = set(sys.argv[1].split(",")) if len(sys.argv) > 1 else {*PACKS, "pictures"}


def kilobytes(path):
    return f"{os.path.getsize(path) // 1024} KB"


def pack(name, groups):
    body = bytearray()
    head = {}

    def add(array):
        body.extend(b"\0" * (-len(body) % 4))
        offset = len(body)
        body.extend(array.tobytes())
        return offset

    for group in groups:
        data = np.load(f"build/{group}.npz")
        position, index = data["pos"], data["idx"]
        index = index.astype(np.uint16 if index.max() < 65536 else np.uint32)
        low, high = position.min(0), position.max(0)
        # Positions as 16-bit steps inside the bounding box.
        steps = np.zeros((len(position), 4), np.uint16)
        steps[:, :3] = np.round((position - low) / np.maximum(high - low, 1e-6) * 65535)
        head[group] = {
            "n": len(position),
            "i": [add(index), len(index), index.itemsize],
            "uv": add(np.round(np.clip(data["uv"], 0, 1) * 65535).astype(np.uint16)),
            "min": [round(float(v), 4) for v in low],
            "max": [round(float(v), 4) for v in high],
            "q": add(steps),
        }
        if data["cls"].any():
            head[group]["c"] = add(data["cls"].astype(np.uint8))

    header = json.dumps(head, separators=(",", ":")).encode()
    header += b" " * (-(len(header) + 4) % 4)
    path = os.path.join(OUT, f"{name}.pack")
    with open(path, "wb") as file:
        file.write(gzip.compress(struct.pack("<I", len(header)) + header + bytes(body), 9, mtime=0))
    print(name, kilobytes(path))


def picture(name, quality, half):
    image = Image.open(f"build/{name}.png")
    if image.mode not in ("RGB", "RGBA"):
        image = Image.fromarray((np.asarray(image) / 257).round().astype(np.uint8))
    image = image.convert("RGB")
    path = os.path.join(OUT, f"{name}.webp")
    image.save(path, quality=quality, method=6)
    line = f"{name} {image.width} px {kilobytes(path)}"
    if half:
        small = os.path.join(OUT, f"{name}_s.webp")
        image.resize((image.width // 2,) * 2, Image.LANCZOS).save(small, quality=quality - 3, method=6)
        line += f", small {kilobytes(small)}"
    print(line)


for name, groups in PACKS.items():
    if name in ONLY:
        pack(name, groups)
if "pictures" in ONLY:
    for group in PACKS["shell"] + PACKS["tall"] + PACKS["city"]:
        picture(group, QUALITY.get(group, 87), True)
    for group in PACKS["monsters"]:
        picture(group, QUALITY["MO"], False)
