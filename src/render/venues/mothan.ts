import * as THREE from 'three';
import { hex } from '../../character/loft.ts';
import { SEA } from '../../sim/constants.ts';
import { makeRng, smooth } from '../../sim/math.ts';
import { Props } from '../props.ts';
import { dressing, netPosts, place, type Ad } from '../stadium.ts';
import { light, propMaterial } from '../toon.ts';
import type { Plan } from '../venue.ts';
import { benches, brink, drift, glows, land, mist, ridge, sit, type Rows } from './kit.ts';

/** Sân nhà Mỏ Than: bãi đất san phẳng giữa khai trường lộ thiên, lúc tan ca, trời khói tím và đèn vừa bật. */
const ADS: readonly Ad[] = [
  ['XÀ BÔNG BA BÁNH', '#ffc53a', '#2a2130'], ['TRƯỜNG MỎ THAN', '#2b2b3f', '#ffb62e'], ['CƠM CA BA', '#e8553c', '#fff3d6'], ['ĐÈN MŨ SÁNG CHOANG', '#fff0c8', '#3a2f45'],
  ['THAN SẠCH TAY ĐEN', '#4a4560', '#fff3d6'], ['GIẶT ỦI CHÚ NHỌ', '#3f8fa0', '#fff3d6'], ['AN TOÀN LÀ BẠN', '#d8452f', '#ffe9a6'], ['TRÀ ĐÁ HẦM LÒ', '#8fc0a0', '#2a2438'],
];
const K = { con: '#a39aa3', conD: '#8a818d', top: '#beb4ba', steel: '#5b5870', steelL: '#7b7790', rust: '#a85f45', yellow: '#f2b233', dark: '#2a2536', coal: '#393545', brick: '#9c5847', brickD: '#7f4539', cream: '#ecd9bb', red: '#d5503a', win: '#ffd98a' };
const FAR: Rows = { spans: [[-54, -33], [-29, -8], [-4, 17], [21, 53]], rows: 3, z: 42.1, deep: 1.05, rise: 0.42, side: -1 }, NEAR: Rows = { spans: [[-47, 47]], rows: 6, z: 42.6, deep: 1.1, rise: 0.45, side: 1 };

/** Bờ mỏ: từng tầng than bậc thang, tầng sau cao hơn tầng trước, mép tầng khấp khểnh. */
const step = (v: number, h: number): number => { const k = Math.floor(v / h), f = v / h - k; return (k + smooth(0.7, 0.93, f)) * h; };
export function pit(x: number, z: number): number {
  const w = 5 * Math.sin(x * 0.041) + 3 * Math.sin(x * 0.097 + 2) + 2.4 * Math.sin(z * 0.08 + x * 0.02), far = -z - 62 + w, side = Math.abs(x) - 104 + w * 0.8, near = z - 74 + w, d = Math.max(far, side, near * 0.9), low = z < SEA.z ? -3.3 : -0.5; if (d <= 0) return low; return low + Math.min(step(d * 0.44, 6.6), 47 + 6 * Math.sin(x * 0.03)) + smooth(0, 3, d) * 0.4;
}
const FACE = /* glsl */ `
vec4 a = texture2D(uNoise, p.xz * .018 + p.y * .01), b = texture2D(uNoise, vec2(p.x + p.z, p.y * 3.) * .045);
float up = smoothstep(.80, .90, n.y), lit = smoothstep(-.03, .07, dot(n, uSun) - .36 + (b.g - .5) * .2);
float lay = p.y + (a.g - .5) * 2.2, seam = smoothstep(.10, .0, abs(fract(lay * .31) - .5) - .20);
vec3 wall = mix(vec3(.30, .27, .36), vec3(.43, .37, .42), seam); wall = mix(wall, vec3(.60, .46, .42), smoothstep(.62, .72, b.r) * .55); vec3 floor_ = mix(vec3(.50, .43, .45), vec3(.40, .35, .41), smoothstep(.42, .62, a.r));
c = mix(wall, floor_, up); c = mix(c * vec3(.56, .53, .74), c * vec3(1.16, .96, .82), lit);
c *= mix(.72, 1.06, smoothstep(-2., 34., p.y));`;

function far(p: Props): void {
  const r = makeRng(12); benches(p, FAR, K.con, K.conD, K.top); brink(p, K.con, K.top, '#6d6574');
  for (let x = -75; x < 76; x += 2.2) p.box(x, 0.6, SEA.z + 0.25, 1.1, 0.06, 0.54, Math.round(x / 2.2) & 1 ? K.yellow : K.dark, { ink: false }); for (let x = -72; x <= 72; x += 4) p.cyl(x, 0.62, SEA.z + 0.2, 0.05, 0.05, 0.9, K.yellow, 5); for (const y of [1.05, 1.48]) p.box(0, y, SEA.z + 0.2, 148, 0.06, 0.06, K.yellow, { ink: false });
  // Đường goòng đi trên giàn gỗ, nằm ngang tầm mắt khán giả
  p.box(0, 0.16, -53.4, 300, 0.24, 2.2, '#6a5145', { top: '#83675a' }); for (let x = -148; x <= 148; x += 6) { for (const s of [-0.9, 0.9]) p.box(x, -3.3, -53.4 + s, 0.34, 3.5, 0.34, '#5c463c', { ink: false }); p.box(x, -1.6, -53.4, 0.2, 0.2, 2.2, '#5c463c', { ink: false }); } for (const s of [-0.5, 0.5]) p.box(0, 0.4, -53.4 + s, 300, 0.1, 0.08, '#9b96ab', { ink: false });
  // Tháp giếng: khung thép chữ A
  p.at(-30, -3.3, -67, 0, () => {
    const bar = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number, c = K.steel): void => { const v = new THREE.Vector3(bx - ax, by - ay, bz - az), l = v.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); p.geometry(new THREE.BoxGeometry(t, l, t), c, { mat: new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), q, new THREE.Vector3(1, 1, 1)), ink: true }); };
    for (const s of [-1, 1]) { bar(-3, 0, s * 2.6, -1.8, 22, s * 1.7, 0.5); bar(3, 0, s * 2.6, 1.8, 22, s * 1.7, 0.5); bar(15, 0, s * 3.4, 1.8, 21, s * 1.7, 0.55); for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, w0 = 3 - 1.2 * a, w1 = 3 - 1.2 * b, zz = s * (2.6 - 0.9 * (a + b) / 2); bar(-w0, a * 22, zz, w1, b * 22, zz, 0.18, K.steelL); bar(-w1, b * 22, zz, w1, b * 22, zz, 0.24); } }
    p.box(0, 22, 0, 6, 0.5, 5.4, K.steelL); for (const s of [-2.6, 2.6]) p.box(0, 22.5, s, 6, 0.9, 0.1, K.yellow, { ink: false }); p.box(0, 0, 0, 9, 5.8, 7.6, K.brick, { top: K.brickD }); p.box(0, 0, 3.85, 3.4, 3.8, 0.14, K.dark, { ink: false }); p.box(18, 0, 0, 8.6, 6.4, 9, K.brick); p.roof(18, 6.4, 0, 9.4, 2, 10, '#6d6880');
  });
  // Băng tải chạy dốc lên nhà sàng, đống than hình nón
  p.at(26, -3.3, -70, 0, () => {
    const a = 0.36; p.box(-3, 6.2, 0, 31, 1.7, 2.3, K.rust, { rz: a, top: '#8d8499' }); for (const [x, h] of [[-13, 2.6], [-5, 5.6], [3, 8.6]] as const) for (const z of [-0.9, 0.9]) p.box(x, 0, z, 0.36, h + 1, 0.36, K.steel, { ink: false });
    p.box(15.5, 0, 0, 10, 16.5, 8.6, '#8d8092', { top: '#6b6478' }); p.roof(15.5, 16.5, 0, 11, 2.3, 9.8, K.rust); for (const z of [4.34]) for (let i = 0; i < 3; i++) p.box(12.6 + i * 2.9, 4.2, z, 1.5, 9.4, 0.08, '#6d6276', { ink: false }); p.box(21, 9, 0, 1.6, 7, 2.6, K.yellow); for (const [x, z, s] of [[31, 0, 1], [40, -4, 0.8]] as const) p.geometry(new THREE.ConeGeometry(8.4 * s, 7.4 * s, 13, 2), K.coal, { mat: new THREE.Matrix4().makeTranslation(x, 3.7 * s, z), top: '#4c4658' });
  });
  p.cyl(63, -3.3, -88, 2.3, 1.45, 34, K.brick, 14); for (const y of [27.2, 30]) p.cyl(63, y - 0.6, -88, 1.66, 1.6, 1.2, K.cream, 14); p.cyl(-72, -3.3, -84, 1.9, 1.25, 25, K.brickD, 14); p.cyl(-72, 18.6, -84, 1.4, 1.36, 1.3, K.cream, 14);
  for (let i = 0; i < 16; i++) p.blob(-60 + r() * 130, -2.6, -58 - r() * 5, 1 + r() * 1.7, r() < 0.5 ? K.coal : '#4a4456', 0, 0.55, 0);
}
/** Bốn cột đèn cao áp quanh sân. */
const MASTS: readonly (readonly [number, number])[] = [[-56.5, -44], [56.5, -44], [-61.5, 47], [61.5, 47]];
function masts(p: Props): void { for (const [x, z] of MASTS) { const s = Math.sign(z); p.cyl(x, 0, z, 0.26, 0.15, 13.4, K.steel, 8); p.cyl(x, 0, z, 0.5, 0.42, 0.8, K.conD, 8); p.box(x, 13.1, z - s * 0.1, 3.5, 1.7, 0.3, K.steelL, { rx: s * 0.3 }); for (let y = 2; y < 12; y += 0.75) p.box(x + 0.24, y, z, 0.3, 0.05, 0.05, K.yellow, { ink: false }); } }
/** Đầu trái: máy xúc và hai xe ben khổng lồ; đầu phải: dãy nhà tập thể công nhân, cửa sổ sáng đèn. */
function left(p: Props): void {
  netPosts(p, -1, K.steelL);
  const truck = (x: number, z: number, ry: number, s: number): void => p.at(x, 0, z, ry, () => { for (const a of [-2.7, 2.9]) for (const b of [-2.1, 2.1]) { p.cyl(a, 1.35, b - 0.5, 1.4, 1.4, 1, K.dark, 16, { rx: Math.PI / 2 }); p.cyl(a, 1.35, b + 0.42 * Math.sign(b), 0.6, 0.6, 0.2, K.yellow, 10, { rx: Math.PI / 2 }); } p.box(0, 1.7, 0, 8.4, 0.8, 2.9, K.dark); p.box(-1.2, 2.7, 0, 6.2, 2.4, 4.7, K.yellow, { rz: 0.07, top: '#d9982a' }); p.box(3.1, 4.4, 0, 2.6, 0.3, 4.9, K.yellow, { rz: 0.07 }); p.box(3.3, 2.5, 0.7, 1.9, 1.9, 2.4, K.yellow); p.box(4.28, 3.1, 0.7, 0.08, 1, 2, '#a9d2dc', { ink: false }); p.box(4.4, 1.6, 0, 0.4, 0.9, 4, '#3a3546'); for (const b of [-1.5, 1.5]) p.blob(4.65, 2.1, b, 0.22, '#fff3c0', 0, 1); for (let i = 0; i < 7; i++) p.blob(-3.4 + i * 0.85, 5.1 + Math.sin(i) * 0.25, Math.cos(i * 2) * 1.2, 1.05, K.coal, 0, 0.6, 0); }, s);
  truck(-74, -14, -0.25, 1.25); truck(-79, 3, -0.1, 1.25);
  p.at(-76, 0, 24, -0.5, () => { for (const b of [-1.7, 1.7]) { p.box(0, 0, b, 6.4, 1.3, 1.1, K.dark); for (let i = 0; i < 5; i++) p.cyl(-2.4 + i * 1.2, 0.62, b - 0.58, 0.44, 0.44, 1.16, '#5a5568', 9, { rx: Math.PI / 2 }); } p.box(-0.4, 1.4, 0, 5.6, 2.6, 4.2, K.red, { top: '#b8432f' }); p.box(1.6, 2.6, 1.2, 1.9, 2.4, 1.7, K.cream); p.box(2.58, 3.2, 1.2, 0.08, 1.4, 1.3, '#a9d2dc', { ink: false }); p.box(5.2, 3, -0.4, 7.2, 0.95, 0.9, K.red, { rz: 0.72 }); p.box(9.5, 4.1, -0.4, 5, 0.75, 0.75, K.red, { rz: -0.85 }); p.box(11.3, 0.7, -0.4, 2, 1.8, 2.3, K.dark, { rz: 0.3 }); }, 1.35);
  const r = makeRng(6); for (let i = 0; i < 13; i++) p.blob(-67 - r() * 8, 0.2, -38 + r() * 14, 0.8 + r() * 1.2, r() < 0.5 ? K.coal : '#4a4456', 0, 0.6, 0);
}
const DORM = { x: 84, z: [-26, 2, 30] as const };
function right(p: Props): void {
  netPosts(p, 1, K.steelL); DORM.z.forEach((z, k) => p.at(DORM.x, 0, z, 0, () => {
    const c = ['#c98a6a', '#b9a58c', '#a7788a'][k]!; p.box(0, 0, 0, 10, 13.2, 23, c, { top: '#7d7488' }); for (let f = 0; f < 4; f++) { p.box(-5.5, 3 + f * 3.3, 0, 1.4, 0.2, 23.2, K.con, { ink: false }); p.box(-6.1, 3.2 + f * 3.3, 0, 0.1, 0.8, 23, '#8d8499', { ink: false }); }
    const r = makeRng(20 + k); for (let i = 0; i < 9; i++) { const f = 1 + Math.floor(r() * 3), q = -9.6 + r() * 18; p.box(-6.2, 3.3 + f * 3.3 - 0.25, q, 0.06, 0.9, 0.75, ['#f3e6c4', '#5f8fc0', '#d5503a', '#7fb07a', '#ffc53a'][i % 5]!, { ink: false }); } p.cyl(2, 13.2, -6, 1.3, 1.3, 2, '#8fa0b0', 10); p.cyl(-2, 13.2, 7, 0.05, 0.04, 3.4, K.dark, 4); p.box(-2, 16, 7, 1.7, 0.05, 0.05, K.dark, { ink: false });
  }));
  p.at(69, 0, -34, 0.2, () => { p.box(0, 0, 0, 5, 2.8, 3.4, K.cream); p.box(0, 2.8, 0.7, 6, 0.2, 5, K.red, { rx: 0.1 }); p.box(0, 1, 1.75, 3.4, 1.3, 0.08, K.dark, { ink: false }); p.box(0, 3.1, 1.9, 3.6, 0.8, 0.1, K.yellow, { ink: false }); });
}
function near(p: Props): void { benches(p, NEAR, K.con, K.conD, K.top); p.box(0, 0, 50.2, 97, 3.8, 0.4, K.brick, { top: K.cream }); for (let x = -46; x <= 46; x += 11.5) p.box(x, 0, 50.7, 0.9, 4.5, 0.9, K.brickD, { top: K.cream }); }
/** Cửa sổ nhà tập thể, nhà sàng, mặt đèn: những thứ tự sáng khi còn điện. */
function lit(p: Props): void {
  const w = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string): void => p.box(x, y, z, sx, sy, sz, c, { ink: false });
  DORM.z.forEach((z, k) => { const r = makeRng(50 + k); for (let f = 0; f < 4; f++) for (let i = 0; i < 7; i++) if (r() < 0.62) w(DORM.x - 5.05, 0.9 + f * 3.3, z - 9.6 + i * 3.2, 0.08, 1.5, 1.7, r() < 0.7 ? K.win : r() < 0.5 ? '#ffb765' : '#bfe6e0'); });
  for (const [x, z] of MASTS) { const s = Math.sign(z); for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) w(x - 1.25 + i * 0.83, 13.25 + k * 0.72, z - s * (0.36 - k * 0.22), 0.62, 0.5, 0.08, '#fff8dc'); }
  for (let i = 0; i < 4; i++) { w(-33 + i * 2, -0.4, -63.1, 1, 1.1, 0.08, K.win); w(38.4 + i * 2, 9.4, -65.6, 1.1, 1.2, 0.08, K.win); } for (let i = 0; i < 7; i++) w(9.7 + i * 4.3, 2.2 + i * 1.62, -68.78, 1.5, 0.42, 0.08, '#ffc873'); w(-30, 20.6, -64.2, 0.6, 0.6, 0.6, '#ff6a4a'); w(63, 30.8, -86.3, 0.7, 0.7, 0.5, '#ff6a4a'); w(-72, 21.9, -82.6, 0.6, 0.6, 0.5, '#ff6a4a');
}
/** Đoàn goòng: đầu kéo nhỏ và sáu thùng than. */
function trolley(): Props {
  const p = new Props(), wh = (x: number): void => { for (const z of [-0.52, 0.52]) p.cyl(x, 0.24, z - 0.06, 0.24, 0.24, 0.12, K.dark, 9, { rx: Math.PI / 2 }); }; p.box(0, 0.35, 0, 3, 0.35, 1.25, K.dark); p.box(-0.3, 0.7, 0, 2, 0.75, 1.15, K.yellow); p.box(-0.8, 1.45, 0, 1.1, 0.75, 1.1, K.yellow, { top: K.red }); p.blob(1.05, 0.98, 0, 0.17, '#fff6c8', 0, 1); wh(-0.9); wh(0.9);
  for (let i = 0; i < 7; i++) p.at(-2.95 - i * 2.35, 0, 0, 0, () => { p.box(0, 0.4, 0, 1.9, 0.9, 1.25, i % 2 ? K.rust : '#76708a'); p.box(0, 1.24, 0, 2.05, 0.12, 1.4, i % 2 ? '#8a4c38' : '#5e5872', { ink: false }); for (let k = 0; k < 4; k++) p.blob(-0.6 + k * 0.4, 1.36 + (k % 2) * 0.1, (k % 2) * 0.3 - 0.15, 0.42, K.coal, 0, 0.62, 0); wh(-0.6); wh(0.6); }); return p;
}
const sheave = (): Props => { const p = new Props(), R = 2.1; p.geometry(new THREE.TorusGeometry(R, 0.2, 6, 26), K.red); p.cyl(0, 0, -0.3, 0.34, 0.34, 0.6, K.dark, 10, { rx: Math.PI / 2 }); for (let i = 0; i < 6; i++) p.geometry(new THREE.BoxGeometry(R * 2, 0.15, 0.12), K.steelL, { mat: new THREE.Matrix4().makeRotationZ((i / 6) * Math.PI) }); return p; };

export const plan: Plan = {
  land: { w: 330, near: 90 }, sky: { wrap: 6, height: 190, clouds: 1 },
  far(g, w, h) {
    ridge(g, w, h, { base: 0.8, tall: 0.5, seed: 6, waves: 4, sharp: 0.8, fill: '#7c5264', lit: '#96606a' }); ridge(g, w, h, { base: 0.92, tall: 0.42, seed: 11, waves: 7, sharp: 0.9, fill: '#5a4259', lit: '#704f61' });
    const r = makeRng(9); for (let i = 0; i < 260; i++) { const x = r() * w, y = h * (0.82 + r() * 0.13); g.fillStyle = r() < 0.75 ? 'rgb(255 214 140 / .9)' : 'rgb(255 160 110 / .9)'; g.fillRect(x, y, 2 + r() * 2.4, 2 + r() * 2); } mist(g, w, h, 0.6, '128 99 115', 0.95);
  },
  build(noise, M) {
    const group = new THREE.Group(); let triangles = place(group, [far, masts, left, right, near], M.ink); const L = land(pit, -215, 215, 172, 190, -200, 150, noise, FACE, true); L.matrixAutoUpdate = false; group.add(L); triangles += 172 * 150 * 2;
    const g = new Props(); lit(g); const gb = g.build(propMaterial({ glow: 1, shadow: false }), M.ink); group.add(gb.mesh); triangles += gb.triangles;
    const lamps: [number, number, number, number, string][] = MASTS.map(([x, z]) => [x, 13.9, z - Math.sign(z) * 0.5, 13, '#ffd79a']); for (let i = 0; i < 7; i++) lamps.push([9.7 + i * 4.3, 2.4 + i * 1.62, -68.6, 2.6, '#ffb45a']); lamps.push([-30, 20.9, -63.9, 3.4, '#ff5a3a'], [63, 31.1, -86, 3.8, '#ff5a3a'], [-72, 22.2, -82.3, 3.4, '#ff5a3a']); for (let i = 0; i < 14; i++) { const r = makeRng(i + 70), x = -120 + i * 18.5 + r() * 8, z = -84 - r() * 60; lamps.push([x, pit(x, z) + 1.6, z, 4.6, '#ffc070']); } group.add(glows(lamps, { power: true, k: 0.85 }));
    // Đèn mũ của khán giả: ngày thường chỉ là chấm nhỏ, cúp điện mới thấy sáng rực
    const seats = [...sit(FAR, 0.56, 5), ...sit(NEAR, 0.4, 6, 0.8)], heads = glows(seats.map(([x, y, z]) => [x, y + 0.85, z - Math.sign(z) * 0.24, 0.95, '#fff0b8']), { k: 0.22 }), hk = (heads.material as THREE.ShaderMaterial).uniforms.uK!; group.add(heads);
    const wb = sheave().build(propMaterial({ shadow: false }), M.ink), wheels = [-0.9, 0.9].map((z, i) => { const W = new THREE.Group(); W.add(new THREE.Mesh(wb.mesh.geometry, wb.mesh.material), new THREE.LineSegments(wb.ink.geometry, wb.ink.material)); W.position.set(-30 + (i ? 0.6 : -0.6), 21, -67 + z); group.add(W); return W; }); triangles += wb.triangles * 2;
    const tb = trolley().build(propMaterial({ shadow: false }), M.ink), T = new THREE.Group(); tb.mesh.matrixAutoUpdate = tb.ink.matrixAutoUpdate = true; T.add(tb.mesh, tb.ink, glows([[1.3, 0.98, 0, 2.2, '#ffe6a0']], { k: 0.9 })); T.position.set(0, 0.5, -53.4); group.add(T); triangles += tb.triangles;
    // Khói hai ống khói và bụi than lơ lửng
    const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), propMaterial({ shadow: false, edge: -0.1 }), 26), mat4 = new THREE.Matrix4(), tint = new THREE.Color(); { const n = puffs.geometry.attributes.position!.count, a = new Float32Array(n * 4).fill(1); for (let i = 3; i < n * 4; i += 4) a[i] = 0; puffs.geometry.setAttribute('aColor', new THREE.BufferAttribute(a, 4)); for (let i = 0; i < 26; i++) puffs.setColorAt(i, tint.setRGB(0.62 - (i % 3) * 0.05, 0.5 - (i % 3) * 0.04, 0.55 - (i % 3) * 0.03)); } puffs.frustumCulled = false; group.add(puffs);
    const flow = drift(group, '196 140 128', [[-60, 1, -60, 190, 11, 0.4], [60, 2, -64, 190, 12, 0.36], [0, 12, -100, 260, 24, 0.5]], 9);
    const d = dressing(group, ADS, { seats, shirts: ['#f2a93b', '#f2a93b', '#55627e', '#55627e', '#ecd9bb', '#d5503a'].map(hex), hat: 'helmet', hatColor: '#ffb62e', pants: '#3a3546' }); triangles += d.triangles;
    return {
      group, cheer: d.cheer, triangles, update(n) {
        const q = n.m?.prank, k = q && q.id === 'blackout' && q.on ? q.k : 0, G = light.uGloom.value, was = G.w; G.w = Math.abs(k - was) < 0.02 ? k : was + (k - was) * Math.min(1, 30 * n.dt); light.uPower.value = 1 - G.w; G.z = 1; if (n.m) { G.x += (n.m.ball.x - G.x) * Math.min(1, 9 * n.dt); G.y += (n.m.ball.z - G.y) * Math.min(1, 9 * n.dt); } hk.value = 0.22 + 0.78 * G.w;
        for (const W of wheels) W.rotation.z = n.t * 1.3 * light.uPower.value; T.position.x = ((n.t * 5.2 + 40) % 260) - 130; T.position.y = 0.5 + 0.015 * Math.sin(n.t * 31); flow(n.t);
        for (let i = 0; i < 26; i++) { const a = i < 14, u = ((n.t * 0.07 + i / (a ? 14 : 12)) % 1 + 1) % 1, s = 1.1 + u * 5.2; mat4.makeScale(s, s * 0.8, s).setPosition((a ? 63 : -72) + u * u * 34 + Math.sin(i * 7) * u * 3, (a ? 31.5 : 22.4) + u * 21, (a ? -88 : -84) + Math.cos(i * 5) * u * 3); puffs.setMatrixAt(i, mat4); } puffs.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
