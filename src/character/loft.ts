import * as THREE from 'three';

export type RGB = readonly [number, number, number];
export type V3 = readonly [number, number, number];

export const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const scale = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

/** Một lát cắt ngang của ống: bầu dục (hoặc bầu dục vuông) có bề trước và bề sau khác nhau. */
export interface Ring {
  p: V3;
  rx: number;
  rf: number;
  rb?: number;
  /** Ma trận 3 trục của lát cắt: ngang, dọc ống, trước. Bỏ trống là lát nằm ngang. */
  axes?: readonly [V3, V3, V3];
  /** Độ vuông: 2 là bầu dục, lớn hơn là vuông hơn. */
  n?: number;
  /** Màu cố định, hoặc hàm theo góc giữa ô và nửa bề rộng ô (dùng với `bands`). */
  col: RGB | ((angle: number, half: number) => RGB);
  /** Hai khớp xương và tỉ lệ của khớp thứ hai. */
  w: readonly [number, number, number];
  sway?: number;
  v?: number;
}

export interface LoftOptions {
  seg: number;
  capStart?: boolean;
  capEnd?: boolean;
  /** Vùng ảnh [u0, v0, u1, v1] phủ quanh ống, đường nối nằm ở góc `seam`. */
  uv?: readonly [number, number, number, number];
  seam?: number;
  part?: number;
  /** Mỗi ô quanh ống mang một màu riêng, ranh giới sắc nét thay vì loang. */
  bands?: boolean;
}

const IDENT: readonly [V3, V3, V3] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const spow = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);

/** Gom nhiều mảnh thành một lưới duy nhất để mỗi nhân vật chỉ tốn một lệnh vẽ. */
export class MeshBuilder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
  bone: number[] = [];
  mixw: number[] = [];
  idx: number[] = [];
  private start = 0;
  private idxStart = 0;
  /** Mức chi tiết: 1 cho nhân vật chính, nhỏ hơn cho người ở xa. */
  readonly detail: number;

  constructor(detail = 1) { this.detail = detail; }

  /** Số cạnh quanh ống sau khi áp mức chi tiết (giữ số chẵn cho đối xứng). */
  sides(n: number): number { return this.detail >= 1 ? n : Math.max(6, Math.round((n * this.detail) / 2) * 2); }

  get count(): number { return this.pos.length / 3; }
  get triangles(): number { return this.idx.length / 3; }

  begin(): void { this.start = this.count; this.idxStart = this.idx.length; }

  vertex(p: V3, c: RGB, w: readonly [number, number, number], sway = 0, u = 0, v = 0, part = 0): number {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(0, 0, 0);
    this.col.push(c[0], c[1], c[2], sway);
    this.uv.push(u, v);
    this.bone.push(w[0], w[1]);
    this.mixw.push(w[2], part);
    return this.count - 1;
  }

  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number): void { this.idx.push(a, b, c, a, c, d); }

  /** Pháp tuyến trơn trong phạm vi một mảnh; đỉnh trùng chỗ dùng chung pháp tuyến dù khác màu. */
  end(edit?: (p: V3, n: THREE.Vector3) => void): void {
    const acc = new Map<string, THREE.Vector3>();
    const key = (i: number) => `${Math.round(this.pos[i * 3]! * 2e4)},${Math.round(this.pos[i * 3 + 1]! * 2e4)},${Math.round(this.pos[i * 3 + 2]! * 2e4)}`;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = this.idxStart; i < this.idx.length; i += 3) {
      const [i0, i1, i2] = [this.idx[i]!, this.idx[i + 1]!, this.idx[i + 2]!];
      a.fromArray(this.pos, i0 * 3); b.fromArray(this.pos, i1 * 3); c.fromArray(this.pos, i2 * 3);
      b.sub(a); c.sub(a); b.cross(c);
      if (b.lengthSq() < 1e-16) continue;
      for (const j of [i0, i1, i2]) {
        const k = key(j); let n = acc.get(k);
        if (!n) acc.set(k, (n = new THREE.Vector3()));
        n.add(b);
      }
    }
    const n = new THREE.Vector3();
    for (let i = this.start; i < this.count; i++) {
      n.copy(acc.get(key(i)) ?? n.set(0, 1, 0)).normalize();
      if (edit) { edit([this.pos[i * 3]!, this.pos[i * 3 + 1]!, this.pos[i * 3 + 2]!], n); n.normalize(); }
      n.toArray(this.nor, i * 3);
    }
  }

  /** Kéo da qua một chuỗi lát cắt. */
  loft(rings: Ring[], o: LoftOptions, edit?: (p: V3, n: THREE.Vector3) => void): void {
    this.begin();
    const seg = this.sides(o.seg), hard = o.bands === true, cols = hard ? seg * 2 : seg + 1, seam = o.seam ?? Math.PI;
    const base = this.count, part = o.part ?? 0;
    const uv = o.uv;
    rings.forEach((r, ri) => {
      const ax = r.axes ?? IDENT, e = 2 / (r.n ?? 2);
      const t = r.v ?? ri / (rings.length - 1);
      for (let k = 0; k < cols; k++) {
        const cell = hard ? k >> 1 : k, j = hard ? cell + (k & 1) : k, half = Math.PI / seg;
        const a = seam + (j / seg) * Math.PI * 2;
        const x = r.rx * spow(Math.sin(a), e), cz = Math.cos(a);
        const z = (cz >= 0 ? r.rf : (r.rb ?? r.rf)) * spow(cz, e);
        const p: V3 = [
          r.p[0] + ax[0][0] * x + ax[2][0] * z,
          r.p[1] + ax[0][1] * x + ax[2][1] * z,
          r.p[2] + ax[0][2] * x + ax[2][2] * z,
        ];
        const u = uv ? uv[0] + (uv[2] - uv[0]) * (j / seg) : 0, v = uv ? uv[1] + (uv[3] - uv[1]) * t : 0;
        this.vertex(p, typeof r.col === 'function' ? r.col(hard ? seam + ((cell + 0.5) / seg) * Math.PI * 2 : a, half) : r.col, r.w, r.sway ?? 0, u, v, part);
      }
    });
    // Ống đi ngược trục dọc thì đảo chiều mặt.
    const f = rings[0]!, l = rings[rings.length - 1]!, up = (f.axes ?? IDENT)[1];
    const flip = (l.p[0] - f.p[0]) * up[0] + (l.p[1] - f.p[1]) * up[1] + (l.p[2] - f.p[2]) * up[2] < 0;
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const a = base + i * cols + (hard ? j * 2 : j), b = a + 1, d = a + cols, c = d + 1;
        if (flip) this.quad(a, d, c, b); else this.quad(a, b, c, d);
      }
    }
    const cap = (ri: number, top: boolean) => {
      const r = rings[ri]!;
      const c = this.vertex(r.p, typeof r.col === 'function' ? r.col(0, 0) : r.col, r.w, r.sway ?? 0, 0, 0, 0);
      for (let j = 0; j < seg; j++) {
        const a = base + ri * cols + (hard ? j * 2 : j);
        if (top !== flip) this.tri(a, a + 1, c); else this.tri(a + 1, a, c);
      }
    };
    if (o.capStart) cap(0, false);
    if (o.capEnd) cap(rings.length - 1, true);
    this.end(edit);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Uint8Array(this.col.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255))), 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(this.bone), 2, false));
    g.setAttribute('aMix', new THREE.Float32BufferAttribute(this.mixw, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.35);
    return g;
  }
}
