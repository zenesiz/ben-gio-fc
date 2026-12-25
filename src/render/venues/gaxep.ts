import * as THREE from 'three';
import { hex } from '../../character/loft.ts';
import { SEA } from '../../sim/constants.ts';
import { makeRng, TAU } from '../../sim/math.ts';
import { Props } from '../props.ts';
import { dressing, netPosts, place, type Ad } from '../stadium.ts';
import { propMaterial } from '../toon.ts';
import type { Plan } from '../venue.ts';
import { benches, brink, mist, ridge, sign, sit, tierTree, water, type Rows } from './kit.ts';

/** Sân nhà Ga Xép: sân bóng nằm lọt giữa nhà ga và đường ray, tàu chạy ngang sau lưng khán giả. */
const ADS: readonly Ad[] = [
  ['TÀU TRỄ LÀ CHUYỆN THƯỜNG', '#2f58b8', '#fff6e6'], ['PHỞ SÂN GA', '#fff0d6', '#c8372c'], ['GIỮ CHÂN SAU VẠCH VÀNG', '#ffc53a', '#2a2440'], ['VÉ ĐỨNG RẺ HƠN VÉ NGỒI', '#e8553c', '#fff6e6'],
  ['TRƯỜNG GA XÉP', '#2f8f80', '#fff6e6'], ['NƯỚC CHANH TOA SÁU', '#a6cf4e', '#23402c'], ['CỜ XANH CỜ ĐỎ BÁC THÌN', '#fff0d6', '#2f58b8'], ['GỬI XE KHÔNG GỬI CON', '#2a2440', '#ffd23f'],
];
const K = { wood: '#93704f', woodL: '#aa8560', plank: '#cfae84', stone: '#cfcabe', cream: '#f6efe0', wall: '#f2d89a', brick: '#b8634a', brickD: '#a3543f', green: '#2f7d6b', roof: '#c6553d', dark: '#3a3546', steel: '#8b95a5', gravel: '#a29a92', gold: '#ffc53a', blue: '#3a62b8' };
const FAR: Rows = { spans: [[-54, -30], [-27, -4], [-1, 22], [25, 53]], rows: 3, z: 42.1, deep: 1.05, rise: 0.42, side: -1 }, NEAR: Rows = { spans: [[-47, 47]], rows: 6, z: 42.6, deep: 1.1, rise: 0.45, side: 1 };
/** Đường ray nằm cách mép sân một con mương; đoàn tàu chạy theo trục x ở đây. */
export const RAIL = { z: -57.4, y: 0.66 };

function yard(p: Props): void {
  benches(p, FAR, K.wood, K.woodL, K.plank); brink(p, K.stone, K.cream, '#8f8a82');
  // Vạch vàng đen an toàn dọc mép sân ga
  for (let x = -74; x < 75; x += 2.6) p.box(x, 0.6, SEA.z + 0.25, 1.3, 0.05, 0.54, (Math.round(x / 2.6) & 1) ? K.gold : K.dark, { ink: false });
  p.box(0, -3.4, -54.3, 330, 3.75, 0.5, '#a39d94', { top: K.stone }); p.box(0, 0, -57.6, 330, 0.35, 6.4, K.gravel, { top: '#b9b1a7' });
  for (let x = -160; x <= 160; x += 1.7) p.box(x, 0.35, RAIL.z, 0.5, 0.13, 3, '#6d5343', { ink: false }); for (const s of [-0.75, 0.75]) p.box(0, 0.48, RAIL.z + s, 330, 0.17, 0.11, K.steel, { ink: false });
}
function station(p: Props): void {
  p.box(0, 0, -65.2, 150, 1.15, 7.6, '#c9c3b6', { top: '#e8e3d6' }); p.box(0, 1.15, -61.8, 150, 0.03, 0.34, K.gold, { ink: false });
  // Mái che sân ga chạy dài, cột sắt xanh, diềm răng cưa
  for (let x = -43; x <= 43; x += 7.2) { p.cyl(x, 1.15, -64.4, 0.17, 0.14, 4.1, K.green, 8); for (const s of [-1, 1]) p.box(x + s * 0.65, 4.55, -64.4, 1.4, 0.12, 0.12, K.green, { rz: s * 0.7, ink: false }); }
  p.roof(0, 5.2, -65, 92, 1.5, 7.8, K.roof); p.box(0, 4.98, -61.2, 92, 0.24, 0.16, K.cream); for (let x = -45.4; x <= 45.6; x += 1.3) p.box(x, 4.66, -61.16, 0.72, 0.34, 0.08, K.cream, { ink: false });
  // Nhà ga: hai cánh, khối giữa và tháp đồng hồ
  p.at(0, 1.1, -75, 0, () => {
    p.box(0, 0, 0, 46, 7.4, 9, K.wall); p.box(0, 3.55, 4.55, 46.4, 0.3, 0.3, K.cream, { ink: false }); p.roof(0, 7.4, 0, 47.4, 2.7, 10.6, K.roof); p.box(0, 0, 1.2, 13, 10.4, 10, '#f7e3b0'); p.box(0, 10.4, 1.2, 13.8, 0.5, 10.8, K.cream);
    for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) for (const f of [0, 1]) { p.box(i * 4, 0.7 + f * 3.7, 4.55, 1.7, 2.2, 0.14, K.cream, { ink: false }); p.box(i * 4, 0.85 + f * 3.7, 4.6, 1.3, 1.9, 0.14, f ? K.green : '#4d6b80', { ink: false }); }
    for (const x of [-4, 0, 4]) { p.box(x, 0, 6.25, 2.5, 3.6, 0.14, '#5b4a58', { ink: false }); p.cyl(x, 3.6, 6.18, 1.25, 1.25, 0.16, '#5b4a58', 14, { rx: Math.PI / 2 }); }
    p.box(0, 10.9, 1.2, 5.2, 6.6, 5.2, '#f7e3b0'); p.box(0, 17.5, 1.2, 6, 0.4, 6, K.cream); p.geometry(new THREE.ConeGeometry(4.1, 3.6, 4), K.roof, { mat: new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(0, 19.7, 1.2), ink: true }); p.cyl(0, 21.4, 1.2, 0.09, 0.05, 2, K.dark, 5);
    p.cyl(0, 14.3, 3.84, 1.95, 1.95, 0.16, K.dark, 20, { rx: Math.PI / 2 }); p.cyl(0, 14.3, 3.94, 1.72, 1.72, 0.16, K.cream, 20, { rx: Math.PI / 2 }); p.box(0.34, 14.25, 4.14, 0.95, 0.16, 0.06, K.dark, { rz: 0.5, ink: false }); p.box(-0.12, 14.3, 4.14, 0.13, 1.35, 0.06, K.dark, { rz: 0.12, ink: false });
  });
  // Đèn tín hiệu, tháp nước, cột điện báo
  for (const [x, on] of [[-51, 1], [49, 0]] as const) { p.cyl(x, 0, -61.2, 0.13, 0.1, 6.8, K.dark, 6); p.box(x, 5.6, -61, 0.7, 1.7, 0.4, '#23202f'); p.blob(x, 6.85, -60.76, 0.24, on ? '#6b3038' : '#ff5a45', 0, 1); p.blob(x, 6.08, -60.76, 0.24, on ? '#7dff8d' : '#2f5a40', 0, 1); }
  p.at(-66, 0, -73, 0.3, () => { for (const a of [-2, 2]) for (const b of [-2, 2]) p.box(a, 0, b, 0.36, 8, 0.36, K.dark, { ink: false }); p.box(0, 4, 0, 4.4, 0.25, 4.4, K.dark, { ink: false }); p.cyl(0, 8, 0, 3.4, 3.4, 4.4, K.blue, 16); p.cyl(0, 9.7, 0, 3.46, 3.46, 0.9, K.cream, 16); p.cyl(0, 12.4, 0, 3.7, 0.2, 1.9, K.roof, 16); });
  for (let x = -120; x <= 120; x += 24) { p.cyl(x, 0, -86, 0.16, 0.12, 9.5, '#6d5343', 6); p.box(x, 8.4, -86, 2.6, 0.16, 0.16, '#6d5343', { ink: false }); p.box(x, 7.6, -86, 2, 0.16, 0.16, '#6d5343', { ink: false }); }
  // Toa hàng cũ nằm chờ ngày được sơn lại
  [['#b8563c', 58], ['#d99a2e', 72], ['#3d8f86', 86], ['#7a5aa0', 100]].forEach(([c, x]) => { p.box(x as number, 1, -76, 12.4, 3, 3, c as string, { top: '#8d8790' }); p.box(x as number, 1.4, -74.45, 2.6, 2.3, 0.12, '#00000022'.slice(0, 7) === '#000000' ? '#5a4350' : '#5a4350', { ink: false }); for (const w of [-4, 4]) p.cyl((x as number) + w, 0.5, -74.4, 0.5, 0.5, 0.2, K.dark, 10, { rx: Math.PI / 2 }); });
  for (const [x, s, k] of [[-34, 1.2, 5], [33, 1.3, 9], [-84, 1.6, 12], [47, 1.25, 17], [-104, 1.5, 23], [118, 1.7, 29]] as const) tierTree(p, x, -83 - (k % 3) * 2, s * 1.35, k);
}
/** Đầu trái: xưởng sửa đầu máy bằng gạch, mái răng cưa, một đầu máy già thò mũi ra hóng. */
function shed(p: Props): void {
  netPosts(p, -1); p.at(-88, 0, -4, 0, () => {
    p.box(0, 0, 0, 18, 9, 42, K.brick, { top: K.brickD }); p.box(9.05, 7.9, 0, 0.3, 0.7, 42.4, K.cream, { ink: false }); for (let i = 0; i < 4; i++) p.at(0, 9, -15.7 + i * 10.5, 0, () => p.roof(0, 0, 0, 18.4, 3, 10.3, '#6f8792'));
    for (let i = 0; i < 3; i++) { const z = -13.4 + i * 13.4; p.box(9.1, 0, z, 0.3, 5, 6.2, '#332d3d', { ink: false }); p.cyl(9.1, 5, z, 3.1, 3.1, 0.3, '#332d3d', 16, { rz: Math.PI / 2 }); p.box(9.3, 0, z - 3.3, 0.3, 5.2, 0.5, K.cream, { ink: false }); p.box(9.3, 0, z + 3.3, 0.3, 5.2, 0.5, K.cream, { ink: false }); }
    p.box(-4, 9, 17, 2.2, 13, 2.2, K.brickD); p.box(-4, 22, 17, 2.7, 0.7, 2.7, K.cream);
    // Đầu máy hơi nước về hưu
    p.at(12.5, 0, 0, 0, () => { p.cyl(-4, 2.4, 0, 1.35, 1.35, 7.6, '#2f3a48', 14, { rz: -Math.PI / 2 }); p.cyl(3.4, 2.4, 0, 1.42, 1.42, 0.35, K.roof, 14, { rz: -Math.PI / 2 }); p.blob(3.95, 3.5, 0, 0.42, '#fff0b8', 0, 1); p.cyl(1.9, 3.5, 0, 0.32, 0.5, 1.7, '#2f3a48', 10); p.box(1.4, 0.55, 0, 6.2, 0.7, 2.8, K.roof); for (const z of [-1.35, 1.35]) for (const x of [-1, 1, 3]) p.cyl(x, 0.75, z, 0.75, 0.75, 0.2, K.dark, 12, { rx: Math.PI / 2 }); p.box(4.4, 0.2, 0, 0.7, 0.8, 2.9, K.gold, { rz: 0.35 }); });
  });
  const r = makeRng(3); for (let i = 0; i < 9; i++) p.geometry(new THREE.TorusGeometry(0.62, 0.17, 6, 14), i % 2 ? '#6c5a55' : '#7d6a60', { mat: new THREE.Matrix4().makeRotationX(Math.PI / 2 + (r() - 0.5) * 0.3).setPosition(-66 - (i % 3) * 1.7, 0.2 + Math.floor(i / 3) * 0.36, 20 + (i % 2) * 1.6) });
  for (const [z, s, k] of [[-31, 1.35, 41], [27, 1.45, 47], [38, 1.2, 51]] as const) tierTree(p, -69, z, s, k);
}
/** Đầu phải: chỗ chắn tàu, chòi gác của bác Thìn và dãy nhà ống nhiều màu. */
function crossing(p: Props): void {
  netPosts(p, 1); const r = makeRng(8), pal = ['#f4c56a', '#ef8d6b', '#8fc7b8', '#f7e6c4', '#7fa9d6', '#e9a7a0', '#b9d48a'];
  p.box(75, 0, -4, 11, 0.06, 150, '#8f8c90', { ink: false }); for (let z = -70; z < 70; z += 7) p.box(75, 0.06, z, 0.24, 0.03, 3, K.cream, { ink: false });
  for (const [x, z, s] of [[68.6, -30, 1], [81.4, -24, -1]] as const) { p.cyl(x, 0, z, 0.2, 0.17, 2.1, K.dark, 8); for (let i = 0; i < 7; i++) { const a = 1.12, d = 0.5 + i * 1.15; p.box(x + s * Math.cos(a) * d, 1.7 + Math.sin(a) * d - 0.1, z, 1.15, 0.2, 0.2, i % 2 ? '#fff6e6' : '#e2452f', { rz: s * a, ink: false }); } p.box(x - s * 0.5, 1.25, z, 0.8, 0.8, 0.5, '#5a5566'); }
  p.at(66.6, 0, -35.5, 0, () => { p.box(0, 0, 0, 3, 2.7, 3, '#ffe2a0'); p.box(0.2, 1.1, 1.52, 1.5, 1, 0.08, '#4d6b80', { ink: false }); p.roof(0, 2.7, 0, 3.9, 1.1, 3.9, K.green); p.cyl(1.9, 0, 1.9, 0.04, 0.04, 2.6, K.wood, 5); p.box(2.3, 2.05, 1.9, 0.8, 0.5, 0.03, '#e2452f', { ink: false }); });
  for (let i = 0; i < 13; i++) { const z = -62 + i * 8.6, h = 6.4 + Math.floor(r() * 3) * 3, w = 7.8, c = pal[Math.floor(r() * pal.length)]!; p.box(90, 0, z, 11, h, w, c, { top: '#d8d0c2' }); p.box(84.4, h, z, 0.3, 0.8, w, K.cream, { ink: false }); for (let f = 0; f * 3 + 2 < h; f++) for (const q of [-1.9, 1.9]) p.box(84.44, 0.6 + f * 3, z + q, 0.12, f ? 1.6 : 2.2, 1.7, f ? '#4d6b80' : ['#7a5140', K.green, '#5a5566'][Math.floor(r() * 3)]!, { ink: false }); p.box(83.6, 2.95, z, 1.9, 0.14, w - 1, ['#e2452f', '#2f8f80', K.gold, K.blue][Math.floor(r() * 4)]!, { rz: 0.22, ink: false }); if (r() < 0.45) p.cyl(91, h, z + 1.4, 0.95, 0.95, 1.5, '#9aa7b3', 10); }
  for (const [z, s, k] of [[-14, 1.2, 61], [15, 1.35, 67], [30, 1.25, 71], [-46, 1.4, 73]] as const) tierTree(p, 68, z, s, k);
}
function near(p: Props): void { benches(p, NEAR, K.wood, K.woodL, K.plank); p.box(0, 0, 50.2, 97, 4.6, 0.4, K.brick, { top: K.cream }); for (const [x, s, k] of [[-50, 1.5, 81], [-30, 1.4, 83], [-6, 1.6, 87], [19, 1.4, 89], [44, 1.55, 93]] as const) tierTree(p, x, 53.5, s, k); }

/** Tàu chợ: đầu máy xanh lá mũi tròn, bốn toa khách, một toa hở chở gà vịt. Mũi tàu quay về +x. */
function train(): Props {
  const p = new Props(), wheel = (x: number): void => { for (const z of [-1.2, 1.2]) p.cyl(x, 0.46, z, 0.46, 0.46, 0.16, '#2a2635', 10, { rx: Math.PI / 2 }); };
  p.at(28, 0, 0, 0, () => {
    p.box(0, 0.8, 0, 11, 0.5, 2.9, '#23202f'); p.box(-0.9, 1.3, 0, 8.4, 2.3, 2.7, '#2f8f6b', { top: '#266f58' }); p.box(-0.9, 2, 0, 8.44, 0.42, 2.76, '#fff0d6', { ink: false }); p.cyl(3.3, 2.35, 0, 1.33, 1.2, 1.5, '#2f8f6b', 14, { rz: -Math.PI / 2 }); p.box(-3.6, 1.3, 0, 3, 3.3, 2.86, '#2f8f6b', { top: K.dark }); p.box(-2.06, 3.1, 0, 0.1, 1, 2.2, '#bfe6f0', { ink: false });
    p.blob(4.95, 2.6, 0, 0.36, '#fff3b8', 0, 1); for (const z of [-0.95, 0.95]) p.blob(4.75, 1.55, z, 0.2, '#ff6a50', 0, 1); p.box(5.5, 0.55, 0, 0.5, 0.7, 2.9, K.gold); p.cyl(0.6, 3.6, 0, 0.28, 0.4, 0.8, '#23202f', 10); for (const x of [-4, -2.7, 2.2, 3.5]) wheel(x);
  });
  for (let i = 0; i < 4; i++) p.at(16 - i * 13.2, 0, 0, 0, () => {
    p.box(0, 0.8, 0, 12.4, 0.4, 2.8, '#23202f'); p.box(0, 1.2, 0, 12.4, 1.15, 2.8, i % 2 ? '#c8452f' : '#2f6fb0'); p.box(0, 2.35, 0, 12.4, 1.1, 2.76, '#fff0d6'); p.box(0, 3.45, 0, 12.7, 0.3, 2.96, '#6d7988'); p.box(0, 3.75, 0, 12.2, 0.2, 2.1, '#7f8b99', { ink: false });
    for (let k = 0; k < 7; k++) for (const z of [-1.4, 1.4]) p.box(-4.9 + k * 1.64, 2.5, z, 1.1, 0.78, 0.08, k === 3 ? '#4a3b45' : '#5c8496', { ink: false });
    // Hành khách thò đầu ra coi đá bóng
    const r = makeRng(40 + i); for (let k = 0; k < 7; k++) if (r() < 0.6) { const x = -4.9 + k * 1.64; p.blob(x, 2.95, 1.52, 0.23, '#e9b088', 0, 1); p.blob(x, 3.06, 1.47, 0.23, '#2c2430', 0, 0.8); if (r() < 0.5) p.box(x + 0.32, 2.85, 1.66, 0.09, 0.55, 0.09, '#e9b088', { rz: -0.5, ink: false }); } for (const x of [-4.8, -3.4, 3.4, 4.8]) wheel(x);
  });
  p.at(-36.6, 0, 0, 0, () => { p.box(0, 0.8, 0, 11, 0.45, 2.8, '#23202f'); for (const z of [-1.35, 1.35]) p.box(0, 1.25, z, 11, 0.8, 0.1, K.wood); for (const x of [-5.4, 5.4]) p.box(x, 1.25, 0, 0.1, 0.8, 2.7, K.wood); for (let k = 0; k < 6; k++) { p.box(-4.2 + k * 1.7, 1.25, (k % 2) * 0.9 - 0.45, 1.3, 1, 1.1, k % 2 ? '#c99b5a' : '#b98748'); p.blob(-4.2 + k * 1.7, 2.45, (k % 2) * 0.9 - 0.4, 0.3, k % 3 ? '#fff6e6' : '#d9803a', 0, 0.9); p.blob(-4 + k * 1.7, 2.72, (k % 2) * 0.9 - 0.4, 0.13, '#e2452f', 0, 1); } for (const x of [-4, 4]) wheel(x); });
  void TAU; return p;
}
/** Đoàn tàu dài chừng này mét, tính từ mũi tới đuôi. */
export const TRAIN = { nose: 34, tail: -43 };

export const plan: Plan = {
  land: { w: 900, near: 420 }, sky: { wrap: 5, height: 120 },
  far(g, w, h) {
    ridge(g, w, h, { base: 0.72, tall: 0.42, seed: 5, waves: 5, fill: '#a9cddd', lit: '#bfdde6' }); ridge(g, w, h, { base: 0.82, tall: 0.3, seed: 9, waves: 8, fill: '#8fc0b4', lit: '#a5cfbb' }); ridge(g, w, h, { base: 0.93, tall: 0.2, seed: 14, waves: 13, fill: '#86b979', lit: '#9cc986' });
    const r = makeRng(6); for (let i = 0; i < 150; i++) { const x = r() * w, y = h * (0.84 + r() * 0.1), s = 5 + r() * 8; g.fillStyle = ['#f6e2b8', '#f3cfa0', '#e9e4d6'][i % 3]!; g.fillRect(x, y - s * 0.7, s * 1.7, s * 0.8); g.fillStyle = i % 4 ? '#c8604a' : '#7d8fa0'; g.beginPath(); g.moveTo(x - 2, y - s * 0.7); g.lineTo(x + s * 0.85, y - s * 1.35); g.lineTo(x + s * 1.7 + 2, y - s * 0.7); g.fill(); } for (let i = 0; i < 420; i++) { g.fillStyle = i % 2 ? '#6fa864' : '#5f9a5c'; g.beginPath(); g.ellipse(r() * w, h * (0.86 + r() * 0.12), 4 + r() * 11, 3 + r() * 7, 0, 0, 7); g.fill(); } mist(g, w, h, 0.72, '214 234 240', 0.8);
  },
  build(noise, M) {
    const group = new THREE.Group(); let triangles = place(group, [yard, station, shed, crossing, near], M.ink); group.add(water(noise, 0, -50.4, 330, 8, SEA.y + 0.1, '#5f9f8a', '#7db99c', '#e6f6ea'));
    const name = sign('GA XÉP', 11, 1.9, '#2f58b8', '#fff6e6', { edge: '#ffd23f' }); name.position.set(0, 10.4, -68.65); const name2 = sign('GA XÉP', 7, 1.3, '#fff6e6', '#2f58b8', { edge: '#2f58b8' }); name2.position.set(-22, 4.1, -61.05); const name3 = name2.clone(); name3.position.x = 22; group.add(name, name2, name3);
    const tr = train().build(propMaterial({ shadow: false }), M.ink), T = new THREE.Group(); tr.mesh.matrixAutoUpdate = tr.ink.matrixAutoUpdate = true; T.add(tr.mesh, tr.ink); T.position.set(-400, RAIL.y, RAIL.z); T.visible = false; group.add(T); triangles += tr.triangles;
    const d = dressing(group, ADS, { seats: [...sit(FAR, 0.56, 5), ...sit(NEAR, 0.4, 6, 0.8)], shirts: ['#fdfbf4', '#3f5fc4', '#3f5fc4', '#6f8fe0', '#fdfbf4', '#f2603c', '#ffc53a'].map(hex), hat: 'cap', hatColor: '#2f4aa0', pants: '#2b2f4a' }); triangles += d.triangles;
    return { group, cheer: d.cheer, triangles, update(n) { const q = n.m?.prank; T.visible = !!q && q.id === 'train' && q.on; if (T.visible) { T.position.x = q!.x; T.rotation.y = q!.dir > 0 ? 0 : Math.PI; T.position.y = RAIL.y + 0.02 * Math.sin(n.t * 23); } } };
  },
};
