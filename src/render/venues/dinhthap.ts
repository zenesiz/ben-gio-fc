import * as THREE from 'three';
import { hex } from '../../character/loft.ts';
import { SEA } from '../../sim/constants.ts';
import { lerp, makeRng, TAU } from '../../sim/math.ts';
import { Props } from '../props.ts';
import { dressing, netPosts, place, type Ad } from '../stadium.ts';
import { GLOOM, LIGHT, light, propMaterial } from '../toon.ts';
import type { Plan } from '../venue.ts';
import { benches, birds, brink, drift, glows, mist, ridge, sit, type Rows } from './kit.ts';

/** Sân nhà Đỉnh Tháp: sân đá trên đỉnh núi, dưới chân là biển mây, xa xa tháp chín tầng nhô lên trong nắng sớm. */
const ADS: readonly Ad[] = [
  ['LEO 999 BẬC GIẢM 1 BẬC', '#b8432f', '#fff2cf'], ['TÀO PHỚ LƯNG TRỜI', '#fff4dc', '#7a3a2a'], ['GIÓ TO GIỮ TÓC', '#2f6f8f', '#fff2cf'], ['CHUÔNG KÊU MỚI NGHỈ', '#d9a53a', '#3a2433'],
  ['TRƯỜNG ĐỈNH THÁP', '#3a3a5f', '#ffd98a'], ['DÉP CỎ LEO NÚI', '#8fb06a', '#26352a'], ['TĨNH TÂM RỒI HẴNG SÚT', '#f3dfc0', '#b8432f'], ['MÂY NHẶT TẠI CHỖ', '#8fc4d8', '#1f3448'],
];
const K = { stone: '#c3c6c8', stoneD: '#a7abb2', top: '#dfe0dc', red: '#b8432f', redD: '#96342a', tile: '#4f7f86', tileD: '#3f6b74', gold: '#e3b04a', wood: '#7a4a3c', cream: '#f6ecd6', dark: '#3a3446', pine: '#3f7f5a', pineL: '#5a9a62', trunk: '#7a5a48', rock: '#9aa4b4', rockD: '#7f8a9e', bloom: '#ffb3c0' };
const FAR: Rows = { spans: [[-53, -31], [-27, -7], [7, 27], [31, 53]], rows: 3, z: 42.1, deep: 1.05, rise: 0.42, side: -1 }, NEAR: Rows = { spans: [[-46, 46]], rows: 6, z: 42.6, deep: 1.1, rise: 0.45, side: 1 };

/** Mái đền bốn phía, sườn võng, bốn góc hất cong lên. */
function temple(p: Props, x: number, y: number, z: number, w: number, d: number, h: number, c: string, lift = 0.9): void {
  const pos: number[] = [], ridge = Math.max(0, w - d) / 2 + 0.05, N = 8, T = 4, at = (side: number, s: number, t: number): [number, number, number] => {
    const u = s * 2 - 1, e = side % 2 ? [(side === 1 ? 1 : -1) * w / 2, -(side === 1 ? 1 : -1) * u * d / 2] : [(side === 0 ? 1 : -1) * u * w / 2, (side === 0 ? 1 : -1) * d / 2], r = side % 2 ? [(side === 1 ? 1 : -1) * ridge, 0] : [(side === 0 ? 1 : -1) * u * ridge, 0], k = Math.pow(Math.abs(u), 5) * Math.pow(1 - t, 2.4);
    return [lerp(e[0]!, r[0]!, t) * (1 + 0.05 * k), h * Math.pow(t, 1.55) + lift * k, lerp(e[1]!, r[1]!, t) * (1 + 0.05 * k)];
  };
  for (let q = 0; q < 4; q++) for (let i = 0; i < N; i++) for (let j = 0; j < T; j++) { const a = at(q, i / N, j / T), b = at(q, (i + 1) / N, j / T), f = at(q, (i + 1) / N, (j + 1) / T), g = at(q, i / N, (j + 1) / T); pos.push(...a, ...b, ...f, ...a, ...f, ...g); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const M = new THREE.Matrix4().makeTranslation(x, y, z); p.geometry(g, c, { mat: M });
  // Đường bờ mái sáng màu chạy theo bốn góc và nóc
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { let a = new THREE.Vector3(sx * (w / 2) * 1.05, lift, sz * (d / 2) * 1.05); for (let j = 1; j <= T; j++) { const t = j / T, b = new THREE.Vector3(lerp(sx * w / 2, sx * ridge, t), h * Math.pow(t, 1.55) + lift * Math.pow(1 - t, 2.4) + 0.08, lerp(sz * d / 2, 0, t)), l = a.distanceTo(b), v = b.clone().sub(a).normalize(); p.geometry(new THREE.BoxGeometry(0.24, l, 0.24), K.cream, { mat: M.clone().multiply(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v), new THREE.Vector3(1, 1, 1))) }); a = b; } }
  p.box(x, y + h - 0.05, z, ridge * 2 + 0.5, 0.42, 0.36, K.cream, { ink: false });
}
/** Khối núi đá: cột đá tạc bằng nhát cắt, đỉnh phủ cây. */
function crag(p: Props, x: number, z: number, y0: number, r: number, h: number, seed: number, trees = 4): void {
  const R = makeRng(seed), a0 = R() * 9, b0 = R() * 9, g = new THREE.CylinderGeometry(r * 0.6, r * 0.96, h, 17, 9), q = g.attributes.position!; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), a = Math.atan2(Z, X), k = 0.96 + 0.17 * Math.sin(a * 3 + a0 + Y * 0.05) + 0.2 * Math.abs(Math.sin(a * 4 + b0 - Y * 0.03)) - 0.1 * Math.abs(Math.sin(Y * 0.19 + a * 1.5 + a0)) + 0.05 * Math.sin(a * 9 + Y * 0.3); q.setXYZ(i, X * k, Y + (Math.abs(Y - h / 2) < 0.01 ? 1.4 * Math.sin(a * 2 + a0) * (Math.hypot(X, Z) / r) : 0), Z * k); }
  p.geometry(g, seed % 2 ? K.rock : K.rockD, { mat: new THREE.Matrix4().makeTranslation(x, y0 + h / 2, z), top: '#7fa06a', ink: true, shade: (y) => 0.82 + 0.26 * (y / h + 0.5) }); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + R(), d = r * (0.3 + R() * 0.36); p.blob(x + Math.cos(a) * d, y0 + h + 0.3 + R() * 0.8, z + Math.sin(a) * d, r * (0.17 + R() * 0.1), i % 2 ? K.pine : K.pineL, 0.03, 0.55); } for (let i = 0; i < trees; i++) { const a = R() * TAU, d = r * 0.42 * R(); pine(p, x + Math.cos(a) * d, z + Math.sin(a) * d, 0.9 + R() * 0.7, seed * 7 + i, y0 + h - 0.4); } }
/** Cây thông núi: thân uốn về một phía, lá xòe từng tầng mỏng. */
function pine(p: Props, x: number, z: number, s: number, seed: number, y = 0): void { const r = makeRng(seed); p.at(x, y, z, r() * TAU, () => { let a = 0, u = 0; for (let i = 0; i < 4; i++) { const n = 0.12 + r() * 0.16; p.cyl(u, a, 0, 0.23 - i * 0.045, 0.19 - i * 0.045, 1.5, K.trunk, 6, { rz: -n }); u += Math.sin(n) * 1.45; a += Math.cos(n) * 1.45; if (i) for (const k of [-1, 1]) { const d = (1.65 - i * 0.3) * k; p.blob(u + d, a - 0.25 + r() * 0.3, (r() - 0.5) * 1.1, 1.15 - i * 0.13, k > 0 ? K.pineL : K.pine, 0.05, 0.3); } } p.blob(u, a + 0.2, 0, 0.95, K.pineL, 0.05, 0.42); }, s); }
/** Cây đào trổ hoa. */
function peach(p: Props, x: number, z: number, s: number, seed: number): void { const r = makeRng(seed); p.at(x, 0, z, r() * TAU, () => { p.cyl(0, 0, 0, 0.32, 0.2, 2.2, '#6b4a4a', 7, { rz: 0.16 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + r(); p.cyl(-0.32, 2.05, 0, 0.15, 0.07, 1.9, '#6b4a4a', 5, { rz: -Math.cos(a) * 0.8, rx: Math.sin(a) * 0.8 }); } for (let i = 0; i < 17; i++) { const a = r() * TAU, d = 0.3 + r() * 1.7; p.blob(Math.cos(a) * d - 0.3, 3.35 + (2 - d) * 0.42 + r() * 0.5, Math.sin(a) * d, 0.62 + r() * 0.42, ['#ffb3c0', '#ffc9d0', '#f792a8'][i % 3]!, 0.13, 0.7); } }, s); }
/** Đèn đá. */
function lantern(p: Props, x: number, z: number, s = 1, y = 0): void { p.at(x, y, z, 0, () => { p.box(0, 0, 0, 0.78, 0.22, 0.78, K.stoneD); p.cyl(0, 0.2, 0, 0.17, 0.15, 1, K.stone, 8); p.box(0, 1.18, 0, 0.66, 0.16, 0.66, K.stone); p.box(0, 1.34, 0, 0.44, 0.44, 0.44, '#ffe9b0', { ink: false }); for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(a * 0.21, 1.34, b * 0.21, 0.08, 0.44, 0.08, K.stoneD, { ink: false }); temple(p, 0, 1.78, 0, 1.06, 1.06, 0.42, K.stoneD, 0.12); p.blob(0, 2.32, 0, 0.1, K.stone, 0, 1); }, s); }

function far(p: Props): void {
  benches(p, FAR, K.stone, K.stoneD, K.top); brink(p, K.stone, K.top, '#8a909c'); p.box(0, -14, SEA.z + 0.4, 184, 13.9, 1.6, '#8a93a4', { ink: false });
  // Lan can đá: trụ búp sen và tấm chạm
  for (let x = -90; x <= 90; x += 3.6) { p.box(x, 0.6, SEA.z + 0.2, 0.36, 1.05, 0.36, K.stone); p.blob(x, 1.78, SEA.z + 0.2, 0.21, K.top, 0, 1.25); if (x < 90) { p.box(x + 1.8, 0.72, SEA.z + 0.2, 3.24, 0.56, 0.14, K.top, { ink: false }); p.box(x + 1.8, 1.36, SEA.z + 0.2, 3.24, 0.13, 0.2, K.stone, { ink: false }); } }
  for (const x of [-60, -29, -5, 5, 29, 60]) lantern(p, x, -44.6, 1.15); // Lư hương giữa sân, khói bay lên
  p.cyl(0, 0, -44.2, 0.75, 0.62, 0.35, K.stoneD, 10); p.cyl(0, 0.35, -44.2, 0.5, 0.86, 0.72, '#b98a3a', 12); p.cyl(0, 1.07, -44.2, 0.92, 0.92, 0.12, K.gold, 12); for (const s of [-1, 1]) p.box(s * 0.78, 0.95, -44.2, 0.16, 0.55, 0.2, K.gold, { ink: false });
  for (const [x, z, s, k] of [[-68, -43, 1.5, 3], [68, -42.4, 1.6, 5], [-77, -40, 1.2, 9]] as const) pine(p, x, z, s, k);
}
/** Các ngọn núi nhô khỏi biển mây; ngọn lớn nhất đội tháp chín tầng. */
function peaks(p: Props): void {
  crag(p, -34, -104, -34, 17, 38, 5, 5); crag(p, 44, -92, -30, 9, 40, 8); crag(p, 63, -112, -34, 12, 58, 11); crag(p, -82, -96, -32, 11, 46, 14); crag(p, -108, -132, -36, 17, 74, 17); crag(p, 104, -128, -36, 15, 66, 21); crag(p, 10, -160, -36, 13, 60, 24); crag(p, -58, -176, -36, 18, 86, 27); crag(p, 146, -96, -36, 13, 52, 31); crag(p, -150, -84, -36, 15, 60, 33);
  crag(p, 134, 34, -36, 15, 62, 37); crag(p, 158, -20, -36, 17, 78, 41); crag(p, -132, 30, -36, 14, 58, 43); crag(p, -164, -14, -36, 18, 84, 47); crag(p, -44, 128, -36, 15, 60, 51); crag(p, 40, 140, -36, 16, 70, 53); crag(p, 96, 118, -36, 13, 56, 57); crag(p, -104, 116, -36, 14, 62, 59);
  // Tháp chín tầng
  p.at(-34, 4, -104, 0.2, () => { p.cyl(0, 0, 0, 8.6, 8.2, 1.2, K.stone, 8, { ink: true }); let y = 1.2; for (let i = 0; i < 9; i++) { const k = 1 - i * 0.082, w = 9 * k, h = 3.1 * (1 - i * 0.045); p.box(0, y, 0, w * 0.72, h, w * 0.72, i % 2 ? '#f3e2c4' : '#f8ecd2'); for (const s of [-1, 1]) { p.box(s * w * 0.33, y, w * 0.365, 0.3 * k, h, 0.12, K.red, { ink: false }); p.box(s * w * 0.12, y, w * 0.365, 0.2 * k, h, 0.1, K.red, { ink: false }); } p.box(0, y + 0.1, w * 0.366, w * 0.17, h * 0.68, 0.1, K.dark, { ink: false }); p.box(0, y, 0, w * 0.86, 0.22, w * 0.86, K.redD, { ink: false }); temple(p, 0, y + h - 0.1, 0, w * 1.32, w * 1.32, 1.15 * k + 0.3, i === 8 ? K.gold : K.tile, 0.75 * k); y += h + 0.72 * k; } p.cyl(0, y, 0, 0.34, 0.2, 2.6, K.gold, 8); for (let i = 0; i < 3; i++) p.blob(0, y + 1 + i * 0.75, 0, 0.55 - i * 0.12, K.gold, 0, 0.6); p.cyl(0, y + 2.6, 0, 0.1, 0.02, 1.8, K.gold, 6); });
  p.at(63, 23.4, -112, -0.3, () => { p.box(0, 0, 0, 7, 0.6, 7, K.stone); for (const a of [-2.4, 2.4]) for (const b of [-2.4, 2.4]) p.cyl(a, 0.6, b, 0.24, 0.24, 3.2, K.red, 8); temple(p, 0, 3.8, 0, 8.4, 8.4, 2.6, K.red, 0.9); });
}
/** Đầu trái: cổng tam quan và bậc đá đi xuống mây; đầu phải: chính điện và gác chuông. */
function left(p: Props): void {
  netPosts(p, -1, K.cream); p.at(-77, 0, 0, 0, () => {
    p.box(0, 0, 0, 7, 0.7, 40, K.stone, { top: K.top }); for (const [z, w, h] of [[0, 9, 8.6], [-12.4, 6.4, 6], [12.4, 6.4, 6]] as const) { for (const s of [-1, 1]) { p.cyl(0, 0.7, z + (s * w) / 2, 0.52, 0.46, h, K.red, 12, { ink: false }); p.cyl(0, 0.7, z + (s * w) / 2, 0.78, 0.7, 0.6, K.stoneD, 12); } p.box(0, 0.7 + h - 1.7, z, 0.6, 0.55, w + 1.6, K.redD); p.box(0, 0.7 + h - 0.5, z, 0.9, 0.7, w + 2.4, K.gold); p.at(0, 0.9 + h, z, Math.PI / 2, () => temple(p, 0, 0, 0, w + 4.4, 4.6, 2, K.tile, 0.95)); }
    p.box(0.42, 6.9, 0, 0.2, 1.7, 5.6, K.dark); for (let i = 0; i < 9; i++) p.box(-5 - i * 1.3, -0.35 - i * 0.7, 0, 1.4, 0.7, 11, i % 2 ? K.stone : K.stoneD, { ink: false });
  }); peach(p, -69.5, -23, 1.45, 11); peach(p, -70, 24, 1.55, 13); pine(p, -73, 35, 1.7, 17); pine(p, -71, -34, 1.6, 19); lantern(p, -66, -8, 1.3); lantern(p, -66, 8, 1.3);
}
function right(p: Props): void {
  netPosts(p, 1, K.cream); p.at(84, 0, -2, 0, () => {
    for (let i = 0; i < 4; i++) p.box(-1.6 + i * 0.9, i * 0.42, 0, 19 - i * 1.8, 0.42, 37 - i * 1.6, i % 2 ? K.stone : K.stoneD, { top: K.top }); p.box(1.5, 1.68, 0, 9, 5.6, 26, '#f3e2c4'); for (let i = 0; i <= 6; i++) p.cyl(-5.4, 1.68, -13.8 + i * 4.6, 0.36, 0.33, 5.6, K.red, 10); for (let i = 0; i < 6; i++) { p.box(-3.06, 1.9, -11.5 + i * 4.6, 0.12, 4.3, 3.1, i % 2 ? K.redD : K.wood, { ink: false }); p.box(-3.14, 2.4, -11.5 + i * 4.6, 0.1, 2.9, 2.4, '#e9c98a', { ink: false }); } p.box(-5.4, 6.9, 0, 0.5, 0.6, 28.4, K.gold);
    p.at(0.4, 7.4, 0, Math.PI / 2, () => { temple(p, 0, 0, 0, 34, 17, 3.6, K.tile, 1.5); p.box(0, 2.5, 0, 18, 3.2, 6.4, '#f3e2c4', { ink: false }); temple(p, 0, 5.4, 0, 23, 11, 4, K.tile, 1.4); });
  });
  // Gác chuông
  p.at(74, 0, -30, 0.1, () => { p.box(0, 0, 0, 7.4, 1.2, 7.4, K.stone, { top: K.top }); for (const a of [-2.5, 2.5]) for (const b of [-2.5, 2.5]) p.cyl(a, 1.2, b, 0.28, 0.26, 4.6, K.red, 10); p.box(0, 5.3, 0, 6, 0.5, 6, K.redD); temple(p, 0, 5.8, 0, 9.4, 9.4, 3, K.tile, 1.15); });
  peach(p, 68.5, 21, 1.5, 23); pine(p, 71, 32, 1.8, 27); peach(p, 69, -18, 1.3, 29); lantern(p, 66, -9, 1.3); lantern(p, 66, 7, 1.3);
}
const bell = (): Props => { const p = new Props(); p.geometry(new THREE.LatheGeometry([[0.02, 0], [0.62, -0.06], [0.86, -0.42], [0.95, -1.2], [1.05, -1.9], [1.3, -2.3], [1.16, -2.3]].map(([x, y]) => new THREE.Vector2(x!, y!)), 18), '#a8803a', {}); p.cyl(0, 0, 0, 0.1, 0.1, 0.5, K.dark, 6); for (const y of [-0.62, -1.62]) p.geometry(new THREE.TorusGeometry(y < -1 ? 1.02 : 0.92, 0.05, 5, 20), K.gold, { mat: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0) }); return p; };
function near(p: Props): void { benches(p, NEAR, K.stone, K.stoneD, K.top); p.box(0, 0, 50.2, 95, 3.2, 0.5, '#e9dcc4', { top: K.tile }); p.box(0, 3.2, 50.2, 95.6, 0.4, 1.3, K.tileD); for (const [x, s, k] of [[-50, 1.7, 81], [-20, 1.6, 83], [14, 1.8, 87], [47, 1.7, 89]] as const) pine(p, x, 53.4, s, k); peach(p, -35, 53.5, 1.7, 91); peach(p, 30, 53.5, 1.7, 93); }

/** Cờ đuôi nheo trên cột: rủ xuống khi lặng gió, bay thẳng băng khi gió giật. Mỗi lá: x, chân cột y, z, cao cột, dài lá, màu. */
const FLAGS: readonly (readonly [number, number, number, number, number, string])[] = [
  ...[-56, -45, -34, -23, -12, 12, 23, 34, 45, 56].map((x, i) => [x, 0, -45.1, 3.9 + (i % 2) * 0.5, 2.7, ['#d5503a', '#ffc53a', '#3f8fb0', '#f6ecd6', '#6fa85a'][i % 5]!] as const),
  ...[-24, -12, 12, 24].flatMap((z, i) => [[-63.5, 0, z, 7.5, 4.2, ['#d5503a', '#ffc53a', '#3f8fb0', '#6fa85a'][i]!] as const, [63.5, 0, z, 7.5, 4.2, ['#3f8fb0', '#d5503a', '#ffc53a', '#d5503a'][i]!] as const]), [-46, 0, 51.4, 9, 4.6, '#d5503a'], [-10, 0, 51.4, 9, 4.6, '#ffc53a'], [10, 0, 51.4, 9, 4.6, '#3f8fb0'], [46, 0, 51.4, 9, 4.6, '#d5503a'],
];
function poles(p: Props): void { for (const [x, y, z, h] of FLAGS) { p.cyl(x, y, z, 0.075, 0.05, h, K.wood, 6); p.blob(x, y + h + 0.07, z, 0.13, K.gold, 0, 1); } }
function flags(): { mesh: THREE.Mesh; w: { value: THREE.Vector2 } } {
  const N = 12, at: number[] = [], uv: number[] = [], par: number[] = [], col: number[] = []; for (const [x, y, z, h, L, c] of FLAGS) { const C = hex(c), wide = L * 0.2; for (let i = 0; i < N; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { at.push(x, y + h - 0.12, z); uv.push((i + a) / N, b); par.push(L, wide); col.push(...C); } }
  const g = new THREE.BufferGeometry(), w = { value: new THREE.Vector2(1, 0.25) }; for (const [n, a, c] of [['position', at, 3], ['aU', uv, 2], ['aL', par, 2], ['aC', col, 3]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(a, c));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...light, uW: { value: w.value } },
    vertexShader: `attribute vec2 aU, aL; attribute vec3 aC; uniform float uTime; uniform vec2 uW; varying vec3 vC, vV; varying float vS; void main() { float u = aU.x, k = uW.y, t = uTime * (3.2 + 6. * k) + position.x * .7 + position.z * .4, a = mix(1.36, .10, smoothstep(.05, .85, k)) + .09 * sin(t * .4), w = u * (.10 + .10 * k), s = sin(u * 8.5 - t); vec2 d = vec2(cos(a), -sin(a)), n = vec2(sin(a), cos(a)); float hw = aL.y * (1. - .72 * u); vec2 q = d * u * aL.x + n * ((aU.y - 1.) * hw + s * w * .55 * aL.x * .5); vec3 p = position + vec3(q.x * sign(uW.x), q.y, s * w * aL.x * .8); vec4 o = modelMatrix * vec4(p, 1.); vS = cos(u * 8.5 - t) * (.4 + u); vC = aC; vV = cameraPosition - o.xyz; gl_Position = projectionMatrix * viewMatrix * o; }`,
    fragmentShader: `${LIGHT} varying vec3 vC, vV; varying float vS; void main() { vec3 c = mix(vC * uShade * 1.12, vC * uSunTint, smoothstep(-.12, .02, vS)); gl_FragColor = vec4(gloom(haze(c, length(vV)), cameraPosition - vV), 1.); }` })); m.frustumCulled = false; return { mesh: m, w: w };
}
/** Biển mây: nhấp nhô chậm, mảng sáng mảng tối như vẽ bằng cọ to. */
function clouds(noise: THREE.Texture): THREE.Mesh {
  const g = new THREE.PlaneGeometry(3000, 3000); g.rotateX(-Math.PI / 2); g.translate(0, -9.5, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...light, uNoise: { value: noise } },
    vertexShader: 'varying vec3 vW; varying vec2 vP; void main() { vP = position.xz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
    fragmentShader: `${GLOOM} uniform sampler2D uNoise; uniform float uTime; varying vec3 vW; varying vec2 vP; float H(vec2 p) { float t = uTime; return texture2D(uNoise, p * .0034 + t * vec2(.0011, .0004)).r * .62 + texture2D(uNoise, p * .0105 - t * vec2(.0013, .0002)).g * .3 + texture2D(uNoise, p * .033 + t * .002).b * .12; }
void main() { float d = distance(vW, cameraPosition), h = H(vP), l = h - H(vP + vec2(-7., 5.)), e = h - H(vP + vec2(-26., 18.)); vec3 c = mix(vec3(.70, .79, .90), vec3(.85, .905, .95), smoothstep(-.01, .02, l)); c = mix(c, vec3(1., .985, .945), smoothstep(-.02, .03, e) * smoothstep(-.03, .0, l)); c = mix(vec3(.62, .74, .87), c, smoothstep(.34, .47, h)); c = mix(c, vec3(1., .93, .84), smoothstep(.62, .72, h) * .7); c = mix(c, vec3(.985, .955, .905), smoothstep(160., 1000., d) * .9); gl_FragColor = vec4(gloom(c, vW), 1.); }` })); m.frustumCulled = false; return m;
}
/** Vệt gió: những nét trắng mảnh và cánh hoa đào bay ngang sân lúc gió giật. */
function streaks(): { mesh: THREE.Mesh; w: THREE.Vector2 } {
  const N = 150, r = makeRng(12), pos: number[] = [], seed: number[] = [], uv: number[] = []; for (let i = 0; i < N; i++) { const s = [r(), r(), r(), i < 80 ? 0 : 1]; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { pos.push(0, 0, 0); seed.push(...s); uv.push(a, b); } } const g = new THREE.BufferGeometry(), w = new THREE.Vector2(1, 0); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(seed, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: light.uTime, uW: { value: w } },
    vertexShader: 'attribute vec4 aS; uniform float uTime; uniform vec2 uW; varying vec2 vUv; varying float vA, vK; void main() { float k = aS.w, v = mix(34., 17., k) * (.8 + aS.y * .4), x = mod(aS.x * 150. + uTime * v, 150.) - 75., z = (aS.y - .5) * 84. + sin(uTime * 1.3 + aS.z * 20.) * (1. + k), y = .35 + aS.z * mix(5., 6.5, k) + sin(x * .11 + aS.z * 30.) * .8; vec4 c = modelViewMatrix * vec4(x * sign(uW.x), max(.15, y), z, 1.), e = modelViewMatrix * vec4((x + 1.) * sign(uW.x), max(.15, y) + cos(x * .11 + aS.z * 30.) * .09, z, 1.); vec2 d = normalize(e.xy - c.xy + 1e-5), n = vec2(-d.y, d.x); float a = uTime * (5. + aS.y * 6.) + aS.z * 40.; vec2 q = k < .5 ? d * (uv.x - .5) * (4.5 + aS.z * 5.) + n * (uv.y - .5) * .075 : (vec2(cos(a), sin(a)) * (uv.x - .5) + vec2(-sin(a), cos(a)) * (uv.y - .5) * abs(cos(a * .7))) * .34; c.xy += q; vUv = uv; vK = k; vA = uW.y * smoothstep(75., 60., abs(x)); gl_Position = projectionMatrix * c; }',
    fragmentShader: 'varying vec2 vUv; varying float vA, vK; void main() { vec2 p = vUv * 2. - 1.; float a = vK < .5 ? (1. - abs(p.x)) * (1. - abs(p.y)) * .85 : 1. - smoothstep(.75, .95, length(p)); a *= vA; if (a < .02) discard; gl_FragColor = vec4(vK < .5 ? vec3(1.) : mix(vec3(1., .80, .85), vec3(.97, .60, .70), step(0., p.x)), a); }' })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; return { mesh: m, w };
}

export const plan: Plan = {
  land: { w: 184, near: 64 }, sky: { wrap: 6.2, height: 330, clouds: 0.9 },
  far(g, w, h) { ridge(g, w, h, { base: 0.9, tall: 0.62, seed: 3, waves: 9, sharp: 0.72, fill: '#aec9e2', lit: '#c8dbea' }); mist(g, w, h, 0.42, '232 240 246', 0.75); ridge(g, w, h, { base: 0.99, tall: 0.5, seed: 9, waves: 13, sharp: 0.7, fill: '#8fb0d0', lit: '#b3cbe0' }); mist(g, w, h, 0.62, '244 243 238', 0.97); },
  build(noise, M) {
    const group = new THREE.Group(), leafy = propMaterial({ wind: 1 }), blow = leafy.uniforms.uWind!; let triangles = place(group, [far, left, right, near, poles], M.ink, { mat: leafy }) + place(group, [peaks], M.ink, { far: true, wind: 0 }); group.add(clouds(noise));
    // Mép sân thượng: vách đá dựng quanh ba phía
    const rim = new Props(); for (const s of [-1, 1]) rim.box(s * 92.4, -16, 9, 1.4, 16.1, 112, '#8a93a4', { ink: false }); rim.box(0, -16, 64.4, 186, 16.1, 1.4, '#8a93a4', { ink: false }); const rb = rim.build(propMaterial({ shadow: false }), M.ink); group.add(rb.mesh);
    const lamps: [number, number, number, number, string][] = [-60, -29, -5, 5, 29, 60].map((x) => [x, 1.78, -44.3, 1.7, '#ffcf80']); for (const [x, z] of [[-66, -8], [-66, 8], [66, -9], [66, 7]] as const) lamps.push([x, 2.05, z, 2, '#ffcf80']); group.add(glows(lamps, { k: 0.5 }), birds([[-34, 46, -100, 24, 6], [40, 30, -72, 17, 4], [0, 24, 78, 26, 4]], '#fffdf8', '#4a4658', 1.7));
    const B = bell().build(propMaterial({}), M.ink), W = new THREE.Group(); B.mesh.matrixAutoUpdate = B.ink.matrixAutoUpdate = true; W.add(B.mesh, B.ink); W.position.set(74, 5.2, -30); group.add(W); triangles += B.triangles + rb.triangles;
    // Cụm mây bồng bềnh sát vách núi
    const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), propMaterial({ shadow: false, edge: -0.25 }), 64), mat4 = new THREE.Matrix4(), r = makeRng(21), spots = Array.from({ length: 64 }, (_, i) => { const a = i < 40 ? -Math.PI * (0.06 + 0.88 * (i / 39)) : (i / 24) * TAU, d = 1.06 + r() * 0.5; return { x: Math.cos(a) * 118 * d, z: (Math.sin(a) * 78 - 6) * d, s: 5 + r() * 7, y: -10.5 - r() * 2.4, k: r() * 9 }; }); { const n = puff.geometry.attributes.position!.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([1, 0.985, 0.96, 0], i * 4); puff.geometry.setAttribute('aColor', new THREE.BufferAttribute(a, 4)); } puff.frustumCulled = false; group.add(puff);
    const fl = flags(), st = streaks(), flow = drift(group, '255 252 246', [[-60, -1, -70, 190, 15, 0.75], [50, 0, -78, 200, 16, 0.75], [-10, 6, -124, 260, 24, 0.7], [90, 12, -140, 220, 24, 0.6]], 13); group.add(fl.mesh, st.mesh); let ring = 0, was = false, calm = 0.24, dir = 1;
    const d = dressing(group, ADS, { seats: [...sit(FAR, 0.52, 5), ...sit(NEAR, 0.38, 6, 0.8)], shirts: ['#f6ecd6', '#f6ecd6', '#8fb8cc', '#c9cfe0', '#b8432f', '#d9a53a'].map(hex), hat: 'scholar', hatColor: '#2f3a55', pants: '#4a4a66' }); triangles += d.triangles;
    return {
      group, cheer: d.cheer, triangles, update(n) {
        const q = n.m?.prank, on = !!q && q.id === 'gust' && q.on, k = on ? q!.k : 0; if (on && !was) ring = 5; was = on; if (on) dir = q!.dir * n.s; ring = Math.max(0, ring - n.dt); calm += ((on ? 0.3 + 0.7 * k : 0.22 + 0.06 * Math.sin(n.t * 0.6)) - calm) * Math.min(1, 3 * n.dt); fl.w.value.set(dir, calm); st.w.set(dir, k); st.mesh.visible = k > 0.02; blow.value = 1 + 3.6 * k; W.rotation.z = 0.3 * Math.sin(n.t * 3.1) * Math.min(1, ring / 3); flow(n.t);
        spots.forEach((s, i) => { const u = s.s * (1 + 0.06 * Math.sin(n.t * 0.4 + s.k)); mat4.makeScale(u * 1.7, u * 0.62, u * 1.15).setPosition(s.x + 4 * Math.sin(n.t * 0.05 + s.k), s.y + 0.4 * Math.sin(n.t * 0.3 + s.k), s.z); puff.setMatrixAt(i, mat4); }); puff.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
