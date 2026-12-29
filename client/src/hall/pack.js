import { BufferAttribute, BufferGeometry } from 'three';

// Reader for the .pack files written by tools/hall/pack.py. They are gzipped:
// uint32 header length, JSON header, then raw little-endian arrays.
export async function loadPack(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  return { head, buffer, base: 4 + length };
}

export function readGeometry(pack, name) {
  const entry = pack.head[name];
  if (!entry) return null;
  const { buffer, base } = pack;
  const at = (offset) => base + offset;
  const geometry = new BufferGeometry();

  if (entry.p !== undefined) {
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(buffer, at(entry.p), entry.n * 3), 3));
  } else {
    // Quantised positions: 16 bits per axis inside the bounding box.
    const raw = new Uint16Array(buffer, at(entry.q), entry.n * 4);
    const out = new Float32Array(entry.n * 3);
    for (let i = 0; i < entry.n; i += 1) {
      for (let axis = 0; axis < 3; axis += 1) {
        const span = entry.max[axis] - entry.min[axis];
        out[i * 3 + axis] = entry.min[axis] + (raw[i * 4 + axis] / 65535) * span;
      }
    }
    geometry.setAttribute('position', new BufferAttribute(out, 3));
  }

  geometry.setAttribute('uv', new BufferAttribute(new Uint16Array(buffer, at(entry.uv), entry.n * 2), 2, true));
  if (entry.c !== undefined) {
    geometry.setAttribute('kind', new BufferAttribute(new Uint8Array(buffer, at(entry.c), entry.n), 1));
  }

  const [offset, count, size] = entry.i;
  const Index = size === 2 ? Uint16Array : Uint32Array;
  geometry.setIndex(new BufferAttribute(new Index(buffer, at(offset), count), 1));
  geometry.computeBoundingSphere();
  return geometry;
}
