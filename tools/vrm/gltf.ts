import { readFileSync } from 'node:fs';

/** Đọc tệp VRM (glTF nhị phân) thành các mảng thuần, mọi đỉnh đã ở hệ trục nhân vật: mét, mặt nhìn +Z. */
export interface Prim {
  mesh: string; mat: string; kind: Kind; image: number; opaque: boolean;
  pos: Float32Array; nor: Float32Array; uv: Float32Array;
  joint: Uint16Array; weight: Float32Array; idx: Uint32Array;
  morph: Map<string, Float32Array>;
}
export type Kind = 'skin' | 'face' | 'mouth' | 'iris' | 'white' | 'shine' | 'lash' | 'brow' | 'hair' | 'hairback' | 'top' | 'bottom' | 'shoe' | 'sock' | 'other';
export interface Joint { name: string; parent: number; world: Float64Array; ibm: Float64Array | null }
export interface Vrm {
  version: 0 | 1; meta: Record<string, unknown>;
  prims: Prim[]; nodes: Joint[]; human: Record<string, number>;
  images: { name: string; data: Buffer }[]; materials: any[]; json: any;
}

const COMP: Record<number, [any, number]> = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] };
const NUM: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export const mul = (a: ArrayLike<number>, b: ArrayLike<number>): Float64Array => {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
  return o;
};
export const trs = (t: number[] = [0, 0, 0], q: number[] = [0, 0, 0, 1], s: number[] = [1, 1, 1]): Float64Array => {
  const [x, y, z, w] = q as [number, number, number, number], [sx, sy, sz] = s as [number, number, number];
  return Float64Array.of(
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    t[0]!, t[1]!, t[2]!, 1);
};

function kindOf(mat: string, mesh: string): Kind {
  const m = mat.toLowerCase();
  if (/hairback/.test(m)) return 'hairback';
  if (/hair/.test(m)) return 'hair';
  if (/facemouth/.test(m)) return 'mouth';
  if (/eyeiris/.test(m)) return 'iris';
  if (/eyewhite/.test(m)) return 'white';
  if (/eyehighlight/.test(m)) return 'shine';
  if (/eyeline|eyelash|eyeextra/.test(m)) return 'lash';
  if (/facebrow/.test(m)) return 'brow';
  if (/face.*skin/.test(m)) return 'face';
  if (/body.*skin/.test(m)) return 'skin';
  if (/tops|onepiece/.test(m)) return 'top';
  if (/bottoms/.test(m)) return 'bottom';
  if (/shoes/.test(m)) return 'shoe';
  if (/socks|legwear/.test(m)) return 'sock';
  void mesh; return 'other';
}

export function readVrm(path: string): Vrm {
  const b = readFileSync(path);
  if (b.toString('latin1', 0, 4) !== 'glTF') throw new Error(`${path} không phải tệp VRM`);
  const jl = b.readUInt32LE(12), json = JSON.parse(b.toString('utf8', 20, 20 + jl));
  const o = 20 + jl, bin = b.subarray(o + 8, o + 8 + b.readUInt32LE(o));

  const read = (i: number, raw = false): any => {
    const a = json.accessors[i], [T, max] = COMP[a.componentType]!, n = NUM[a.type]!, out = raw ? new T(a.count * n) : new Float32Array(a.count * n);
    const get = (view: number, off: number, count: number, m: number, C: any): any => {
      const v = json.bufferViews[view], stride = v.byteStride || m * C.BYTES_PER_ELEMENT, base = (v.byteOffset ?? 0) + off;
      const r = new C(count * m), dv = new DataView(bin.buffer, bin.byteOffset + base);
      const f = C === Float32Array ? 'getFloat32' : C === Uint32Array ? 'getUint32' : C === Uint16Array ? 'getUint16' : C === Int16Array ? 'getInt16' : C === Uint8Array ? 'getUint8' : 'getInt8';
      for (let k = 0; k < count; k++) for (let c = 0; c < m; c++) r[k * m + c] = (dv as any)[f](k * stride + c * C.BYTES_PER_ELEMENT, true);
      return r;
    };
    const k = raw || !a.normalized ? 1 : max;
    if (a.bufferView !== undefined) { const r = get(a.bufferView, a.byteOffset ?? 0, a.count, n, T); for (let q = 0; q < r.length; q++) out[q] = r[q] / k; }
    if (a.sparse) {
      const s = a.sparse, I = COMP[s.indices.componentType]![0], at = get(s.indices.bufferView, s.indices.byteOffset ?? 0, s.count, 1, I), val = get(s.values.bufferView, s.values.byteOffset ?? 0, s.count, n, T);
      for (let q = 0; q < s.count; q++) for (let c = 0; c < n; c++) out[at[q] * n + c] = val[q * n + c] / k;
    }
    return out;
  };

  const v1 = json.extensions?.VRMC_vrm, v0 = json.extensions?.VRM, version = v1 ? 1 : 0;
  // VRM 0 nhìn về -Z, xoay nửa vòng cho cùng hướng với VRM 1
  const flip = version === 0 ? Float64Array.of(-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1) : trs();
  const nodes: Joint[] = json.nodes.map((n: any, i: number) => ({ name: n.name ?? `n${i}`, parent: -1, world: trs(), ibm: null }));
  json.nodes.forEach((n: any, i: number) => (n.children ?? []).forEach((c: number) => { nodes[c]!.parent = i; }));
  const local = json.nodes.map((n: any) => (n.matrix ? Float64Array.from(n.matrix) : trs(n.translation, n.rotation, n.scale)));
  const done = new Set<number>();
  const world = (i: number): Float64Array => {
    if (!done.has(i)) { const p = nodes[i]!.parent; nodes[i]!.world = mul(p < 0 ? flip : world(p), local[i]); done.add(i); }
    return nodes[i]!.world;
  };
  nodes.forEach((_, i) => world(i));

  const human: Record<string, number> = {};
  if (v1) for (const [k, h] of Object.entries<any>(v1.humanoid.humanBones)) human[k] = h.node;
  else for (const h of v0.humanoid.humanBones) human[h.bone] = h.node;

  const prims: Prim[] = [];
  json.nodes.forEach((n: any, ni: number) => {
    if (n.mesh === undefined) return;
    const me = json.meshes[n.mesh], skin = n.skin !== undefined ? json.skins[n.skin] : null;
    const ibm = skin ? read(skin.inverseBindMatrices) as Float32Array : null;
    const mats: Float64Array[] = skin ? skin.joints.map((j: number, k: number) => {
      const m = Float64Array.from(ibm!.subarray(k * 16, k * 16 + 16)); nodes[j]!.ibm ??= m; return mul(nodes[j]!.world, m);
    }) : [nodes[ni]!.world];
    for (const p of me.primitives) {
      const A = p.attributes, P = read(A.POSITION) as Float32Array, N = read(A.NORMAL) as Float32Array, count = P.length / 3;
      const J = skin ? read(A.JOINTS_0, true) : new Uint16Array(count * 4), W = skin ? read(A.WEIGHTS_0) as Float32Array : new Float32Array(count * 4).map((_, i) => (i % 4 ? 0 : 1));
      const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), joint = new Uint16Array(count * 4);
      const names: string[] = p.extras?.targetNames ?? me.extras?.targetNames ?? [];
      const T = (p.targets ?? []).map((t: any) => (t.POSITION !== undefined ? read(t.POSITION) as Float32Array : null));
      const M = T.map((t: any) => (t ? new Float32Array(count * 3) : null));
      for (let i = 0; i < count; i++) {
        const m = new Float64Array(16); let s = 0;
        for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]!; if (!w) continue; s += w; const a = mats[J[i * 4 + k]]!; for (let q = 0; q < 16; q++) m[q]! += a[q]! * w; }
        if (s && Math.abs(s - 1) > 1e-4) for (let q = 0; q < 16; q++) m[q]! /= s;
        const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!, a = N[i * 3]!, bb = N[i * 3 + 1]!, c = N[i * 3 + 2]!;
        for (let r = 0; r < 3; r++) { pos[i * 3 + r] = m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!; nor[i * 3 + r] = m[r]! * a + m[4 + r]! * bb + m[8 + r]! * c; }
        T.forEach((t: any, ti: number) => { if (t) for (let r = 0; r < 3; r++) M[ti]![i * 3 + r] = m[r]! * t[i * 3] + m[4 + r]! * t[i * 3 + 1] + m[8 + r]! * t[i * 3 + 2]; });
        for (let k = 0; k < 4; k++) joint[i * 4 + k] = skin ? skin.joints[J[i * 4 + k]] : ni;
      }
      const mt = json.materials[p.material] ?? {}, tex = mt.pbrMetallicRoughness?.baseColorTexture?.index, name = mt.name ?? '';
      const morph = new Map<string, Float32Array>();
      M.forEach((m: any, k: number) => { if (m) morph.set((names[k] ?? `t${k}`).replace(/^.*\./, ''), m); });
      prims.push({
        mesh: me.name ?? '', mat: name, kind: kindOf(name, me.name ?? ''), image: tex !== undefined ? json.textures[tex].source : -1, opaque: (mt.alphaMode ?? 'OPAQUE') === 'OPAQUE',
        pos, nor, uv: A.TEXCOORD_0 !== undefined ? read(A.TEXCOORD_0) : new Float32Array(count * 2), joint, weight: W, idx: Uint32Array.from(read(p.indices, true)), morph,
      });
    }
  });
  const images = (json.images ?? []).map((im: any, k: number) => {
    const v = json.bufferViews[im.bufferView], s = v.byteOffset ?? 0;
    return { name: im.name ?? `img${k}`, data: Buffer.from(bin.subarray(s, s + v.byteLength)) };
  });
  return { version, meta: (v1 ?? v0).meta, prims, nodes, human, images, materials: json.materials, json };
}
