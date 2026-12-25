import * as THREE from 'three';
import { hex, type RGB } from '../character/loft.ts';
import { BOARD, SEA } from '../sim/constants.ts';
import { makeRng, TAU } from '../sim/math.ts';
import { Props } from './props.ts';
import { light, LIGHT, propMaterial, casterMaterial } from './toon.ts';
import { canvasTexture, decalMaterial } from './textures.ts';

export const STATIC_LAYER = 2;

export const C = {
  wall: '#f3d690', cream: '#fff0d6', shutter: '#2f8f80', tile: '#cf5a3f', stone: '#d8c4a8', stoneD: '#b9a48c', wood: '#8a5a3c', dark: '#4a3b45',
  leaf: '#5f9a48', leafD: '#417c46', bloom: '#ef4d32', bloomL: '#ff7a48', steel: '#e8e2d6', teal: '#1f9a98', coral: '#f2603c', navy: '#1f3a63', gold: '#ffc53a',
};

/** Bảng quảng cáo: chữ, màu nền, màu chữ. */
export type Ad = readonly [string, string, string];
/** Toàn cửa hàng tưởng tượng của thị trấn Bến Gió. */
const ADS: readonly Ad[] = [
  ['XƯỞNG ĐÒ ÚT LÀNH', '#1f9a98', '#fff6e6'], ['CHÈ BÀ BẢY', '#fff0d6', '#e2452f'], ['LƯỚI CÁ NĂM SAO', '#1f3a63', '#ffd23f'],
  ['BÁNH MÌ CHÚ TƯ', '#ffc53a', '#5a2226'], ['TRƯỜNG BẾN GIÓ', '#f2603c', '#fff6e6'], ['NƯỚC MÍA Ô DÙ', '#6fb35a', '#fff6e6'],
  ['SỬA XE CÔ HẠNH', '#fff0d6', '#1f3a63'], ['GIỮ BIỂN SẠCH', '#2b7fb0', '#fff6e6'],
];

function adTexture(ADS: readonly Ad[], led: boolean): THREE.CanvasTexture {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const rh = h / ADS.length;
    ADS.forEach(([t, bg, fg], i) => {
      const y = i * rh;
      g.fillStyle = bg; g.fillRect(0, y, w, rh);
      g.save(); g.beginPath(); g.rect(0, y, w, rh); g.clip();
      g.fillStyle = fg; g.globalAlpha = led ? 0.1 : 0.16;
      for (let k = -2; k < 14; k++) { g.beginPath(); g.moveTo(k * 90, y + rh); g.lineTo(k * 90 + 40, y + rh); g.lineTo(k * 90 + 100, y); g.lineTo(k * 90 + 60, y); g.fill(); }
      g.globalAlpha = 1;
      g.font = '400 84px "Dela Gothic One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const m = g.measureText(t).width; g.translate(w / 2, y + rh / 2 + 4); g.scale(Math.min(1, (w - 90) / m), 1); g.fillText(t, 0, 0);
      g.restore();
    });
    // Bảng đèn: lưới chấm mảnh phủ lên cho giống màn hình
    if (led) { g.fillStyle = 'rgb(10 8 30 / .34)'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2); }
  }, { aniso: 8 });
}

/** Vòng bảng quảng cáo quanh sân, tám ô chữ xoay vòng. `led` là bảng đèn tự sáng, lâu lâu lật sang mẩu khác. */
export function boards(ADS: readonly Ad[], led = false): THREE.Mesh {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const h = BOARD.h, panel = 9.6;
  const quad = (ax: number, az: number, bx: number, bz: number, ad: number) => {
    const n = pos.length / 3, l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, r = 1 - (ad % ADS.length) / ADS.length, k = 1 / ADS.length;
    // Tấm hơi ngả ra sau để đón nắng và dễ đọc
    pos.push(ax, 0.03, az, bx, 0.03, bz, bx - nx * 0.12, h, bz - nz * 0.12, ax - nx * 0.12, h, az - nz * 0.12);
    for (let i = 0; i < 4; i++) { nor.push(nx, 0.12, nz); col.push(1, 1, 1, 0); }
    uv.push(0, r - k + 0.004, 1, r - k + 0.004, 1, r - 0.004, 0, r - 0.004); idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const run = (ax: number, az: number, bx: number, bz: number, off: number) => {
    const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / panel);
    for (let i = 0; i < n; i++) quad(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, ax + ((bx - ax) * (i + 0.995)) / n, az + ((bz - az) * (i + 0.995)) / n, off + i);
  };
  const X = BOARD.x + 0.06, Z = BOARD.z + 0.06;
  run(-X, -Z, X, -Z, 0); run(X, -Z, X, Z, 4); run(X, Z, -X, Z, 2); run(-X, Z, -X, -Z, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  const map = adTexture(ADS, led); if (led) map.wrapT = THREE.RepeatWrapping; const m = new THREE.Mesh(g, propMaterial({ map, side: THREE.DoubleSide, edge: -0.2, ...(led ? { glow: 1, rows: ADS.length } : {}) })); m.matrixAutoUpdate = false;
  return m;
}

/** Cây phượng: thân nghiêng, tán xòe từng tầng, hoa đỏ phủ trên lá. */
export function flameTree(p: Props, x: number, z: number, s: number, seed: number): void {
  const r = makeRng(seed);
  p.at(x, 0, z, r() * TAU, () => {
    p.cyl(0, 0, 0, 0.42, 0.28, 2.3, C.wood, 8, { rz: 0.1 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + r(); p.cyl(-0.2, 2.1, 0, 0.2, 0.09, 2.6, C.wood, 6, { rz: -Math.cos(a) * 0.85, rx: Math.sin(a) * 0.85 }); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.5, d = 1.5 + r() * 1.3; p.blob(Math.cos(a) * d - 0.2, 4.1 + r() * 0.5, Math.sin(a) * d, 1.15 + r() * 0.4, r() < 0.5 ? C.leaf : C.leafD, 0.1, 0.55); }
    for (let i = 0; i < 15; i++) { const a = (i / 15) * TAU * 2.4 + r(), d = 0.3 + r() * 2.6; p.blob(Math.cos(a) * d - 0.2, 4.75 + (2.9 - d) * 0.34 + r() * 0.3, Math.sin(a) * d, 0.75 + r() * 0.5, r() < 0.68 ? C.bloom : C.bloomL, 0.13, 0.62); }
  }, s);
}

export function lamp(p: Props, x: number, z: number): void {
  p.cyl(x, 0, z, 0.09, 0.06, 5.2, C.navy, 6); p.cyl(x, 0, z, 0.2, 0.14, 0.5, C.navy, 8);
  p.box(x, 5.1, z + 0.35, 0.1, 0.1, 0.9, C.navy, { ink: false }); p.blob(x, 5.0, z + 0.85, 0.22, '#fff3c4', 0, 1);
}

function farSide(p: Props): void {
  const r = makeRng(4);
  // Bậc ngồi ven kè
  for (const [x0, x1] of [[-52, -31], [-28, -9], [-6, 13], [16, 35], [38, 54]] as const) {
    for (let i = 0; i < 3; i++) p.box((x0 + x1) / 2, 0, -42.1 - i * 1.05, x1 - x0, 0.42 * (i + 1), 1.05, i % 2 ? C.stone : '#e2d0b4', { top: '#efe0c6' });
  }
  p.box(0, 0, SEA.z + 0.25, 150, 0.62, 0.5, '#e6d3b6', { top: C.cream });
  p.box(0, -3.4, SEA.z - 0.15, 150, 3.4, 0.3, C.stoneD, { ink: false });
  for (let x = -70; x <= 70; x += 10) { p.cyl(x, 0.62, SEA.z + 0.25, 0.2, 0.24, 0.42, C.dark, 8); }
  for (const x of [-56, -29.5, -7.5, 14.5, 36.5, 57]) lamp(p, x, -44.9);
  for (const [x, s, k] of [[-60, 1.25, 3], [-43, 1.05, 9], [-17.5, 1.2, 14], [25, 1.15, 21], [46, 1.1, 27], [63, 1.3, 33]] as const) flameTree(p, x, -45.6, s, k);
  // Dây cờ đuôi nheo nối các cột đèn
  const xs = [-56, -29.5, -7.5, 14.5, 36.5, 57], cols = [C.coral, C.gold, C.teal, C.cream];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i]!, b = xs[i + 1]!, n = Math.round((b - a) / 0.95);
    for (let k = 1; k < n; k++) {
      const t = k / n, x = a + (b - a) * t, y = 4.7 - 1.5 * 4 * t * (1 - t);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.28, 0, 0, 0.28, 0, 0, 0, -0.62, 0.02], 3)); g.setIndex([0, 2, 1]);
      p.geometry(g, cols[(k + i) % 4]!, { mat: new THREE.Matrix4().makeTranslation(x, y, -44.6), sway: 0.09 });
    }
  }
  // Xe đạp học sinh dựng dọc bậc, vài thùng nước đá
  for (const x of [-29.4, -7.2, 14.8, 36.2]) for (let i = 0; i < 3; i++) bike(p, x + (r() - 0.5) * 0.6, -41 - i * 0.7, [C.teal, C.coral, C.navy, C.gold][Math.floor(r() * 4)]!);
  for (const [x, c] of [[-50, C.teal], [-3, C.coral], [31, '#5a8fd0']] as const) { p.box(x, 0, -40.6, 0.9, 0.5, 0.55, c, { top: C.cream }); }
}

export function bike(p: Props, x: number, z: number, c: string): void {
  for (const dx of [-0.52, 0.52]) p.geometry(new THREE.TorusGeometry(0.32, 0.03, 4, 14), C.dark, { mat: new THREE.Matrix4().makeTranslation(x + dx, 0.34, z) });
  const bar = (ax: number, ay: number, bx: number, by: number) => { const l = Math.hypot(bx - ax, by - ay), g = new THREE.BoxGeometry(l, 0.05, 0.05); p.geometry(g, c, { mat: new THREE.Matrix4().makeRotationZ(Math.atan2(by - ay, bx - ax)).setPosition(x + (ax + bx) / 2, (ay + by) / 2, z) }); };
  bar(-0.52, 0.34, -0.18, 0.78); bar(-0.18, 0.78, 0.36, 0.76); bar(0.36, 0.76, 0.52, 0.34); bar(-0.05, 0.34, 0.36, 0.76); bar(-0.05, 0.34, -0.18, 0.86); bar(-0.52, 0.34, -0.05, 0.34); bar(0.36, 0.76, 0.33, 0.98);
  p.box(x - 0.2, 0.86, z, 0.22, 0.06, 0.12, C.dark, { ink: false }); p.box(x + 0.33, 0.96, z, 0.06, 0.05, 0.46, C.dark, { ink: false });
}

/** Dãy lớp học hai tầng tường vàng mái ngói, hành lang cột trắng. */
function school(p: Props): void {
  const L = 46, D = 8, H = 3.5;
  p.box(0, 0, 0, D, 0.5, L + 2, C.stone, { top: C.cream });
  p.box(1.2, 0.5, 0, D - 2.4, H * 2, L, C.wall);
  for (let f = 0; f < 2; f++) {
    p.box(-0.4, 0.5 + H * (f + 1) - 0.25, 0, D + 0.4, 0.25, L + 0.6, C.cream);
    for (let i = 0; i < 12; i++) {
      const z = -L / 2 + (i + 0.5) * (L / 12);
      p.box(-3.6, 0.5 + H * f, z - L / 24, 0.34, H - 0.25, 0.34, C.cream);
      if (f) p.box(-3.6, 0.5 + H, z, 0.12, 0.9, L / 12 - 0.4, C.cream);
      if (i % 3 === 1) p.box(-1.84, 0.5 + H * f, z, 0.1, 2.3, 1.2, C.shutter);
      else { p.box(-1.84, 1.35 + H * f, z, 0.1, 1.45, 2.0, C.cream); for (const s of [-1, 1]) p.box(-1.9, 1.42 + H * f, z + s * 0.52, 0.1, 1.3, 0.9, C.shutter); }
    }
    p.box(-3.6, 0.5 + H * f, L / 2, 0.34, H - 0.25, 0.34, C.cream);
  }
  p.at(0.2, 0.5 + H * 2, 0, Math.PI / 2, () => p.roof(0, 0, 0, L + 1.6, 2.7, D + 2, C.tile));
  p.box(-3.3, 0.5 + H * 2, 0, 0.4, 2.6, 8.4, C.cream);
}

function rightEnd(p: Props): void {
  p.at(80, 0, 2, 0, () => school(p));
  flameTree(p, 69, -17, 1.35, 41); flameTree(p, 68.5, 21, 1.25, 47); flameTree(p, 71, 33, 1.1, 52); flameTree(p, 74, -33, 1.2, 55);
  // Đồi nhà chồng nhà sau trường
  const r = makeRng(17), pal = ['#f7dcae', '#f3b48c', '#a9cfc0', '#f6e9cf', '#e88f6d', '#8fbcc8'];
  p.geometry(new THREE.SphereGeometry(1, 20, 8, 0, TAU, 0, Math.PI / 2), '#7fa35c', { mat: new THREE.Matrix4().makeScale(62, 34, 90).setPosition(172, -4, -18), top: '#94b266' });
  for (let i = 0; i < 64; i++) {
    const z = -78 + r() * 120, k = r(), x = 113 + k * 42, dx = (x - 172) / 62, dz = (z + 18) / 90, y = -4 + 34 * Math.sqrt(Math.max(0, 1 - dx * dx - dz * dz)) - 1.2;
    if (y < -3) continue;
    const w = 4 + r() * 3.5, h = 3.6 + r() * 3.4, d = 4 + r() * 3;
    p.box(x, y, z, d, h, w, pal[Math.floor(r() * pal.length)]!, { ry: (r() - 0.5) * 0.3 });
    if (r() < 0.75) p.at(x, y + h, z, Math.PI / 2, () => p.roof(0, 0, 0, w + 0.7, 1.7, d + 0.8, r() < 0.7 ? C.tile : '#8d5c58'));
    for (let q = 0; q < 3; q++) p.box(x - d / 2 - 0.03, y + 1 + (q % 2) * 1.7, z + (q - 1) * w * 0.28, 0.08, 1, 0.9, q % 2 ? C.shutter : '#5a7a88', { ink: false });
  }
  // Mỏm đá và hải đăng
  p.at(112, SEA.y, -104, 0, () => {
    for (let i = 0; i < 16; i++) { const a = r() * TAU, d = r() * 11; p.blob(Math.cos(a) * d * 1.5, 0.4 + r() * 1.6, Math.sin(a) * d, 2.4 + r() * 2.6, r() < 0.5 ? '#8f8a86' : '#a79d92', 0, 0.7, 1); }
    p.cyl(0, 2, 0, 3.1, 2.8, 1.2, C.stone, 14, { ink: true });
    for (let i = 0; i < 6; i++) p.cyl(0, 3.2 + i * 2.9, 0, 2.35 - i * 0.17, 2.18 - i * 0.17, 2.9, i % 2 ? C.coral : C.cream, 14);
    p.cyl(0, 20.6, 0, 2.1, 2.1, 0.4, C.navy, 14); p.cyl(0, 21, 0, 1.05, 1.05, 1.9, '#ffe9a6', 10); p.cyl(0, 22.9, 0, 1.45, 0.1, 1.5, C.coral, 12);
  });
  for (let i = 0; i < 26; i++) { const t = i / 25; p.blob(60 + t * 46, SEA.y + 0.6 + r() * 0.6, -50 - t * 52 + (r() - 0.5) * 3, 1.5 + r() * 1.5, r() < 0.5 ? '#8f8a86' : '#b3a89a', 0, 0.7, 1); }
}

function leftEnd(p: Props): void {
  const r = makeRng(29), box = ['#d9573f', '#2a8f90', '#e9b23c', '#4f7fb8', '#e8dcc4', '#8c5a8f'];
  // Bãi công-ten-nơ
  for (let i = 0; i < 26; i++) {
    const x = -82 - (i % 5) * 7.2, z = -40 + Math.floor(i / 5) * 9.5;
    for (let h = 0; h < 1 + Math.floor(r() * 3.4); h++) p.box(x, h * 2.6, z, 2.5, 2.55, 6.2, box[Math.floor(r() * 6)]!);
  }
  p.at(-74, 0, 14, 0, () => { p.box(0, 0, 0, 9, 5, 26, '#e7c9a0'); p.at(0, 5, 0, Math.PI / 2, () => p.roof(0, 0, 0, 27, 2.6, 10.4, '#6f8f98')); for (let i = -1; i <= 1; i++) p.box(4.6, 0, i * 8, 0.2, 3.6, 4.6, '#56707c'); });
  flameTree(p, -67, -28, 1.25, 61); flameTree(p, -66, 33, 1.15, 67);
  // Cần cẩu cảng
  const crane = (x: number, z: number, c: string, s: number) => p.at(x, SEA.y, z, 0.25, () => {
    for (const a of [-7, 7]) for (const b of [-4, 4]) p.box(a, 0, b, 1.1, 30, 1.1, c);
    for (const b of [-4, 4]) { p.box(0, 14, b, 14, 1, 1, c); p.box(0, 29, b, 15, 1.2, 1.2, c); }
    p.box(13, 30, 0, 52, 1.6, 2.4, c); p.box(-2, 31, 0, 1.2, 14, 1.2, c); p.box(-9, 30.5, 0, 6, 4, 6, C.cream);
    const stay = (ax: number, ay: number, bx: number, by: number) => { const l = Math.hypot(bx - ax, by - ay); p.geometry(new THREE.BoxGeometry(l, 0.35, 0.35), c, { mat: new THREE.Matrix4().makeRotationZ(Math.atan2(by - ay, bx - ax)).setPosition((ax + bx) / 2, (ay + by) / 2, 0) }); };
    stay(-2, 45, 34, 31.4); stay(-2, 45, 18, 31.4); stay(-2, 45, -11, 31);
    p.box(20, 22, 0, 3, 1.4, 5, C.dark); p.box(20, 23, 0, 0.2, 7, 0.2, C.dark, { ink: false });
  }, s);
  crane(-118, -112, C.coral, 1); crane(-160, -128, C.teal, 1.06);
  p.box(-136, SEA.y - 0.5, -96, 110, 3.4, 26, C.stoneD, { top: C.stone });
  // Tàu hàng
  p.at(-82, SEA.y, -132, 0.05, () => {
    p.box(0, -0.5, 0, 74, 7.5, 13, C.navy); p.box(0, 7, 0, 74, 1, 13.2, C.coral); p.box(37, -0.5, 0, 8, 8.5, 8, C.navy, { ry: Math.PI / 4 });
    p.box(-29, 8, 0, 8, 12, 11, C.cream); p.box(-29, 20, 0, 6, 2, 12, C.navy);
    for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) for (let h = 0; h < 1 + Math.floor(r() * 3.6); h++) p.box(-20 + i * 6.6, 8 + h * 2.6, -4.2 + k * 4.2, 6.2, 2.55, 3.8, box[Math.floor(r() * 6)]!);
  });
}

function nearSide(p: Props): void {
  for (let i = 0; i < 6; i++) p.box(0, 0, 42.6 + i * 1.1, 96, 0.45 * (i + 1), 1.1, i % 2 ? C.stone : '#e2d0b4', { top: '#efe0c6' });
  p.box(0, 0, 50.2, 97, 4.4, 0.4, C.wall, { top: C.cream });
  for (const [x, s, k] of [[-52, 1.2, 71], [-37, 1.35, 73], [-8, 1.3, 79], [16, 1.2, 83], [41, 1.35, 87], [56, 1.2, 91]] as const) flameTree(p, x, 52.5, s, k);
}

/** Thuyền cá mắt vẽ mũi thuyền, nhấp nhô theo sóng. */
function boatGeometry(): Props {
  const p = new Props(), S = 7, hull: number[] = [], N = 9;
  const sec = (t: number) => { const u = t * 2 - 1, w = 1.25 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.75), sheer = 0.75 + 1.15 * Math.pow(Math.max(0, u), 2.2) + 0.35 * Math.pow(Math.max(0, -u), 2); return [u * S * 0.62 + (u > 0 ? sheer * 0.18 : 0), w, sheer] as const; };
  const tri = (...v: number[]) => hull.push(...v);
  for (let i = 0; i < N; i++) {
    const [x0, w0, h0] = sec(i / N), [x1, w1, h1] = sec((i + 1) / N);
    for (const s of [1, -1]) {
      const a = [x0, -0.6, w0 * 0.45 * s], b = [x1, -0.6, w1 * 0.45 * s], c = [x1, h1, w1 * s], d = [x0, h0, w0 * s];
      if (s > 0) tri(...a, ...b, ...c, ...a, ...c, ...d); else tri(...a, ...c, ...b, ...a, ...d, ...c);
    }
    tri(x0, h0 - 0.28, w0, x1, h1 - 0.28, w1, x1, h1 - 0.28, -w1, x0, h0 - 0.28, w0, x1, h1 - 0.28, -w1, x0, h0 - 0.28, -w0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
  p.geometry(g, '#2f7fae', { ink: false, top: C.wood });
  // Viền đỏ mạn thuyền, buồng lái, cột
  for (let i = 0; i < N; i++) { const [x0, w0, h0] = sec(i / N), [x1, w1, h1] = sec((i + 1) / N); for (const s of [1, -1]) { const l = Math.hypot(x1 - x0, h1 - h0, w1 - w0); p.geometry(new THREE.BoxGeometry(l, 0.17, 0.1), C.coral, { mat: new THREE.Matrix4().lookAt(new THREE.Vector3(), new THREE.Vector3(x1 - x0, h1 - h0, (w1 - w0) * s), new THREE.Vector3(0, 1, 0)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).setPosition((x0 + x1) / 2, (h0 + h1) / 2, ((w0 + w1) / 2) * s) }); } }
  p.box(-1.5, 0.45, 0, 1.9, 1.5, 1.5, C.cream); p.box(-1.5, 1.95, 0, 2.3, 0.16, 1.9, C.coral); p.box(-0.52, 1.1, 0, 0.06, 0.6, 1.1, '#3f6c80');
  p.cyl(0.5, 0.5, 0, 0.07, 0.05, 3.6, C.wood, 6); p.box(1.4, 2.5, 0, 2.2, 0.07, 0.07, C.wood, { rz: 0.5, ink: false });
  for (const s of [1, -1]) { p.cyl(3.35, 1.05, s * 0.74, 0.2, 0.2, 0.05, C.cream, 12, { rx: (s * Math.PI) / 2 }); p.cyl(3.4, 1.05, s * 0.78, 0.09, 0.09, 0.05, C.dark, 8, { rx: (s * Math.PI) / 2 }); }
  return p;
}

const HOME_SHIRTS: RGB[] = [hex('#fdf6ea'), hex('#fdf6ea'), hex('#eef2f4'), hex('#f2603c'), hex('#f2603c'), hex('#f2603c'), hex('#1f9a98'), hex('#ffc53a'), hex('#8fc0dc')];

/** Chỗ ngồi: x, y, z, hướng quay mặt. */
export type Seat = readonly [number, number, number, number];
export interface Fans { seats: readonly Seat[]; shirts: readonly RGB[]; /** Đội gì trên đầu, đi cổ vũ trường nào thì ăn mặc theo trường đó. */ hat?: 'nonla' | 'helmet' | 'cap' | 'scholar'; hatColor?: string; pants?: string; /** Khán giả tự sáng một chút khi ngồi trong bóng tối. */ dim?: number }
/** Bến Gió có năm khúc bậc phía biển và sáu bậc phía gần. */
export function homeSeats(): Seat[] {
  const spots: Seat[] = [], r = makeRng(77);
  for (const [x0, x1] of [[-52, -31], [-28, -9], [-6, 13], [16, 35], [38, 54]] as const) for (let row = 0; row < 3; row++) for (let x = x0 + 0.6; x < x1 - 0.4; x += 0.72) if (r() < 0.52) spots.push([x + (r() - 0.5) * 0.2, 0.42 * (row + 1), -42.05 - row * 1.05, 0]);
  for (let row = 0; row < 6; row++) for (let x = -46; x < 46; x += 0.8) if (r() < 0.4) spots.push([x, 0.45 * (row + 1), 42.7 + row * 1.1, Math.PI]);
  return spots;
}

/** Khán giả học sinh ngồi trên bậc, đứng dậy vung tay khi có bàn thắng. */
export function crowd(F: Fans): { mesh: THREE.InstancedMesh; cheer: { value: number } } {
  const p = new Props(), skin = '#e9b088', hair = '#2c2430', shirt: RGB = [1, 1, 1];
  // Kênh alpha đánh dấu phần nhuộm màu áo
  p.geometry(new THREE.CylinderGeometry(0.15, 0.2, 0.5, 7), shirt, { mat: new THREE.Matrix4().makeTranslation(0, 0.32, 0), sway: 1 });
  p.geometry(new THREE.SphereGeometry(0.155, 8, 6), skin, { mat: new THREE.Matrix4().makeTranslation(0, 0.72, 0.01), smooth: new THREE.Vector3(0, 0.72, 0.01) });
  p.geometry(new THREE.SphereGeometry(0.172, 8, 4, 0, TAU, 0, 1.75), hair, { mat: new THREE.Matrix4().makeRotationX(-0.45).setPosition(0, 0.735, -0.012), smooth: new THREE.Vector3(0, 0.72, 0) });
  for (const s of [-1, 1]) p.box(s * 0.1, 0.02, 0.24, 0.13, 0.15, 0.42, F.pants ?? C.navy, { ink: false });
  const hc = F.hatColor ?? C.cream;
  if (F.hat === 'nonla') p.geometry(new THREE.ConeGeometry(0.34, 0.2, 9, 1), hc, { mat: new THREE.Matrix4().makeTranslation(0, 0.93, 0) });
  if (F.hat === 'helmet') { p.geometry(new THREE.SphereGeometry(0.2, 8, 4, 0, TAU, 0, 1.6), hc, { mat: new THREE.Matrix4().makeTranslation(0, 0.76, 0), smooth: new THREE.Vector3(0, 0.72, 0) }); p.geometry(new THREE.BoxGeometry(0.1, 0.09, 0.07), '#fff6c0', { mat: new THREE.Matrix4().makeTranslation(0, 0.84, 0.19), sway: 0.5 }); }
  if (F.hat === 'cap') { p.cyl(0, 0.82, 0, 0.185, 0.2, 0.12, hc, 9); p.box(0, 0.8, 0.2, 0.26, 0.03, 0.16, '#26304a', { ink: false }); }
  if (F.hat === 'scholar') { p.cyl(0, 0.84, -0.02, 0.17, 0.15, 0.2, hc, 8); p.box(0, 0.98, -0.02, 0.44, 0.03, 0.12, hc, { ink: false }); }
  const bodyVerts = () => (p as unknown as { pos: number[] }).pos.length / 3;
  const from = bodyVerts();
  for (const s of [-1, 1]) p.geometry(new THREE.CylinderGeometry(0.05, 0.045, 0.4, 5), skin, { mat: new THREE.Matrix4().makeRotationZ(s * 0.3).setPosition(s * 0.24, 0.34, 0.06) });
  const { mesh } = p.build(new THREE.MeshBasicMaterial());
  const geo = mesh.geometry as THREE.BufferGeometry, n = geo.attributes.position!.count, arm = new Float32Array(n); for (let i = from; i < n; i++) arm[i] = 1;
  geo.setAttribute('aArm', new THREE.BufferAttribute(arm, 1));
  const spots = F.seats, r = makeRng(78), cheer = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...light, uCheer: cheer },
    vertexShader: /* glsl */ `
attribute vec4 aColor; attribute float aArm; attribute vec4 aTint; uniform float uTime, uCheer; varying vec3 vN, vC, vV; varying float vLamp;
void main() {
  vec3 p = position, n = normal; float k = clamp(uCheer * 1.4 - aTint.a * .4, 0., 1.);
  float t = uTime * (5.5 + aTint.a * 3.) + aTint.a * 40.;
  p.y = mix(p.y, mix(p.y, 1.02 - p.y + .06, aArm), k);
  p.x += aArm * k * sin(t) * .07 * sign(p.x);
  p.y += abs(sin(t)) * .20 * k + sin(uTime * 1.3 + aTint.a * 30.) * .008;
  p.x += sin(uTime * .9 + aTint.a * 50.) * .015 * p.y;
  vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
  vN = mat3(instanceMatrix) * n; vLamp = aColor.a > .4 && aColor.a < .6 ? 1. : 0.; vC = mix(aColor.rgb, aColor.rgb * aTint.rgb, step(.75, aColor.a)); vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `${LIGHT} varying vec3 vN, vC, vV; varying float vLamp; void main() { vec3 c = gloom(haze(toon(vC, normalize(vN), 1., .02), length(vV)), cameraPosition - vV); gl_FragColor = vec4(mix(c, vC * 1.1, vLamp), 1.); }`,
  });
  const im = new THREE.InstancedMesh(geo, mat, spots.length), M = new THREE.Matrix4(), tint = new Float32Array(spots.length * 4);
  spots.forEach(([x, y, z, ry], i) => {
    M.makeRotationY(ry + (r() - 0.5) * 0.5).setPosition(x, y, z); im.setMatrixAt(i, M);
    const c = F.shirts[Math.floor(r() * F.shirts.length)]!; tint.set([c[0], c[1], c[2], r()], i * 4);
  });
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 4));
  im.frustumCulled = false; im.name = 'crowd';
  return { mesh: im, cheer };
}

export function catchNet(): THREE.Group {
  const g = new THREE.Group(), tex = canvasTexture(64, 64, (c) => { c.strokeStyle = 'rgb(255 248 232 / .95)'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 64); c.moveTo(64, 0); c.lineTo(0, 64); c.stroke(); }, { repeat: true, aniso: 4, premul: true });
  for (const s of [1, -1]) {
    const q = new THREE.PlaneGeometry(44, BOARD.netH - 0.9), uv = q.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 44 / 0.62, uv.getY(i) * 6.1 / 0.62);
    const m = new THREE.Mesh(q, decalMaterial(tex, 0.4));
    m.position.set(s * (BOARD.x + 0.25), 0.9 + (BOARD.netH - 0.9) / 2, 0); m.rotation.y = -s * Math.PI / 2; m.renderOrder = 3; g.add(m);
  }
  return g;
}

export interface Stadium {
  group: THREE.Group;
  cheer: { value: number };
  triangles: number;
  update(t: number, dt: number): void;
}

/** Cột thép căng lưới chắn bóng sau khung thành; s là +1 đầu phải, -1 đầu trái. */
export function netPosts(p: Props, s: 1 | -1, c: string = C.steel): void { for (let z = -22; z <= 22; z += 11) p.cyl(s * (BOARD.x + 0.3), 0, z, 0.09, 0.07, BOARD.netH + 0.2, c, 6); p.box(s * (BOARD.x + 0.3), BOARD.netH, 0, 0.1, 0.1, 44, c, { ink: false }); }

/** Gộp cảnh vật thành từng khối lớn, mỗi khối một lần vẽ, kèm một bản chỉ để in bóng. `far` là khối ở xa, khỏi in bóng. */
export function place(group: THREE.Group, builds: readonly ((p: Props) => void)[], ink: number, o: { wind?: number; far?: boolean; /** Vật liệu riêng, khi sân cần tự chỉnh gió hay ánh sáng. */ mat?: THREE.Material } = {}): number {
  const mat = o.mat ?? propMaterial({ wind: o.wind ?? 1, ...(o.far ? { shadow: false } : {}) }), shade = casterMaterial(); let n = 0;
  for (const build of builds) {
    const p = new Props(); build(p); const b = p.build(mat, ink); n += b.triangles; b.mesh.geometry.computeBoundingSphere(); b.ink.geometry.computeBoundingSphere(); group.add(b.mesh, b.ink);
    if (!o.far) { const c = new THREE.Mesh(b.mesh.geometry, shade); c.matrixAutoUpdate = false; c.layers.set(STATIC_LAYER); group.add(c); }
  } return n;
}
/** Bảng quảng cáo, lưới chắn sau khung thành và khán giả: sân nào cũng có. */
export function dressing(group: THREE.Group, ads: readonly Ad[], fans: Fans, led = false): { cheer: { value: number }; triangles: number } {
  const bd = boards(ads, led), bc = new THREE.Mesh(bd.geometry, casterMaterial()), cr = crowd(fans); bc.layers.set(STATIC_LAYER); group.add(bd, bc, catchNet(), cr.mesh); return { cheer: cr.cheer, triangles: (cr.mesh.geometry.attributes.position!.count / 3) * cr.mesh.count };
}

export function makeStadium(ink: number): Stadium {
  const group = new THREE.Group(); let triangles = 0;
  const mat = propMaterial({ wind: 1 }), shade = casterMaterial();
  for (const build of [farSide, rightEnd, leftEnd, nearSide]) {
    const p = new Props(); build(p);
    if (build === rightEnd || build === leftEnd) netPosts(p, build === rightEnd ? 1 : -1);
    const b = p.build(mat, ink); triangles += b.triangles;
    b.mesh.geometry.computeBoundingSphere(); b.ink.geometry.computeBoundingSphere();
    const c = new THREE.Mesh(b.mesh.geometry, shade); c.matrixAutoUpdate = false; c.layers.set(STATIC_LAYER);
    group.add(b.mesh, b.ink, c);
  }

  const bp = boatGeometry().build(propMaterial({ shadow: false })), spots: [number, number, number, number][] = [
    [-44, -66, 0.3, 1.1], [-20, -88, 2.9, 1.25], [8, -62, -0.25, 1.05], [30, -96, 0.5, 1.3], [52, -72, 3.4, 1.15], [-66, -104, -0.4, 1.4], [84, -128, 0.2, 1.6], [2, -140, 3.0, 1.6],
  ];
  const boats = new THREE.InstancedMesh(bp.mesh.geometry, bp.mesh.material, spots.length); boats.frustumCulled = false; group.add(boats);
  triangles += bp.triangles * spots.length;
  const e = new THREE.Euler(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const cr = dressing(group, ADS, { seats: homeSeats(), shirts: HOME_SHIRTS }); triangles += cr.triangles;
  return {
    group, cheer: cr.cheer, triangles,
    update(t) {
      spots.forEach(([x, z, ry, s], i) => {
        e.set(Math.sin(t * 0.9 + i) * 0.05, ry + Math.sin(t * 0.13 + i) * 0.08, Math.sin(t * 0.7 + i * 2) * 0.045);
        M.compose(v.set(x, SEA.y + 0.35 + Math.sin(t * 0.8 + i * 1.7) * 0.16, z), q.setFromEuler(e), sc.setScalar(s * 1.25)); boats.setMatrixAt(i, M);
      });
      boats.instanceMatrix.needsUpdate = true;
    },
  };
}
