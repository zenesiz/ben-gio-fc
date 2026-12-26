import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU } from '../sim/math.ts';
import { ball, bit, rod, solid } from './gagProps.ts';
import type { Now } from './venue.ts';

/** Sừng cong như vầng trăng: ống thon dần uốn theo cung. */
function horn(s: 1 | -1): THREE.BufferGeometry { const L: THREE.BufferGeometry[] = [], n = 7; for (let i = 0; i < n; i++) { const a = -0.25 + (i / n) * 2.05, b = -0.25 + ((i + 1) / n) * 2.05, R = 0.5, x0 = Math.sin(a) * R, y0 = -Math.cos(a) * R, x1 = Math.sin(b) * R, y1 = -Math.cos(b) * R, l = Math.hypot(x1 - x0, y1 - y0), g = rod(0.07 * (1 - i / n) + 0.012, 0.07 * (1 - (i + 1) / n) + 0.012, l * 1.08, 8); g.rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); L.push(g); } const g = mergeGeometries(L)!; g.rotateX(-0.72); if (s < 0) g.scale(-1, 1, 1); g.translate(s * 0.13, 0.62, -0.06); if (s < 0 && g.index) { const a = g.index.array as Uint16Array; for (let i = 0; i < a.length; i += 3) { const t = a[i]!; a[i] = a[i + 1]!; a[i + 1] = t; } } return g; }

/** Con trâu của xóm Đồi Chè: đi ngang sân như đi chợ, giữa đường còn đứng gặm cỏ. Trên lưng lúc nào cũng có một con cò. */
export class Buffalo {
  readonly root = new THREE.Group(); private readonly body: THREE.Object3D; private readonly head = new THREE.Group(); private readonly tail: THREE.Object3D; private readonly legs: THREE.Object3D[] = []; private readonly bird = new THREE.Group(); private readonly wings: THREE.Object3D[] = [];
  private nod = 0; private up = 0;
  constructor() {
    const hide = '#6d6470', dark = '#4a4350', pale = '#8f8590', hoof = '#2f2a33';
    this.body = solid([bit(ball(0.62, 18, 12), hide, [0, 1.06, -0.12], [0, 0, 0], [0.86, 0.86, 1.62]), bit(ball(0.5, 16, 10), hide, [0, 1.2, 0.5], [0, 0, 0], [0.88, 0.92, 0.98]), bit(ball(0.5, 14, 10), pale, [0, 0.86, -0.05], [0, 0, 0], [0.84, 0.78, 1.66]), bit(ball(0.33, 14, 10), hide, [0, 1.3, 0.92], [0.42, 0, 0], [0.84, 0.86, 1.42]), bit(new THREE.TorusGeometry(0.3, 0.035, 6, 18), '#d9a53a', [0, 1.24, 1.02], [0.42, 0, 0])]);
    this.head.add(solid([bit(ball(0.25, 14, 10), hide, [0, 0.02, 0.05], [0, 0, 0], [0.92, 1, 1.05]), bit(ball(0.19, 14, 10), hide, [0, -0.1, 0.3], [0.35, 0, 0], [0.92, 0.86, 1.45]), bit(ball(0.15, 12, 8), pale, [0, -0.17, 0.5], [0, 0, 0], [1.05, 0.82, 0.86]), bit(ball(0.026, 8, 6), dark, [0.062, -0.12, 0.62]), bit(ball(0.026, 8, 6), dark, [-0.062, -0.12, 0.62]), bit(ball(0.052, 10, 8), '#fff8ec', [0.155, 0.055, 0.2]), bit(ball(0.052, 10, 8), '#fff8ec', [-0.155, 0.055, 0.2]), bit(ball(0.03, 8, 6), '#1d1820', [0.178, 0.052, 0.236]), bit(ball(0.03, 8, 6), '#1d1820', [-0.178, 0.052, 0.236]), bit(ball(0.12, 10, 6), dark, [0.3, 0, -0.02], [0, 0, -0.28], [1.25, 0.42, 0.7]), bit(ball(0.12, 10, 6), dark, [-0.3, 0, -0.02], [0, 0, 0.28], [1.25, 0.42, 0.7]), bit(horn(1), '#3b343f', [0, 0, 0]), bit(horn(-1), '#3b343f', [0, 0, 0])]));
    this.head.position.set(0, 1.42, 1.26); this.tail = solid([bit(rod(0.03, 0.022, 0.72, 6), hide, [0, -0.36, 0]), bit(ball(0.07, 8, 6), hoof, [0, -0.76, 0], [0, 0, 0], [0.9, 1.7, 0.9])]); this.tail.position.set(0, 1.32, -1.1);
    for (const [x, z] of [[0.3, 0.62], [-0.3, 0.62], [0.3, -0.78], [-0.3, -0.78]] as const) { const l = solid([bit(rod(0.15, 0.1, 0.78, 10), hide, [0, -0.36, 0]), bit(rod(0.11, 0.135, 0.15, 10), hoof, [0, -0.77, 0])]); l.position.set(x, 0.85, z); this.legs.push(l); this.root.add(l); }
    // Con cò trắng đậu trên lưng, trâu chạy là nó bay lên
    this.bird.add(solid([bit(ball(0.1, 12, 8), '#fffdf6', [0, 0.26, 0], [-0.3, 0, 0], [0.8, 0.9, 1.5]), bit(rod(0.022, 0.03, 0.2, 6), '#fffdf6', [0, 0.41, 0.13], [0.2, 0, 0]), bit(ball(0.045, 10, 6), '#fffdf6', [0, 0.52, 0.16]), bit(rod(0.004, 0.016, 0.15, 6), '#f2a03a', [0, 0.505, 0.26], [1.62, 0, 0]), bit(rod(0.009, 0.009, 0.2, 5), '#3a3540', [0.03, 0.09, 0]), bit(rod(0.009, 0.009, 0.2, 5), '#3a3540', [-0.03, 0.09, 0])]));
    for (const s of [1, -1]) { const w = new THREE.Group(); w.add(solid([bit(ball(0.1, 10, 6), '#f3f0e6', [s * 0.13, 0, -0.02], [0, 0, 0], [1.7, 0.16, 0.95])])); w.position.set(s * 0.06, 0.3, 0); this.wings.push(w); this.bird.add(w); }
    this.root.add(this.body, this.head, this.tail, this.bird); this.root.traverse((o) => { o.frustumCulled = false; }); this.root.visible = false; this.root.name = 'trau'; this.root.scale.setScalar(1.12);
  }
  update(n: Now): void {
    const q = n.m?.prank; this.root.visible = !!q && q.id === 'buffalo' && q.on; if (!q || !this.root.visible) { this.up = 0; return; }
    // Lõi trận tính theo tọa độ thật, còn cảnh có thể đang xoay nửa vòng
    const a = q.phase * TAU, run = Math.min(1, q.speed / 6), graze = q.speed < 0.8 ? 1 : 0; this.nod += (graze - this.nod) * Math.min(1, 5 * n.dt); this.root.position.set(q.x * n.s, q.y + Math.abs(Math.sin(a)) * 0.07 * run, q.z * n.s); this.root.rotation.y = q.heading + (n.s < 0 ? Math.PI : 0);
    this.body.rotation.x = Math.sin(a) * 0.05 * run; this.head.position.set(0, 1.42 - this.nod * 0.78, 1.26 + this.nod * 0.16); this.head.rotation.set(-0.02 + this.nod * 0.72 + Math.sin(n.t * 7) * 0.09 * this.nod + Math.sin(a + 0.6) * 0.09 * run, 0, Math.sin(n.t * 2.1) * 0.06); this.tail.rotation.set(-0.14, 0, Math.sin(n.t * 3.4) * 0.5 + (run > 0.6 ? 0.6 * Math.sin(n.t * 12) : 0));
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(a + (i === 0 || i === 3 ? 0 : Math.PI)) * (0.18 + 0.6 * run) * Math.min(1, q.speed / 1.5); }); const fly = q.hits > 0 || q.y > 0.05; this.up += ((fly ? 1 : 0) - this.up) * Math.min(1, (fly ? 2.4 : 1.1) * n.dt);
    this.bird.position.set(Math.sin(n.t * 1.6) * 0.5 * this.up, 1.62 + this.up * 1.5 + Math.sin(n.t * 5) * 0.08 * this.up, -0.28 - this.up * 0.5); this.bird.rotation.y = this.up > 0.1 ? 0 : Math.sin(n.t * 0.5) * 0.9; this.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (this.up > 0.08 ? Math.sin(n.t * 17) * 0.9 : 1.25); });
  }
}
