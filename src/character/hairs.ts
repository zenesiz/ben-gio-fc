import { add, unit, type Groom, type Strand, type V } from './groom.ts';
import { RIVAL_COIFS, type RivalCoif } from './hairsRival.ts';
import type { Scalp } from './mold.ts';

export const D = Math.PI / 180;
/** Hướng nhìn từ trên xuống theo kinh độ, kèm phần rơi xuống. */
export const out = (th: number, side: number, y: number): V => [Math.sin(th * D) * side, y, Math.cos(th * D) * side];
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const cl = (x: number): number => Math.min(1, Math.max(0, x));

/** Nhiều hàng lọn chồng nhau như ngói: hàng dưới trước, hàng trên phủ lên. */
export function rows(g: Groom, o: { ph: number[]; from: number; to: number; per: number | number[]; dir: (th: number, ph: number, r: number) => V; len: number | ((th: number, ph: number) => number); w: number; h?: number; step?: number; jit?: number } & Partial<Omit<Strand, 'th' | 'ph' | 'to' | 'len' | 'w' | 'h'>>): void {
  const { ph, from, to, per: n, dir, len, w, h = 0.004, step = 0.0022, jit = 1, ...rest } = o;
  ph.forEach((p, r) => { const k = Array.isArray(n) ? n[r]! : n, gap = (to - from) / k; for (let i = 0; i < k; i++) { const th = from + gap * (i + 0.5 + (r % 2 ? 0.25 : -0.25)) + g.j(gap * 0.18 * jit), pp = p + g.j(2.4 * jit), L = (typeof len === 'number' ? len : len(th, pp)) * (1 + g.j(0.13 * jit)); g.lock({ th, ph: pp, to: dir(th, pp, r), len: L, w: w * (1 + g.j(0.16 * jit)), h: [h + r * step, h + r * step + 0.006], ...rest }); } });
}
/** Gáy và hai bên cắt ngắn, dùng chung cho các kiểu để dài phía trên. */
export const nape = (g: Groom, o: { from?: number; ph?: number[]; per?: number[]; len?: number; w?: number; v?: [number, number]; lift?: number; side?: number } = {}): void => rows(g, { ph: o.ph ?? [-24, -10, 6], from: o.from ?? 98, to: 360 - (o.from ?? 98), per: o.per ?? [7, 9, 10], dir: (th) => out(th, o.side ?? 0.12, -1), len: o.len ?? 0.05, w: o.w ?? 0.033, t: 0.012, hug: 0.7, lift: o.lift ?? 5, h: 0.003, v: o.v ?? [0, 0.4], ao: [185, 245] });

/** Mái: mỗi dòng là [kinh độ, vĩ độ lúc mọc, kinh độ, vĩ độ ở ngọn, bề ngang, độ phồng]. */
export function fringe(g: Groom, M: readonly (readonly number[])[]): void { for (const [a, b, c, d, w, h] of M as [number, number, number, number, number, number][]) g.trail([[a, b, 0.008], [lerp(a, c, 0.3), lerp(b, d, 0.2), h], [lerp(a, c, 0.74), lerp(b, d, 0.62), h * 0.94], [c, d, h * 0.62]], { w, t: w * 0.42, n: 9, taper: 2, root: 0.55, v: [0, 0.85], ao: [205, 255] }); }

export type Coif = RivalCoif | 'buzz' | 'flame' | 'bowl' | 'tuft' | 'part' | 'tail' | 'curls' | 'burst' | 'veil' | 'knot' | 'combover';

/** Mỗi kiểu tóc dựng các lọn vào thợ `g` rồi trả về cách phủ lớp tóc sát da đầu. */
export const COIFS: Record<Coif, (g: Groom) => Scalp> = {
  ...RIVAL_COIFS,

  // Thầy Nghiêm: hói từ trán tới đỉnh, nuôi dài mấy sợi bên trái vắt ngang qua cho đỡ trống
  combover: (g) => {
    rows(g, { ph: [-26, -15, -5, 5], from: 68, to: 292, per: [13, 15, 17, 17], dir: (th) => out(th, 0.1, -1), len: 0.044, w: 0.033, t: 0.011, hug: 0.8, h: 0.0025, lift: 3, v: [0, 0.5], ao: [185, 245], jit: 0.6 });
    // Từng sợi cách nhau đủ xa để thấy rõ da đầu ở giữa
    for (let i = 0; i < 6; i++) { const f = i / 5, a = -80 - f * 18, top = 44 + f * 44, back = f > 0.85; g.trail([[a, 6 + f * 3, 0.005], [a * 0.88, 34 + f * 14, 0.0085], [back ? -170 : -6, top, 0.0075 + g.j(0.0008)], [-a * 0.8, 38 + f * 12, 0.007], [-a * 0.97, 16 + f * 5, 0.004 + g.j(0.0015)]], { w: 0.0072, t: 0.0036, n: 16, taper: 3, root: 0.8, v: [0.05, 0.8], ao: [225, 255] }); }
    // Một sợi không chịu nằm yên
    g.lock({ th: 14, ph: 72, to: (t) => add([0.5, 1, 0.3], [t * 1.1, -t * 1.7, 0], 1), len: 0.09, w: 0.0075, t: 0.0035, h: 0.004, lift: 60, pull: 2.4, taper: 2.2, root: 0.8, v: [0.1, 0.9], ao: [230, 255] });
    return { h: 0.0012, drop: 3 };
  },

  // Kiên: đầu đinh vuông vức, chân tóc trước trán nhọn giữa
  buzz: () => ({ h: 0.005, drop: 7, peak: 7 }),

  // Tùng: tóc dựng như ngọn lửa phía trên băng đô
  flame: (g) => {
    nape(g, { from: 82, ph: [-22, -8, 6], per: [8, 10, 11], len: 0.05 });
    for (const s of [1, -1]) for (const [th, ph, l] of [[70, 12, 0.045], [80, 8, 0.05]] as const) g.lock({ th: th * s, ph, to: [0, -1, 0.1], len: l, w: 0.02, t: 0.008, h: [0.004, 0.005], lift: 3, hug: 0.6 });
    const R: [number, number, number, number, number][] = [[33, 11, 0.062, 40, 0.4], [48, 9, 0.085, 52, 0.32], [64, 6, 0.108, 62, 0.22], [84, 2, 0.122, 72, 0.1]];
    R.forEach(([ph, n, L, lift, side], r) => { for (let i = 0; i < n; i++) { const th = (360 / n) * (i + (r % 2) * 0.5) + g.j(5), s = g.j(1); g.lock({ th, ph: ph + g.j(2), to: (t) => add(out(th, side, 1), [0.16 + s * 0.22 * (1 - t), 0, -0.12], 1), len: L * (1 + g.j(0.16)), w: 0.043, t: 0.03, h: 0.002, lift, pull: 2.2, bend: (t) => s * 46 * (t < 0.5 ? 1 : -1.4), round: true, taper: 1.7, root: 0.8, v: [0.02, 0.98], ao: [150, 255] }); } });
    for (const [a, b, c, d, w] of [[-24, 52, -30, 17, 0.026], [-6, 55, -3, 10, 0.03], [15, 52, 24, 19, 0.026]] as const) g.trail([[a, b, 0.012], [lerp(a, c, 0.2), 46, 0.04], [lerp(a, c, 0.6), 32, 0.036], [c, d, 0.02]], { w, t: 0.014, n: 8, taper: 1.7, root: 0.8, v: [0.05, 1], ao: [225, 255] });
    return { h: 0.003, drop: 6 };
  },

  // Sơn: đầu úp tô, mái thẳng tắp che gần hết lông mày
  bowl: (g) => {
    const lo = (th: number): number => lerp(-1, -24, cl((Math.abs(th) - 60) / 90)), R = (th: number, k: number): number => 0.015 + 0.007 * Math.sin(cl(k * 1.8) * Math.PI * 0.5) + 0.0011 * Math.cos(th * D * 15) * (1 - k);
    g.shell({ lo, r: (th, _, k) => R(th, k), nu: 48, nv: 10, v: [0.34, 0], ao: [205, 255] });
    const k0 = (_: number): number => 0; for (let i = 0; i < 24; i++) { const th = -180 + 15 * (i + 0.5), b = lo(th), n = 7, P: V[] = []; for (let k = 0; k <= n; k++) { const t = k / n, ph = lerp(56, b - 1.5, t), q = (ph - b) / (90 - b); P.push(g.s.on(th + Math.sin(i * 2.4) * 1.5 * t, ph, R(th, Math.max(0, q)) + 0.0015)); } g.ribbon(P, { w: 0.036, t: 0.006, blunt: 0.9, root: 0.2, taper: 4, v: [0.02, 0.4], ao: [255, 230], far: false, line: k0(th) }, g.s.dir(th, 50)); }
    return { h: 0.003 };
  },

  // Đạt: đầu cạo gần hết, chừa một chỏm buộc dây đỏ tủa ra như ngọn dứa
  tuft: (g) => {
    const K = g.s.on(0, 66, 0.004), up = unit([0, 1, 0.34]); g.ball(add(K, up, 0.006), 0.021, { sy: 0.8, nu: 12, nv: 7, v: [0, 0.1] });
    for (let r = 0; r < 2; r++) for (let i = 0; i < (r ? 6 : 8); i++) { const n = r ? 6 : 8, a = (i / n) * 6.283 + r * 0.4, side: V = [Math.sin(a), 0.1, Math.cos(a)], P: V[] = [add(add(K, up, 0.018), side, 0.004)], L = r ? 0.085 : 0.075; let v = unit(add(up, side, r ? 0.3 : 0.75)); for (let k = 1; k <= 6; k++) { v = unit(add(add(v, side, 0.1), [0, -1, 0], r ? 0.2 : 0.36)); P.push(add(P[k - 1]!, v, L / 6)); } g.ribbon(P, { w: 0.03, t: 0.017, round: true, taper: 1.9, root: 0.5, v: [0, 0.95], ao: [175, 255] }, side); }
    return { h: 0.0022, drop: 6 };
  },

  // Bảo: rẽ ngôi gọn gàng, riêng hai sợi râu ria trên đỉnh không chịu nằm xuống
  part: (g) => {
    nape(g, { from: 88, ph: [-20, -6, 10], per: [8, 10, 11], len: 0.05, w: 0.034 });
    rows(g, { ph: [30, 54], from: 112, to: 248, per: [7, 6], dir: (th) => out(th, 0.3, -1), len: 0.09, w: 0.038, t: 0.013, hug: 0.6, h: 0.011, lift: 8 });
    // Bên lớn: từ vạch rẽ bên trái nhân vật vắt ngang trán rồi ôm về thái dương phải
    const big: [number, number, number, number, number][] = [[26, 44, -46, -6, 0.028], [24, 50, -57, -2, 0.031], [19, 59, -74, 8, 0.03], [10, 68, -90, 12, 0.026], [-10, 75, -106, 14, 0.024], [-50, 80, -124, 16, 0.022], [-100, 82, -146, 18, 0.02]];
    big.forEach(([th, ph, th1, ph1, h], i) => { const m = (k: number, a: number, b: number): number => lerp(a, b, k); g.trail([[th, ph, 0.008], [m(0.3, th, th1), m(i < 2 ? 0.34 : 0.14, ph, ph1) + 1, h], [m(0.66, th, th1), m(i < 2 ? 0.66 : 0.5, ph, ph1) + 3, h * 0.92], [m(0.93, th, th1), m(0.9, ph, ph1), h * 0.66], [th1 - 5, ph1 - 9, 0.01]], { w: 0.044, t: 0.017, n: 11, taper: 2.6, root: 0.5, v: [0, 0.5], ao: [185, 255] }); if (i < 6) g.trail([[th - 4, ph + 4, 0.01], [m(0.34, th, th1), m(i < 2 ? 0.42 : 0.22, ph, ph1), h + 0.004], [m(0.68, th, th1), m(i < 2 ? 0.8 : 0.6, ph, ph1) + 2, h * 0.9], [m(0.9, th, th1), m(1.05, ph, ph1), 0.015]], { w: 0.024, t: 0.012, n: 9, taper: 2.2, root: 0.4, v: [0, 0.5], ao: [215, 255] }); });
    for (const [c, d, w] of [[-6, 3, 0.028], [-20, -4, 0.034], [-34, -8, 0.034]] as const) g.trail([[25, 46, 0.012], [lerp(25, c, 0.42), 38, 0.036], [lerp(25, c, 0.85), lerp(46, d, 0.55), 0.034], [c - 5, d, 0.02]], { w, t: 0.013, n: 10, taper: 2.1, root: 0.45, v: [0.02, 0.55], ao: [225, 255] });
    const small: [number, number, number, number][] = [[30, 45, 66, 16], [32, 54, 78, 14], [36, 63, 92, 14], [46, 72, 108, 16], [80, 79, 126, 18]];
    for (const [th, ph, th1, ph1] of small) g.trail([[th, ph, 0.007], [lerp(th, th1, 0.4), lerp(ph, ph1, 0.2) + 2, 0.02], [lerp(th, th1, 0.8), lerp(ph, ph1, 0.6), 0.017], [th1, ph1 - 6, 0.008]], { w: 0.038, t: 0.015, n: 9, taper: 2.6, root: 0.5, v: [0, 0.45], ao: [185, 255] });
    for (const s of [1, -1]) g.trail([[s * 74, 24, 0.006], [s * 77, 10, 0.006], [s * 78, -4, 0.004]], { w: 0.024, t: 0.008, n: 6, taper: 2.4, v: [0, 0.35] });
    for (const [b, l, x] of [[60, 0.078, 0.5], [-50, 0.055, -0.55]] as const) g.lock({ th: 175, ph: 84, to: (t) => [x, 1 - t * 0.8, -0.2 - t * 0.6], len: l, w: 0.0135, t: 0.0095, h: 0.016, lift: 84, bend: b, round: true, taper: 2.4, v: [0, 0.5], ao: [255, 255] });
    return { h: 0.004, drop: 5 };
  },

  // Lâm: tóc buộc cao, hai lọn mai dài buông trước tai
  tail: (g) => {
    const K = g.s.on(180, 50, 0.026), to = (th: number, ph: number): V => { const p = g.s.on(th, ph, 0.01); return unit([K[0] - p[0], K[1] - p[1], K[2] - p[2]]); };
    for (const [ph, n, a0, a1] of [[31, 11, -76, 76], [12, 3, 78, 126], [12, 3, -126, -78], [-10, 4, 100, 170], [-10, 4, -170, -100], [-26, 5, 130, 230]] as const) for (let i = 0; i < n; i++) { const th = lerp(a0, a1, (i + 0.5) / n) + g.j(1.5), q = ph + (ph === 31 ? Math.cos(th * D) * 2 : 0), p = g.s.on(th, q, 0.01), L = Math.hypot(K[0] - p[0], K[1] - p[1], K[2] - p[2]); g.lock({ th, ph: q, to: () => to(th, ph), len: L * (ph > 20 ? 1.16 : 1.1), w: ph > 20 ? 0.034 : 0.036, t: 0.013, n: 9, h: [0.0045, 0.012], hug: 0.86, lift: ph > 20 ? 20 : 5, pull: 2.4, blunt: 0.4, root: 0.8, v: [0, 0.25], ao: [225, 235] }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, r = 0.012, P: V[] = [add(K, [Math.cos(a) * r, Math.sin(a) * r * 0.8, -0.002])]; let v = unit([Math.cos(a) * 0.4 + g.j(0.1), 0.7 + Math.sin(a) * 0.35, -0.9]); const L = 0.2 + g.j(0.03), n = 9; for (let k = 1; k <= n; k++) { v = unit([v[0] * 0.92 + Math.cos(a) * 0.03, v[1] - 0.4, v[2] + 0.05]); let q = add(P[k - 1]!, v, L / n); const e: V = [q[0] - g.s.c[0], q[1] - g.s.c[1], q[2] - g.s.c[2]], l = Math.hypot(...e), lim = g.s.at(unit(e)) + 0.024; if (l < lim) q = add(g.s.c, unit(e), lim); P.push(q); } g.ribbon(P, { w: 0.038, t: 0.028, round: true, taper: 1.9, v: [0.05, 0.95], ao: [185, 255] }, [Math.cos(a), Math.sin(a), -0.2]); }
    for (const s of [1, -1]) { g.lock({ th: s * 66, ph: 27, to: (t) => [s * lerp(0.3, -0.05, t), -1, lerp(0.35, 0, t)], len: 0.135, w: 0.02, t: 0.01, n: 9, h: [0.007, 0.01], lift: 10, pull: 5, hug: 0.25, v: [0.05, 0.9], ao: [235, 255] }); g.lock({ th: s * 44, ph: 34, to: (t) => [s * lerp(0.9, 0.1, t), lerp(-0.2, -1, t), lerp(0.7, 0.1, t)], len: s > 0 ? 0.09 : 0.075, w: 0.017, t: 0.009, n: 8, h: [0.009, 0.012], lift: 20, pull: 5, hug: 0.3, v: [0.05, 0.9], ao: [240, 255] }); }
    return { h: 0.0035, drop: 4 };
  },

  // Quý: mái tóc xoăn bồng như đám mây, vài lọn lò xo rủ xuống trán
  curls: (g) => {
    const R: [number, number, number, number, number, number][] = [[-16, 7, 108, 252, 0.021, 0.006], [2, 9, 84, 276, 0.025, 0.01], [22, 10, 68, 292, 0.028, 0.013], [42, 11, -180, 180, 0.031, 0.015], [63, 7, -180, 180, 0.034, 0.018], [84, 2, -180, 180, 0.036, 0.02]];
    R.forEach(([ph, n, a0, a1, r, h], q) => { for (let i = 0; i < n; i++) { const th = lerp(a0, a1, (i + 0.5 + (q % 2) * 0.35) / n) + g.j(3); g.ball(g.s.on(th, ph + g.j(3), h + g.j(0.003)), r * (1 + g.j(0.12)), { bump: 0.1, waves: 3, v: [0.05, 0.8], ao: [150, 255], nu: 11, nv: 7 }); } });
    const S: [number, number, number, number, number][] = [[-42, 38, -50, 4, 1], [-25, 42, -27, 12, -1], [-7, 43, -9, 5, 1], [11, 42, 12, 14, -1], [29, 41, 33, 6, 1], [47, 36, 55, 8, -1], [72, 22, 78, -14, 1], [-72, 22, -78, -14, -1], [100, 0, 104, -26, 1], [-100, 0, -104, -26, -1], [142, -10, 140, -34, 1], [-142, -10, -140, -34, -1], [180, -12, 178, -36, 1]];
    for (const [a, b, c, d, q] of S) g.trail([[a, b, 0.012], [lerp(a, c, 0.4), lerp(b, d, 0.3), 0.03], [lerp(a, c, 0.8), lerp(b, d, 0.7), 0.027], [c, d, 0.02]], { w: 0.021, t: 0.016, n: 14, coil: [0.0095, 1.7 * q, q > 0 ? 0 : 3.1], round: true, taper: 3.4, v: [0.1, 1], ao: [225, 255] });
    return { h: 0.006, drop: 6 };
  },

  // Nhật: chùm gai chĩa tứ tung, ngọn nhuộm cam như pháo nổ
  burst: (g) => {
    nape(g, { from: 80, ph: [-22, -8, 6], per: [7, 9, 9], len: 0.052, w: 0.036, side: 0.6, lift: 14, v: [0, 0.42] });
    const B: [number, number, number, V, number][] = [[-8, 62, 0.128, [-0.2, 1, 0.3], 0.06], [40, 54, 0.112, [0.7, 0.95, 0.35], 0.056], [-50, 50, 0.13, [-0.95, 0.75, 0.35], 0.056], [82, 34, 0.114, [1, 0.42, 0], 0.052], [-86, 30, 0.1, [-1, 0.22, 0], 0.052], [122, 46, 0.106, [0.8, 0.7, -0.6], 0.054], [-130, 42, 0.116, [-0.8, 0.5, -0.6], 0.054], [178, 58, 0.12, [0.1, 0.95, -0.8], 0.058], [150, 20, 0.092, [0.5, 0.05, -1], 0.05], [-154, 18, 0.092, [-0.5, -0.05, -1], 0.05]];
    for (const [th, ph, l, d, w] of B) { g.lock({ th, ph, to: d, len: l, w, t: w * 0.72, n: 7, h: 0.001, lift: 64, pull: 2.4, bend: g.j(14), round: true, taper: 1.35, root: 1, v: [0, 1], ao: [150, 255] }); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; g.lock({ th: th + s * 13, ph: ph + g.j(7), to: add(d, [Math.cos(th * D) * s * 0.34, g.j(0.3), -Math.sin(th * D) * s * 0.34]), len: l * (0.62 + g.j(0.08)), w: w * 0.8, t: w * 0.55, n: 6, h: 0.002, lift: 56, pull: 2.4, round: true, taper: 1.35, root: 1, v: [0, 0.95], ao: [145, 255] }); } }
    // Mái lởm chởm, lọn dài lọn ngắn
    const M: [number, number, number, number, number][] = [[-46, 40, -62, 12, 0.03], [-30, 45, -38, 14, 0.034], [-13, 47, -12, 6, 0.036], [5, 47, 11, 17, 0.032], [21, 45, 31, 9, 0.034], [38, 41, 52, 13, 0.03], [58, 34, 68, 2, 0.026], [-60, 32, -72, 0, 0.026]];
    for (const [a, b, c, d, w] of M) g.trail([[a, b, 0.006], [lerp(a, c, 0.25), lerp(b, d, 0.18), 0.026], [lerp(a, c, 0.62), lerp(b, d, 0.6), 0.024], [c, d, 0.017]], { w, t: w * 0.5, n: 8, taper: 1.7, root: 0.7, v: [0.02, 0.98], ao: [205, 255] });
    return { h: 0.004, drop: 5 };
  },

  // Vũ: tóc tro thẳng dài, mái phủ kín một bên mắt
  veil: (g) => {
    rows(g, { ph: [-14, 10, 34], from: 70, to: 290, per: [10, 11, 10], dir: (th) => out(th, 0.08, -1), len: (_, ph) => 0.092 + (ph + 14) * 0.0011, w: 0.037, t: 0.012, n: 8, hug: 0.4, h: 0.005, step: 0.003, lift: 5, g: 0.8, jit: 0.8, taper: 2.4, v: [0, 0.75], ao: [170, 250] });
    rows(g, { ph: [62, 80], from: 62, to: 298, per: [10, 6], dir: (th) => out(th, 0.2, -1), len: 0.17, w: 0.04, t: 0.013, n: 10, hug: 0.45, h: 0.013, lift: 6, g: 0.5, jit: 0.8, taper: 2.4, v: [0, 0.75], ao: [225, 255] });
    // Rẽ lệch bên trái nhân vật, cả mảng mái đổ sang che mắt phải
    const M: [number, number, number, number, number, number][] = [[14, 68, -62, -30, 0.032, 0.038], [18, 62, -50, -40, 0.034, 0.04], [22, 56, -39, -47, 0.035, 0.04], [24, 52, -29, -46, 0.033, 0.038], [26, 48, -19, -40, 0.03, 0.036], [28, 45, -10, -22, 0.027, 0.03], [29, 43, 3, 2, 0.022, 0.022]];
    for (const [a, b, c, d, h, w] of M) g.trail([[a, b, 0.007], [lerp(a, c, 0.4), lerp(b, 40, 0.6), h], [lerp(a, c, 0.84), lerp(b, d, 0.45), h * 0.95], [lerp(a, c, 1.02), lerp(b, d, 0.76), h * 0.8], [c, d, h * 0.62]], { w, t: 0.013, n: 12, taper: 2.6, root: 0.5, v: [0, 0.82], ao: [205, 255] });
    const N: [number, number, number, number][] = [[32, 46, 58, 4], [34, 55, 70, -14], [38, 64, 82, -24]];
    for (const [a, b, c, d] of N) g.trail([[a, b, 0.007], [lerp(a, c, 0.45), lerp(b, d, 0.25), 0.023], [lerp(a, c, 0.85), lerp(b, d, 0.62), 0.02], [c, d, 0.014]], { w: 0.034, t: 0.012, n: 10, taper: 2.6, root: 0.5, v: [0, 0.8], ao: [205, 255] });
    return { h: 0.004, drop: 3 };
  },

  // Trọng: hai bên cạo sát, tóc bó ngược lên thành búi
  knot: (g) => {
    const K = g.s.on(180, 80, 0.022); for (const [ph, n, a0, a1] of [[35, 11, -62, 62], [44, 10, 66, 294]] as const) for (let i = 0; i < n; i++) { const th = lerp(a0, a1, (i + 0.5) / n) + g.j(2), p = g.s.on(th, ph, 0.01), d = unit([K[0] - p[0], K[1] - p[1] + 0.015, K[2] - p[2]]), L = Math.hypot(K[0] - p[0], K[1] - p[1], K[2] - p[2]); g.lock({ th, ph, to: d, len: L * 1.16, w: 0.037, t: 0.016, n: 8, h: [0.004, 0.012], hug: 0.8, lift: a0 < 0 ? 26 : 12, pull: 2, blunt: 0.4, root: 0.8, v: [0, 0.25], ao: [205, 235] }); }
    g.ball(add(K, [0, 0.026, -0.004]), 0.036, { sy: 0.82, bump: 0.06, waves: 3, nu: 16, nv: 10 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.4; g.ribbon([0, 1, 2, 3, 4, 5].map((k) => { const t = k / 5, b = a + t * 1.9; return add(K, [Math.sin(b) * 0.039 * Math.cos((t - 0.35) * 1.5), 0.004 + t * 0.052, Math.cos(b) * 0.039 * Math.cos((t - 0.35) * 1.5) - 0.004]); }), { w: 0.024, t: 0.012, v: [0, 0.35], ao: [205, 255] }, [Math.sin(a), 0.1, Math.cos(a)]); }
    for (let i = 0; i < 5; i++) { const a = -1 + i * 0.5; g.ribbon([0, 1, 2, 3, 4].map((k) => { const t = k / 4; return add(K, [Math.sin(a) * 0.062 * t, 0.05 + 0.042 * t - 0.016 * t * t, -0.008 - 0.026 * t * Math.cos(a)]); }), { w: 0.02, t: 0.013, round: true, v: [0.1, 0.8], ao: [225, 255] }, [Math.sin(a), 0, -1]); }
    return { h: 0.0025, drop: 6 };
  },
};
