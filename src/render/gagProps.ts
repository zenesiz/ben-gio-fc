import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hex } from '../character/loft.ts';
import type { Dog } from '../sim/match/state.ts';
import { TAU } from '../sim/math.ts';
import { canvasTexture, decalMaterial } from './textures.ts';
import { casterMaterial, light, propMaterial } from './toon.ts';

type G = THREE.BufferGeometry;
type V3 = [number, number, number];
/** Một mẩu hình: hình học, màu, vị trí, xoay, co giãn. */
export function bit(g: G, color: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]): G {
  const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k);
  q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  const n = q.attributes.position!.count, a = new Float32Array(n * 4), c = hex(color); for (let i = 0; i < n; i++) a.set([c[0], c[1], c[2], 0], i * 4); q.setAttribute('aColor', new THREE.BufferAttribute(a, 4)); return q;
}
const box = (x: number, y: number, z: number): G => new THREE.BoxGeometry(x, y, z);
export const ball = (r: number, w = 12, h = 8): G => new THREE.SphereGeometry(r, w, h);
export const rod = (r0: number, r1: number, h: number, n = 14): G => new THREE.CylinderGeometry(r0, r1, h, n);

const ink = (px = 2.6): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { uRes: light.uRes },
  vertexShader: `uniform vec2 uRes; void main() { vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.); vec3 e = normalize(position + 1e-4) * .35 + normal; vec2 n = normalize((mat3(modelViewMatrix) * e).xy * uRes.yy + 1e-5); c.xy += n * ${px.toFixed(1)} * 2. / uRes * c.w; gl_Position = c; }`,
  fragmentShader: `void main() { gl_FragColor = vec4(.13, .09, .17, 1.); }`,
});
let mat: THREE.ShaderMaterial | null = null, line: THREE.ShaderMaterial | null = null, cast: THREE.ShaderMaterial | null = null;
export function solid(bits: G[]): THREE.Group {
  mat ??= propMaterial({ edge: 0.02 }); line ??= ink(); cast ??= casterMaterial(); const g = mergeGeometries(bits)!, o = new THREE.Group(), c = new THREE.Mesh(g, cast); c.layers.set(1); o.add(new THREE.Mesh(g, mat), new THREE.Mesh(g, line), c); return o;
}

/** Tấm bảng có chữ vẽ bằng mã, dán lên một mặt phẳng. */
function board(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, y = 0, z = 0.03): THREE.Mesh {
  const W = px, H = Math.round((px * h) / w), t = canvasTexture(W, H, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, W, H); }); return new THREE.Mesh(bit(new THREE.PlaneGeometry(w, h), '#ffffff', [0, y, z]), propMaterial({ map: t, edge: -0.6 }));
}
const FONT = (n: number): string => `400 ${n}px "Dela Gothic One", "Arial Black", sans-serif`;
/** Chùm sáng mờ dần theo chiều dài, không đổ bóng. */
function glow(g: THREE.BufferGeometry, color: string, a: number): THREE.Mesh {
  const c = hex(color), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Vector3(...c) }, uA: { value: a } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vUv; void main() { gl_FragColor = vec4(uC * uA * vUv.y * vUv.y, 1.); }' })); m.renderOrder = 5; return m;
}
const lump = (r: number, color: string, p: V3, k = 1): G => bit(new THREE.DodecahedronGeometry(r, 0), color, p, [k * 1.7, k * 2.3, k * 0.9], [1.1, 0.85, 1]);

export type PropId = 'banana' | 'shoe' | 'letter' | 'ticket' | 'shutter' | 'barrier' | 'drum' | 'sign' | 'bread' | 'book' | 'net' | 'boat' | 'glove'
  | 'cup' | 'pot' | 'basket' | 'nonla' | 'cart' | 'rails' | 'cavein' | 'beam' | 'shovel' | 'drill' | 'furnace' | 'carpet' | 'disc' | 'camera' | 'pad' | 'clapper' | 'decoyA' | 'decoyB' | 'curtain' | 'compass' | 'sums' | 'ruler' | 'library' | 'arrow' | 'answers' | 'cupGold' | 'cone' | 'bucket' | 'coconut' | 'potBig' | 'fish' | 'bench';
const BUILD: Record<PropId, () => THREE.Object3D> = {
  banana: () => { const b: G[] = [bit(ball(0.05), '#7a5a22', [0, 0.09, 0], [0, 0, 0], [1, 0.8, 1])]; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0.1, 0.1, 0), new THREE.Vector3(0.21, 0.03, 0), new THREE.Vector3(0.3, 0.025, 0)]); b.push(bit(new THREE.TubeGeometry(c, 8, 0.045, 6), i % 2 ? '#ffd23f' : '#ffdf6e', [0, 0, 0], [0, a, 0])); } return solid(b); },
  shoe: () => solid([bit(ball(0.1, 14, 10), '#ffd23f', [0, 0.09, 0.1], [0, 0, 0], [0.85, 0.72, 1.7]), bit(rod(0.075, 0.09, 0.13), '#ff5a36', [0, 0.15, -0.03]), bit(box(0.17, 0.045, 0.4), '#fffaf0', [0, 0.02, 0.07]), bit(box(0.03, 0.02, 0.16), '#22182c', [0, 0.17, 0.11], [0.45, 0, 0])]),
  letter: () => solid([bit(box(0.36, 0.24, 0.02), '#fff6e6'), bit(box(0.26, 0.016, 0.026), '#d9b98f', [-0.08, 0.05, 0], [0, 0, -0.6]), bit(box(0.26, 0.016, 0.026), '#d9b98f', [0.08, 0.05, 0], [0, 0, 0.6]), bit(ball(0.045), '#ff5a6e', [0, -0.01, 0], [0, 0, 0], [1, 1, 0.6])]),
  ticket: () => solid([bit(box(0.34, 0.16, 0.014), '#ff9a3c'), bit(box(0.05, 0.12, 0.018), '#fff3df', [0.11, 0, 0]), bit(box(0.16, 0.02, 0.018), '#22182c', [-0.05, 0.03, 0]), bit(box(0.16, 0.02, 0.018), '#22182c', [-0.05, -0.03, 0])]),
  shutter: () => { const b: G[] = [bit(rod(0.16, 0.16, 2.3, 12), '#5d6b7d', [0, 2.35, 0], [0, 0, Math.PI / 2])]; for (let i = 0; i < 11; i++) b.push(bit(box(2.1, 0.19, 0.07), i % 2 ? '#8fa3b5' : '#a9bccb', [0, 0.11 + i * 0.2, i % 2 ? 0.02 : 0])); for (const x of [-1.1, 1.1]) b.push(bit(box(0.12, 2.5, 0.16), '#5d6b7d', [x, 1.25, 0])); b.push(bit(box(0.34, 0.07, 0.1), '#ffc53a', [0, 0.16, 0.06])); return solid(b); },
  barrier: () => { const b: G[] = []; for (let i = 0; i < 8; i++) b.push(bit(rod(0.075, 0.075, 0.55, 10), i % 2 ? '#fff6e6' : '#e8392b', [0.27 + i * 0.55, 0, 0], [0, 0, Math.PI / 2])); b.push(bit(box(0.4, 0.34, 0.3), '#3a4256', [-0.2, 0, 0])); b.push(bit(ball(0.12), '#ff4a3a', [4.45, 0, 0])); return solid(b); },
  drum: () => solid([bit(rod(0.42, 0.42, 0.56, 20), '#d8432b', [0, 0.72, 0], [Math.PI / 2, 0, 0]), bit(rod(0.4, 0.4, 0.6, 20), '#ffe9c4', [0, 0.72, 0], [Math.PI / 2, 0, 0]), bit(new THREE.TorusGeometry(0.42, 0.035, 6, 20), '#ffc53a', [0, 0.72, 0.26]), bit(new THREE.TorusGeometry(0.42, 0.035, 6, 20), '#ffc53a', [0, 0.72, -0.26]), bit(box(0.07, 0.78, 0.07), '#6b4a34', [-0.26, 0.32, 0], [0, 0, 0.32]), bit(box(0.07, 0.78, 0.07), '#6b4a34', [0.26, 0.32, 0], [0, 0, -0.32])]),
  sign: () => { const t = canvasTexture(256, 128, (g) => { g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#d8332b'; g.fillRect(0, 0, 256, 14); g.fillRect(0, 114, 256, 14); g.font = '400 42px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.fillText('CẤM', 128, 58); g.font = '400 31px "Dela Gothic One", sans-serif'; g.fillText('GIẪM CỎ', 128, 98); }), o = solid([bit(box(0.07, 1.15, 0.05), '#7a5236', [0, 0.5, -0.03]), bit(box(0.86, 0.46, 0.05), '#7a5236', [0, 1.1, 0])]), f = new THREE.Mesh(bit(new THREE.PlaneGeometry(0.8, 0.4), '#ffffff', [0, 1.1, 0.03]), propMaterial({ map: t, edge: -0.6 })); o.add(f); return o; },
  bread: () => solid([bit(ball(0.2, 14, 8), '#dd9a4b', [0, 0, 0], [0, 0, 0], [1.25, 0.42, 0.5]), bit(box(0.4, 0.03, 0.1), '#6fae3c', [0, 0.02, 0.07], [0.4, 0, 0]), bit(box(0.3, 0.022, 0.1), '#f2603c', [0.02, 0.045, 0.075], [0.4, 0, 0])]),
  book: () => solid([bit(box(0.34, 0.44, 0.09), '#2f5fa8'), bit(box(0.31, 0.4, 0.1), '#fff6e6', [0.025, 0, 0]), bit(box(0.2, 0.05, 0.1), '#ffc53a', [-0.02, 0.1, 0.004])]),
  net: () => { const t = canvasTexture(256, 256, (g) => { g.strokeStyle = 'rgba(255,246,230,.95)'; g.lineWidth = 5; for (let i = -8; i <= 16; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 256, 256); g.moveTo(i * 32, 0); g.lineTo(i * 32 - 256, 256); g.stroke(); } g.lineWidth = 12; g.strokeStyle = '#ffc53a'; g.strokeRect(6, 6, 244, 244); }, { premul: true }); const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.3, 8, 6), decalMaterial(t)); m.renderOrder = 4; const o = new THREE.Group(); o.add(m); return o; },
  bench: () => { const b: G[] = [bit(box(5.4, 0.07, 0.42), '#c98a4e', [0, 0.365, 0]), bit(box(5.4, 0.05, 0.05), '#a86d38', [0, 0.31, 0.17])]; for (const x of [-2.4, -0.8, 0.8, 2.4]) b.push(bit(box(0.09, 0.34, 0.34), '#7a5236', [x, 0.17, 0])); return solid(b); },
  boat: () => { const h = new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2); return solid([bit(h, '#8a5a34', [0, 0.42, 0], [0, 0, 0], [0.5, 0.36, 1.25]), bit(rod(1, 1, 0.02, 18), '#b57b47', [0, 0.33, 0], [0, 0, 0], [0.47, 1, 1.2]), bit(box(0.9, 0.05, 0.16), '#d99a5b', [0, 0.42, 0.25]), bit(rod(0.022, 0.022, 1.9, 8), '#e0b071', [0.5, 0.75, 0], [0.5, 0, 0.35]), bit(box(0.16, 0.4, 0.03), '#e0b071', [0.86, 0.02, 0.5], [0.5, 0, 0.35])]); },
  glove: () => solid([bit(ball(0.14), '#ffc53a', [0, 0, 0], [0, 0, 0], [1, 1.1, 0.6])]),

  // ----- Đồi Chè -----
  cup: () => solid([bit(rod(0.085, 0.055, 0.11, 16), '#fffaf0'), bit(rod(0.076, 0.076, 0.006, 16), '#8fae3a', [0, 0.056, 0]), bit(new THREE.TorusGeometry(0.084, 0.008, 6, 18), '#3f7d4a', [0, 0.054, 0], [Math.PI / 2, 0, 0]), bit(rod(0.11, 0.075, 0.016, 16), '#f2e6d0', [0, -0.062, 0])]),
  pot: () => solid([bit(ball(0.17, 16, 12), '#a5552b', [0, 0, 0], [0, 0, 0], [1.08, 0.86, 1.08]), bit(rod(0.075, 0.09, 0.03, 14), '#7d3d1e', [0, 0.14, 0]), bit(ball(0.026, 8, 6), '#ffc53a', [0, 0.175, 0]), bit(rod(0.018, 0.036, 0.19, 10), '#a5552b', [0.21, 0.045, 0], [0, 0, -0.95]), bit(new THREE.TorusGeometry(0.095, 0.017, 6, 14, Math.PI * 1.1), '#7d3d1e', [-0.18, 0.0, 0], [0, 0, Math.PI * 0.45])]),
  basket: () => { const b: G[] = [bit(rod(0.25, 0.16, 0.46, 14), '#c99a55'), bit(new THREE.TorusGeometry(0.25, 0.024, 6, 18), '#8a6230', [0, 0.23, 0], [Math.PI / 2, 0, 0]), bit(new THREE.TorusGeometry(0.21, 0.016, 6, 18), '#8a6230', [0, 0.04, 0], [Math.PI / 2, 0, 0])]; for (let i = 0; i < 9; i++) b.push(bit(ball(0.075, 7, 5), i % 2 ? '#5f9a45' : '#7fb556', [Math.cos(i * 2.4) * 0.13, 0.25 + (i % 3) * 0.03, Math.sin(i * 2.4) * 0.13], [i, i, 0], [1, 0.6, 1.3])); return solid(b); },
  nonla: () => { const b: G[] = [bit(new THREE.ConeGeometry(1, 0.62, 40, 1), '#f0dca8', [0, 0.31, 0])]; for (let i = 1; i < 7; i++) { const k = i / 7; b.push(bit(new THREE.TorusGeometry(k * 1.004, 0.008, 5, 44), '#cfae6a', [0, 0.62 * (1 - k), 0], [Math.PI / 2, 0, 0])); } b.push(bit(new THREE.TorusGeometry(1, 0.02, 6, 48), '#b98a44', [0, 0.01, 0], [Math.PI / 2, 0, 0]), bit(ball(0.05, 8, 6), '#e2574c', [0, 0.62, 0])); return solid(b); },

  // ----- Mỏ Than -----
  cart: () => { const b: G[] = [], iron = '#4b5566', dark = '#333b4a'; b.push(bit(box(1.02, 0.08, 1.4), dark, [0, 0.24, 0])); for (const s of [1, -1]) { b.push(bit(box(0.06, 0.46, 1.42), iron, [s * 0.52, 0.48, 0], [0, 0, -s * 0.16]), bit(box(1.04, 0.46, 0.06), iron, [0, 0.48, s * 0.71], [s * 0.12, 0, 0])); for (const z of [0.42, -0.42]) b.push(bit(rod(0.15, 0.15, 0.09, 14), '#7d8796', [s * 0.5, 0.15, z], [0, 0, Math.PI / 2]), bit(rod(0.05, 0.05, 0.12, 10), '#ffc53a', [s * 0.51, 0.15, z], [0, 0, Math.PI / 2])); } b.push(bit(box(1.12, 0.05, 0.05), '#ffc53a', [0, 0.7, 0.75]), bit(box(1.12, 0.05, 0.05), '#ffc53a', [0, 0.7, -0.75])); for (let i = 0; i < 6; i++) b.push(lump(0.13, i % 2 ? '#2b2d38' : '#3b3e4c', [-0.34 + (i % 3) * 0.33, 0.4, i < 3 ? 0.5 : -0.5], i + 1)); return solid(b); },
  rails: () => { const b: G[] = []; for (const s of [1, -1]) b.push(bit(box(0.06, 0.05, 8), '#8d98a8', [s * 0.5, 0.055, 0])); for (let i = 0; i < 11; i++) b.push(bit(box(1.4, 0.04, 0.2), '#7a5236', [0, 0.02, -3.75 + i * 0.75])); return solid(b); },
  cavein: () => { const b: G[] = [], wood = '#8a5f38'; for (const s of [1, -1]) b.push(bit(box(0.2, 2.3, 0.22), wood, [s * 1.02, 1.15, 0], [0, 0, s * 0.05])); b.push(bit(box(2.5, 0.24, 0.26), '#a07042', [0, 2.34, 0], [0, 0, 0.05])); const P: [number, number, number, string][] = [[-0.6, 0.34, 0.4, '#5c6270'], [0.1, 0.3, 0.36, '#6d7484'], [0.68, 0.36, 0.38, '#50566a'], [-0.3, 0.92, 0.38, '#6d7484'], [0.42, 0.95, 0.4, '#5c6270'], [-0.68, 1.42, 0.3, '#50566a'], [0.02, 1.5, 0.34, '#6d7484'], [0.66, 1.55, 0.3, '#5c6270'], [-0.3, 1.98, 0.24, '#5c6270'], [0.34, 2.02, 0.24, '#50566a']]; P.forEach(([x, y, r, c], i) => b.push(lump(r, c, [x, y, (i % 3) * 0.08], i + 1))); return solid(b); },
  beam: () => { const o = new THREE.Group(), g = new THREE.CylinderGeometry(0.95, 0.09, 3.4, 26, 1, true); { const u = g.attributes.uv!; for (let i = 0; i < u.count; i++) u.setY(i, 1 - u.getY(i)); } g.translate(0, 1.7, 0); g.rotateX(Math.PI / 2); o.add(glow(g, '#ffe9a0', 0.75), solid([bit(rod(0.085, 0.07, 0.1, 14), '#3a4256', [0, 0, -0.02], [Math.PI / 2, 0, 0]), bit(rod(0.07, 0.07, 0.03, 14), '#fff6c8', [0, 0, 0.05], [Math.PI / 2, 0, 0])])); return o; },
  shovel: () => solid([bit(rod(0.02, 0.02, 1.15, 8), '#a07042', [0, 0, 0]), bit(box(0.26, 0.32, 0.035), '#7d8796', [0, 0.7, 0.02], [0.2, 0, 0]), bit(box(0.2, 0.035, 0.035), '#6b4a34', [0, -0.58, 0]), lump(0.09, '#2b2d38', [0, 0.72, 0.08], 2), lump(0.07, '#3b3e4c', [0.06, 0.8, 0.07], 4)]),
  drill: () => { const b: G[] = [bit(new THREE.ConeGeometry(0.2, 0.62, 16), '#aab4c4', [0, 0, 0.32], [Math.PI / 2, 0, 0]), bit(rod(0.22, 0.22, 0.12, 16), '#ffc53a', [0, 0, -0.04], [Math.PI / 2, 0, 0])]; for (let i = 0; i < 16; i++) { const k = i / 16, a = k * TAU * 2.4, r = 0.19 * (1 - k) + 0.015; b.push(bit(ball(0.032 * (1.2 - k), 6, 5), '#5d6b7d', [Math.cos(a) * r, Math.sin(a) * r, 0.04 + k * 0.56])); } return solid(b); },
  furnace: () => { const leaf = (s: number): THREE.Group => { const b: G[] = [bit(box(3.7, 2.5, 0.16), '#5d6676', [s * 1.85, 1.25, 0]), bit(box(3.5, 0.16, 0.22), '#3f4757', [s * 1.85, 0.62, 0]), bit(box(3.5, 0.16, 0.22), '#3f4757', [s * 1.85, 1.86, 0]), bit(rod(0.2, 0.2, 0.2, 16), '#ffc53a', [s * 0.38, 1.24, 0.1], [Math.PI / 2, 0, 0])]; for (let i = 0; i < 6; i++) for (const y of [0.18, 2.3]) b.push(bit(ball(0.05, 7, 5), '#c9d2df', [s * (0.4 + i * 0.6), y, 0.1])); return solid(b); }; const o = new THREE.Group(), l = leaf(1), r = leaf(-1); l.name = 'l'; r.name = 'r'; o.add(l, r); return o; },

  // ----- Học viện Ánh Đèn -----
  carpet: () => solid([bit(box(1.5, 0.03, 7.6), '#c8202f', [0, 0.02, 3.8]), bit(box(0.09, 0.034, 7.6), '#ffc53a', [0.66, 0.021, 3.8]), bit(box(0.09, 0.034, 7.6), '#ffc53a', [-0.66, 0.021, 3.8]), bit(rod(0.1, 0.1, 1.54, 12), '#a01624', [0, 0.1, 7.6], [0, 0, Math.PI / 2])]),
  disc: () => { const b: G[] = [bit(rod(1.15, 1.2, 0.12, 30), '#5b3a96', [0, 0.06, 0]), bit(rod(1.02, 1.02, 0.02, 30), '#ffcf5a', [0, 0.125, 0]), bit(rod(0.72, 0.72, 0.02, 26), '#e2478a', [0, 0.133, 0]), bit(rod(0.4, 0.4, 0.02, 22), '#fff6e6', [0, 0.141, 0])]; for (let i = 0; i < 12; i++) b.push(bit(ball(0.055, 8, 6), i % 2 ? '#fff6c8' : '#ff9a3c', [Math.cos((i / 12) * TAU) * 1.12, 0.13, Math.sin((i / 12) * TAU) * 1.12])); return solid(b); },
  camera: () => solid([bit(box(0.34, 0.22, 0.13), '#2b2d38'), bit(box(0.34, 0.07, 0.135), '#8d98a8', [0, 0.05, 0]), bit(rod(0.085, 0.085, 0.13, 16), '#1b1d27', [0.02, -0.01, 0.12], [Math.PI / 2, 0, 0]), bit(rod(0.06, 0.06, 0.02, 14), '#8fd0ff', [0.02, -0.01, 0.19], [Math.PI / 2, 0, 0]), bit(box(0.1, 0.07, 0.07), '#fff6c8', [-0.1, 0.15, 0.02]), bit(rod(0.022, 0.022, 0.03, 8), '#e2478a', [0.12, 0.125, 0])]),
  pad: () => solid([bit(box(0.26, 0.34, 0.02), '#fff6e6'), bit(box(0.27, 0.05, 0.026), '#e2478a', [0, 0.16, 0]), bit(box(0.16, 0.012, 0.024), '#5b3a96', [0, 0.03, 0], [0, 0, 0.22]), bit(box(0.13, 0.012, 0.024), '#5b3a96', [0.02, -0.03, 0], [0, 0, -0.2]), bit(rod(0.012, 0.012, 0.24, 8), '#ffc53a', [0.13, 0, 0.06], [0.7, 0, -0.5])]),
  clapper: () => { const b: G[] = [bit(box(0.52, 0.36, 0.03), '#22182c'), bit(box(0.4, 0.02, 0.034), '#fff6e6', [0, 0.05, 0]), bit(box(0.4, 0.02, 0.034), '#fff6e6', [0, -0.05, 0])]; for (const [y, r] of [[0.21, 0], [0.31, 0.26]] as const) for (let i = 0; i < 6; i++) b.push(bit(box(0.09, 0.07, 0.036), i % 2 ? '#fff6e6' : '#22182c', [-0.22 + i * 0.088, y + (i - 0.5) * 0.088 * Math.tan(r) * 0.9, 0], [0, 0, r])); return solid(b); },
  decoyA: () => solid([bit(ball(0.125, 14, 10), '#ff8ec0'), bit(new THREE.TorusGeometry(0.126, 0.012, 5, 18), '#ffffff')]), decoyB: () => solid([bit(ball(0.125, 14, 10), '#8fe0ff'), bit(new THREE.TorusGeometry(0.126, 0.012, 5, 18), '#ffffff')]),
  curtain: () => { const b: G[] = []; for (let i = 0; i < 19; i++) b.push(bit(rod(0.21, 0.25, 2.6, 8), i % 2 ? '#a81a30' : '#c8243c', [-3.78 + i * 0.42, 1.3, (i % 2) * 0.05])); b.push(bit(box(8.2, 0.34, 0.3), '#ffc53a', [0, 2.62, 0]), bit(box(8.1, 0.12, 0.36), '#ffc53a', [0, 0.12, 0])); return solid(b); },

  // ----- Đỉnh Tháp -----
  compass: () => solid([bit(rod(0.035, 0.02, 2.1, 10), '#aab4c4', [0.27, 1.05, 0], [0, 0, 0.26]), bit(rod(0.035, 0.02, 2.1, 10), '#aab4c4', [-0.27, 1.05, 0], [0, 0, -0.26]), bit(rod(0.09, 0.09, 0.14, 14), '#2f5fa8', [0, 2.1, 0], [Math.PI / 2, 0, 0]), bit(rod(0.026, 0.026, 0.3, 8), '#2f5fa8', [0, 2.32, 0]), bit(box(0.4, 0.05, 0.05), '#ffc53a', [0, 1.35, 0]), bit(rod(0.028, 0.006, 0.2, 8), '#e2574c', [0.555, 0.08, 0], [0, 0, 0.26])]),
  sums: () => { const o = solid([bit(box(1.6, 1.06, 0.07), '#7a5236', [0, 1.5, 0]), bit(box(0.08, 1.7, 0.06), '#7a5236', [-0.5, 0.6, -0.06], [0.1, 0, 0]), bit(box(0.08, 1.7, 0.06), '#7a5236', [0.5, 0.6, -0.06], [0.1, 0, 0]), bit(box(1.2, 0.05, 0.12), '#a07042', [0, 0.95, 0.06])]); o.add(board(1.46, 0.92, 420, (g, W, H) => { g.fillStyle = '#2f5d50'; g.fillRect(0, 0, W, H); g.fillStyle = '#f7fff4'; g.font = FONT(66); g.fillText('7 × 8 + 9', W / 2, H * 0.36); g.font = FONT(88); g.fillText('= ?', W / 2, H * 0.72); }, 1.5, 0.042)); return o; },
  ruler: () => { const o = solid([bit(box(1, 0.05, 0.62), '#ffd98a', [0.5, 0.03, 0])]), m = board(1, 0.62, 1024, (g, W, H) => { g.fillStyle = '#ffe2a0'; g.fillRect(0, 0, W, H); g.fillStyle = '#4a3222'; for (let i = 0; i <= 60; i++) g.fillRect((i / 60) * W - 2, 0, 4, i % 10 === 0 ? H * 0.46 : i % 5 === 0 ? H * 0.32 : H * 0.2); g.font = FONT(120); for (let i = 1; i < 6; i++) g.fillText(String(i * 5), (i / 6) * W, H * 0.72); }, 0, 0); m.rotation.x = -Math.PI / 2; m.position.set(0.5, 0.058, 0); o.add(m); return o; },
  library: () => { const o = solid([bit(box(0.07, 1.15, 0.05), '#2f4a78', [0, 0.5, -0.03]), bit(box(1.06, 0.56, 0.05), '#2f4a78', [0, 1.14, 0])]); o.add(board(1, 0.5, 300, (g, W, H) => { g.fillStyle = '#eef4ff'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f4a78'; g.font = FONT(46); g.fillText('THƯ VIỆN', W / 2, H * 0.33); g.font = FONT(25); g.fillText('ĐI NHẸ NÓI KHẼ', W / 2, H * 0.71); }, 1.14, 0.03)); return o; },
  arrow: () => solid([bit(new THREE.ConeGeometry(0.2, 0.32, 4), '#e2574c', [0, 0.16, 0], [Math.PI, 0.78, 0]), bit(box(0.12, 0.42, 0.12), '#e2574c', [0, 0.5, 0], [0, 0.78, 0])]),
  answers: () => { const o = solid([bit(box(5.4, 2.5, 0.06), '#d9e2f2', [0, 1.35, 0])]); o.add(board(5.3, 2.4, 640, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.strokeStyle = '#a9c4ee'; g.lineWidth = 3; for (let y = 40; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.fillStyle = '#ef8a8a'; g.fillRect(64, 0, 4, H); g.fillStyle = '#2f4a78'; g.font = FONT(64); g.fillText('ĐÁP ÁN', W * 0.42, H * 0.36); g.font = FONT(40); g.fillText('Góc này nè', W * 0.42, H * 0.68); g.strokeStyle = g.fillStyle = '#e2322b'; g.lineWidth = 9; g.beginPath(); g.ellipse(W * 0.83, H * 0.46, 70, 62, -0.15, 0, TAU); g.stroke(); g.font = FONT(76); g.fillText('10', W * 0.83, H * 0.48); }, 1.35, 0.04)); return o; },

  // ----- Cúp và buổi tập -----
  cupGold: () => solid([bit(rod(0.15, 0.2, 0.09, 18), '#7a4a2a', [0, 0.045, 0]), bit(rod(0.035, 0.07, 0.2, 12), '#e8a92c', [0, 0.18, 0]), bit(ball(0.2, 18, 14), '#ffc93a', [0, 0.44, 0], [0, 0, 0], [1, 1.14, 1]), bit(ball(0.024, 7, 5), '#a86a14', [0.07, 0.6, 0.12]), bit(ball(0.024, 7, 5), '#a86a14', [-0.07, 0.6, 0.12]), bit(ball(0.028, 7, 5), '#a86a14', [0, 0.52, 0.185]), bit(new THREE.TorusGeometry(0.1, 0.02, 6, 14, Math.PI * 1.2), '#ffc93a', [0.24, 0.44, 0], [0, 0, -Math.PI * 0.6]), bit(new THREE.TorusGeometry(0.1, 0.02, 6, 14, Math.PI * 1.2), '#ffc93a', [-0.24, 0.44, 0], [0, 0, Math.PI * 0.4]), bit(ball(0.1, 8, 6), '#5f9a45', [0.07, 0.72, 0], [0, 0, -0.9], [0.5, 1.6, 0.4]), bit(ball(0.1, 8, 6), '#7fb556', [-0.07, 0.72, 0], [0, 0, 0.9], [0.5, 1.6, 0.4])]),
  cone: () => solid([bit(new THREE.ConeGeometry(0.17, 0.46, 16), '#ff7a3c', [0, 0.25, 0]), bit(rod(0.105, 0.128, 0.09, 16), '#fff6e6', [0, 0.23, 0]), bit(box(0.42, 0.04, 0.42), '#e2573c', [0, 0.02, 0])]),
  coconut: () => solid([bit(ball(0.17, 16, 12), '#8a5a34', [0, 0, 0], [0, 0, 0], [1, 1.1, 1]), bit(ball(0.024, 7, 5), '#3a2620', [0.055, 0.1, 0.125]), bit(ball(0.024, 7, 5), '#3a2620', [-0.055, 0.1, 0.125]), bit(ball(0.028, 7, 5), '#3a2620', [0, 0.02, 0.165]), bit(ball(0.06, 8, 6), '#7fb556', [0, 0.18, 0], [0, 0, 0], [1, 0.4, 1])]),
  potBig: () => solid([bit(rod(0.34, 0.3, 0.36, 22), '#aab4c4', [0, 0.3, 0]), bit(rod(0.31, 0.31, 0.02, 22), '#c98a4a', [0, 0.47, 0]), bit(new THREE.TorusGeometry(0.345, 0.024, 6, 26), '#7d8796', [0, 0.48, 0], [Math.PI / 2, 0, 0]), bit(new THREE.TorusGeometry(0.07, 0.018, 6, 12), '#7d8796', [0.38, 0.36, 0]), bit(new THREE.TorusGeometry(0.07, 0.018, 6, 12), '#7d8796', [-0.38, 0.36, 0]), bit(rod(0.016, 0.016, 0.5, 8), '#a07042', [0.12, 0.66, 0], [0, 0, -0.5]), bit(box(0.5, 0.1, 0.08), '#7a4a2a', [0, 0.05, 0.12]), bit(box(0.5, 0.1, 0.08), '#7a4a2a', [0, 0.05, -0.12])]),
  fish: () => solid([bit(ball(0.13, 16, 10), '#7f9fc4', [0, 0, 0], [0, 0, 0], [2.3, 0.95, 0.6]), bit(ball(0.12, 14, 8), '#e6eef6', [0.01, -0.03, 0], [0, 0, 0], [2.1, 0.7, 0.58]), bit(new THREE.ConeGeometry(0.13, 0.17, 4), '#4d6e98', [-0.35, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 0.25]), bit(new THREE.ConeGeometry(0.06, 0.12, 4), '#4d6e98', [0.02, 0.14, 0], [0, 0, 0.5], [1, 1, 0.3]), bit(ball(0.026, 8, 6), '#ffffff', [0.2, 0.03, 0.062]), bit(ball(0.014, 7, 5), '#22182c', [0.206, 0.03, 0.082])]),
  bucket: () => solid([bit(rod(0.22, 0.16, 0.36, 16), '#4aa3d8', [0, 0.18, 0]), bit(new THREE.TorusGeometry(0.22, 0.02, 6, 18), '#2f7fb0', [0, 0.36, 0], [Math.PI / 2, 0, 0]), bit(rod(0.19, 0.19, 0.01, 16), '#2b3a4a', [0, 0.35, 0])]),
};

/** Kho đạo cụ: dựng khi cần lần đầu, dùng xong ẩn đi. */
export class PropBox {
  readonly group = new THREE.Group();
  private readonly pool = new Map<PropId, THREE.Object3D>();
  readonly dog = new DogView();
  constructor() { this.group.add(this.dog.root); }
  get(id: PropId): THREE.Object3D { let o = this.pool.get(id); if (!o) { o = BUILD[id](); o.traverse((c) => { c.frustumCulled = false; }); this.pool.set(id, o); this.group.add(o); } o.visible = true; return o; }
  hide(id: PropId): void { const o = this.pool.get(id); if (o) o.visible = false; }
  clear(): void { for (const o of this.pool.values()) o.visible = false; }
}

/** Con Vện: chó vàng của chú Tư, tai cụp, đuôi vẫy, đeo khăn đỏ. */
export class DogView {
  readonly root = new THREE.Group();
  private readonly legs: THREE.Object3D[] = []; private readonly tail: THREE.Object3D; private readonly head = new THREE.Group(); private readonly body: THREE.Object3D;
  constructor() {
    const fur = '#dc9a4a', pale = '#fbe6c2', dark = '#3a2620';
    this.body = solid([bit(ball(0.2, 14, 10), fur, [0, 0.42, 0], [0, 0, 0], [0.92, 0.95, 1.75]), bit(ball(0.17, 12, 8), pale, [0, 0.36, 0.1], [0, 0, 0], [0.86, 0.8, 1.5]), bit(new THREE.TorusGeometry(0.15, 0.04, 6, 14), '#e23b2e', [0, 0.52, 0.3], [0.9, 0, 0]), bit(ball(0.09, 10, 6), '#b9772f', [0.09, 0.53, -0.1], [0, 0, 0], [1, 0.5, 1.3])]);
    this.head.add(solid([bit(ball(0.165, 14, 10), fur, [0, 0, 0], [0, 0, 0], [1, 0.95, 1]), bit(ball(0.095, 12, 8), pale, [0, -0.045, 0.14], [0, 0, 0], [0.95, 0.78, 1.25]), bit(ball(0.036, 8, 6), dark, [0, -0.005, 0.255]), bit(ball(0.03, 8, 6), dark, [0.068, 0.045, 0.135]), bit(ball(0.03, 8, 6), dark, [-0.068, 0.045, 0.135]), bit(ball(0.07, 10, 6), '#a8662a', [0.15, 0.05, -0.02], [0, 0, -0.5], [0.45, 1.35, 0.8]), bit(ball(0.07, 10, 6), '#a8662a', [-0.15, 0.05, -0.02], [0, 0, 0.5], [0.45, 1.35, 0.8])]));
    this.tail = solid([bit(rod(0.018, 0.045, 0.3, 8), fur, [0, 0.14, 0]), bit(ball(0.045, 8, 6), pale, [0, 0.3, 0])]); this.tail.position.set(0, 0.5, -0.32); this.head.position.set(0, 0.66, 0.4);
    this.root.add(this.body, this.head, this.tail);
    for (const [x, z] of [[0.1, 0.22], [-0.1, 0.22], [0.1, -0.24], [-0.1, -0.24]] as const) { const l = solid([bit(rod(0.05, 0.038, 0.3, 8), fur, [0, -0.15, 0]), bit(ball(0.05, 8, 6), pale, [0, -0.3, 0.015], [0, 0, 0], [1, 0.7, 1.2])]); l.position.set(x, 0.34, z); this.legs.push(l); this.root.add(l); }
    this.root.traverse((o) => { o.frustumCulled = false; }); this.root.visible = false; this.root.scale.setScalar(1.25);
  }
  /** Ngồi bệt: ngực ngẩng lên, chân sau gập ra trước, đuôi quét đất. */
  private sit(on: boolean): void {
    this.body.position.set(0, on ? 0.05 : 0, on ? 0.23 : 0); this.head.position.set(0, on ? 0.76 : 0.66, on ? 0.15 : 0.4); this.tail.position.set(0, on ? 0.13 : 0.5, on ? -0.27 : -0.32);
    this.legs.forEach((l, i) => { if (i > 1) l.position.set(i % 2 ? -0.13 : 0.13, on ? 0.1 : 0.34, on ? -0.14 : -0.24); else l.position.set(i ? -0.1 : 0.1, on ? 0.36 : 0.34, on ? 0.19 : 0.22); });
  }
  private low = false;
  update(d: Dog, x: number, z: number, h: number, t: number, sit = false): void {
    if (sit !== this.low) { this.low = sit; this.sit(sit); }
    this.root.visible = d.on; if (!d.on) return; const a = d.phase * TAU, run = Math.min(1, d.speed / 6); this.root.position.set(x, Math.abs(Math.sin(a)) * 0.12 * run, z); this.root.rotation.y = h;
    this.body.rotation.x = Math.sin(a) * 0.14 * run; this.head.rotation.set(-0.1 + Math.sin(a + 0.8) * 0.12 * run, 0, d.has ? Math.sin(t * 16) * 0.12 : 0); this.tail.rotation.set(-0.7, 0, Math.sin(t * 22) * 0.7);
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(a + (i > 1 ? 2.2 : 0) + (i % 2) * 0.5) * 0.95 * run; });
    if (sit) { this.body.rotation.x = -0.78; this.head.rotation.set(-0.16 + Math.sin(t * 1.3) * 0.08, Math.sin(t * 0.9) * 0.35, Math.sin(t * 0.7) * 0.12); this.tail.rotation.set(-1.75, 0, Math.sin(t * 13) * 0.6); this.legs.forEach((l, i) => { l.rotation.x = i > 1 ? -1.42 : 0.06; }); }
  }
}

export type GearId = 'nonla' | 'helmet' | 'shades' | 'glasses';
/** Phụ kiện đội đầu của từng trường, vẽ gộp cả đội trong vài lệnh. Gốc tọa độ là tâm đầu, mặt nhìn về +Z. */
/** Số mảnh đầu tiên được viền mực; gọng kính mảnh mà viền thì thành cục đen. */
const INKED: Record<GearId, number> = { nonla: 1, helmet: 2, shades: 0, glasses: 0 };
const GEAR: Record<GearId, () => G[]> = {
  nonla: () => { const b: G[] = [bit(new THREE.ConeGeometry(0.3, 0.2, 26, 1), '#f3e2b4', [0, 0.17, -0.015], [-0.1, 0, 0])]; for (let i = 1; i < 5; i++) b.push(bit(new THREE.TorusGeometry(0.06 * i, 0.003, 4, 26), '#dcc185', [0, 0.27 - i * 0.04 + 0.003 * i, -0.015 - 0.002 * i], [Math.PI / 2 - 0.1, 0, 0])); b.push(bit(new THREE.TorusGeometry(0.3, 0.008, 5, 30), '#b98a44', [0, 0.072, -0.006], [Math.PI / 2 - 0.1, 0, 0])); return b; },
  helmet: () => [bit(new THREE.SphereGeometry(0.168, 20, 10, 0, TAU, 0, Math.PI / 2), '#ffb62e', [0, 0.062, -0.012], [-0.08, 0, 0], [1, 0.92, 1.08]), bit(rod(0.19, 0.196, 0.018, 24), '#f0a01c', [0, 0.066, 0.008], [-0.08, 0, 0], [0.94, 1, 1.12]), bit(box(0.045, 0.03, 0.31), '#ffd070', [0, 0.205, -0.015], [-0.08, 0, 0]), bit(rod(0.042, 0.036, 0.045, 14), '#3a4256', [0, 0.13, 0.168], [Math.PI / 2 - 0.08, 0, 0]), bit(rod(0.034, 0.034, 0.012, 14), '#fffbe0', [0, 0.132, 0.193], [Math.PI / 2 - 0.08, 0, 0])],
  shades: () => { const b: G[] = []; for (const s of [1, -1]) { const S = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, r = i % 2 ? 0.026 : 0.05; if (i) S.lineTo(Math.cos(a) * r, -Math.sin(a) * r); else S.moveTo(Math.cos(a) * r, -Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(S, { depth: 0.012, bevelEnabled: false }); b.push(bit(g, '#ff4f9a', [s * 0.05, 0.1, 0.14], [-0.35, s * 0.3, 0], [1.12, 1.12, 1])), b.push(bit(new THREE.CircleGeometry(0.03, 14), '#4a1f66', [s * 0.0535, 0.105, 0.1545], [-0.35, s * 0.3, 0])); b.push(bit(box(0.006, 0.01, 0.14), '#ff4f9a', [s * 0.108, 0.09, 0.075], [0, s * 0.16, 0])); } b.push(bit(box(0.03, 0.01, 0.01), '#ff4f9a', [0, 0.092, 0.152])); return b; },
  glasses: () => { const b: G[] = []; for (const s of [1, -1]) b.push(bit(new THREE.TorusGeometry(0.0335, 0.0046, 6, 24), '#2f4a78', [s * 0.0445, -0.046, 0.101], [0, s * 0.24, 0]), bit(box(0.0045, 0.007, 0.125), '#26324e', [s * 0.0885, -0.038, 0.034], [0, s * 0.13, 0])); b.push(bit(box(0.024, 0.006, 0.006), '#2f4a78', [0, -0.041, 0.108])); return b; },
};
/** Một lô phụ kiện: đặt ma trận theo khớp đầu của từng người, mỗi khung hình. */
export class Gear {
  readonly group = new THREE.Group(); private readonly parts: THREE.InstancedMesh[] = []; private n = 0;
  constructor(id: GearId, max: number) {
    mat ??= propMaterial({ edge: 0.02 }); cast ??= casterMaterial(); const g = mergeGeometries(GEAR[id]())!, k = INKED[id], edge = k ? mergeGeometries(GEAR[id]().slice(0, k)) : null;
    for (const [m, layer, geo] of [[mat, 0, g], ...(edge ? [[gearInk(), 0, edge]] : []), [cast, 1, g]] as [THREE.ShaderMaterial, number, THREE.BufferGeometry][]) { const o = new THREE.InstancedMesh(geo, m, max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; if (layer) o.layers.set(layer); this.parts.push(o); this.group.add(o); }
  }
  begin(): void { this.n = 0; }
  add(m: THREE.Matrix4): void { for (const p of this.parts) p.setMatrixAt(this.n, m); this.n++; }
  end(): void { for (const p of this.parts) { p.count = this.n; p.visible = this.n > 0; p.instanceMatrix.needsUpdate = true; } }
}
let gink: THREE.ShaderMaterial | null = null;
const gearInk = (): THREE.ShaderMaterial => (gink ??= new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { uRes: light.uRes },
  vertexShader: `uniform vec2 uRes; void main() { mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
#endif
  vec4 v = viewMatrix * m * vec4(position, 1.), c = projectionMatrix * v; vec2 n = normalize((mat3(viewMatrix) * mat3(m) * normal).xy * uRes.yy + 1e-5); c.xy += n * min(2.1, 11. / max(.6, -v.z)) * 2. / uRes * c.w; gl_Position = c; }`,
  fragmentShader: `void main() { gl_FragColor = vec4(.13, .09, .17, 1.); }`,
}));
