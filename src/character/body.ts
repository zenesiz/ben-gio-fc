import * as THREE from 'three';
import { MeshBuilder, mix, scale, type RGB, type Ring, type V3 } from './loft.ts';
import { B, type Rig } from './rig.ts';
import { buildHair } from './hair.ts';
import type { Look } from './look.ts';

/** Mã mảnh gửi cho shader: thân thường, mặt (dán biểu cảm), áo (dán họa tiết), và mảnh không viền mực. */
export const PART = { plain: 0, face: 1, shirt: 2, bare: 3 } as const;

/** Mặt trải phẳng theo góc: 100 độ mỗi bên, cao từ cằm tới trán. */
export const HEAD_K = 1.1;
export const FACE = { half: (100 * Math.PI) / 180, bottom: 0, top: 0.262 * HEAD_K };

const TAU = Math.PI * 2;
const front = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

export function buildBody(look: Look, rig: Rig, detail = 1): THREE.BufferGeometry {
  const m = new MeshBuilder(detail);
  const J = (b: number): V3 => [rig.rest[b * 3]!, rig.rest[b * 3 + 1]!, rig.rest[b * 3 + 2]!];
  torso(m, look, rig, J);
  head(m, look, J);
  for (const s of [1, -1] as const) { arm(m, look, J, s); leg(m, look, rig, J, s); }
  const h = J(B.head);
  buildHair(m, look.hair, h, look.hairColor, look.hairTip);
  extras(m, look, h);
  return m.build();
}

function torso(m: MeshBuilder, look: Look, rig: Rig, J: (b: number) => V3): void {
  const { width: w, belly, shoulders: sh } = look.build, k = look.kit;
  const y0 = rig.hipY, y1 = J(B.clavL)[1], L = y1 - y0;
  // t dọc thân, nửa bề ngang, bề trước, bề sau, xương trên, xương dưới, tỉ lệ
  const T: [number, number, number, number, number, number, number, number][] = [
    [-0.17, 0.176, 0.14, 0.142, B.hips, B.spine, 0, 0.5],
    [-0.06, 0.171, 0.134, 0.136, B.hips, B.spine, 0.1, 0.34],
    [0.08, 0.156, 0.122, 0.12, B.hips, B.spine, 0.5, 0.18],
    [0.24, 0.142, 0.114, 0.105, B.spine, B.chest, 0.1, 0.08],
    [0.4, 0.145, 0.117, 0.105, B.spine, B.chest, 0.45, 0],
    [0.58, 0.156, 0.125, 0.111, B.spine, B.chest, 0.85, 0],
    [0.76, 0.164, 0.124, 0.117, B.chest, B.chest, 0, 0],
    [0.9, 0.158, 0.108, 0.113, B.chest, B.chest, 0, 0],
    [1.0, 0.134, 0.088, 0.102, B.chest, B.chest, 0, 0],
    [1.075, 0.098, 0.068, 0.086, B.chest, B.neck, 0.15, 0],
    [1.135, 0.064, 0.057, 0.071, B.chest, B.neck, 0.35, 0],
  ];
  const vOf = (t: number) => (t + 0.17) / 1.315;
  const rings: Ring[] = T.map(([t, rx, rf, rb, a, b, x, sway]) => {
    const fat = belly * Math.exp(-(((t - 0.22) / 0.3) ** 2));
    const wide = t > 0.5 && t < 1.05 ? 0.5 * (w + sh) : w;
    return { p: [0, y0 + t * L, -0.004] as V3, rx: rx * wide * (1 + fat * 0.22), rf: rf * (0.4 + 0.6 * w) * (1 + fat * 0.75), rb: rb * (0.4 + 0.6 * w), n: 2.25, col: k.shirt, w: [a, b, x] as const, sway, v: vOf(t) };
  });
  m.loft(rings, { seg: 24, part: PART.shirt, uv: [0, 1, 1, 0], seam: Math.PI / 2, capEnd: true });
  // Bụng trong gấu áo, tối để không nhìn xuyên
  m.loft([
    { p: [0, y0 - 0.02, 0], rx: 0.14 * w, rf: 0.112, rb: 0.112, col: scale(k.shorts, 0.75), w: [B.hips, B.hips, 0] },
    { p: [0, y0 + 0.05, 0], rx: 0.135 * w, rf: 0.106, rb: 0.106, col: scale(k.shirt, 0.55), w: [B.hips, B.spine, 0.3] },
  ], { seg: 14, capStart: true, capEnd: true });
  // Cổ áo
  const cy = y0 + 1.125 * L;
  m.loft([
    { p: [0, cy - 0.012, -0.002], rx: 0.071, rf: 0.064, rb: 0.077, col: k.collar, w: [B.chest, B.neck, 0.3] },
    { p: [0, cy + 0.006, -0.004], rx: 0.064, rf: 0.058, rb: 0.072, col: k.collar, w: [B.chest, B.neck, 0.35] },
    { p: [0, cy + 0.016, -0.006], rx: 0.056, rf: 0.05, rb: 0.064, col: k.collar, w: [B.chest, B.neck, 0.4] },
    { p: [0, cy + 0.004, -0.008], rx: 0.047, rf: 0.041, rb: 0.054, col: scale(k.collar, 0.7), w: [B.chest, B.neck, 0.4] },
  ], { seg: 18 });
  // Cổ
  const n = J(B.neck), hd = J(B.head), shade = mix(look.skin, scale(look.skin, 0.78), 0.8);
  m.loft([
    { p: [0, n[1] - 0.05, -0.014], rx: 0.052, rf: 0.046, rb: 0.052, col: look.skin, w: [B.neck, B.neck, 0] },
    { p: [0, n[1] + 0.01, -0.014], rx: 0.046, rf: 0.043, rb: 0.047, col: look.skin, w: [B.neck, B.head, 0.2] },
    { p: [0, hd[1] + 0.025, -0.016], rx: 0.045, rf: 0.044, rb: 0.05, col: shade, w: [B.neck, B.head, 0.7] },
    { p: [0, hd[1] + 0.09, -0.02], rx: 0.045, rf: 0.044, rb: 0.05, col: shade, w: [B.neck, B.head, 0.8] },
  ], { seg: 14 });
}

function head(m: MeshBuilder, look: Look, J: (b: number) => V3): void {
  const h = J(B.head), y0 = h[1] - 0.012;
  // u: cao từ cằm, rx: nửa rộng, zf/zb: mép trước và sau so với trục đầu
  const K = HEAD_K;
  const T = ([
    [0.0, 0.026, 0.084, 0.04, 2.2], [0.011, 0.044, 0.0975, 0.018, 2.2], [0.032, 0.068, 0.1055, -0.022, 2.3], [0.06, 0.0915, 0.1085, -0.062, 2.35],
    [0.088, 0.109, 0.1095, -0.094, 2.4], [0.116, 0.121, 0.109, -0.116, 2.4], [0.146, 0.129, 0.1095, -0.13, 2.35], [0.174, 0.132, 0.112, -0.138, 2.3],
    [0.204, 0.132, 0.1145, -0.142, 2.2], [0.234, 0.127, 0.112, -0.14, 2.1], [0.264, 0.113, 0.1, -0.13, 2], [0.292, 0.088, 0.076, -0.108, 2], [0.312, 0.054, 0.044, -0.074, 2], [0.322, 0.012, 0.008, -0.03, 2],
  ] as [number, number, number, number, number][]).map(([y, rx, zf, zb, n]) => [y * K, rx * K, zf * K, zb * K, n] as const);
  const seg = m.sides(30), skin = look.skin;
  const rings: Ring[] = T.map(([y, rx, zf, zb, n]) => {
    const cz = Math.max(0, (zf + zb) / 2);
    return { p: [0, y0 + y, h[2] + cz] as V3, rx, rf: zf - cz, rb: cz - zb, n, col: skin, w: [B.neck, B.head, 1] as const };
  });
  // Pháp tuyến mặt kéo về dạng trứng nhẵn để bóng đổ trên mặt không bị vụn.
  const c: V3 = [0, y0 + 0.18, h[2] - 0.02];
  const start = m.count;
  m.loft(rings, { seg, part: PART.face, capStart: true, capEnd: true }, (p, n) => {
    const x = (p[0] - c[0]) / 0.145, y = (p[1] - c[1]) / 0.21, z = (p[2] - c[2]) / 0.143, l = Math.hypot(x, y, z) || 1;
    const k = p[2] > h[2] ? 1.6 : 0.4;
    n.set(n.x + (x / l) * k, n.y + (y / l) * k * 0.8, n.z + (z / l) * k);
  });
  // Tọa độ dán mặt: theo góc quanh đầu và chiều cao
  rings.forEach((_r, i) => {
    for (let j = 0; j <= seg; j++) {
      const a = front(Math.PI + (j / seg) * TAU), v = start + i * (seg + 1) + j;
      const signed = j === 0 ? -Math.PI : j === seg ? Math.PI : a;
      m.uv[v * 2] = 0.5 + signed / (2 * FACE.half);
      m.uv[v * 2 + 1] = 1 - (T[i]![0] - FACE.bottom) / (FACE.top - FACE.bottom);
    }
  });
  // Mũi: chóp nhỏ, quan trọng nhất khi nhìn nghiêng
  const ny = y0 + 0.103, nz = h[2] + 0.1165, W = [B.head, B.head, 0] as const, nose = mix(skin, [0.86, 0.36, 0.3], 0.12 + 0.1 * (look.sunburn ?? 0));
  m.begin();
  const v = (x: number, y: number, z: number, col: RGB = skin) => m.vertex([x, ny + y, nz + z], col, W, 0, 0, 0, PART.bare);
  const top = v(0, 0.05, -0.004), l = v(0.0145, -0.002, -0.004), r = v(-0.0145, -0.002, -0.004), tip = v(0, 0.004, 0.0215, nose), und = v(0, -0.009, -0.002);
  m.tri(top, tip, l); m.tri(top, r, tip); m.tri(tip, und, l); m.tri(tip, r, und);
  m.end((_p, n) => { n.z += 0.7; n.y += 0.15; });
  // Tai
  for (const s of [1, -1]) {
    const ex = s * 0.141, ey = y0 + 0.14, ez = h[2] - 0.018, inner = mix(skin, scale(skin, 0.72), 0.7);
    m.loft([
      { p: [ex, ey - 0.03, ez + 0.004], rx: 0.004, rf: 0.007, rb: 0.007, col: skin, w: W },
      { p: [ex + s * 0.008, ey - 0.012, ez], rx: 0.009, rf: 0.014, rb: 0.015, col: skin, w: W },
      { p: [ex + s * 0.013, ey + 0.012, ez - 0.004], rx: 0.0095, rf: 0.017, rb: 0.02, col: (a) => (Math.cos(a) > 0.3 && Math.sin(a) * s > -0.2 ? inner : skin), w: W },
      { p: [ex + s * 0.012, ey + 0.03, ez - 0.006], rx: 0.007, rf: 0.012, rb: 0.016, col: skin, w: W },
      { p: [ex + s * 0.006, ey + 0.038, ez - 0.007], rx: 0.003, rf: 0.005, rb: 0.007, col: skin, w: W },
    ], { seg: 10, capStart: true, capEnd: true });
  }
}

function arm(m: MeshBuilder, look: Look, J: (b: number) => V3, s: 1 | -1): void {
  const [clav, up, fore, hand] = s > 0 ? [B.clavL, B.armL, B.foreL, B.handL] : [B.clavR, B.armR, B.foreR, B.handR];
  const sh = J(up), el = J(fore), wr = J(hand), k = look.kit, w = 0.35 + 0.65 * look.build.width;
  const x = sh[0], z = sh[2], y = sh[1], ua = y - el[1], fa = el[1] - wr[1];
  const cut = look.rolled ? 0.62 : 1, len = ua * 0.68 * cut;
  // Tay áo: chỏm vai tròn quanh khớp nên giơ tay cao vẫn kín vai
  const c = k.sleeve, t = k.trim;
  const band = (d: number, r: number, col: RGB, sway: number): Ring => ({ p: [x + s * 0.002, y - d, z], rx: r * w, rf: r * 1.04 * w, col, w: [clav, up, 1], sway });
  const arm0: Ring[] = [
    { p: [x - s * 0.026, y + 0.05, z], rx: 0.016, rf: 0.02, col: c, w: [clav, up, 0.4] },
    { p: [x - s * 0.017, y + 0.041, z], rx: 0.037, rf: 0.042, col: c, w: [clav, up, 0.5] },
    { p: [x - s * 0.007, y + 0.02, z], rx: 0.052 * w, rf: 0.059 * w, col: c, w: [clav, up, 0.75] },
    { p: [x, y - 0.01, z], rx: 0.058 * w, rf: 0.065 * w, col: c, w: [clav, up, 0.95] },
    band(len * 0.45, 0.061, c, 0.02), band(len * 0.82, 0.0675, c, 0.1), band(len * 0.82, 0.068, t, 0.1), band(len, 0.072, t, 0.18),
    band(len - 0.004, 0.056, scale(t, 0.6), 0.16),
  ];
  if (look.captain && s > 0) {
    const y0 = 7, a = hex1('#ffd23f');
    arm0.splice(y0 - 2, 0, band(len * 0.38, 0.061, a, 0.02), band(len * 0.38, 0.0645, a, 0.02), band(len * 0.68, 0.0685, a, 0.05), band(len * 0.68, 0.065, c, 0.05));
  }
  m.loft(arm0, { seg: 14, capStart: true, capEnd: true });
  // Cánh tay
  const skin = look.skin, g = look.gloves;
  const S = (d: number, r: number, zz: number, a: number, b: number, mixw: number, col: RGB = skin): Ring => ({ p: [x, y - d, z + zz], rx: r * w, rf: r * 1.06 * w, col, w: [a, b, mixw] });
  const rings: Ring[] = [
    S(ua * 0.3, 0.046, 0, up, fore, 0), S(ua * 0.62, 0.045, 0.001, up, fore, 0.02), S(ua * 0.86, 0.0405, 0, up, fore, 0.22),
    S(ua, 0.0395, -0.002, up, fore, 0.5), S(ua + fa * 0.14, 0.041, 0.001, up, fore, 0.8), S(ua + fa * 0.32, 0.0425, 0.003, up, fore, 1),
    S(ua + fa * 0.62, 0.036, 0.002, fore, hand, 0), S(ua + fa * 0.86, 0.0295, 0, fore, hand, 0.1), S(ua + fa * 1.0, 0.0275, 0, fore, hand, 0.5),
  ];
  if (look.bracelet && s > 0) {
    const bc = look.bracelet;
    rings.splice(8, 0, S(ua + fa * 0.88, 0.0295, 0, fore, hand, 0.1, bc), S(ua + fa * 0.885, 0.0335, 0, fore, hand, 0.1, bc), S(ua + fa * 0.95, 0.033, 0, fore, hand, 0.2, bc), S(ua + fa * 0.955, 0.0285, 0, fore, hand, 0.2, bc));
  }
  m.loft(rings, { seg: 11 });
  // Bàn tay hơi nắm: lòng tay hướng vào thân, ngón cong về phía trước
  const hc = g ?? skin, gs = g ? 1.28 : 1.06;
  const H = (d: number, fwd: number, rx: number, rz: number, inn: number, col: RGB = hc): Ring => ({ p: [x - s * inn, wr[1] - d, z + fwd], rx: rx * gs, rf: rz * gs, n: 2.6, col, w: [fore, hand, d < 0.004 ? 0.5 : 1] });
  if (g) m.loft([H(-0.03, 0, 0.027, 0.03, 0, look.kit.trim), H(-0.002, 0, 0.029, 0.032, 0, look.kit.trim), H(0.002, 0, 0.026, 0.03, 0)], { seg: 10 });
  m.loft([
    H(-0.004, 0, 0.021, 0.025, 0), H(0.022, 0.003, 0.0225, 0.035, 0.001), H(0.05, 0.005, 0.0225, 0.0395, 0.003), H(0.074, 0.006, 0.0225, 0.0375, 0.008),
    H(0.094, 0.005, 0.0225, 0.0345, 0.017), H(0.106, 0.003, 0.02, 0.031, 0.029), H(0.105, 0.002, 0.012, 0.024, 0.041),
  ], { seg: 10, capStart: true, capEnd: true });
  const th = (d: number, f: number, r: number, inn: number): Ring => ({ p: [x - s * inn, wr[1] - d, z + f], rx: r * gs, rf: r * gs, col: hc, w: [hand, hand, 0] });
  m.loft([th(0.018, 0.022, 0.0125, 0.004), th(0.04, 0.043, 0.0125, 0.012), th(0.062, 0.05, 0.0115, 0.021), th(0.079, 0.047, 0.0065, 0.027)], { seg: 8, capStart: true, capEnd: true });
}

const hex1 = (h: string): RGB => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

function leg(m: MeshBuilder, look: Look, rig: Rig, J: (b: number) => V3, s: 1 | -1): void {
  const [th, sn, ft, toe] = s > 0 ? [B.thighL, B.shinL, B.footL, B.toeL] : [B.thighR, B.shinR, B.footR, B.toeR];
  const hip = J(th), kn = J(sn), an = J(ft), x = hip[0], k = look.kit, w = 0.4 + 0.6 * look.build.width;
  const T = hip[1] - kn[1], S = kn[1] - an[1];
  // Quần: ống rộng, sọc bên hông
  const side = (a: number, half: number): RGB => (Math.abs(front(a - s * (Math.PI / 2) - 0.001)) <= half ? k.stripe : k.shorts);
  const q = (d: number, rx: number, rf: number, rb: number, mixw: number, sway: number, col: Ring['col'] = side, dx = 0): Ring => ({ p: [x + s * dx, hip[1] - d, 0], rx: rx * w, rf: rf * w, rb: rb * w, col, w: [B.hips, th, mixw], sway });
  m.loft([
    q(-0.05, 0.05, 0.086, 0.09, 0.08, 0, side, -0.02), q(0.01, 0.066, 0.1, 0.108, 0.25, 0, side, -0.012), q(0.062, 0.08, 0.108, 0.117, 0.55, 0, side, -0.004), q(0.11, 0.0875, 0.108, 0.113, 0.85, 0.05),
    q(T * 0.5, 0.0935, 0.107, 0.108, 1, 0.16), q(T * 0.74, 0.099, 0.111, 0.111, 1, 0.34), q(T * 0.735, 0.08, 0.09, 0.09, 1, 0.3, scale(k.shorts, 0.55)),
  ], { seg: 18, seam: Math.PI, bands: true, capStart: true, capEnd: true });
  // Đùi, gối, ống chân
  const skin = look.skin, kneeC = mix(skin, [0.85, 0.4, 0.32], 0.14);
  const L = (y: number, rx: number, rf: number, rb: number, dz: number, a: number, b: number, mw: number, col: Ring['col'] = skin): Ring => ({ p: [x, y, dz], rx: rx * w, rf: rf * w, rb: rb * w, col, w: [a, b, mw] });
  const ky = kn[1], sockTop = ky - S * 0.24, [sock, band] = look.socks ? [s > 0 ? look.socks[0] : look.socks[1], k.sockBand] : [k.sock, k.sockBand];
  m.loft([
    L(hip[1] - T * 0.42, 0.071, 0.074, 0.074, 0.002, th, sn, 0), L(hip[1] - T * 0.68, 0.065, 0.069, 0.067, 0.004, th, sn, 0), L(ky + T * 0.12, 0.0555, 0.0585, 0.057, 0.004, th, sn, 0.12),
    L(ky + 0.012, 0.052, 0.057, 0.051, 0.005, th, sn, 0.4, (a) => (Math.cos(a) > 0.45 ? kneeC : skin)), L(ky - 0.02, 0.0505, 0.0555, 0.052, 0.004, th, sn, 0.68, (a) => (Math.cos(a) > 0.45 ? kneeC : skin)),
    L(ky - S * 0.15, 0.051, 0.051, 0.057, 0.001, th, sn, 0.95), L(sockTop - 0.02, 0.0525, 0.05, 0.062, 0, th, sn, 1),
  ], { seg: 13 });
  // Tất
  m.loft([
    L(sockTop - 0.004, 0.049, 0.047, 0.057, 0, sn, ft, 0, scale(band, 0.7)), L(sockTop, 0.0565, 0.054, 0.0655, 0, sn, ft, 0, band), L(sockTop - 0.036, 0.0575, 0.055, 0.068, -0.001, sn, ft, 0, band),
    L(sockTop - 0.036, 0.055, 0.0525, 0.0655, -0.001, sn, ft, 0, sock), L(an[1] + S * 0.46, 0.0525, 0.0505, 0.061, -0.002, sn, ft, 0, sock), L(an[1] + S * 0.24, 0.0425, 0.044, 0.046, -0.002, sn, ft, 0, sock),
    L(an[1] + 0.035, 0.0365, 0.0395, 0.0415, -0.003, sn, ft, 0.25, sock), L(an[1] - 0.012, 0.0375, 0.043, 0.044, -0.004, sn, ft, 0.8, sock),
  ], { seg: 13 });
  // Giày: kéo da từ gót tới mũi
  const ax: readonly [V3, V3, V3] = [[-1, 0, 0], [0, 0, 1], [0, 1, 0]];
  const bc = look.boots, so = look.bootSole;
  const F = (z: number, rx: number, upv: number, dn: number, mw: number, col: RGB, cy = 0.036, n = 2.5): Ring => ({ p: [x, cy, z], rx, rf: upv, rb: dn, axes: ax, n, col, w: [ft, toe, mw] });
  const b = 1.06;
  m.loft([
    F(-0.083 * b, 0.018, 0.024, 0.012, 0, bc), F(-0.076 * b, 0.031, 0.05, 0.02, 0, bc), F(-0.052 * b, 0.0395, 0.076, 0.022, 0, bc), F(-0.012 * b, 0.0425, 0.083, 0.022, 0, bc), F(0.03 * b, 0.0425, 0.066, 0.022, 0, bc),
    F(0.072 * b, 0.0455, 0.048, 0.022, 0.15, bc), F(0.112 * b, 0.048, 0.037, 0.022, 0.55, bc), F(0.15 * b, 0.046, 0.028, 0.021, 1, bc), F(0.182 * b, 0.036, 0.019, 0.018, 1, bc), F(0.2 * b, 0.016, 0.009, 0.01, 1, bc),
  ], { seg: 12, capStart: true, capEnd: true });
  m.loft([
    F(-0.086 * b, 0.02, 0.006, 0.006, 0, so, 0.012, 3), F(-0.066 * b, 0.0385, 0.0085, 0.0105, 0, so, 0.0125, 3), F(-0.01, 0.0425, 0.0085, 0.0105, 0, so, 0.0125, 3), F(0.06, 0.0475, 0.0085, 0.0105, 0.1, so, 0.0125, 3),
    F(0.115, 0.0515, 0.0085, 0.0105, 0.55, so, 0.0125, 3), F(0.165, 0.0475, 0.0085, 0.0095, 1, so, 0.014, 3), F(0.2, 0.034, 0.008, 0.007, 1, so, 0.016, 3), F(0.219, 0.012, 0.004, 0.004, 1, so, 0.018, 3),
  ], { seg: 12, capStart: true, capEnd: true });
}

function extras(m: MeshBuilder, look: Look, h: V3): void {
  const W = [B.head, B.head, 0] as const, y0 = h[1] - 0.012;
  if (look.headband) {
    const R = (y: number, g: number, tilt: number): Ring => ({ p: [0, y0 + y, h[2] - 0.014], rx: 0.1465 + g, rf: 0.1415 + g, rb: 0.146 + g, n: 2.2, col: look.headband!, w: W, axes: [[1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, -Math.sin(tilt), Math.cos(tilt)]] });
    m.loft([R(0.22, 0.001, -0.12), R(0.222, 0.008, -0.12), R(0.25, 0.007, -0.12), R(0.252, 0, -0.12)], { seg: 26 });
  }
  if (look.glasses) {
    const c: RGB = [0.13, 0.16, 0.24];
    for (const s of [1, -1]) {
      const g = new THREE.TorusGeometry(0.035, 0.0036, 5, 18), p = g.attributes.position!, ix = g.index!;
      m.begin();
      const base = m.count;
      for (let i = 0; i < p.count; i++) {
        const lx = p.getX(i) * 1.08, ang = s * 0.42;
        m.vertex([s * 0.058 + lx * Math.cos(ang) + p.getZ(i) * Math.sin(ang), y0 + 0.14 + p.getY(i) * 0.86, h[2] + 0.123 - lx * Math.sin(ang) + p.getZ(i) * Math.cos(ang)], c, W);
      }
      for (let i = 0; i < ix.count; i += 3) m.tri(base + ix.getX(i), base + ix.getX(i + 1), base + ix.getX(i + 2));
      m.end();
      const ax: readonly [V3, V3, V3] = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];
      m.loft([
        { p: [s * 0.093, y0 + 0.143, h[2] + 0.106], rx: 0.003, rf: 0.004, axes: ax, col: c, w: W }, { p: [s * 0.144, y0 + 0.147, h[2] + 0.044], rx: 0.003, rf: 0.004, axes: ax, col: c, w: W }, { p: [s * 0.152, y0 + 0.147, h[2] - 0.02], rx: 0.003, rf: 0.004, axes: ax, col: c, w: W },
      ], { seg: 6, capStart: true, capEnd: true });
    }
    m.loft([
      { p: [-0.024, y0 + 0.143, h[2] + 0.134], rx: 0.003, rf: 0.003, axes: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], col: c, w: W }, { p: [0.024, y0 + 0.143, h[2] + 0.134], rx: 0.003, rf: 0.003, axes: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], col: c, w: W },
    ], { seg: 6 });
  }
}
