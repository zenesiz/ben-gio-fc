import * as THREE from 'three';
import { BALL_R, GOAL, PITCH } from '../sim/constants.ts';
import { clamp, lerp } from '../sim/math.ts';
import type { Ball } from '../sim/types.ts';
import { casterMaterial, propMaterial } from './toon.ts';
import { Props } from './props.ts';
import { STATIC_LAYER } from './stadium.ts';
import { canvasTexture, decalMaterial } from './textures.ts';

const CELL = 0.135;

/** Một tấm lưới: lưới điểm nối nhau bằng dây không giãn, mép buộc vào khung. */
class Panel {
  readonly geo = new THREE.BufferGeometry();
  private readonly p: Float32Array;
  private readonly old: Float32Array;
  private readonly rest: Float32Array;
  private readonly pin: Uint8Array;
  private readonly links: Int32Array;
  private readonly len: Float32Array;
  readonly n: THREE.Vector3;

  constructor(nu: number, nv: number, at: (u: number, v: number) => [number, number, number], uvw: (u: number, v: number) => [number, number], normal: THREE.Vector3, slack: number) {
    const cols = nu + 1, count = cols * (nv + 1);
    this.n = normal; this.p = new Float32Array(count * 3); this.pin = new Uint8Array(count);
    const uv = new Float32Array(count * 2), idx: number[] = [], links: number[] = [], len: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * cols + i; this.p.set(at(i / nu, j / nv), k * 3); uv.set(uvw(i / nu, j / nv), k * 2);
      if (i === 0 || i === nu || j === 0 || j === nv) this.pin[k] = 1;
    }
    const d = (a: number, b: number) => Math.hypot(this.p[a * 3]! - this.p[b * 3]!, this.p[a * 3 + 1]! - this.p[b * 3 + 1]!, this.p[a * 3 + 2]! - this.p[b * 3 + 2]!);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const k = j * cols + i;
      if (i < nu) { links.push(k, k + 1); len.push(d(k, k + 1) * slack); }
      if (j < nv) { links.push(k, k + cols); len.push(d(k, k + cols) * slack); }
      if (i < nu && j < nv) idx.push(k, k + 1, k + cols + 1, k, k + cols + 1, k + cols);
    }
    this.links = Int32Array.from(links); this.len = Float32Array.from(len);
    this.old = this.p.slice(); this.rest = this.p.slice();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(idx);
    for (let i = 0; i < 90; i++) this.step(1 / 60, null);
    this.rest.set(this.p);
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, 0), 9);
  }

  /** Căng lại như chưa có bóng nào bay vào. */
  reset(): void { this.p.set(this.rest); this.old.set(this.rest); this.geo.attributes.position!.needsUpdate = true; }
  step(dt: number, b: { x: number; y: number; z: number } | null): number {
    const { p, old, pin, links, len, n } = this, g = -9.8 * dt * dt, damp = Math.exp(-2.6 * dt);
    let move = 0;
    for (let k = 0; k < pin.length; k++) {
      if (pin[k]) continue;
      for (let a = 0; a < 3; a++) {
        const i = k * 3 + a, v = (p[i]! - old[i]!) * damp; old[i] = p[i]!; p[i]! += v + (a === 1 ? g : 0);
        move = Math.max(move, Math.abs(v));
      }
    }
    for (let it = 0; it < 5; it++) {
      if (b) {
        // Bóng đẩy lưới thành hình vòm ôm quanh nó
        for (let k = 0; k < pin.length; k++) {
          if (pin[k]) continue;
          const dx = p[k * 3]! - b.x, dy = p[k * 3 + 1]! - b.y, dz = p[k * 3 + 2]! - b.z, along = dx * n.x + dy * n.y + dz * n.z;
          const rho2 = dx * dx + dy * dy + dz * dz - along * along; if (rho2 > 0.3) continue;
          const need = (BALL_R + 0.03) * Math.sqrt(1 - rho2 / 0.3) - along;
          if (need > 0 && need < 2.2) { p[k * 3]! += n.x * need; p[k * 3 + 1]! += n.y * need; p[k * 3 + 2]! += n.z * need; }
        }
      }
      for (let l = 0; l < len.length; l++) {
        const i = links[l * 2]! * 3, j = links[l * 2 + 1]! * 3, wa = pin[i / 3] ? 0 : 1, wb = pin[j / 3] ? 0 : 1; if (wa + wb === 0) continue;
        const dx = p[j]! - p[i]!, dy = p[j + 1]! - p[i + 1]!, dz = p[j + 2]! - p[i + 2]!, d = Math.hypot(dx, dy, dz); if (d <= len[l]!) continue;
        const f = (d - len[l]!) / d / (wa + wb);
        p[i]! += dx * f * wa; p[i + 1]! += dy * f * wa; p[i + 2]! += dz * f * wa; p[j]! -= dx * f * wb; p[j + 1]! -= dy * f * wb; p[j + 2]! -= dz * f * wb;
      }
    }
    this.geo.attributes.position!.needsUpdate = true;
    return move;
  }
}

/** Khung thành gắn lưới vải thật; lưới chỉ được tính khi có bóng chạm vào. */
export class GoalView {
  readonly group = new THREE.Group();
  private readonly panels: Panel[] = [];
  private awake = 0;
  readonly side: 1 | -1;

  constructor(side: 1 | -1) {
    this.side = side;
    const g = this.group, w = GOAL.hw + GOAL.post, h = GOAL.h + GOAL.post, D0 = GOAL.topDepth, D1 = GOAL.depth;
    g.position.x = PITCH.hl * side; g.rotation.y = side > 0 ? 0 : Math.PI;
    const p = new Props(), white = '#fffaf0', steel = '#cfd5d2';
    for (const s of [-1, 1]) {
      p.cyl(0, 0, s * w, 0.066, 0.066, h + 0.06, white, 12);
      p.cyl(0, h, s * w, 0.03, 0.03, D0, steel, 6, { rz: -Math.PI / 2 });
      p.cyl(D0, h, s * w, 0.03, 0.03, Math.hypot(D1 - D0, h), steel, 6, { rz: -Math.PI + Math.atan2(D1 - D0, h) });
      p.cyl(0, 0.03, s * w, 0.03, 0.03, D1, steel, 6, { rz: -Math.PI / 2 });
    }
    p.cyl(0, h, -w - 0.066, 0.066, 0.066, w * 2 + 0.132, white, 12, { rx: Math.PI / 2 });
    p.cyl(D1, 0.03, -w, 0.03, 0.03, w * 2, steel, 6, { rx: Math.PI / 2 });
    const frame = p.build(propMaterial({ edge: -0.1 }));
    const cast = new THREE.Mesh(frame.mesh.geometry, casterMaterial()); cast.layers.set(STATIC_LAYER);
    frame.mesh.matrixAutoUpdate = true; g.add(frame.mesh, cast);

    const tex = canvasTexture(64, 64, (c) => { c.strokeStyle = '#fffaf0'; c.lineWidth = 7; c.strokeRect(0, 0, 64, 64); }, { repeat: true, aniso: 8, premul: true });
    const mat = decalMaterial(tex, 0.92);
    const L0 = D0, L1 = Math.hypot(D1 - D0, h), L = L0 + L1, bn = new THREE.Vector3(h, D1 - D0, 0).normalize();
    const back = (u: number, v: number): [number, number, number] => { const s = v * L, z = lerp(-w, w, u); if (s <= L0) return [s, h, z]; const t = (s - L0) / L1; return [lerp(D0, D1, t), h * (1 - t), z]; };
    this.panels.push(new Panel(24, 13, back, (u, v) => [(u * w * 2) / CELL, (v * L) / CELL], bn, 1.035));
    for (const s of [-1, 1]) {
      const at = (u: number, v: number): [number, number, number] => [u * lerp(D1, D0, v), v * h, s * w];
      this.panels.push(new Panel(7, 8, at, (u, v) => [(u * lerp(D1, D0, v)) / CELL, (v * h) / CELL], new THREE.Vector3(0, 0, s), 1.03));
    }
    for (const q of this.panels) { const m = new THREE.Mesh(q.geo, mat); m.renderOrder = 2; g.add(m); this.nets.push(m); }
  }
  private readonly nets: THREE.Mesh[] = [];
  /** Máy quay đứng sau lưới thì tạm cất lưới cho thoáng tầm nhìn. */
  veil(on: boolean): void { for (const m of this.nets) m.visible = on; }

  /** Trả lưới về dáng nghỉ, khi chiếu lại từ đầu. */
  reset(): void { for (const q of this.panels) q.reset(); this.awake = 0; }

  /** Bóng ở hệ trục thế giới; đổi về hệ trục khung thành rồi cho lưới phản ứng. */
  update(b: Ball, x: number, y: number, z: number, dt: number): void {
    const lx = (x - PITCH.hl * this.side) * this.side, lz = z * this.side;
    const near = lx > -0.3 && lx < 3.2 && Math.abs(lz) < 5;
    if (near && (b.inNet || b.netPush > 0 || lx > 0.1)) this.awake = 1.6;
    if (this.awake <= 0 || dt <= 0) return;
    this.awake -= dt;
    const h = clamp(dt, 0, 1 / 30), at = { x: lx, y, z: lz };
    for (const q of this.panels) q.step(h, near && lx > 0 ? at : null);
  }
}
