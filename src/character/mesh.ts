import * as THREE from 'three';

/** Mã phần trên lưới, trùng với PART trong tools/vrm/convert.ts */
export const PART = { cloth: 0, skin: 1, face: 2, hair: 3, eye: 4, lash: 5, mouth: 6, shoe: 7, shorts: 8 } as const;

export interface Piece {
  name: string; n: number; joints: number[][];
  pos: Float32Array; nor: Int8Array; uv: Uint16Array; bone: Uint8Array; wt: Uint8Array; ext: Uint8Array;
  /** Ba mức chi tiết: cận cảnh, trên sân, ở xa. */
  lod: Uint16Array[];
  live: Uint16Array; expr: Record<string, Float32Array>;
}

async function unzip(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url); if (!r.ok) throw new Error(`Không tải được ${url} (${r.status})`);
  const raw = await r.arrayBuffer(), b = new Uint8Array(raw);
  // Máy chủ có thể đã tự giải nén, nên chỉ giải khi còn dấu gzip
  if (b[0] !== 0x1f || b[1] !== 0x8b) return raw;
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadPiece(url: string): Promise<Piece> {
  const buf = await unzip(url), dv = new DataView(buf), hl = dv.getUint32(4, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl)));
  const at = <T>(k: string, C: new (b: ArrayBuffer, o: number, n: number) => T, size: number): T => { const t = h.table[k]; return t ? new C(buf, 8 + hl + t[0], t[1] / size) : new C(buf, 0, 0); };
  const q = at('pos', Uint16Array, 2), pos = new Float32Array(h.n * 3);
  for (let i = 0; i < pos.length; i++) { const c = i % 3; pos[i] = h.lo[c] + (q[i]! / 65535) * (h.hi[c] - h.lo[c]); }
  const live = at('live', Uint16Array, 2), ex = at('expr', Int16Array, 2), expr: Record<string, Float32Array> = {};
  (h.expr as string[]).forEach((name, e) => { const o = new Float32Array(live.length * 3); for (let i = 0; i < o.length; i++) o[i] = (ex[e * o.length + i]! / 32767) * h.exprScale; expr[name] = o; });
  return { name: h.name, n: h.n, joints: h.joints, pos, nor: at('nor', Int8Array, 1), uv: at('uv', Uint16Array, 2), bone: at('bone', Uint8Array, 1), wt: at('wt', Uint8Array, 1), ext: at('ext', Uint8Array, 1), lod: [0, 1, 2].map((i) => at(`idx${i}`, Uint16Array, 2)), live, expr };
}

export type Level = 0 | 1 | 2;

/** Ghép thân và đầu thành một lưới, mỗi mức chi tiết là một danh sách tam giác trên cùng bộ đỉnh. */
export function join(pieces: Piece[]): THREE.BufferGeometry[] {
  const n = pieces.reduce((a, p) => a + p.n, 0);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), bone = new Uint8Array(n * 4), wt = new Uint8Array(n * 4), ext = new Uint8Array(n * 4);
  let v = 0;
  for (const p of pieces) {
    pos.set(p.pos, v * 3); nor.set(p.nor, v * 4); uv.set(p.uv, v * 2); bone.set(p.bone, v * 4); wt.set(p.wt, v * 4); ext.set(p.ext, v * 4); v += p.n;
  }
  const attr = {
    position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.BufferAttribute(uv, 2, true),
    aBone: new THREE.BufferAttribute(bone, 4), aWt: new THREE.BufferAttribute(wt, 4, true), aExt: new THREE.BufferAttribute(ext, 4),
  };
  return [0, 1, 2].map((l) => {
    const m = pieces.reduce((a, p) => a + p.lod[l]!.length, 0), idx = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
    let i = 0, base = 0;
    for (const p of pieces) { const s = p.lod[l]!; for (let k = 0; k < s.length; k++) idx[i + k] = s[k]! + base; i += s.length; base += p.n; }
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(attr)) g.setAttribute(k, a);
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
    return g;
  });
}
