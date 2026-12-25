import * as THREE from 'three';
import { hex } from '../../character/loft.ts';
import { SEA } from '../../sim/constants.ts';
import { lerp, makeRng, smooth, TAU } from '../../sim/math.ts';
import { Buffalo } from '../buffalo.ts';
import { Props } from '../props.ts';
import { dressing, netPosts, place, type Ad } from '../stadium.ts';
import { propMaterial } from '../toon.ts';
import type { Plan } from '../venue.ts';
import { benches, brink, drift, land, mist, ridge, sit, water, type Rows } from './kit.ts';

/** Sân nhà Đồi Chè: khoảnh đất bằng duy nhất trong thung lũng, bốn bề là đồi chè cắt thành luống, sáng sớm sương chưa tan. */
const ADS: readonly Ad[] = [
  ['CHÈ BÚP MỘT TÔM HAI LÁ', '#3f8f4a', '#fff9e0'], ['MẬT ONG CÔ NHÀN', '#ffc53a', '#4a2f1a'], ['UỐNG TRÀ ĐỪNG VỘI', '#fff4d8', '#2f6b3f'], ['TRÂU ĐI BÊN PHẢI', '#e2653a', '#fff9e0'],
  ['TRƯỜNG ĐỒI CHÈ', '#2f6b4f', '#ffe48a'], ['NÓN LÁ BÁC TƯ', '#f3dfae', '#7a3f22'], ['GÙI TRE BỀN HƠN CẶP', '#8a5a3c', '#fff4d8'], ['SƯƠNG MÙ MIỄN PHÍ', '#8fc3c0', '#1f3f3a'],
];
const K = { clay: '#c98a5c', clayL: '#d89d6c', top: '#e7b98a', stone: '#b7a48c', wood: '#8a6242', woodD: '#6b4a35', thatch: '#b8925a', thatchD: '#9a7748', bamboo: '#8fae4e', bambooD: '#6f9440', leaf: '#5fa348', leafD: '#41853f', trunk: '#6f553f', cream: '#fbf1d8', dark: '#3b3a35', red: '#cf4f36' };
const FAR: Rows = { spans: [[-53, -32], [-25, -5], [-2, 19], [28, 52]], rows: 3, z: 42.1, deep: 1.05, rise: 0.42, side: -1 }, NEAR: Rows = { spans: [[-46, 46]], rows: 6, z: 42.6, deep: 1.1, rise: 0.45, side: 1 };

/** Đồi bát úp: chỗ đặt x, z, độ cao, bán kính. Đồi nào ra đồi nấy, giữa hai đồi là khe đọng sương. */
const HILLS: readonly (readonly [number, number, number, number])[] = [
  [-104, -86, 19, 34], [-62, -92, 13, 27], [-26, -98, 19, 32], [14, -84, 10, 24], [46, -102, 21, 34], [82, -84, 14, 28], [118, -96, 24, 38], [-150, -116, 36, 56], [-84, -134, 31, 44], [-6, -146, 36, 50], [70, -148, 34, 48], [150, -150, 46, 58], [-60, -196, 50, 66], [40, -206, 56, 70],
  [116, -24, 15, 30], [122, 26, 19, 34], [128, 78, 24, 38], [182, -10, 40, 56], [184, 60, 46, 58], [-114, -30, 15, 31], [-122, 22, 19, 34], [-122, 74, 22, 36], [-184, -8, 42, 56], [-186, 64, 46, 58], [-70, 106, 15, 32], [-22, 116, 20, 36], [32, 108, 14, 31], [78, 118, 21, 36], [0, 176, 42, 62], [-130, 150, 40, 58], [130, 150, 42, 58],
];
export function hill(x: number, z: number): number {
  const out = Math.max(Math.abs(x) - 64, -z - 49, z - 62), low = z < SEA.z ? -3.3 : -0.6, k = smooth(2, 26, out); let h = 0; for (const [a, b, t, r] of HILLS) { const u = 1 - ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (u > 0) h += (t * u ** 1.35) ** 5; } h = h ** 0.2; return low + h * k + 1.5 * smooth(0, 26, out) * (0.5 + 0.5 * Math.sin(x * 0.045 + z * 0.03));
}

/** Tô luống chè: mỗi luống là một dải bụi tròn chạy theo đường đồng mức, trên sáng dưới tối; có lối mòn đất đỏ vòng quanh đồi. */
const ROWS = /* glsl */ `
vec4 a = texture2D(uNoise, p.xz * .021), b = texture2D(uNoise, p.xz * .13);
float w = (p.y + 1.1 * sin(p.x * .06 + 1.) + .9 * sin(p.z * .07) + (a.r - .5) * 1.6) / 1.18, f = fwidth(w), r = fract(w), k = 1. - smoothstep(.16, .55, f);
float side = dot(n, uSun), lit = smoothstep(.36, .46, side + (r - .55) * .5 * k + (b.g - .5) * .12);
vec3 hi = mix(vec3(.60, .82, .33), vec3(.70, .85, .36), smoothstep(.45, .68, a.g)), lo = mix(vec3(.25, .55, .31), vec3(.20, .48, .32), a.b);
c = mix(lo, hi, lit); c *= 1. + (b.r - .5) * .26 * (1. - smoothstep(60., 160., d));
c = mix(c, vec3(.16, .36, .25), (1. - smoothstep(.10, .20, r)) * k * .9); c = mix(c, vec3(.84, .92, .50), smoothstep(.70, .82, r) * (1. - smoothstep(.93, .99, r)) * k * lit * .55);
float flat_ = smoothstep(.962, .985, n.y); c = mix(c, mix(vec3(.44, .66, .30), vec3(.55, .74, .34), smoothstep(.45, .6, b.b)), flat_);
float path = smoothstep(.36, .2, abs(p.y - 5.6 - 1.4 * sin(p.x * .05))) * (1. - flat_); c = mix(c, vec3(.80, .56, .39) * mix(.74, 1.04, lit), path);
c = mix(c, c * vec3(.60, .78, .80), (1. - smoothstep(-1., 9., p.y)) * .75); c = mix(c, uFog, smoothstep(70., 210., d) * .42 * (1. - .6 * smoothstep(8., 40., p.y)));`;

/** Cây che bóng giữa nương chè: thân mảnh, tán dẹt. */
function shade(p: Props, x: number, z: number, s: number, seed: number, y = hill(x, z)): void { const r = makeRng(seed); p.at(x, y - 0.2, z, r() * TAU, () => { p.cyl(0, 0, 0, 0.17, 0.09, 4.4, K.trunk, 6, { rz: (r() - 0.5) * 0.14 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + r(), d = i ? 1.15 : 0; p.blob(Math.cos(a) * d, 4.3 + (i ? r() * 0.4 : 0.75), Math.sin(a) * d, 1.15 + r() * 0.35, i % 2 ? K.leaf : K.leafD, 0.1, 0.5); } }, s); }
/** Bụi tre: hơn chục thân cong ra ngoài, ngọn rủ. */
function bamboo(p: Props, x: number, z: number, s: number, seed: number): void {
  const r = makeRng(seed); p.at(x, -0.1, z, 0, () => { for (let i = 0; i < 13; i++) { const a = r() * TAU, d = 0.2 + r() * 0.9, h = 6.4 + r() * 3.4, t = 0.07 + r() * 0.1, bx = Math.cos(a) * d, bz = Math.sin(a) * d, tx = bx + Math.sin(t) * h * Math.cos(a), tz = bz + Math.sin(t) * h * Math.sin(a); p.cyl(bx, 0, bz, 0.085, 0.05, h, r() < 0.5 ? K.bamboo : K.bambooD, 5, { rz: -t * Math.cos(a), rx: t * Math.sin(a) }); for (let k = 0; k < 3; k++) p.blob(lerp(bx, tx, 0.72 + k * 0.14) + (r() - 0.5) * 0.6, h * (0.7 + k * 0.13), lerp(bz, tz, 0.72 + k * 0.14) + (r() - 0.5) * 0.6, 0.62 + r() * 0.3, k % 2 ? '#7fb04c' : '#639a45', 0.2, 0.55); } }, s);
}
/** Nhà sàn mái cọ. */
function stilt(p: Props, x: number, z: number, ry: number, s: number, y = 0): void {
  p.at(x, y, z, ry, () => {
    for (const a of [-4.2, -1.4, 1.4, 4.2]) for (const b of [-2.4, 0, 2.4]) p.cyl(a, 0, b, 0.17, 0.15, 2.3, K.woodD, 6); p.box(0, 2.2, 0, 10.6, 0.28, 6.8, K.wood, { top: '#a77d55' }); p.box(0, 2.48, -0.5, 8.6, 2.4, 4.4, '#b98d5f');
    for (const a of [-2.6, 0, 2.6]) p.box(a, 2.9, 1.73, 1.1, 1.4, 0.1, a ? '#5c4334' : '#4a362c', { ink: false }); for (let a = -5; a <= 5.01; a += 1.25) p.box(a, 2.48, 3.2, 0.1, 0.85, 0.1, K.woodD, { ink: false }); p.box(0, 3.25, 3.2, 10.3, 0.1, 0.12, K.woodD, { ink: false });
    p.roof(0, 4.55, 0, 11.6, 3.3, 8.6, K.thatch); p.roof(0, 4.75, 0, 11.9, 3.35, 7.2, K.thatchD); for (const e of [-5.9, 5.9]) p.box(e, 7.8, 0, 0.12, 0.9, 0.12, K.woodD, { rz: e > 0 ? -0.5 : 0.5, ink: false });
    for (let i = 0; i < 7; i++) p.box(-6.6 + i * 0.32, i * 0.33, 3 - i * 0.02, 0.36, 0.1, 1.2, K.wood, { ink: false });
    for (const [a, c] of [[-3.4, K.red], [-2.5, '#3f6fb0'], [2.9, '#f3e6c4'], [3.7, '#d9a53a']] as const) p.box(a, 2.55, 3.24, 0.62, 0.78, 0.05, c, { ink: false });
  }, s);
}
function far(p: Props): void {
  const r = makeRng(12); benches(p, FAR, K.clay, K.clayL, K.top); brink(p, K.stone, '#d6c6aa', '#9a8468');
  // Nong phơi chè dựng dọc mương, gùi tre chất đống
  for (const x of [-29.5, -3.5, 22, 24.6]) { p.at(x, 0, -43.2, 0.2, () => { p.cyl(0, 0.75, 0, 0.95, 0.95, 0.12, '#d8b071', 16, { rx: 1.15 }); p.cyl(0, 0.79, 0.08, 0.8, 0.8, 0.12, '#6f9a45', 16, { rx: 1.15 }); }); }
  for (const x of [-56, -28, 25.8, 55]) for (let i = 0; i < 3; i++) { p.cyl(x + (i % 2) * 0.7 - 0.3, i > 1 ? 0.8 : 0, -41 - (i % 2) * 0.5, 0.27, 0.38, 0.78, i % 2 ? '#c79a5c' : '#b6884a', 9); p.blob(x + (i % 2) * 0.7 - 0.3, (i > 1 ? 0.8 : 0) + 0.8, -41 - (i % 2) * 0.5, 0.33, '#7fb648', 0, 0.5); }
  // Hàng rào tre ven mương, bụi chuối
  for (let x = -74; x < 75; x += 1.5) p.cyl(x, 0.6, SEA.z + 0.2, 0.05, 0.05, 0.75 + r() * 0.2, K.bamboo, 5); for (const y of [0.85, 1.15]) p.box(0, y, SEA.z + 0.2, 150, 0.06, 0.06, K.bambooD, { ink: false });
  for (const [x, s, k] of [[-61, 1, 3], [-29, 0.85, 7], [23.6, 0.9, 11], [61, 1.05, 17], [-80, 1.1, 21], [84, 1.15, 25]] as const) bamboo(p, x, -47.8, s, k);
}
/** Nương chè xa: cây che bóng, chòi canh, nhà sàn trên lưng đồi, mấy người hái chè. */
function hills(p: Props): void {
  const r = makeRng(33); for (let i = 0; i < 74; i++) { const x = (r() - 0.5) * 330, z = i < 52 ? -62 - r() * 118 : 82 + r() * 60, h = hill(x, z); if (h < 2 || (z < -150 && h < 24)) continue; shade(p, x, z, 1 + r() * 0.7, 100 + i, h); }
  for (const [x, z, ry, s] of [[-30, -80, 0.3, 1], [-18, -83, -0.25, 0.85], [44, -82, -0.4, 0.95], [88, -70, 0.5, 1], [-100, -68, 0.6, 1.05]] as const) stilt(p, x, z, ry, s, hill(x, z) - 0.7);
  for (let i = 0; i < 26; i++) { const a = [[14, -84], [-26, -98], [46, -102], [-62, -92]][i % 4]!, t = r() * 1.9 + 0.6, d = 9 + r() * 9, x = a[0]! + Math.cos(t) * d, z = a[1]! + Math.sin(t) * d, y = hill(x, z); p.cyl(x, y + 0.3, z, 0.24, 0.16, 0.95, ['#cf4f36', '#3f6fb0', '#fbf1d8', '#7a4a8f'][i % 4]!, 6); p.geometry(new THREE.ConeGeometry(0.56, 0.34, 9), '#f6e3b0', { mat: new THREE.Matrix4().makeTranslation(x, y + 1.55, z) }); p.cyl(x, y + 0.45, z - 0.3, 0.17, 0.25, 0.55, '#b6884a', 7); }
}
/** Đầu trái: xưởng sao chè, ống khói tỏa hơi thơm; đầu phải: xóm nhà sàn. */
function left(p: Props): void {
  netPosts(p, -1, K.cream); p.at(-86, 0, 4, 0, () => {
    p.box(0, 0, 0, 15, 5.4, 34, '#ecd9ae', { top: K.thatchD }); p.box(7.6, 0, 0, 0.2, 1.1, 34.2, '#b86f4a', { ink: false }); p.at(0, 5.4, 0, Math.PI / 2, () => { p.roof(0, 0, 0, 36, 3.6, 17.4, '#a4573f'); p.roof(0, 3.1, 0, 12, 2, 6, '#b8664a'); }); for (const z of [-13, -7.8, 7.8, 13]) { p.box(7.62, 1.7, z, 0.14, 2.1, 2.7, K.cream, { ink: false }); p.box(7.68, 1.85, z, 0.14, 1.8, 2.3, '#54796a', { ink: false }); }
    p.box(7.64, 0, 0, 0.14, 4, 5.4, '#6b4a35', { ink: false }); for (const z of [-1.3, 1.3]) p.box(7.74, 0.1, z, 0.1, 3.7, 2.4, '#8a6242', { ink: false }); p.cyl(-3, 7, 11, 0.85, 0.7, 6.5, '#c9b39a', 10); p.cyl(-3, 13.4, 11, 0.95, 0.95, 0.5, '#8d7a68', 10);
    for (let i = 0; i < 8; i++) { p.cyl(10.4 + (i % 2) * 1.5, 0, -14 + i * 1.6, 0.62, 0.62, 1.1, i % 3 ? '#d9b574' : '#c79a5c', 10, { ink: false }); p.blob(10.4 + (i % 2) * 1.5, 1.12, -14 + i * 1.6, 0.6, '#7fae4a', 0, 0.45); }
  }); bamboo(p, -70, -26, 1.15, 31); bamboo(p, -71, 31, 1.2, 37); bamboo(p, -76, -36, 1.3, 41); shade(p, -69, 23, 1.7, 51, 0);
}
function right(p: Props): void {
  netPosts(p, 1, K.cream); stilt(p, 78, -14, -1.45, 1.25); stilt(p, 82, 8, -1.7, 1.35); stilt(p, 77, 30, -1.4, 1.2); stilt(p, 93, -28, -1.2, 1.3, 1);
  bamboo(p, 70, -32, 1.2, 43); bamboo(p, 69, 19.5, 1, 47); bamboo(p, 74, 42, 1.3, 53); shade(p, 70, -3, 1.8, 57, 0); shade(p, 88, -4, 2, 59, 1);
  // Đống rơm và chuồng trâu
  p.geometry(new THREE.ConeGeometry(2.1, 3.6, 12), '#e0b862', { mat: new THREE.Matrix4().makeTranslation(68.5, 1.8, 9), ink: false }); p.cyl(68.5, 0, 9, 1.9, 2.1, 1.3, '#cfa552', 12); p.cyl(68.5, 3, 9, 0.08, 0.06, 1.5, K.woodD, 5);
  for (let z = -11; z < 6; z += 1.7) p.cyl(65.2, 0, z, 0.08, 0.07, 1.2, K.wood, 5); for (const y of [0.5, 0.95]) p.box(65.2, y, -2.6, 0.08, 0.1, 17, K.wood, { ink: false });
}
function near(p: Props): void { benches(p, NEAR, K.clay, K.clayL, K.top); p.box(0, 0, 50.2, 95, 3.4, 0.5, '#a9785a', { top: '#d6b48e' }); for (const [x, s, k] of [[-52, 1.2, 81], [-24, 1.1, 83], [10, 1.2, 87], [36, 1.1, 89], [54, 1.25, 93]] as const) bamboo(p, x, 53, s, k); for (const [x, k] of [[-38, 95], [-8, 97], [24, 99]] as const) shade(p, x, 54, 1.9, k, 0); }
/** Guồng nước bằng tre quay chậm dưới mương. */
function wheel(): Props {
  const p = new Props(), R = 3.9; for (const z of [-0.45, 0.45]) { p.geometry(new THREE.TorusGeometry(R, 0.09, 5, 36), K.bamboo, { mat: new THREE.Matrix4().makeTranslation(0, 0, z) }); p.geometry(new THREE.TorusGeometry(R * 0.62, 0.05, 4, 28), K.bambooD, { mat: new THREE.Matrix4().makeTranslation(0, 0, z) }); }
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, c = Math.cos(a), s = Math.sin(a); for (const z of [-0.4, 0.4]) p.geometry(new THREE.CylinderGeometry(0.035, 0.045, R, 5), K.bamboo, { mat: new THREE.Matrix4().makeRotationZ(a - Math.PI / 2).setPosition(c * R * 0.5, s * R * 0.5, z) }); p.geometry(new THREE.BoxGeometry(0.62, 0.05, 1.15), K.thatch, { mat: new THREE.Matrix4().makeRotationZ(a).setPosition(c * (R + 0.12), s * (R + 0.12), 0) }); p.geometry(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 6), '#a9c25c', { mat: new THREE.Matrix4().makeRotationZ(a + 0.4).setPosition(c * (R - 0.05), s * (R - 0.05), 0.62) }); } p.cyl(0, 0, -0.8, 0.2, 0.2, 1.6, K.woodD, 8, { rx: Math.PI / 2 }); return p;
}

export const plan: Plan = {
  land: { w: 340, near: 92 }, sky: { wrap: 6, height: 230, clouds: 0.8 },
  far(g, w, h) { ridge(g, w, h, { base: 0.86, tall: 0.62, seed: 4, waves: 4, sharp: 0.9, fill: '#b5d3cb', lit: '#c6dfd3' }); mist(g, w, h, 0.3, '224 238 226', 0.55); ridge(g, w, h, { base: 0.92, tall: 0.5, seed: 8, waves: 6, sharp: 1, fill: '#93bfae', lit: '#a9cfb8' }); mist(g, w, h, 0.42, '224 238 224', 0.6); ridge(g, w, h, { base: 0.97, tall: 0.36, seed: 13, waves: 8, fill: '#79ad8c', lit: '#90bf98' }); mist(g, w, h, 0.5, '222 237 220', 0.92); },
  build(noise, M) {
    const group = new THREE.Group(); let triangles = place(group, [far, left, right, near], M.ink) + place(group, [hills], M.ink, { far: true }); const L = land(hill, -240, 240, 128, 205, -225, 116, noise, ROWS); L.matrixAutoUpdate = false; group.add(L, water(noise, 0, -50.3, 300, 7.6, SEA.y + 0.32, '#4f9a86', '#79b79a', '#eefbe6')); triangles += 128 * 116 * 2;
    const wb = wheel().build(propMaterial({ shadow: false }), M.ink), wheels = [-15.2, 40.5].map((x) => { const W = new THREE.Group(), a = new THREE.Mesh(wb.mesh.geometry, wb.mesh.material), b = new THREE.LineSegments(wb.ink.geometry, wb.ink.material); W.add(a, b); W.position.set(x, 0.55, -49.6); group.add(W); return W; }); triangles += wb.triangles * 2;
    const flow = drift(group, '250 255 246', [[-60, 1.2, -62, 170, 8, 0.42], [52, 1.4, -64, 180, 9, 0.42], [-20, 8, -106, 230, 22, 1], [96, 9, -112, 200, 24, 1], [-116, 9, -108, 210, 24, 1], [16, 20, -158, 300, 36, 1], [120, 10, -60, 120, 22, 0.8]], 5), cow = new Buffalo(); group.add(cow.root);
    const d = dressing(group, ADS, { seats: [...sit(FAR, 0.54, 5), ...sit(NEAR, 0.4, 6, 0.8)], shirts: ['#fbf6e6', '#5aa552', '#5aa552', '#2f6b4f', '#8a5a9a', '#cf4f36', '#ffc53a'].map(hex), hat: 'nonla', hatColor: '#f3e2b4', pants: '#3b3a45' }); triangles += d.triangles;
    return { group, cheer: d.cheer, triangles, update(n) { flow(n.t); for (const W of wheels) W.rotation.z = -n.t * 0.34; cow.update(n); } };
  },
};
