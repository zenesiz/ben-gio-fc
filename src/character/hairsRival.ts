import { add, unit, type Groom, type V } from './groom.ts';
import { cl, D, fringe, lerp, nape, out, rows } from './hairs.ts';
import type { Scalp } from './mold.ts';

export type RivalCoif = 'crop' | 'spike' | 'swept' | 'curtain' | 'mop' | 'slick' | 'lowtail' | 'afro' | 'mohawk' | 'flat' | 'boiler' | 'comet' | 'steam' | 'leaf' | 'silk' | 'mane' | 'encore' | 'tower' | 'under';

/** Kiểu tóc của các trường bạn. Mỗi trường có một dáng riêng, số còn lại là kiểu thường pha ngẫu nhiên theo tên. */
export const RIVAL_COIFS: Record<RivalCoif, (g: Groom) => Scalp> = {
  crop: (g) => {
    nape(g, { from: 80, ph: [-20, -6, 8], per: [8, 10, 11] });
    rows(g, { ph: [30, 48, 66, 82], from: -180, to: 180, per: [17, 13, 9, 5], dir: (th) => add(out(th, 0.5, -0.35), [g.j(0.4), g.j(0.3), 0.55]), len: 0.058, w: 0.038, t: 0.018, n: 6, h: 0.005, step: 0.003, lift: 28, pull: 3.4, hug: 0.25, taper: 1.7, v: [0, 0.7], ao: [165, 255] });
    fringe(g, [-40, -26, -12, 2, 16, 30, 44].map((a) => [a, 43, a * 1.2 + g.j(5), 11 + g.j(5), 0.032, 0.026])); return { h: 0.004, drop: 5 };
  },
  spike: (g) => {
    nape(g, { from: 80, ph: [-20, -6, 8], per: [7, 9, 9], lift: 12, side: 0.5 });
    rows(g, { ph: [27, 44, 61, 78], from: -180, to: 180, per: [15, 12, 8, 4], dir: (th) => add(out(th, 0.7, 0.85), [g.j(0.2), 0, 0.12]), len: 0.066, w: 0.04, t: 0.028, n: 5, h: 0.002, step: 0.001, lift: 58, pull: 1.6, round: true, taper: 1.3, root: 0.95, v: [0, 0.95], ao: [150, 255] });
    fringe(g, [[-34, 42, -44, 17, 0.028, 0.03], [-12, 45, -16, 13, 0.03, 0.032], [10, 45, 17, 16, 0.028, 0.032], [32, 42, 43, 12, 0.03, 0.03]]); return { h: 0.004, drop: 6 };
  },
  // Rẽ lệch, mái vắt chéo che nửa lông mày
  swept: (g) => {
    nape(g, { from: 84, ph: [-24, -9, 7], per: [8, 10, 11], len: 0.058 }); rows(g, { ph: [30, 54], from: 104, to: 256, per: [7, 6], dir: (th) => out(th, 0.35, -1), len: 0.095, w: 0.04, t: 0.014, hug: 0.55, h: 0.011, lift: 9 });
    fringe(g, [[28, 45, -8, -2, 0.032, 0.032], [27, 47, -22, -8, 0.036, 0.034], [25, 51, -36, -13, 0.038, 0.034], [22, 57, -50, -15, 0.04, 0.032], [17, 64, -64, -17, 0.04, 0.03], [6, 71, -80, -14, 0.042, 0.027], [-24, 78, -100, -10, 0.042, 0.024], [32, 47, 56, 6, 0.034, 0.024], [36, 57, 70, -4, 0.038, 0.024], [46, 68, 88, -6, 0.04, 0.022]]); return { h: 0.004, drop: 4 };
  },
  // Rẽ giữa, hai mái dài ôm gò má
  curtain: (g) => {
    nape(g, { from: 82, ph: [-26, -10, 8], per: [8, 10, 11], len: 0.066 }); rows(g, { ph: [30, 54, 74], from: 92, to: 268, per: [8, 7, 4], dir: (th) => out(th, 0.3, -1), len: 0.115, w: 0.042, t: 0.014, hug: 0.55, h: 0.01, lift: 8 });
    for (const s of [1, -1]) fringe(g, ([[2, 46, 34, -6, 0.032, 0.032], [3, 51, 46, -18, 0.036, 0.034], [4, 58, 58, -28, 0.038, 0.032], [5, 66, 70, -32, 0.04, 0.03], [7, 75, 86, -26, 0.042, 0.026]] as const).map(([a, b, c, d, w, h]) => [a * s, b, c * s, d, w, h])); return { h: 0.004, drop: 3 };
  },
  // Tóc xù để lâu chưa cắt, mái phủ mắt
  mop: (g) => {
    rows(g, { ph: [-20, -4, 14, 34, 56, 78], from: -180, to: 180, per: [0, 0, 0, 14, 11, 6], dir: (th) => add(out(th, 0.55, -0.9), [g.j(0.4), g.j(0.3), g.j(0.3)]), len: 0.088, w: 0.042, t: 0.018, n: 7, h: 0.006, step: 0.0035, lift: 26, pull: 2.6, taper: 1.8, v: [0, 0.7], ao: [165, 255] });
    rows(g, { ph: [-20, -4, 14], from: 74, to: 286, per: [8, 10, 10], dir: (th) => add(out(th, 0.45, -1), [g.j(0.3), 0, g.j(0.3)]), len: 0.064, w: 0.036, t: 0.014, h: 0.004, lift: 14, v: [0, 0.6], ao: [165, 250] });
    fringe(g, [-58, -43, -29, -15, -1, 13, 27, 41, 56].map((a) => [a * 0.9, 50 + g.j(4), a + g.j(7), -13 + g.j(7), 0.036, 0.031])); return { h: 0.005, drop: 3 };
  },
  // Chải ngược bóng mượt
  slick: (g) => {
    for (let i = 0; i < 11; i++) { const th = -75 + 15 * i, s = Math.sin(th * D); g.lock({ th, ph: 27 + 5 * Math.cos(th * D), to: (t) => [s * lerp(0.35, 0.1, t), lerp(1.1, -1.1, t), lerp(-0.5, -0.7, t)], len: 0.235, w: 0.036, t: 0.015, n: 11, h: [0.005, 0.012], hug: 0.72, lift: 24, pull: 3.4, taper: 2.6, v: [0, 0.6], ao: [215, 255] }); }
    nape(g, { from: 86, ph: [-20, -6, 10, 26], per: [7, 9, 9, 8], len: 0.062, side: -0.05 }); fringe(g, [[-14, 40, -34, 3, 0.017, 0.035]]); return { h: 0.004, drop: 5 };
  },
  // Buộc thấp sau gáy
  lowtail: (g) => {
    const K = g.s.on(180, -16, 0.022), to = (th: number, ph: number): V => { const p = g.s.on(th, ph, 0.01); return unit([K[0] - p[0], K[1] - p[1], K[2] - p[2]]); };
    for (const [ph, n, a0, a1] of [[48, 9, 80, 280], [16, 6, 82, 160], [16, 6, 200, 278], [70, 5, 60, 300]] as const) for (let i = 0; i < n; i++) { const th = lerp(a0, a1, (i + 0.5) / n), p = g.s.on(th, ph, 0.01), L = Math.hypot(K[0] - p[0], K[1] - p[1], K[2] - p[2]); g.lock({ th, ph, to: () => to(th, ph), len: L * 1.2, w: 0.04, t: 0.014, n: 9, h: [0.006, 0.012], hug: 0.84, lift: 8, pull: 2.6, blunt: 0.4, v: [0, 0.3], ao: [215, 240] }); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.ribbon([0, 1, 2, 3, 4, 5, 6].map((k) => { const t = k / 6; return add(K, [Math.cos(a) * 0.012 * (1 + t), -t * 0.165, -0.004 - Math.sin(t * 2.6) * 0.03 + Math.sin(a) * 0.01]); }), { w: 0.03, t: 0.022, round: true, taper: 2.2, v: [0.05, 0.9], ao: [195, 255] }, [Math.cos(a), 0, Math.sin(a)]); }
    for (const s of [1, -1]) fringe(g, ([[8, 47, 32, 2, 0.032, 0.032], [10, 55, 48, -12, 0.036, 0.032], [14, 65, 66, -24, 0.036, 0.028]] as const).map(([a, b, c, d, w, h]) => [a * s, b, c * s, d, w, h])); fringe(g, [[3, 46, -12, 6, 0.03, 0.034]]); return { h: 0.004, drop: 3 };
  },
  afro: (g) => { const R: [number, number, number, number, number][] = [[-14, 7, 104, 256, 0.026], [6, 9, 80, 280, 0.031], [28, 10, 62, 298, 0.036], [44, 11, -180, 180, 0.041], [64, 7, -180, 180, 0.043], [85, 2, -180, 180, 0.045]]; R.forEach(([ph, n, a0, a1, r], q) => { for (let i = 0; i < n; i++) g.ball(g.s.on(lerp(a0, a1, (i + 0.5 + (q % 2) * 0.4) / n) + g.j(3), ph + g.j(2), r * 0.62), r, { bump: 0.05, waves: 5, v: [0, 0.5], ao: [165, 255], nu: 11, nv: 7 }); }); return { h: 0.006, drop: 5 }; },
  // Một dãy gai chạy từ trán ra gáy, hai bên cạo
  mohawk: (g) => { for (let i = 0; i < 12; i++) { const k = i / 11, a = lerp(38, 192, k), th = a <= 90 ? 0 : 180, ph = a <= 90 ? a : 180 - a, dir: V = unit([0, Math.sin(a * D) + 0.35, Math.cos(a * D) - 0.25]); for (const x of [0, 1, -1]) g.lock({ th: th + x * (ph > 70 ? 40 : 9), ph: ph - (x ? 2 : 0), to: add(dir, [x * 0.16, 0, 0]), len: (x ? 0.062 : 0.092) * (1 - 0.3 * Math.abs(k - 0.4)), w: 0.042, t: 0.028, n: 6, h: 0.001, lift: 72, pull: 2, round: true, taper: 1.35, root: 1, v: [0, 1], ao: [155, 255] }); } return { h: 0.002, drop: 7 }; },
  // Đỉnh đầu cắt phẳng như sân ga
  flat: (g) => {
    const lo = (th: number): number => (Math.abs(th) < 70 ? 25 : lerp(25, -8, cl((Math.abs(th) - 70) / 35))), R = (th: number, ph: number, k: number): number => { const e = Math.max(4, ph) * D, side = 0.112 / Math.cos(Math.min(1.45, e)) / Math.max(Math.abs(Math.sin(th * D)), Math.abs(Math.cos(th * D)) * 0.94), top = 0.148 / Math.sin(Math.max(0.05, e)), s = g.s.at(g.s.dir(th, ph)); return Math.max(0.006, Math.min(side, top) - s) * cl(k * 5 + 0.15) + 0.002; };
    g.shell({ lo, r: R, nu: 48, nv: 14, v: [0.3, 0], ao: [195, 255] }); fringe(g, [[18, 40, 8, 13, 0.02, 0.026]]); return { h: 0.0035, drop: 6 };
  },
  // Lực: mái phồng tròn như nồi hơi đầu máy, một sợi khói cong trên nóc
  boiler: (g) => {
    nape(g, { from: 78, ph: [-20, -6, 8, 24], per: [8, 10, 11, 11], len: 0.056, side: -0.02 }); const C: V = [0, 1.752, 0.066], rx = 0.082, ry = 0.06, rz = 0.092;
    g.ball(C, 1, { sx: rx, sy: ry, sz: rz, nu: 22, nv: 12, v: [0.05, 0.1], ao: [150, 255] });
    for (let i = 0; i < 10; i++) { const a = lerp(-118, 118, i / 9) * D, P: V[] = []; for (let k = 0; k <= 10; k++) { const t = k / 10, z = lerp(rz * 0.95, -rz * 1.5, t), q = Math.sqrt(Math.max(0.02, 1 - Math.min(1, Math.max(-0.35, z / rz)) ** 2)), low = t > 0.62 ? (t - 0.62) * 0.05 : 0; P.push([C[0] + Math.sin(a) * (rx + 0.006) * q, C[1] + Math.cos(a) * (ry + 0.006) * q - low, C[2] + z]); } g.ribbon(P, { w: 0.05, t: 0.013, taper: 3, root: 0.45, v: [0, 0.55], ao: [205, 255] }, [Math.sin(a), Math.cos(a), 0.3]); }
    g.ribbon(Array.from({ length: 17 }, (_, k) => { const t = k / 16, a = t * 10.5, r = 0.046 * (1 - t * 0.88); return [C[0] + Math.sin(a) * r * 1.15, C[1] + Math.cos(a) * r * 0.86, C[2] + rz * 0.86 + 0.012 * t] as V; }), { w: 0.02, t: 0.016, round: true, taper: 4, root: 0.9, v: [0.2, 0.75], ao: [230, 255] }, [0, 0, 1]);
    g.ribbon(Array.from({ length: 12 }, (_, k) => { const t = k / 11; return [0.015 * Math.sin(t * 8) * (0.5 + t), C[1] + ry * 0.86 + t * 0.085, C[2] - 0.004 - t * 0.075] as V; }), { w: 0.023, t: 0.019, round: true, taper: 2.4, root: 0.9, v: [0.25, 1], ao: [240, 255] }, [1, 0, 0]);
    rows(g, { ph: [44, 70], from: 70, to: 290, per: [10, 7], dir: (th) => [Math.sin(th * D) * 0.35, -0.75, -0.55], len: 0.11, w: 0.042, t: 0.015, hug: 0.62, h: 0.01, lift: 8, v: [0, 0.4], ao: [190, 250] }); return { h: 0.004, drop: 5 };
  },
  // Khang: cả mái tóc bạt ngược như lúc nào cũng đang rượt theo tàu
  comet: (g) => {
    nape(g, { from: 82, ph: [-22, -8], per: [7, 9], len: 0.06, side: 0.25 }); rows(g, { ph: [12, 32, 54], from: 112, to: 248, per: [7, 6, 4], dir: (th) => out(th, 0.35, -1), len: 0.1, w: 0.046, t: 0.014, hug: 0.6, h: 0.006, lift: 7, v: [0, 0.7], ao: [185, 245] });
    for (const [ph, n, L, y0, y1] of [[8, 8, 0.12, -0.05, -0.35], [22, 10, 0.16, 0.12, -0.24], [36, 11, 0.205, 0.5, -0.16], [50, 8, 0.225, 0.62, -0.08], [66, 5, 0.215, 0.5, 0]] as const) for (let i = 0; i < n; i++) { const side = ph < 30, th = (side ? (i < n / 2 ? 1 : -1) * (68 + ((i % (n / 2)) / (n / 2)) * 74) : lerp(-66, 66, (i + 0.5) / n)) + g.j(3), s = Math.sin(th * D); g.lock({ th, ph: ph + g.j(2), to: (t) => [s * lerp(0.7, 0.16, t), lerp(y0, y1, Math.min(1, t * 1.6)), -1], len: L * (1 + g.j(0.14)), w: 0.046, t: 0.02, n: 9, h: [0.004, 0.016], lift: side ? 12 : 24, pull: 3.8, bend: g.j(10), taper: 1.7, v: [0, 1], ao: [175, 255] }); }
    fringe(g, [[-12, 43, -40, 16, 0.024, 0.034], [16, 43, 46, 18, 0.022, 0.032]]); return { h: 0.004, drop: 5 };
  },
  // Hào: hai cụm tóc phồng như khói tàu
  steam: (g) => {
    nape(g, { from: 80, ph: [-20, -6, 8], per: [8, 10, 11] }); rows(g, { ph: [30, 50, 72], from: -180, to: 180, per: [16, 12, 7], dir: (th) => { const s = Math.sin(th * D) >= 0 ? 1 : -1, p: V = [0.07 * s, 1.76, -0.02], q = g.s.on(th, 40, 0); return unit([p[0] - q[0], p[1] - q[1] + 0.02, p[2] - q[2]]); }, len: 0.06, w: 0.038, t: 0.013, hug: 0.8, h: 0.004, lift: 6, v: [0, 0.35], ao: [195, 250] });
    for (const s of [1, -1]) { const c: V = [0.082 * s, 1.776, -0.018]; for (const [x, y, z, r] of [[0, 0, 0, 0.04], [0.03, 0.014, 0.012, 0.032], [0.012, 0.036, -0.012, 0.034], [0.04, 0.046, 0.006, 0.027], [0.022, 0.066, 0.012, 0.022], [0.05, 0.074, -0.006, 0.016]] as const) g.ball(add(c, [x * s, y, z]), r, { bump: 0.05, v: [0.1, 1], ao: [185, 255], nu: 12, nv: 8 }); }
    fringe(g, [-30, -16, -2, 12, 26].map((a) => [a, 43, a * 1.15, 12 + g.j(4), 0.03, 0.026])); return { h: 0.004, drop: 5 };
  },
  // Đồi Chè: mái là mấy lá chè to bản
  leaf: (g) => {
    nape(g, { from: 82, ph: [-24, -9, 7], per: [8, 10, 11], len: 0.06 }); rows(g, { ph: [32, 58, 80], from: 88, to: 272, per: [8, 7, 3], dir: (th) => out(th, 0.3, -1), len: 0.112, w: 0.046, t: 0.014, hug: 0.6, h: 0.01, lift: 8, v: [0, 0.6] });
    for (const [a, b, c, d, w] of [[10, 74, 78, 2, 0.056], [-10, 74, -78, 2, 0.056], [8, 66, 50, -10, 0.054], [-8, 66, -50, -8, 0.054], [2, 60, 21, -7, 0.05], [-2, 60, -17, 1, 0.052]] as const) g.trail([[a, b, 0.012], [lerp(a, c, 0.3), lerp(b, d, 0.3), 0.03], [lerp(a, c, 0.7), lerp(b, d, 0.7), 0.031], [c, d, 0.018]], { w, t: 0.012, n: 10, taper: 1.7, root: 0.2, v: [0, 0.9], ao: [205, 255] });
    for (const s of [1, -1]) g.ribbon([0, 1, 2, 3, 4, 5].map((k) => { const t = k / 5; return [s * (0.004 + 0.05 * Math.sin(t * 1.5)), 1.765 + 0.05 * Math.sin(t * 2), -0.035 - 0.012 * t] as V; }), { w: 0.024, t: 0.006, taper: 1.6, root: 0.25, v: [0.3, 1], ao: [240, 255] }, [0, 1, 0]); return { h: 0.004, drop: 3 };
  },
  // Khải: tóc dài mượt buông tới vai
  silk: (g) => {
    rows(g, { ph: [-10, 14, 40, 64, 82], from: 72, to: 288, per: [9, 10, 10, 8, 4], dir: (th) => out(th, 0.12, -1), len: (_, ph) => 0.15 + (ph + 10) * 0.00115, w: 0.044, t: 0.013, n: 11, hug: 0.3, h: 0.005, step: 0.003, lift: 4, g: 0.9, jit: 0.6, taper: 3, v: [0, 0.95], ao: [175, 252] });
    for (const s of [1, -1]) { fringe(g, ([[3, 47, 27, 0, 0.03, 0.03], [4, 53, 43, -16, 0.034, 0.032], [6, 62, 58, -30, 0.036, 0.03]] as const).map(([a, b, c, d, w, h]) => [a * s, b, c * s, d, w, h])); g.trail([[s * 40, 58, 0.012], [s * 62, 24, 0.026], [s * 66, -14, 0.024], [s * 64, -44, 0.03], [s * 58, -62, 0.05]], { w: 0.034, t: 0.013, n: 13, taper: 3, v: [0, 1], ao: [215, 255] }); } return { h: 0.004, drop: 3 };
  },
  // Đại: bờm sư tử tỏa tròn quanh mặt rồi đổ ra sau
  mane: (g) => {
    nape(g, { from: 74, ph: [-30, -18, -6], per: [9, 11, 11], len: 0.092, w: 0.046, side: 0.5, lift: 20, v: [0, 0.9] });
    const side = (ph: number, n: number, L: number): void => { for (let i = 0; i < n; i++) { const th = 66 + (228 * (i + 0.5)) / n + g.j(4); g.lock({ th, ph: ph + g.j(3), to: (t) => add(out(th, lerp(1, 0.25, t), lerp(0.1, -1.35, t)), [g.j(0.06), 0, -0.35]), len: L * (1 + g.j(0.12)), w: 0.052, t: 0.026, n: 9, h: [0.004, 0.02], lift: 40, pull: 4.4, bend: g.j(26), round: true, taper: 1.75, root: 0.85, v: [0, 1], ao: [165, 255] }); } };
    side(6, 12, 0.13); side(22, 13, 0.146);
    for (const [ph, n, L, lift] of [[36, 13, 0.125, 62], [54, 12, 0.13, 56], [75, 7, 0.12, 50]] as const) for (let i = 0; i < n; i++) { const th = -180 + (360 * (i + 0.5)) / n + g.j(5), f = Math.max(0, Math.cos(th * D)); g.lock({ th, ph: ph + g.j(3), to: (t) => add(out(th, lerp(0.55, 0.5, t), lerp(1.2 * f + 0.4, -0.7 + 0.35 * f, t)), [g.j(0.08), 0, -0.5 - 0.5 * f]), len: L * (1 + g.j(0.12)), w: 0.052, t: 0.028, n: 8, h: 0.004, lift, pull: 3, bend: g.j(24), round: true, taper: 1.6, root: 0.85, v: [0, 0.95], ao: [160, 255] }); }
    return { h: 0.004, drop: 6 };
  },
  // Vĩ: mái lượn sóng một bên, đuôi tóc hất lên như phất rèm sân khấu
  encore: (g) => {
    for (const [ph, n, L] of [[-18, 9, 0.066], [-2, 11, 0.075], [16, 11, 0.09]] as const) for (let i = 0; i < n; i++) { const th = lerp(76, 284, (i + 0.5) / n) + g.j(4); g.lock({ th, ph, to: (t) => out(th, lerp(0.15, 1.5, t), lerp(-1, 0.75, t)), len: L, w: 0.04, t: 0.015, n: 8, h: [0.006, 0.014], lift: 5, pull: 4.2, taper: 1.6, v: [0, 1], ao: [170, 255] }); }
    rows(g, { ph: [40, 62, 80], from: 70, to: 290, per: [10, 8, 4], dir: (th) => out(th, 0.45, -1), len: 0.125, w: 0.044, t: 0.015, hug: 0.4, h: 0.012, lift: 14, v: [0, 0.7], ao: [205, 255] });
    for (const [a, b, c, d, w, h] of [[32, 68, -84, -8, 0.05, 0.034], [32, 60, -68, -20, 0.05, 0.038], [31, 53, -50, -22, 0.046, 0.038], [30, 48, -33, -12, 0.04, 0.036], [30, 45, -16, 4, 0.03, 0.03]] as const) g.trail([[a, b, 0.009], [lerp(a, c, 0.25), lerp(b, d, 0.08), h], [lerp(a, c, 0.6), lerp(b, d, 0.42), h * 1.05], [lerp(a, c, 0.92), lerp(b, d, 0.95), h * 0.7], [c - 15, d + 7, h * 1.25]], { w, t: 0.017, n: 13, taper: 2, root: 0.5, v: [0, 1], ao: [215, 255] });
    g.trail([[38, 50, 0.012], [58, 26, 0.026], [66, -8, 0.022], [66, -36, 0.03], [60, -52, 0.046]], { w: 0.026, t: 0.014, n: 15, coil: [0.006, 1.3], round: true, taper: 2.6, v: [0.1, 1], ao: [230, 255] }); fringe(g, [[40, 56, 74, 6, 0.04, 0.024], [54, 68, 96, 4, 0.042, 0.022]]); return { h: 0.004, drop: 4 };
  },
  // Tuệ: tóc xây thành tháp chùa ba tầng mái cong
  tower: (g) => {
    nape(g, { from: 82, ph: [-24, -10, 6, 24], per: [7, 9, 10, 10], len: 0.05 }); fringe(g, [[-30, 40, -40, 12, 0.03, 0.022], [-14, 43, -18, 5, 0.032, 0.024], [3, 43, 2, 10, 0.03, 0.024], [19, 42, 25, 4, 0.032, 0.024], [34, 38, 44, 12, 0.03, 0.022]]);
    const T: [number, number, number][] = [[1.688, 0.094, 0], [1.735, 0.1, 0], [1.75, 0.126, 0.013], [1.764, 0.083, 0.002], [1.8, 0.074, 0], [1.813, 0.098, 0.012], [1.827, 0.06, 0.002], [1.858, 0.051, 0], [1.87, 0.073, 0.011], [1.884, 0.034, 0.002], [1.91, 0.017, 0], [1.955, 0.002, 0]], N = 6;
    g.loft(T.map(([y, w, up]) => Array.from({ length: N * 4 }, (_, i) => { const s = Math.floor(i / N), u = ((i % N) / N) * 2 - 1, c = Math.abs(u) ** 4, k = w * (1 + 0.07 * c * (up > 0.005 ? 1 : 0)), p: V = [k * u, y + up * c, k], a = (s * 90) * D; return [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a) - 0.024] as V; })), { v: [0, 1], ao: [175, 255] }); return { h: 0.004, drop: 5 };
  },
  // Tóc ép dưới mũ hoặc nón: chỉ còn mai, gáy và vài sợi mái
  under: (g) => { nape(g, { from: 78, ph: [-24, -11, 2], per: [8, 10, 10], len: 0.05, w: 0.032 }); for (const s of [1, -1]) g.trail([[s * 72, 20, 0.004], [s * 76, 4, 0.005], [s * 77, -10, 0.004]], { w: 0.024, t: 0.008, n: 5, v: [0, 0.4] }); fringe(g, [[-24, 30, -28, 5, 0.026, 0.01], [-8, 31, -10, 1, 0.028, 0.011], [9, 31, 11, 6, 0.026, 0.011], [25, 30, 31, 2, 0.026, 0.01]]); return { h: 0.002, drop: 4 }; },
};
