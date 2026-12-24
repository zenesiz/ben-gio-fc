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
function bit(g: G, color: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]): G {
  const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') q.deleteAttribute(k);
  q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
  const n = q.attributes.position!.count, a = new Float32Array(n * 4), c = hex(color); for (let i = 0; i < n; i++) a.set([c[0], c[1], c[2], 0], i * 4); q.setAttribute('aColor', new THREE.BufferAttribute(a, 4)); return q;
}
const box = (x: number, y: number, z: number): G => new THREE.BoxGeometry(x, y, z);
const ball = (r: number, w = 12, h = 8): G => new THREE.SphereGeometry(r, w, h);
const rod = (r0: number, r1: number, h: number, n = 14): G => new THREE.CylinderGeometry(r0, r1, h, n);

const ink = (px = 2.6): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: { uRes: light.uRes },
  vertexShader: `uniform vec2 uRes; void main() { vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.); vec3 e = normalize(position + 1e-4) * .35 + normal; vec2 n = normalize((mat3(modelViewMatrix) * e).xy * uRes.yy + 1e-5); c.xy += n * ${px.toFixed(1)} * 2. / uRes * c.w; gl_Position = c; }`,
  fragmentShader: `void main() { gl_FragColor = vec4(.13, .09, .17, 1.); }`,
});
let mat: THREE.ShaderMaterial | null = null, line: THREE.ShaderMaterial | null = null, cast: THREE.ShaderMaterial | null = null;
function solid(bits: G[]): THREE.Group {
  mat ??= propMaterial({ edge: 0.02 }); line ??= ink(); cast ??= casterMaterial(); const g = mergeGeometries(bits)!, o = new THREE.Group(), c = new THREE.Mesh(g, cast); c.layers.set(1); o.add(new THREE.Mesh(g, mat), new THREE.Mesh(g, line), c); return o;
}

export type PropId = 'banana' | 'shoe' | 'letter' | 'ticket' | 'shutter' | 'barrier' | 'drum' | 'sign' | 'bread' | 'book' | 'net' | 'boat' | 'glove';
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
  boat: () => { const h = new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2); return solid([bit(h, '#8a5a34', [0, 0.42, 0], [0, 0, 0], [0.5, 0.36, 1.25]), bit(rod(1, 1, 0.02, 18), '#b57b47', [0, 0.33, 0], [0, 0, 0], [0.47, 1, 1.2]), bit(box(0.9, 0.05, 0.16), '#d99a5b', [0, 0.42, 0.25]), bit(rod(0.022, 0.022, 1.9, 8), '#e0b071', [0.5, 0.75, 0], [0.5, 0, 0.35]), bit(box(0.16, 0.4, 0.03), '#e0b071', [0.86, 0.02, 0.5], [0.5, 0, 0.35])]); },
  glove: () => solid([bit(ball(0.14), '#ffc53a', [0, 0, 0], [0, 0, 0], [1, 1.1, 0.6])]),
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
  update(d: Dog, x: number, z: number, h: number, t: number): void {
    this.root.visible = d.on; if (!d.on) return; const a = d.phase * TAU, run = Math.min(1, d.speed / 6); this.root.position.set(x, Math.abs(Math.sin(a)) * 0.12 * run, z); this.root.rotation.y = h;
    this.body.rotation.x = Math.sin(a) * 0.14 * run; this.head.rotation.set(-0.1 + Math.sin(a + 0.8) * 0.12 * run, 0, d.has ? Math.sin(t * 16) * 0.12 : 0); this.tail.rotation.set(-0.7, 0, Math.sin(t * 22) * 0.7);
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(a + (i > 1 ? 2.2 : 0) + (i % 2) * 0.5) * 0.95 * run; });
  }
}
