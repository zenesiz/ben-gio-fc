import { makeRng } from '../sim/math.ts';
import { PART, type Piece } from './mesh.ts';

export type V = [number, number, number];
export type RGB3 = readonly [number, number, number];
const D = Math.PI / 180;
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Xoay v quanh trục đơn vị k một góc a. */
export const spin = (v: V, k: V, a: number): V => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
const sm = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Sóng tam giác 0..1, để vân tóc trên khối liền không có vết nối. */
const tri = (x: number): number => 1 - Math.abs(1 - 2 * (((x % 1) + 1) % 1));

/** Hình dạng hộp sọ: hỏi bán kính theo hướng. */
export class Skull {
  readonly c: V; private readonly nu: number; private readonly nv: number; private readonly r: number[];
  constructor(s: NonNullable<Piece['skull']>) { this.c = s.c; this.nu = s.nu; this.nv = s.nv; this.r = s.r; }
  /** Hướng theo kinh độ (0 là trước mặt, dương về bên trái của nhân vật) và vĩ độ, tính bằng độ. */
  dir(th: number, ph: number): V { const a = th * D, e = ph * D; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  at(d: V): number {
    const u = ((Math.atan2(d[0], d[2]) / (Math.PI * 2) + 1) % 1) * this.nu, v = (Math.asin(Math.max(-1, Math.min(1, d[1]))) / Math.PI + 0.5) * this.nv;
    const i = Math.floor(u), j = Math.min(this.nv - 1, Math.floor(v)), fu = u - i, fv = v - j, q = (a: number, b: number): number => this.r[b * this.nu + (a % this.nu)]!;
    return (lerp(lerp(q(i, j), q(i + 1, j), fu), lerp(q(i, j + 1), q(i + 1, j + 1), fu), fv)) * 1e-4;
  }
  /** Điểm trên da đầu, nhô ra h mét. */
  on(th: number, ph: number, h = 0): V { const d = this.dir(th, ph); return add(this.c, d, this.at(d) + h); }
}

export interface Strand {
  /** Chân lọn trên da đầu (kinh độ, vĩ độ). */ th: number; ph: number;
  /** Hướng lọn muốn đi; có thể đổi dọc theo lọn. */ to: V | ((t: number) => V);
  len: number; /** Bề ngang và độ dày chỗ to nhất. */ w: number; t?: number; n?: number;
  /** Lớp tóc nằm cách da đầu bao nhiêu, ở chân và ở ngọn. */ h?: number | [number, number];
  /** Góc dựng khỏi da đầu lúc mới mọc (độ). */ lift?: number;
  /** Bám theo hướng `to` nhanh hay chậm, sức nặng kéo xuống, độ dính vào da đầu. */ pull?: number; g?: number; hug?: number;
  /** Lượn ngang dọc theo lọn (độ), xoắn quanh trục (độ), xoăn lò xo [bán kính, số vòng, pha]. */ bend?: number | ((t: number) => number); twist?: number; coil?: [number, number, number?];
  /** Gốc nhỏ dần hay to ngay; ngọn nhọn hay cắt phẳng. */ root?: number; blunt?: number; taper?: number;
  /** Đoạn dải màu dùng cho lọn này: 0 là màu chân tóc, 1 là màu ngọn cháy nắng. */ v?: [number, number];
  /** Độ thoáng sáng ở chân và ngọn. */ ao?: [number, number]; line?: number;
  /** Lọn tròn đều mọi phía (gai, đuôi ngựa) thay vì dẹt áp vào đầu. */ round?: boolean; /** Có mặt ở mức xa hay không. */ far?: boolean;
}

/** Gom đỉnh và tam giác của những thứ dựng bằng mã (tóc, phụ kiện) thành một mảnh lưới cho nhân vật. */
export class Builder {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly uv: number[] = []; readonly bone: number[] = []; readonly ext: number[] = []; readonly idx: [number[], number[], number[]] = [[], [], []];
  vert(p: V, n: V, u: number, v: number, line: number, sway: number, part: number, ao: number, bone = 4): number { const m = unit(n); this.pos.push(...p); this.nor.push(...m); this.uv.push(u, v); this.bone.push(bone); this.ext.push(line, sway, part, ao); return this.pos.length / 3 - 1; }
  /** Thêm tam giác, tự quay cho mặt trước hướng ra ngoài theo pháp tuyến đỉnh. */
  tri(a: number, b: number, c: number, lods: readonly (0 | 1 | 2)[]): void {
    const P = (i: number): V => [this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!], N = (i: number): V => [this.nor[i * 3]!, this.nor[i * 3 + 1]!, this.nor[i * 3 + 2]!], g = cross(sub(P(b), P(a)), sub(P(c), P(a))); if (len(g) < 1e-11) return;
    const flip = dot(g, add(add(N(a), N(b)), N(c))) < 0; for (const l of lods) this.idx[l].push(a, flip ? c : b, flip ? b : c);
  }
  quad(a: number, b: number, c: number, d: number, lods: readonly (0 | 1 | 2)[]): void { this.tri(a, b, c, lods); this.tri(a, c, d, lods); }
  piece(name: string, joints: number[][]): Piece {
    const n = this.pos.length / 3, nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), bone = new Uint8Array(n * 4), wt = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) nor[i * 4 + c] = Math.round(this.nor[i * 3 + c]! * 127); uv[i * 2] = Math.round(this.uv[i * 2]! * 65535); uv[i * 2 + 1] = Math.round(this.uv[i * 2 + 1]! * 65535); bone[i * 4] = this.bone[i]!; wt[i * 4] = 255; }
    return { name, n, joints, pos: Float32Array.from(this.pos), nor, uv, bone, wt, ext: Uint8Array.from(this.ext.map((x) => Math.max(0, Math.min(255, Math.round(x))))), lod: this.idx.map((l) => Uint16Array.from(l)), live: new Uint16Array(0), expr: {} };
  }
}

/** Vùng tóc trong ảnh đầu: dải màu từ chân (trên) tới ngọn (dưới), có vân sợi dọc. */
const TX = 646 / 1024, TW = 252 / 1024, TY = 2 / 1024, TH = 508 / 1024;

/** Thợ làm tóc: nhận từng lọn, từng khối rồi trả về một mảnh lưới. */
export class Groom extends Builder {
  readonly s: Skull; readonly rnd: () => number; private count = 0;
  constructor(s: Skull, seed: number) { super(); this.s = s; this.rnd = makeRng(seed); }
  /** Số ngẫu nhiên quanh 0 trong khoảng ±a. */
  j(a: number): number { return (this.rnd() * 2 - 1) * a; }
  private sway(p: V): number { return Math.min(1, Math.max(0, (len(sub(p, this.s.c)) - 0.125) / 0.16)) * 255; }

  /** Đường đi của một lọn: mọc từ da đầu, uốn dần theo hướng muốn tới, không bao giờ chui vào đầu. */
  path(o: Strand): V[] {
    const { s } = this, c = s.c, d0 = s.dir(o.th, o.ph), h = typeof o.h === 'number' ? [o.h, o.h] : o.h ?? [0.004, 0.012], N = o.n ?? 7, ds = o.len / N, want = (t: number): V => unit(typeof o.to === 'function' ? o.to(t) : o.to);
    let p = add(c, d0, s.at(d0) + h[0]!); const w0 = want(0), tan = sub(w0, [d0[0] * dot(w0, d0), d0[1] * dot(w0, d0), d0[2] * dot(w0, d0)]), lift = Math.min(89, o.lift ?? 12) * D;
    let v = unit(add(len(tan) < 1e-3 ? d0 : [0, 0, 0], add([0, 0, 0], unit(tan), Math.cos(lift) * (len(tan) < 1e-3 ? 0 : 1)))); v = unit(add(v, d0, Math.tan(lift))); const out: V[] = [p];
    for (let i = 1; i <= N; i++) {
      const t = i / N, k = (o.pull ?? 3) / N; v = unit(add(add(v, want(t), k), [0, -1, 0], (o.g ?? 0) / N));
      if (o.bend) { const e = unit(sub(p, c)); v = unit(spin(v, e, ((typeof o.bend === 'function' ? o.bend(t) : o.bend) * D) / N)); }
      let q = add(p, v, ds); const e = sub(q, c), r = len(e), n = unit(e), lim = s.at(n) + lerp(h[0]!, h[1]!, t);
      if (r < lim) { q = add(c, n, lim); v = unit(sub(q, p)); } else if (o.hug) { q = add(c, n, lerp(r, lim, o.hug)); v = unit(sub(q, p)); }
      out.push(q); p = q;
    }
    return o.coil ? this.wind(out, o.coil) : out;
  }

  /** Cuộn một đường thành lò xo. */
  wind(P: V[], [r, turns, ph = 0]: [number, number, number?]): V[] {
    const N = P.length - 1, Q = P.slice(); let e: V = [1, 0, 0];
    for (let i = 1; i <= N; i++) { const t = i / N, T = unit(sub(P[Math.min(N, i + 1)]!, P[i - 1]!)); e = unit(sub(e, [T[0] * dot(e, T), T[1] * dot(e, T), T[2] * dot(e, T)])); const f = cross(T, e), a = ph + t * turns * Math.PI * 2, k = r * sm(0, 0.3, t); Q[i] = add(add(P[i]!, e, Math.cos(a) * k), f, Math.sin(a) * k); } return Q;
  }

  /** Lọn đi qua các mốc cho trước [kinh độ, vĩ độ, cách da đầu]: dùng cho tóc mái, nơi vị trí phải chính xác. */
  trail(K: readonly (readonly [number, number, number])[], o: Omit<Strand, 'th' | 'ph' | 'to' | 'len'>): V[] {
    const N = o.n ?? 9, at = (i: number): readonly [number, number, number] => K[Math.max(0, Math.min(K.length - 1, i))]!, P: V[] = [];
    for (let i = 0; i <= N; i++) { const x = (i / N) * (K.length - 1), k = Math.min(K.length - 2, Math.floor(x)), t = x - k, [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)], q = [0, 1, 2].map((j) => 0.5 * (2 * b[j]! + (c[j]! - a[j]!) * t + (2 * a[j]! - 5 * b[j]! + 4 * c[j]! - d[j]!) * t * t + (3 * b[j]! - a[j]! - 3 * c[j]! + d[j]!) * t * t * t)); P.push(this.s.on(q[0]!, q[1]!, q[2]!)); }
    this.ribbon(o.coil ? this.wind(P, o.coil) : P, o, this.s.dir(K[0]![0], K[0]![1])); return P;
  }

  lock(o: Strand): V[] { const P = this.path(o); this.ribbon(P, o, this.s.dir(o.th, o.ph)); return P; }

  /** Phủ lưới lên một đường có sẵn. Mặt cắt là hình thoi dẹt: hai mép, một sống, một bụng. */
  ribbon(P: V[], o: Omit<Strand, 'th' | 'ph' | 'to' | 'len'>, up: V): void {
    const N = P.length - 1, W = o.w, T = o.t ?? W * 0.42, lane = Math.floor(this.rnd() * 3), v = o.v ?? [0, 0.42], ao = o.ao ?? [175, 255], line = o.line ?? 255, far = o.far ?? this.count % 2 === 0, blunt = o.blunt ?? 0, id = this.count++; void id;
    let s = unit(cross(sub(P[1]!, P[0]!), up)); if (len(cross(sub(P[1]!, P[0]!), up)) < 1e-6) s = [1, 0, 0]; const rings: number[][] = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, tan = unit(sub(P[Math.min(N, i + 1)]!, P[Math.max(0, i - 1)]!)); s = unit(sub(s, [tan[0] * dot(s, tan), tan[1] * dot(s, tan), tan[2] * dot(s, tan)])); if (o.twist) s = spin(s, tan, (o.twist * D) / N);
      let n = cross(s, tan); if (i === 0 && dot(n, up) < 0) { s = [-s[0], -s[1], -s[2]]; n = cross(s, tan); }
      const f = lerp(o.root ?? 0.66, 1, sm(0, 0.28, t)) * Math.pow(1 - Math.pow(t, o.taper ?? 1.7) * (1 - blunt), 0.85), w = W * f, th = T * Math.max(0.18, f), a = lerp(ao[0]!, ao[1]!, sm(0, 0.7, t)), y = TY + TH * lerp(v[0]!, v[1]!, t), x = (k: number): number => TX + (TW * (lane + 0.03 + 0.94 * k)) / 3, p = P[i]!, sw = this.sway(p);
      if (i === N && blunt < 0.05) { rings.push([this.vert(p, tan, x(0.5), y, line, sw, PART.hair, a)]); break; }
      const e = o.round ? 0.5 : 0.22, up2 = o.round ? 0.5 : 0.78;
      rings.push([this.vert(add(add(p, s, -w / 2), n, o.round ? 0 : -th * e), add(add([0, 0, 0], s, -0.8), n, o.round ? 0.1 : 0.55), x(0), y, line, sw, PART.hair, a * 0.94), this.vert(add(p, n, th * up2), n, x(0.5), y, line * 0.8, sw, PART.hair, a), this.vert(add(add(p, s, w / 2), n, o.round ? 0 : -th * e), add(add([0, 0, 0], s, 0.8), n, o.round ? 0.1 : 0.55), x(1), y, line, sw, PART.hair, a * 0.94), this.vert(add(p, n, -th * (o.round ? 0.5 : 0.3)), [-n[0], -n[1], -n[2]], x(0.5), y, line, sw, PART.hair, a * (o.round ? 1 : 0.62))]);
    }
    const strip = (a: number[], b: number[], lods: (0 | 1 | 2)[], full: boolean): void => { for (let k = 0; k < (full ? 4 : 2); k++) { const q = (k + 1) % 4; if (b.length === 1) this.tri(a[k]!, a[q]!, b[0]!, lods); else this.quad(a[k]!, a[q]!, b[q]!, b[k]!, lods); } };
    for (let i = 0; i < N; i++) strip(rings[i]!, rings[i + 1]!, [0], true); const last = rings[N]!; if (last.length === 4) this.quad(last[0]!, last[1]!, last[2]!, last[3]!, [0, 1]);
    const some = (k: number[], l: 1 | 2): void => { for (let i = 0; i + 1 < k.length; i++) strip(rings[k[i]!]!, rings[k[i + 1]!]!, [l], !!o.round); }; const half: number[] = []; for (let i = 0; i < N; i += 2) half.push(i); half.push(N); some(half, 1); if (far) some([0, Math.max(1, Math.round(N * 0.45)), N], 2);
  }

  /** Khối tóc liền phủ quanh đầu: `lo` là đường viền dưới theo kinh độ, `r` là độ phồng khỏi da đầu. */
  shell(o: { lo: (th: number) => number; r: (th: number, ph: number, k: number) => number; nu?: number; nv?: number; v?: [number, number]; ao?: [number, number]; line?: number; from?: number; to?: number }): void {
    const nu = o.nu ?? 32, nv = o.nv ?? 9, v = o.v ?? [0.42, 0], ao = o.ao ?? [200, 255], a0 = o.from ?? -180, a1 = o.to ?? 180, P = (i: number, j: number): V => { const th = lerp(a0, a1, i / nu), lo = o.lo(th), k = j / nv, ph = lerp(lo, 90, k); return this.s.on(th, Math.min(89.6, ph), o.r(th, ph, k)); }, grid: number[][] = [];
    for (let j = -1; j <= nv; j++) { const row: number[] = []; for (let i = 0; i <= nu; i++) { const k = Math.max(0, j), p = j < 0 ? (() => { const th = lerp(a0, a1, i / nu); return this.s.on(th, o.lo(th) + 1.5, 0.001); })() : P(i, k), e = 0.6 / nu, x = lerp(a0, a1, i / nu), at = (th: number, kk: number): V => this.s.on(th, Math.min(89.6, lerp(o.lo(th), 90, kk)), o.r(th, lerp(o.lo(th), 90, kk), kk)); let n = unit(cross(sub(at(x + 360 * e, k / nv), at(x - 360 * e, k / nv)), sub(at(x, Math.min(1, k / nv + 0.03)), at(x, Math.max(0, k / nv - 0.03))))); if (dot(n, sub(p, this.s.c)) < 0) n = [-n[0], -n[1], -n[2]]; if (j < 0) n = unit(add(n, [0, -1, 0], 2)); row.push(this.vert(p, n, TX + TW * tri((i / nu) * 4), TY + TH * lerp(v[0]!, v[1]!, k / nv), o.line ?? 255, this.sway(p), PART.hair, j < 0 ? 90 : lerp(ao[0]!, ao[1]!, sm(0, 0.5, k / nv)))); } grid.push(row); }
    for (let j = 0; j + 1 < grid.length; j++) for (let i = 0; i < nu; i++) this.quad(grid[j]![i]!, grid[j]![i + 1]!, grid[j + 1]![i + 1]!, grid[j + 1]![i]!, [0, 1]);
    for (let j = 0; j + 1 < grid.length; j += 3) { const q = Math.min(grid.length - 1, j + 3); for (let i = 0; i < nu; i += 4) this.quad(grid[j]![i]!, grid[j]![i + 4]!, grid[q]![i + 4]!, grid[q]![i]!, [2]); }
  }

  /** Nối các vòng điểm thành khối có cạnh sắc: mỗi mặt một pháp tuyến riêng. */
  loft(R: readonly V[][], o: { v?: [number, number]; ao?: [number, number]; far?: boolean } = {}): void {
    const v = o.v ?? [0, 0.8], ao = o.ao ?? [190, 255], m = R[0]!.length;
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < m; i++) { const q = [R[j]![i]!, R[j]![(i + 1) % m]!, R[j + 1]![(i + 1) % m]!, R[j + 1]![i]!] as const; let n = unit(cross(sub(q[2], q[0]), sub(q[3], q[1]))); const c = mix(mix(q[0], q[1], 0.5), mix(q[2], q[3], 0.5), 0.5), a = mix(R[j]![0]!, R[j]![Math.floor(m / 2)]!, 0.5); if (dot(n, sub(c, a)) < 0 && Math.abs(n[1]) < 0.8) n = [-n[0], -n[1], -n[2]]; else if (Math.abs(n[1]) >= 0.8 && n[1] * (len([R[j + 1]![0]![0] - a[0], 0, R[j + 1]![0]![2] - a[2]]) < len([R[j]![0]![0] - a[0], 0, R[j]![0]![2] - a[2]]) ? 1 : -1) < 0) n = [-n[0], -n[1], -n[2]];
      const y = (k: number): number => TY + TH * lerp(v[0], v[1], k / (R.length - 1)), g = (k: number): number => lerp(ao[0], ao[1], k / (R.length - 1)), x = TX + (TW * ((i % 3) + 0.5)) / 3, id = q.map((p, k) => this.vert(p, n, x, y(j + (k > 1 ? 1 : 0)), 255, this.sway(p), PART.hair, g(j + (k > 1 ? 1 : 0)))) as [number, number, number, number]; this.quad(...id, o.far === false ? [0, 1] : [0, 1, 2]); }
  }

  /** Cục tóc tròn: búi, chùm xoăn, cụm khói. */
  ball(c: V, r: number, o: { sx?: number; sy?: number; sz?: number; bump?: number; waves?: number; v?: [number, number]; ao?: [number, number]; nu?: number; nv?: number; tilt?: V } = {}): void {
    const nu = o.nu ?? 14, nv = o.nv ?? 9, v = o.v ?? [0.05, 0.3], ao = o.ao ?? [170, 255], g: number[][] = [], ph = this.rnd() * 9, lane = Math.floor(this.rnd() * 3);
    for (let j = 0; j <= nv; j++) { const row: number[] = []; for (let i = 0; i <= nu; i++) { const a = (i / nu) * Math.PI * 2, e = (j / nv - 0.5) * Math.PI, d: V = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], k = r * (1 + (o.bump ?? 0) * Math.sin(a * (o.waves ?? 3) + e * 3 + ph)), p: V = [c[0] + d[0] * k * (o.sx ?? 1), c[1] + d[1] * k * (o.sy ?? 1), c[2] + d[2] * k * (o.sz ?? 1)]; row.push(this.vert(p, [d[0] / (o.sx ?? 1), d[1] / (o.sy ?? 1), d[2] / (o.sz ?? 1)], TX + (TW * (lane + 0.5)) / 3, TY + TH * lerp(v[0]!, v[1]!, j / nv), 255, this.sway(p), PART.hair, lerp(ao[0]!, ao[1]!, sm(0.1, 0.7, j / nv)))); } g.push(row); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) this.quad(g[j]![i]!, g[j]![i + 1]!, g[j + 1]![i + 1]!, g[j + 1]![i]!, [0]);
    for (const [l, su, sv] of [[1, 2, 3], [2, Math.ceil(nu / 5), Math.ceil(nv / 3)]] as const) for (let j = 0; j < nv; j += sv) for (let i = 0; i < nu; i += su) { const i2 = Math.min(nu, i + su), j2 = Math.min(nv, j + sv); this.quad(g[j]![i]!, g[j]![i2]!, g[j2]![i2]!, g[j2]![i]!, [l]); }
  }
}
