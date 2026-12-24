import { add, Builder, cross, len, mix, spin, sub, unit, type Skull, type V } from './groom.ts';
import { hex, type RGB } from './loft.ts';
import { PART, type Piece } from './mesh.ts';
import { B } from './rig.ts';

type Lods = readonly (0 | 1 | 2)[];
const D = Math.PI / 180, ALL: Lods = [0, 1, 2], NEAR: Lods = [0], MID: Lods = [0, 1];

/** Tia chạm bề mặt của một mảnh lưới: trả về điểm chạm, pháp tuyến và ba đỉnh kèm trọng số. */
export function hit(p: Piece, o: V, d: V, parts?: readonly number[]): { at: V; n: V; tri: [number, number, number]; w: V } | null {
  let best = 1e9, out: ReturnType<typeof hit> = null; const L = p.lod[0]!, P = (i: number): V => [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!];
  for (let t = 0; t < L.length; t += 3) {
    const i = L[t]!, j = L[t + 1]!, k = L[t + 2]!; if (parts && !parts.includes(p.ext[i * 4 + 2]!)) continue; const a = P(i), e1 = sub(P(j), a), e2 = sub(P(k), a), h = cross(d, e2), q = e1[0] * h[0] + e1[1] * h[1] + e1[2] * h[2]; if (Math.abs(q) < 1e-13) continue;
    const s = sub(o, a), u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / q; if (u < 0 || u > 1) continue; const c = cross(s, e1), v = (d[0] * c[0] + d[1] * c[1] + d[2] * c[2]) / q; if (v < 0 || u + v > 1) continue; const x = (e2[0] * c[0] + e2[1] * c[1] + e2[2] * c[2]) / q;
    if (x > 0 && x < best) { best = x; let n = unit(cross(e1, e2)); if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) n = [-n[0], -n[1], -n[2]]; out = { at: add(o, d, x), n, tri: [i, j, k], w: [1 - u - v, u, v] }; }
  }
  return out;
}

/** Thợ phụ kiện: màu nằm ngay trong tọa độ ảnh của đỉnh, nên mọi món đồ vẽ chung một lượt với nhân vật. */
export class Wear extends Builder {
  private tint: [number, number] = [0, 0]; joint = B.head as number; line = 255; ao = 255; sway = 0;
  paint(c: string | RGB): this { const [r, g, b] = (typeof c === 'string' ? hex(c) : c).map((x) => Math.max(0, Math.min(255, Math.round(x * 255)))) as [number, number, number]; this.tint = [(r * 256 + g) / 65535, (b * 257) / 65535]; return this; }
  on(joint: number, line = 255, ao = 255): this { this.joint = joint; this.line = line; this.ao = ao; this.sway = 0; return this; }
  p(at: V, n: V): number { return this.vert(at, n, this.tint[0], this.tint[1], this.line, this.sway, PART.wear, this.ao, this.joint); }

  /** Ống chạy theo một đường; `dye` cho phép mỗi ô một màu (vải kẻ ô, dây bện). */
  tube(P: readonly V[], r: number | ((t: number) => number), sides = 6, o: { closed?: boolean; flat?: number; up?: V; dye?: (i: number, j: number) => string | RGB; lods?: Lods; cap?: boolean } = {}): void {
    const n = P.length, seg = o.closed ? n : n - 1, R = (i: number): number => (typeof r === 'number' ? r : r(i / Math.max(1, n - 1))), frame: [V, V][] = []; let s: V = o.up ?? [0, 1, 0];
    for (let i = 0; i < n; i++) { const a = P[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = P[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!, T = unit(sub(b, a)); let u = sub(o.up ?? s, [0, 0, 0]); const k = u[0] * T[0] + u[1] * T[1] + u[2] * T[2]; u = sub(u, [T[0] * k, T[1] * k, T[2] * k]); if (len(u) < 1e-4) u = cross(T, [1, 0, 0.3]); s = unit(u); frame.push([s, cross(T, s)]); }
    const pt = (i: number, j: number): [V, V] => { const q = i % n, a = (j / sides) * Math.PI * 2, [u, v] = frame[q]!, c = Math.cos(a), d = Math.sin(a) * (o.flat ?? 1), nn = unit(add(add([0, 0, 0], u, c), v, Math.sin(a) / (o.flat ?? 1))); return [add(add(P[q]!, u, c * R(q)), v, d * R(q)), nn]; };
    if (o.dye) { for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { this.paint(o.dye(i, j)); const q = ([[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]] as const).map(([a, b]) => this.p(...pt(a, b))) as [number, number, number, number]; this.quad(...q, o.lods ?? MID); } return; }
    const g: number[][] = []; for (let i = 0; i < n; i++) g.push(Array.from({ length: sides }, (_, j) => this.p(...pt(i, j)))); for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = g[i]!, b = g[(i + 1) % n]!, k = (j + 1) % sides; this.quad(a[j]!, a[k]!, b[k]!, b[j]!, o.lods ?? MID); }
    if (o.cap !== false && !o.closed) for (const [i, d] of [[0, -1], [n - 1, 1]] as const) { const T = unit(sub(P[Math.min(n - 1, i + 1)]!, P[Math.max(0, i - 1)]!)), c = this.p(P[i]!, [T[0] * d, T[1] * d, T[2] * d]), e = Array.from({ length: sides }, (_, j) => this.p(pt(i, j)[0], [T[0] * d, T[1] * d, T[2] * d])); for (let j = 0; j < sides; j++) this.tri(c, e[j]!, e[(j + 1) % sides]!, o.lods ?? MID); }
  }
  ring(c: V, axis: V, r: number, thick: number, n = 20, sides = 5, o: { lods?: Lods; dye?: (i: number, j: number) => string; sx?: number } = {}): void { const z = unit(axis), x = unit(Math.abs(z[1]) > 0.95 ? cross(z, [1, 0, 0]) : cross([0, 1, 0], z)), y = cross(z, x); this.tube(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return add(add(c, x, Math.cos(a) * r * (o.sx ?? 1)), y, Math.sin(a) * r); }), thick, sides, { closed: true, up: z, ...(o.lods ? { lods: o.lods } : {}), ...(o.dye ? { dye: o.dye } : {}) }); }
  /** Khối bầu dục theo ba trục cho trước. */
  egg(c: V, X: V, Y: V, Z: V, nu = 10, nv = 7, lods: Lods = MID, dye?: (u: number, v: number) => string): void {
    const at = (i: number, j: number): [V, V] => { const a = (i / nu) * Math.PI * 2, e = (j / nv - 0.5) * Math.PI, x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e), q = (v: V): number => 1 / Math.max(1e-6, len(v)) ** 2; return [add(add(add(c, X, x), Y, y), Z, z), add(add(add([0, 0, 0], X, x * q(X)), Y, y * q(Y)), Z, z * q(Z))]; };
    if (dye) { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { this.paint(dye((i + 0.5) / nu, (j + 0.5) / nv)); this.quad(...(([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const).map(([a, b]) => this.p(...at(a, b))) as [number, number, number, number]), lods); } return; }
    const g = Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => this.p(...at(i, j)))); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) this.quad(g[j]![i]!, g[j]![i + 1]!, g[j + 1]![i + 1]!, g[j + 1]![i]!, lods);
  }
  /** Hộp với ba nửa cạnh. */
  slab(c: V, X: V, Y: V, Z: V, lods: Lods = MID): void { for (const [a, b, n] of [[X, Y, Z], [Y, Z, X], [Z, X, Y]] as const) for (const s of [1, -1]) { const k = add(c, n, s), v = ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([p, q]) => this.p(add(add(k, a, p), b, q), [n[0] * s, n[1] * s, n[2] * s])); this.quad(v[0]!, v[1]!, v[2]!, v[3]!, lods); } }
  /** Tấm mỏng hai mặt đi theo một hàng điểm giữa, ngang theo trục `side`. */
  sheet(P: readonly V[], side: (t: number) => V, n0: V, lods: Lods = MID): void { for (const s of [1, -1]) { const g = P.map((p, i) => { const w = side(i / (P.length - 1)), T = unit(sub(P[Math.min(P.length - 1, i + 1)]!, P[Math.max(0, i - 1)]!)); let n = unit(cross(w, T)); if (n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] < 0) n = [-n[0], -n[1], -n[2]]; const m: V = [n[0] * s, n[1] * s, n[2] * s]; return [this.p(add(add(p, w, 1), m, 0.0006), m), this.p(add(add(p, w, -1), m, 0.0006), m)] as const; }); for (let i = 0; i + 1 < g.length; i++) this.quad(g[i]![0], g[i]![1], g[i + 1]![1], g[i + 1]![0], lods); } }
}

/** Miếng dán trên da mặt: đi theo da khi cười, khi hét. */
export interface Sticker { /** Tâm: kinh độ quanh trục đầu và độ cao. */ th: number; y: number; color: string; shape: 'dot' | 'strip' | 'blob'; size: number; long?: number; turn?: number; lift?: number }
export function stick(face: Piece, list: readonly Sticker[]): Piece {
  const pos = [...face.pos], nor = [...face.nor], uv = [...face.uv], bone = [...face.bone], wt = [...face.wt], ext = [...face.ext], lod: number[][] = face.lod.map((l) => [...l]), live = [...face.live], src: { tri: [number, number, number]; w: V }[] = [], at = new Map(Array.from(face.live, (i, k) => [i, k] as const)); let n = face.n;
  for (const s of list) {
    const c = hex(s.color).map((x) => Math.round(x * 255)), dir: V = [Math.sin(s.th * D), 0, Math.cos(s.th * D)], X: V = [Math.cos(s.th * D), 0, -Math.sin(s.th * D)], Y: V = [0, 1, 0], ca = Math.cos((s.turn ?? 0) * D), sa = Math.sin((s.turn ?? 0) * D), base: V = [0, s.y, -0.02];
    const put = (a: number, b: number, lift: number, col = c): number => { const o = add(add(add(base, X, a * ca - b * sa), Y, a * sa + b * ca), dir, 0.2), h = hit(face, o, [-dir[0], -dir[1], -dir[2]], [PART.face]); if (!h) return -1; const q = add(h.at, h.n, lift); pos.push(...q); nor.push(...h.n.map((x) => Math.round(x * 127)), 0); uv.push(col[0]! * 256 + col[1]!, col[2]! * 257); bone.push(4, 0, 0, 0); wt.push(255, 0, 0, 0); ext.push(0, 0, PART.wear, 255); live.push(n); src.push({ tri: h.tri, w: h.w }); return n++; };
    const lift = s.lift ?? 0.0009, tri = (a: number, b: number, d: number): void => { if (a >= 0 && b >= 0 && d >= 0) { lod[0]!.push(a, b, d); lod[1]!.push(a, b, d); } };
    if (s.shape === 'strip') { const L = s.long ?? 0.02, W = s.size, nx = 8, row = (b: number, col: number[], k: number, x0: number, x1: number): number[] => Array.from({ length: nx + 1 }, (_, i) => put(x0 + ((x1 - x0) * i) / nx, b * (i === 0 || i === nx ? 0.72 : 1), k, col)); const quads = (r: number[][]): void => { for (let j = 0; j + 1 < r.length; j++) for (let i = 0; i < nx; i++) { tri(r[j]![i]!, r[j]![i + 1]!, r[j + 1]![i + 1]!); tri(r[j]![i]!, r[j + 1]![i + 1]!, r[j + 1]![i]!); } }; quads([-1, 0, 1].map((k) => row(k * W, c, lift, -L, L))); const pad = c.map((x) => Math.min(255, x + 26)); quads([-1, 0, 1].map((k) => row(k * W * 0.62, pad, lift + 0.0006, -L * 0.36, L * 0.36))); }
    else { const k = s.shape === 'dot' ? 6 : 11, m = put(0, 0, lift), e = Array.from({ length: k }, (_, i) => { const a = (i / k) * Math.PI * 2, r = s.size * (s.shape === 'dot' ? 1 : 0.72 + 0.34 * Math.sin(i * 2.3 + s.th) + 0.12 * Math.sin(i * 5.1)); return put(Math.cos(a) * r * ((s.long ?? s.size) / s.size), Math.sin(a) * r, lift * 0.8); }); for (let i = 0; i < k; i++) tri(m, e[i]!, e[(i + 1) % k]!); }
  }
  const expr: Record<string, Float32Array> = {}; for (const [name, e] of Object.entries(face.expr)) { const o = new Float32Array(live.length * 3); o.set(e); src.forEach((q, i) => { for (let v = 0; v < 3; v++) { const k = at.get(q.tri[v]!); if (k !== undefined) for (let c = 0; c < 3; c++) o[(face.live.length + i) * 3 + c]! += q.w[v]! * e[k * 3 + c]!; } }); expr[name] = o; }
  return { ...face, n, pos: Float32Array.from(pos), nor: Int8Array.from(nor), uv: Uint16Array.from(uv), bone: Uint8Array.from(bone), wt: Uint8Array.from(wt), ext: Uint8Array.from(ext), lod: lod.map((l) => Uint16Array.from(l)), live: Uint16Array.from(live), expr };
}

export type WearId = 'scarf' | 'band' | 'garlic' | 'bread' | 'string' | 'goggles' | 'whistle' | 'flower' | 'pencil' | 'paper' | 'charm' | 'drumstick' | 'kneePatch';
export interface Fit { s: Skull; body: Piece }
const flower = (w: Wear, c: V, n: V, r: number, petal: string, heart: string): void => {
  const z = unit(n), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3, d = add(add([0, 0, 0], x, Math.cos(a)), y, Math.sin(a)), e = cross(z, d), at = (u: number, v: number): V => { const b = u * r, half = r * 0.52 * Math.sqrt(Math.max(0, Math.sin(Math.min(1, u * 0.97) * Math.PI))) * (0.45 + 0.65 * u) * v; return add(add(add(c, spin(d, z, u * 0.3), b), spin(e, z, u * 0.3), half), z, 0.003 + r * (0.36 * u - 0.34 * u * u + 0.17 * v * u)); }, rows = [0.05, 0.27, 0.55, 0.82, 1.02].map((u) => [-1, 0, 1].map((v) => at(u, v)));
    for (let k = 0; k + 1 < rows.length; k++) { w.paint(k === 0 ? heart : petal); const q = rows.slice(k, k + 2).map((R) => R.map((p) => w.p(p, add(z, d, 0.25)))); for (let j = 0; j < 2; j++) w.quad(q[0]![j]!, q[0]![j + 1]!, q[1]![j + 1]!, q[1]![j]!, ALL); } }
  w.paint(heart).egg(add(c, z, 0.006), [x[0] * r * 0.16, x[1] * r * 0.16, x[2] * r * 0.16], [y[0] * r * 0.16, y[1] * r * 0.16, y[2] * r * 0.16], [z[0] * 0.004, z[1] * 0.004, z[2] * 0.004], 7, 4, NEAR);
};

export const WEARS: Record<WearId, (w: Wear, f: Fit) => void> = {
  // Khăn rằn kẻ ô quấn cổ, thắt nút lệch bên trái
  scarf: (w) => {
    w.on(B.chest, 210, 240); const N = 34, check = (i: number, j: number): string => (i % 2 ? (j % 2 ? '#f6f1e6' : '#a29fab') : j % 2 ? '#a29fab' : '#2b2a3a'), loop = (r: number, y: number, z: number, tip: number, n = N): V[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [Math.sin(a) * r, y - Math.cos(a) * tip + 0.003 * Math.sin(a * 4 + r * 90), -0.033 + Math.cos(a) * (r * 0.92) + z] as V; });
    w.tube(loop(0.069, 1.474, 0.002, 0.02), (t) => 0.019 + 0.0035 * Math.sin(t * 31), 8, { closed: true, up: [0, 1, 0], dye: check, flat: 0.86 }); w.tube(loop(0.078, 1.452, 0.004, 0.027), (t) => 0.0175 + 0.003 * Math.sin(t * 25 + 1), 8, { closed: true, up: [0, 1, 0], dye: (i, j) => check(i + 1, j), flat: 0.9 });
    w.paint('#8d8a92').tube(loop(0.078, 1.46, 0.004, 0.025, 9), 0.026, 5, { closed: true, up: [0, 1, 0], lods: [2] });
    const K: V = [0.044, 1.418, 0.047]; w.egg(K, [0.021, 0, 0], [0, 0.018, 0], [0, 0, 0.017], 8, 6, MID, (u, v) => check(Math.floor(u * 8), Math.floor(v * 6)));
    for (const [dx, l, tw] of [[0.5, 0.1, 0.2], [-0.25, 0.075, -0.25]] as const) { const T = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [K[0] + dx * l * t, K[1] - l * t * 0.94, K[2] + 0.012 + 0.022 * Math.sin(t * 2.4)] as V; }); for (let i = 0; i < 5; i++) for (let q = 0; q < 4; q++) { w.paint(check(i, q)); const s = (k: number): number => (0.012 + 0.012 * (k / 5)) * 2, at = (k: number, x: number): V => add(T[k]!, unit([1, tw, 0]), (x / 4 - 0.5) * s(k)); for (const z of [1, -1]) { const v = ([[i, q], [i, q + 1], [i + 1, q + 1], [i + 1, q]] as const).map(([a, b]) => w.p(add(at(a, b), [0, 0, 1], z * 0.0012), [0, 0.1, z])); w.quad(v[0]!, v[1]!, v[2]!, v[3]!, MID); } } }
  },
  // Băng trán, hai đuôi vải bay sau gáy
  band: (w, { s }) => {
    w.on(B.head, 255, 255); const N = 30, at = (i: number, k: number): V => { const a = (i / N) * 360, ph = 12 + 13 * Math.cos(a * D); return s.on(a, ph + k * 6.2, 0.0085 + 0.0025 * (1 - k * k)); };
    for (let i = 0; i < N; i++) { const mark = i === 0 || i === N - 1; for (let k = 0; k < 2; k++) { w.paint(mark ? '#f2603c' : k ? '#fff1dc' : '#f7e6c8'); const q = ([[i, k - 1], [i + 1, k - 1], [i + 1, k], [i, k]] as const).map(([a, b]) => { const p = at(a, b); return w.p(p, add(unit(sub(p, s.c)), [0, b * 0.5, 0])); }); w.quad(q[0]!, q[1]!, q[2]!, q[3]!, ALL); } for (const e of [-1, 1]) { w.paint('#d9c19c'); const a = at(i, e), b = at(i + 1, e), n: V = [0, e, 0], q = [w.p(a, n), w.p(b, n), w.p(add(b, unit(sub(b, s.c)), -0.006), n), w.p(add(a, unit(sub(a, s.c)), -0.006), n)]; w.quad(q[0]!, q[1]!, q[2]!, q[3]!, NEAR); } }
    const K = s.on(180, -1, 0.013); w.paint('#fff1dc').egg(K, [0.015, 0, 0], [0, 0.013, 0], [0, 0, 0.01], 8, 5, MID);
    for (const [x, l, y] of [[0.42, 0.135, -0.5], [-0.32, 0.11, -0.72]] as const) { w.sway = 190; const P = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [K[0] + x * l * t + 0.006 * Math.sin(t * 6), K[1] + y * l * t + 0.012 * Math.sin(t * 4.4), K[2] - 0.006 - l * t * 0.72] as V; }); w.paint('#fff1dc').sheet(P, (t) => [0.001, 0.0105 + 0.006 * t, 0.003], [Math.sign(x), 0.2, 0], ALL); }
  },
  // Dây tỏi trừ ma
  garlic: (w, { body }) => {
    w.on(B.chest, 200, 245); const N = 26, P: V[] = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, f = Math.max(0, Math.cos(a)), y = 1.476 - 0.115 * f ** 1.5, d: V = [Math.sin(a), 0, Math.cos(a)], h = hit(body, add([0, y, -0.02], d, 0.3), [-d[0], 0, -d[2]], [0, 1]); P.push(h && f > 0.12 ? add(h.at, d, 0.006) : [d[0] * 0.066, 1.482, -0.032 + d[2] * 0.062]); }
    w.paint('#8a6a3c').tube(P, 0.0036, 4, { closed: true });
    for (const [i, r] of [[0, 0.023], [2, 0.021], [N - 2, 0.021], [4, 0.0185], [N - 4, 0.0185]] as const) { const p = P[i]!, d = unit([p[0], 0.12, p[2] + 0.02]), c = add(add(p, d, r * 0.75), [0, -r * 0.35, 0]), x = unit(cross([0, 1, 0], d)); w.paint('#fbf3e6'); const R = 9, g: number[][] = []; for (const [y, k] of [[-1, 0.12], [-0.82, 0.62], [-0.35, 1], [0.15, 0.86], [0.55, 0.42], [0.95, 0.17], [1.4, 0.12]] as const) g.push(Array.from({ length: R + 1 }, (_, j) => { const a = (j / R) * Math.PI * 2, b = r * k * (1 + 0.09 * Math.cos(a * 5) * (k > 0.5 ? 1 : 0)), o = add(add([0, 0, 0], x, Math.cos(a)), d, Math.sin(a)); return w.p(add(add(c, o, b), [0, 1, 0], y * r), add(o, [0, 1, 0], y * 0.7)); })); for (let j = 0; j + 1 < g.length; j++) for (let q = 0; q < R; q++) w.quad(g[j]![q]!, g[j]![q + 1]!, g[j + 1]![q + 1]!, g[j + 1]![q]!, MID); w.paint('#c9a7c4'); w.egg(add(c, [0, r * 0.5, 0]), [r * 0.33, 0, 0], [0, r * 0.22, 0], [0, 0, r * 0.33], 6, 3, NEAR); }
  },
  // Bánh mì giắt trong tất chân phải
  bread: (w) => {
    w.on(B.shinR, 255, 255); const c: V = [-0.147, 0.475, -0.03], X: V = [0.024, 0, 0.004], Y = unit([-0.22, 1, 0.06]), Z: V = [-0.004, 0, 0.03]; w.egg(c, X, [Y[0] * 0.095, Y[1] * 0.095, Y[2] * 0.095], Z, 10, 9, ALL, (_, v) => (Math.abs(((v * 9) % 3) - 1.5) < 0.6 && v > 0.45 ? '#f0bf7a' : '#d8924a'));
    w.paint('#6fae3c').egg(add(add(c, Y, 0.03), [-0.019, 0, 0.012]), [0.009, 0, 0.004], [Y[0] * 0.055, Y[1] * 0.055, 0], [0, 0, 0.008], 6, 5, NEAR); w.paint('#f2603c').egg(add(add(c, Y, 0.04), [-0.023, 0, 0.017]), [0.006, 0, 0.003], [Y[0] * 0.04, Y[1] * 0.04, 0], [0, 0, 0.005], 6, 4, NEAR);
    for (const [y, col] of [[0.452, '#0f8483'], [0.487, '#fff1dc']] as const) w.paint(col).ring([-0.146 + (y - 0.475) * -0.22, y, -0.03], [-0.2, 1, 0.05], 0.034, 0.0065, 14, 5, { sx: 0.9 });
  },
  // Dây đỏ buộc chỏm tóc
  string: (w, { s }) => { const K = s.on(0, 66, 0.004), up = unit([0, 1, 0.34]); w.on(B.head).paint('#e23b2e'); for (const h of [0.014, 0.021]) w.ring(add(K, up, h), up, 0.0205, 0.0046, 14, 5); for (const x of [1, -1]) w.tube([0, 1, 2, 3, 4].map((i) => { const t = i / 4; return add(add(K, up, 0.017 - t * t * 0.022), [x * (0.012 + t * 0.026), 0, 0.02 + 0.006 * Math.sin(t * 3)]); }), 0.0034, 4, { lods: NEAR }); },
  // Kính thể thao tròn, quai chun vòng sau đầu
  goggles: (w, { s }) => {
    w.on(B.head, 210, 255); const y = 1.606, L = [1, -1].map((k) => ({ c: [0.0435 * k, y, 0.0815] as V, n: unit([0.2 * k, 0.02, 1]) }));
    for (const l of L) { { const x = unit(cross([0, 1, 0], l.n)), u = cross(l.n, x), out = l.c[0] > 0 ? 1 : -1; w.paint('#129c9b').tube(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), k = (Math.abs(c) ** 3 + Math.abs(q) ** 3) ** (-1 / 3); return add(add(l.c, x, c * k * 0.0325), u, q * k * (0.0235 + 0.0035 * c * out)); }), 0.0046, 6, { closed: true, up: l.n, lods: ALL }); } const x = unit(cross([0, 1, 0], l.n)), u = cross(l.n, x); w.line = 0; for (const [o, k] of [[-0.012, 0.0036], [-0.0035, 0.0018]] as const) { w.paint('#ffffff'); const m = add(add(l.c, l.n, 0.001), x, o - 0.006), d = unit(add(u, x, 0.62)), e = cross(l.n, d), q = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => w.p(add(add(add(m, u, 0.007), e, a * k), d, b * 0.008), l.n)); w.quad(q[0]!, q[1]!, q[2]!, q[3]!, NEAR); } w.line = 210; }
    w.paint('#129c9b').tube([[0.013, y + 0.004, 0.0845], [0, y + 0.008, 0.0885], [-0.013, y + 0.004, 0.0845]], 0.0036, 5);
    const N = 22, at = (i: number, k: number): V => { const a = lerp(72, 288, i / N), b = Math.sin((i / N) * Math.PI), p = s.on(a, lerp(-21, -13, b), 0.0055); if (i === 0 || i === N) return [p[0] < 0 ? -0.0772 : 0.0772, y + k * 0.0075, 0.0745]; return [Math.abs(a - 180) > 60 && Math.abs(p[0]) > 0.06 ? p[0] * 1.03 : p[0], p[1] + k * 0.0075, p[2]]; }; w.paint('#f2603c'); const g = Array.from({ length: N + 1 }, (_, i) => [-1, 1].map((k) => { const p = at(i, k); return w.p(p, sub(p, s.c)); })); for (let i = 0; i < N; i++) w.quad(g[i]![0]!, g[i + 1]![0]!, g[i + 1]![1]!, g[i]![1]!, MID);
  },
  // Còi trọng tài đeo cổ
  whistle: (w, { body }) => {
    w.on(B.chest, 200, 245); const N = 40, P: V[] = []; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, f = Math.max(0, Math.cos(a)), y = 1.478 - 0.17 * f ** 3, d: V = [Math.sin(a), 0, Math.cos(a)], h = hit(body, add([0, y, -0.02], d, 0.3), [-d[0], 0, -d[2]], [0, 1]); P.push(h && f > 0.12 ? add(h.at, d, 0.009) : [d[0] * 0.066, 1.482, -0.032 + d[2] * 0.062]); }
    w.paint('#2d2a45').tube(P, 0.0038, 4, { closed: true }); const c = add(P[0]!, [0, -0.026, 0.012]), u = unit([1, 0.1, 0]); w.paint('#ffc53a').egg(c, [0.02, 0, 0], [0, 0.021, 0], [0, 0, 0.0145], 12, 8, ALL); w.slab(add(c, u, 0.03), [0.018, 0.0018, 0], [-0.0008, 0.0075, 0], [0, 0, 0.0115], MID); w.paint('#2d2a45').egg(add(c, [0.004, 0.019, 0]), [0.0085, 0, 0], [0, 0.006, 0], [0, 0, 0.0075], 7, 4, NEAR);
  },
  // Hoa sứ cài tai
  flower: (w) => { w.on(B.head, 200, 255); flower(w, [0.103, 1.681, 0.012], [0.62, 0.3, 0.72], 0.037, '#fffaf0', '#ffc53a'); w.paint('#5f9a45').egg([0.1, 1.655, -0.012], [0.004, 0, 0.004], [0.003, 0.024, 0], [-0.008, 0, 0.012], 6, 4, NEAR); },
  // Bút chì giắt tai
  pencil: (w) => { w.on(B.head, 220, 255); const a: V = [-0.1025, 1.676, 0.052], b: V = [-0.0985, 1.664, -0.082], at = (t: number): V => mix(a, b, t); w.paint('#ffc53a').tube([at(0.16), at(0.86)], 0.0062, 6, { lods: ALL }); w.paint('#f0cf9e').tube([at(0.04), at(0.16)], (t) => 0.0018 + 0.0044 * t, 6); w.paint('#2b2a3a').tube([at(-0.01), at(0.05)], (t) => 0.0004 + 0.0018 * t, 5); w.paint('#aab4c4').tube([at(0.86), at(0.91)], 0.0066, 6); w.paint('#f08a9c').tube([at(0.91), at(1)], 0.006, 6); },
  // Tờ báo cuộn giắt cạp quần sau
  paper: (w) => { w.on(B.hips, 255, 245); const a: V = [-0.075, 0.9, -0.135], u = unit([-0.22, 1, -0.12]), P = [0, 0.08, 0.16, 0.24].map((t) => add(a, u, t)); w.tube(P, 0.021, 9, { dye: (i, j) => (i === 1 && j % 3 !== 0 ? '#cfc8b8' : '#f6f0e2'), lods: ALL }); w.paint('#d8432b').ring(add(a, u, 0.1), u, 0.0215, 0.004, 12, 4); w.paint('#8d8a92').egg(add(a, u, 0.241), [0.015, 0, 0], [0, 0.002, 0], [0, 0, 0.015], 8, 3, NEAR); },
  // Lá bùa Sơn dán lên lưng Vũ
  charm: (w, { body }) => {
    const P = Array.from({ length: 7 }, (_, i) => { const t = i / 6, y = 1.4 - t * 0.155, x = 0.088 + 0.01 * t, h = hit(body, [x, y, -0.5], [0, 0, 1], [0, 1]); return [x, y, (h ? h.at[2] : -0.1) - 0.005 - 0.026 * t ** 3] as V; }); w.on(B.chest, 200, 250); const S = (): V => unit([1, -0.12, 0.12]).map((q) => q * 0.034) as V; w.paint('#ffd84a').sheet(P, S, [0, 0, -1], ALL);
    w.line = 0; const mark = (u0: number, v0: number, u1: number, v1: number, th: number): void => { const at = (u: number, v: number): V => { const k = Math.min(5.999, Math.max(0, v * 6)), i = Math.floor(k); return add(add(mix(P[i]!, P[i + 1]!, k - i), S(), u), [0, 0, -1], 0.0022); }, n = 5, d = unit([(u1 - u0) * 0.034, (v1 - v0) * 0.155, 0]), e: V = [d[1] * th, 0, 0], q: V = [0, d[0] * th, 0]; w.paint('#d8332b'); const g = Array.from({ length: n + 1 }, (_, i) => { const c = at(u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n), o = add(e, q); return [w.p(add(c, o, 1), [0, 0, -1]), w.p(add(c, o, -1), [0, 0, -1])]; }); for (let i = 0; i < n; i++) w.quad(g[i]![0]!, g[i]![1]!, g[i + 1]![1]!, g[i + 1]![0]!, MID); };
    for (const [a, b, c, d, t] of [[-0.62, 0.1, 0.62, 0.1, 0.0032], [0, 0.1, 0, 0.88, 0.003], [-0.55, 0.3, 0.55, 0.24, 0.003], [-0.5, 0.45, 0.5, 0.45, 0.003], [0.5, 0.45, -0.45, 0.64, 0.003], [-0.45, 0.64, 0.55, 0.78, 0.003]] as const) mark(a, b, c, d, t);
  },
  // Dùi trống cài ngang búi tóc
  drumstick: (w, { s }) => { const K = add(s.on(180, 80, 0.022), [0, 0.022, -0.004]), d = unit([1, 0.2, 0.12]), at = (t: number): V => add(K, d, t); w.on(B.head, 255, 255); w.paint('#e0a860').tube([-0.095, -0.03, 0.04, 0.1].map(at), (t) => 0.0088 - 0.0022 * t, 8, { lods: ALL }); w.egg(at(0.106), [d[0] * 0.014, d[1] * 0.014, d[2] * 0.014], [0, 0.0105, 0], [0, 0, 0.0105], 8, 6, ALL); w.paint('#d8332b').tube([-0.093, -0.066].map(at), 0.0102, 8); w.ring(at(-0.097), d, 0.0085, 0.0032, 10, 4); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.0055; w.sway = 120; w.tube([at(-0.1), add(at(-0.106), [x * 0.6, -0.018, x]), add(at(-0.107), [x, -0.045, x * 1.3])], 0.0028, 4, { lods: NEAR }); } },
  // Miếng dán đầu gối
  kneePatch: (w, { body }) => { w.on(B.shinL, 0, 255); const at = (x: number, y: number): V => { const h = hit(body, [0.085 + x, y, 0.5], [0, 0, -1], [1]); return add(h ? h.at : [0.085 + x, y, 0.03], h ? h.n : [0, 0, 1], 0.0022); }; for (const [turn, c] of [[34, '#f3c9a0'], [-34, '#ffe0bd']] as const) { const ca = Math.cos(turn * D), sa = Math.sin(turn * D), g = Array.from({ length: 6 }, (_, i) => [-1, 1].map((k) => { const a = -0.03 + 0.012 * i, b = k * 0.0105, p = at(a * ca - b * sa, 0.535 + a * sa + b * ca); return w.paint(i === 2 || i === 3 ? '#fff6e6' : c).p(p, [0, 0.1, 1]); })); for (let i = 0; i < 5; i++) w.quad(g[i]![0]!, g[i]![1]!, g[i + 1]![1]!, g[i + 1]![0]!, MID); } },
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
