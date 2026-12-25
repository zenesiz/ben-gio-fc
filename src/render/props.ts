import * as THREE from 'three';
import { hex, type RGB } from '../character/loft.ts';

/** Bộ dựng cảnh vật: gom hộp, trụ, chóp, tán lá vào một lưới tĩnh duy nhất và một lưới nét viền. */
export class Props {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private ink: number[] = [];
  private readonly m = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];

  /** Dời gốc tọa độ cho cụm vật thể tiếp theo. */
  at(x: number, y: number, z: number, ry: number, fn: () => void, s = 1): void {
    this.stack.push(this.m.clone());
    this.m.multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeScale(s, s, s));
    fn();
    this.m.copy(this.stack.pop()!);
  }

  geometry(g: THREE.BufferGeometry, c: string | RGB, o: { mat?: THREE.Matrix4; ink?: boolean; sway?: number; top?: string | RGB; smooth?: THREE.Vector3; shade?: (y: number) => number } = {}): void {
    const base: RGB = typeof c === 'string' ? hex(c) : c, top: RGB = o.top ? (typeof o.top === 'string' ? hex(o.top) : o.top) : base;
    const src = g.index ? g.toNonIndexed() : g;
    if (!o.smooth) src.computeVertexNormals();
    const M = o.mat ? this.m.clone().multiply(o.mat) : this.m, N = new THREE.Matrix3().getNormalMatrix(M), mid = o.smooth ? o.smooth.clone().applyMatrix4(this.m) : null; // tâm tròn tính theo gốc của cụm, chưa kể phần dời riêng của mảnh này
    const p = src.attributes.position!, n = src.attributes.normal!, v = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const local = v.y; v.applyMatrix4(M);
      if (mid) q.copy(v).sub(mid).normalize(); else q.fromBufferAttribute(n, i).applyMatrix3(N).normalize();
      this.pos.push(v.x, v.y, v.z); this.nor.push(q.x, q.y, q.z);
      const k = q.y > 0.6 ? top : base, sh = o.shade ? o.shade(local) : 1;
      this.col.push(k[0] * sh, k[1] * sh, k[2] * sh, o.sway ?? 0);
    }
    if (o.ink) {
      const e = new THREE.EdgesGeometry(g, 24).attributes.position!;
      for (let i = 0; i < e.count; i++) { v.fromBufferAttribute(e, i).applyMatrix4(M); this.ink.push(v.x, v.y, v.z); }
    }
  }

  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string | RGB, o: { ry?: number; rz?: number; rx?: number; top?: string | RGB; ink?: boolean } = {}): void {
    const mat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0)).setPosition(x, y + sy / 2, z);
    this.geometry(new THREE.BoxGeometry(sx, sy, sz), c, { mat, ink: o.ink ?? true, ...(o.top ? { top: o.top } : {}) });
  }

  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, c: string | RGB, seg = 10, o: { rx?: number; rz?: number; ink?: boolean } = {}): void {
    const mat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? 0, 0, o.rz ?? 0)).setPosition(x, y, z).multiply(new THREE.Matrix4().makeTranslation(0, h / 2, 0));
    this.geometry(new THREE.CylinderGeometry(r1, r0, h, seg), c, { mat, ink: o.ink ?? false });
  }

  /** Mái dốc hai bên, nóc chạy theo trục x. */
  roof(x: number, y: number, z: number, w: number, h: number, d: number, c: string | RGB): void {
    const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    this.geometry(g, c, { mat: new THREE.Matrix4().makeTranslation(x, y, z), ink: true });
  }

  /** Cụm lá hoặc hoa: khối cầu méo, pháp tuyến mượt, đung đưa theo gió. */
  blob(x: number, y: number, z: number, r: number, c: string | RGB, sway = 0.12, squash = 0.8, detail = 1): void {
    const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), d = p.getZ(i), k = 1 + 0.13 * Math.sin(a * 7.1 / r + x) * Math.sin(b * 6.3 / r + y) * Math.sin(d * 5.7 / r + z);
      p.setXYZ(i, a * k, b * k * squash, d * k);
    }
    this.geometry(g, c, { mat: new THREE.Matrix4().makeTranslation(x, y, z), sway, smooth: new THREE.Vector3(x, y - r * 0.25, z) });
  }

  build(mat: THREE.Material, inkColor = 0x3a2a3c): { mesh: THREE.Mesh; ink: THREE.LineSegments; triangles: number } {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor.map((n) => Math.round(n * 127))), 3, true));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Uint8Array(this.col.map((c) => Math.round(Math.max(0, Math.min(1, c)) * 255))), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((this.pos.length / 3) * 2), 2));
    const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(this.ink, 3));
    const mesh = new THREE.Mesh(g, mat), ink = new THREE.LineSegments(l, new THREE.LineBasicMaterial({ color: inkColor, transparent: true, opacity: 0.55, toneMapped: false }));
    mesh.matrixAutoUpdate = ink.matrixAutoUpdate = false;
    return { mesh, ink, triangles: this.pos.length / 9 };
  }
}
