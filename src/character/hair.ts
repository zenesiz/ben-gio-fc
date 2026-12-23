import * as THREE from 'three';
import { mix, type MeshBuilder, type RGB, type V3 } from './loft.ts';
import { B } from './rig.ts';

export type HairStyle = 'windswept' | 'crop' | 'bowl' | 'ponytail' | 'curtain' | 'veil' | 'curly' | 'spiky' | 'flat' | 'buzz';

/** Một lọn tóc: gốc trên da đầu theo góc (độ), ngọn theo độ lệch (cm) trong hệ trục đầu: x trái, y lên, z trước. */
interface Lock { az: number; el: number; to: V3; lift?: number; w?: number; bend?: V3; seg?: number }

const D = Math.PI / 180;
/** Tâm và bán kính hộp sọ, tính từ khớp đầu. */
const SKULL = { y: 0.182, z: -0.006, rx: 0.151, ry: 0.166, rz: 0.156 };

const dirOf = (az: number, el: number): V3 => [Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D), Math.cos(az * D) * Math.cos(el * D)];

export interface HairSpec {
  /** Độ cao mép tóc ở trước, bên, sau (độ). */
  line: readonly [number, number, number];
  puff: number;
  locks: Lock[];
  curls?: [number, number, number][];
}

const sym = (l: Lock[]): Lock[] => l.flatMap((k) => k.az === 0 || k.az === 180 ? [k] : [k, { ...k, az: -k.az, to: [-k.to[0], k.to[1], k.to[2]] as V3, ...(k.bend ? { bend: [-k.bend[0], k.bend[1], k.bend[2]] as V3 } : {}) }]);

const SPECS: Record<HairStyle, HairSpec> = {
  // Tóc Hải: gió biển thổi ngược ra sau, vài lọn trước trán vắt sang trái.
  windswept: {
    line: [33, -4, -50], puff: 0.012,
    locks: [
      // chân tóc trước dựng lên rồi bạt về bên trái
      { az: -60, el: 36, to: [-4.6, 5.0, -8.5], lift: 4.4, w: 8.4 },
      { az: -36, el: 42, to: [-2.6, 9.2, -5.5], lift: 5.4, w: 8 },
      { az: -12, el: 45, to: [2.6, 11.2, -5.0], lift: 6, w: 8 },
      { az: 12, el: 45, to: [6.6, 10.0, -5.0], lift: 5.8, w: 8 },
      { az: 36, el: 41, to: [8.4, 7.0, -6.0], lift: 5.2, w: 8 },
      { az: 60, el: 34, to: [6.8, 3.0, -8.5], lift: 4.4, w: 8 },
      // giữa đỉnh, chĩa ra sau
      { az: -72, el: 58, to: [-5.6, 5.4, -10], lift: 4.6, w: 9.6 },
      { az: -30, el: 70, to: [-2.4, 9.0, -10], lift: 5.4, w: 10 },
      { az: 18, el: 74, to: [2.6, 9.4, -11], lift: 5.6, w: 10 },
      { az: 58, el: 62, to: [6.4, 6.4, -9.5], lift: 5, w: 9.6 },
      { az: 90, el: 50, to: [6.0, 3.0, -9.5], lift: 4.4, w: 9.4 },
      { az: -100, el: 50, to: [-5.4, 3.2, -9.5], lift: 4.4, w: 9.4 },
      // hai bên, trên tai
      { az: 72, el: 20, to: [2.2, 0.4, -12], lift: 3.8, w: 8 },
      { az: -72, el: 20, to: [-2.2, 0.8, -12], lift: 3.8, w: 8 },
      { az: 98, el: 4, to: [2.2, -3.6, -9.5], lift: 3.2, w: 7.6 },
      { az: -98, el: 4, to: [-2.2, -3.2, -9.5], lift: 3.2, w: 7.6 },
      { az: 66, el: 6, to: [0.4, -7.4, -1.2], lift: 1.4, w: 3.6 },
      { az: -66, el: 6, to: [-0.4, -7.4, -1.2], lift: 1.4, w: 3.6 },
      // sau đầu
      { az: 142, el: 52, to: [3.4, 2.8, -10.5], lift: 5, w: 10.5 },
      { az: -138, el: 54, to: [-3.2, 3.6, -11], lift: 5, w: 10.5 },
      { az: 178, el: 38, to: [0.6, -0.6, -11], lift: 4.6, w: 11 },
      { az: 110, el: 28, to: [4.4, -0.6, -9.5], lift: 4, w: 9.4 },
      { az: -112, el: 28, to: [-4.4, -0.2, -9.5], lift: 4, w: 9.4 },
      { az: 180, el: 12, to: [0.4, -6.2, -7.6], lift: 3.8, w: 10 },
      { az: 132, el: 18, to: [3.6, -3.6, -8.5], lift: 4, w: 9.6 },
      { az: -132, el: 18, to: [-3.6, -3.0, -9], lift: 4, w: 9.6 },
      { az: 162, el: 4, to: [1.8, -7.4, -7], lift: 3.6, w: 9.4 },
      { az: -158, el: 2, to: [-2.0, -7.0, -7.4], lift: 3.6, w: 9.4 },
      { az: 128, el: -18, to: [1.6, -7.6, -4.2], lift: 2.4, w: 7.4 },
      { az: -128, el: -18, to: [-1.6, -7.4, -4.4], lift: 2.4, w: 7.4 },
      { az: 180, el: -24, to: [0, -7.6, -4.2], lift: 2.4, w: 8 },
      // mái
      { az: -20, el: 50, to: [5.4, -10.4, 5.6], lift: 5.2, w: 5.2, bend: [1, 1, 2.4] },
      { az: 4, el: 52, to: [6.4, -9.4, 3.8], lift: 5.2, w: 5.4, bend: [1.4, 1, 2.4] },
      { az: -40, el: 46, to: [1.6, -9.8, 4.6], lift: 4, w: 4.4, bend: [0, 0.6, 1.6] },
      { az: 30, el: 46, to: [5.2, -9.0, 0.4], lift: 4, w: 4.6, bend: [1.2, 0.6, 1] },
    ],
  },
  crop: {
    line: [44, 2, -40], puff: 0.012,
    locks: [
      { az: 0, el: 56, to: [2.4, 1.6, 4.4], lift: 3.4, w: 5 },
      ...sym([
        { az: 26, el: 52, to: [3.4, 1, 3.4], lift: 3, w: 4.8 }, { az: 50, el: 44, to: [4, 0.6, 1], lift: 2.6, w: 4.6 },
        { az: 20, el: 74, to: [1.8, 4.2, 1.2], lift: 3.2, w: 5.4 }, { az: 80, el: 32, to: [3.6, 0.4, -2.4], lift: 2.4, w: 4.8 },
        { az: 90, el: 62, to: [3, 3.6, -1.4], lift: 3, w: 5.4 }, { az: 122, el: 34, to: [3, 0.8, -4], lift: 2.6, w: 5.2 },
        { az: 150, el: 56, to: [1.6, 2.8, -4], lift: 3, w: 5.4 }, { az: 146, el: 8, to: [2, -2.6, -4], lift: 2.2, w: 5 },
        { az: 80, el: 6, to: [1, -3.8, -0.6], lift: 1.2, w: 3.4 },
      ]),
      { az: 180, el: 30, to: [0, 0, -4.8], lift: 2.8, w: 5.6 }, { az: 180, el: -10, to: [0, -3.8, -3], lift: 2, w: 5.2 },
    ],
  },
  spiky: {
    line: [42, 0, -40], puff: 0.012,
    locks: [
      { az: 0, el: 60, to: [-1.4, 7.4, 4.2], lift: 3, w: 5.4 }, { az: 0, el: 88, to: [1, 9.6, -1.4], lift: 3, w: 6 },
      { az: 8, el: 48, to: [-1.6, -5.4, 3.4], lift: 2.6, w: 3.4 },
      ...sym([
        { az: 32, el: 54, to: [4.4, 5.6, 3], lift: 3, w: 5.4 }, { az: 58, el: 38, to: [6.4, 2.6, 1], lift: 2.6, w: 5 },
        { az: 42, el: 76, to: [3.8, 8, -0.6], lift: 3, w: 5.8 }, { az: 96, el: 44, to: [7, 4.2, -3], lift: 3, w: 5.8 },
        { az: 92, el: 14, to: [4.4, -1.2, -4.4], lift: 2.2, w: 4.6 }, { az: 134, el: 52, to: [4.6, 5.8, -6], lift: 3, w: 5.8 },
        { az: 138, el: 16, to: [3.8, -0.6, -6.8], lift: 2.6, w: 5.4 }, { az: 160, el: -12, to: [1.6, -4.6, -5], lift: 2, w: 5 },
        { az: 78, el: 4, to: [0.8, -4.6, -0.6], lift: 1, w: 3 },
      ]),
      { az: 180, el: 34, to: [0, 3, -8.4], lift: 3, w: 6 },
    ],
  },
  flat: {
    line: [42, 4, -38], puff: 0.012,
    locks: [
      { az: 0, el: 62, to: [0, 5.4, 1.2], lift: 2.4, w: 7 }, { az: 0, el: 88, to: [0, 5.2, -1], lift: 2, w: 8 },
      ...sym([
        { az: 36, el: 60, to: [1.4, 5.2, 0.8], lift: 2.4, w: 7 }, { az: 80, el: 62, to: [1.8, 5, -0.4], lift: 2.4, w: 7 },
        { az: 130, el: 62, to: [1.2, 4.8, -1.6], lift: 2.4, w: 7 },
      ]),
      { az: 180, el: 56, to: [0, 4.4, -2.4], lift: 2.4, w: 7 },
    ],
  },
  bowl: {
    line: [30, -8, -36], puff: 0.02,
    locks: [
      { az: 0, el: 50, to: [0.4, -6.2, 3.6], lift: 3.4, w: 5.6 },
      ...sym([
        { az: 22, el: 48, to: [1.4, -6.6, 2.8], lift: 3.2, w: 5.4 }, { az: 44, el: 42, to: [2.2, -6.6, 1.4], lift: 3, w: 5.2 },
        { az: 66, el: 34, to: [2.2, -7.4, 0], lift: 2.8, w: 5.2 }, { az: 92, el: 26, to: [1.8, -8.4, -1], lift: 2.8, w: 5.6 },
        { az: 118, el: 22, to: [1.4, -8.6, -2], lift: 2.8, w: 5.8 }, { az: 146, el: 20, to: [0.8, -8.8, -2.6], lift: 2.8, w: 5.8 },
      ]),
      { az: 180, el: 18, to: [0, -8.8, -2.8], lift: 2.8, w: 5.8 },
    ],
  },
  ponytail: {
    line: [46, 4, -34], puff: 0.01,
    locks: [
      { az: 176, el: 42, to: [1.6, -9.5, -10.5], lift: 9.5, w: 6.4, seg: 6 }, { az: -170, el: 38, to: [-1.8, -12, -8], lift: 8, w: 5.6, seg: 6 },
      { az: 180, el: 34, to: [0.2, -15, -8.6], lift: 9, w: 6, seg: 6 },
      { az: -36, el: 48, to: [-1.6, -7.6, 2.4], lift: 2.4, w: 2.8 }, { az: 40, el: 46, to: [1.6, -6.4, 2], lift: 2.4, w: 2.6 },
      ...sym([{ az: 30, el: 60, to: [2.6, 1, -8], lift: 2.8, w: 6 }, { az: 72, el: 36, to: [1.6, 2, -9.4], lift: 2.4, w: 6 }, { az: 110, el: 14, to: [-2.4, 4.4, -7], lift: 2, w: 5.6 }]),
    ],
  },
  curtain: {
    line: [38, -6, -44], puff: 0.014,
    locks: [
      ...sym([
        { az: 10, el: 60, to: [7.4, -8.6, 1.6], lift: 4.4, w: 5.4 }, { az: 30, el: 54, to: [6, -10.2, -1], lift: 4, w: 5.4 },
        { az: 60, el: 36, to: [2.8, -10, -1.4], lift: 3, w: 5.2 }, { az: 90, el: 26, to: [1.8, -9.8, -2.4], lift: 2.8, w: 5.6 },
        { az: 120, el: 20, to: [1.6, -9.6, -3.4], lift: 2.8, w: 5.6 }, { az: 150, el: 16, to: [1, -9.4, -4], lift: 2.8, w: 5.6 },
        { az: 60, el: 70, to: [6.4, -1, -3], lift: 3.4, w: 6 },
      ]),
      { az: 180, el: 14, to: [0, -9.4, -4], lift: 2.8, w: 5.6 }, { az: 180, el: 60, to: [0, -1.4, -7], lift: 3.4, w: 6.4 },
    ],
  },
  veil: {
    line: [38, -6, -46], puff: 0.014,
    locks: [
      { az: 34, el: 60, to: [2, -14.4, 4], lift: 5, w: 6.6, seg: 5 }, { az: 14, el: 62, to: [5.2, -12.6, 5], lift: 5, w: 6, seg: 5 },
      { az: 54, el: 48, to: [1.6, -13.4, 1], lift: 3.6, w: 5.8 }, { az: -10, el: 58, to: [-5.8, -8, 2.2], lift: 4, w: 5 },
      { az: -36, el: 50, to: [-4.6, -10.2, -0.4], lift: 3.6, w: 5.2 }, { az: -64, el: 34, to: [-2.4, -10.4, -1.4], lift: 3, w: 5.2 },
      ...sym([
        { az: 92, el: 24, to: [1.8, -10.8, -2.4], lift: 2.8, w: 5.8 }, { az: 122, el: 16, to: [1.8, -10.6, -4], lift: 2.8, w: 5.8 },
        { az: 152, el: 10, to: [1.2, -10.4, -4.8], lift: 2.8, w: 5.8 }, { az: 100, el: 60, to: [4.4, -2, -4.6], lift: 3.4, w: 6.4 },
      ]),
      { az: 180, el: 8, to: [0, -10.4, -5], lift: 2.8, w: 5.8 }, { az: 180, el: 54, to: [0, -2, -7], lift: 3.4, w: 6.4 },
    ],
  },
  curly: {
    line: [40, -2, -40], puff: 0.012, locks: [],
    curls: [
      [0, 52, 4.4], [34, 50, 4.4], [-34, 50, 4.4], [64, 38, 4.2], [-64, 38, 4.2], [16, 76, 4.8], [-30, 78, 4.8], [92, 22, 4.2], [-92, 22, 4.2],
      [96, 56, 4.8], [-96, 56, 4.8], [126, 12, 4.4], [-126, 12, 4.4], [150, 44, 4.8], [-146, 44, 4.8], [180, 20, 4.6], [156, -12, 4.2], [-156, -12, 4.2], [180, 68, 4.8], [-14, 42, 3.2], [20, 42, 3.2],
    ],
  },
  buzz: { line: [42, 6, -36], puff: 0.006, locks: [] },
};

export function buildHair(m: MeshBuilder, style: HairStyle, head: V3, color: RGB, tip: RGB): void {
  const s = SPECS[style], w = [B.head, B.head, 0] as const;
  const c: V3 = [head[0], head[1] + SKULL.y, head[2] + SKULL.z];
  const at = (az: number, el: number, off: number): V3 => {
    const d = dirOf(az, el);
    return [c[0] + d[0] * (SKULL.rx + off), c[1] + d[1] * (SKULL.ry + off), c[2] + d[2] * (SKULL.rz + off)];
  };
  // Pháp tuyến tóc pha với hình cầu để mảng sáng tối gọn, không vụn theo từng lọn.
  const round = (k: number) => (p: V3, n: THREE.Vector3) => {
    const x = p[0] - c[0], y = p[1] - c[1], z = p[2] - c[2], l = Math.hypot(x, y, z) || 1;
    n.set(n.x + (x / l) * k, n.y + (y / l) * k, n.z + (z / l) * k);
  };

  // Mảng nền ôm da đầu
  m.begin();
  const cols = m.sides(22), rows = m.detail < 1 ? 4 : 6, start = m.count, dark = mix(color, [0, 0, 0], 0.12);
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const az = -180 + (360 * j) / cols, k = Math.abs(az) / 180;
      const edge = k < 0.5 ? s.line[0] + (s.line[1] - s.line[0]) * smooth(k * 2) : s.line[1] + (s.line[2] - s.line[1]) * smooth(k * 2 - 1);
      const t = i / rows, el = 90 + (edge - 90) * t;
      m.vertex(at(az, el, s.puff * (1 - 0.75 * t * t) + 0.002), mix(color, dark, t), w);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = start + i * (cols + 1) + j, b = a + 1, d = a + cols + 1;
    m.quad(a, d, d + 1, b);
  }
  m.end(round(0.6));

  for (const l of s.locks) lock(m, style === 'windswept' ? l : bulk(l), at, color, tip, round(0.55), w);
  for (const [az, el, r] of s.curls ?? []) curl(m, at(az, el, 0.002), (r * 1.32) / 100, color, tip, round(0.8), w);
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Các kiểu tóc phụ khai báo theo cỡ nhỏ; phóng chung để các lọn gối lên nhau thành khối. */
const BULK = { w: 1.65, len: 1.18, lift: 1.25 };
const bulk = (l: Lock): Lock => ({ ...l, w: (l.w ?? 5) * BULK.w, lift: (l.lift ?? 3) * BULK.lift, to: [l.to[0] * BULK.len, l.to[1] * BULK.len, l.to[2] * BULK.len] });

function lock(m: MeshBuilder, l: Lock, at: (az: number, el: number, off: number) => V3, color: RGB, tip: RGB, edit: (p: V3, n: THREE.Vector3) => void, w: readonly [number, number, number]): void {
  const n = m.detail < 1 ? 3 : (l.seg ?? 5), sides = m.detail < 1 ? 4 : 6, width = (l.w ?? 5) / 100;
  const root = new THREE.Vector3(...at(l.az, l.el, -0.012)), normal = new THREE.Vector3(...dirOf(l.az, l.el));
  const end = root.clone().add(new THREE.Vector3(l.to[0], l.to[1], l.to[2]).multiplyScalar(0.01)).addScaledVector(normal, 0.012);
  const ctrl = root.clone().lerp(end, 0.42).addScaledVector(normal, (l.lift ?? 3) / 100);
  if (l.bend) ctrl.add(new THREE.Vector3(...l.bend).multiplyScalar(0.01));
  const p = new THREE.Vector3(), tan = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  m.begin();
  const base = m.count;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    p.set(0, 0, 0).addScaledVector(root, u * u).addScaledVector(ctrl, 2 * u * t).addScaledVector(end, t * t);
    tan.set(0, 0, 0).addScaledVector(root, -2 * u).addScaledVector(ctrl, 2 * (u - t)).addScaledVector(end, 2 * t).normalize();
    side.crossVectors(tan, normal).normalize(); up.crossVectors(side, tan).normalize();
    // Rộng nhất ở một phần ba đầu, thuôn nhọn về ngọn.
    const wd = width * 0.5 * (t < 0.3 ? 0.78 + 0.22 * (t / 0.3) : Math.pow(1 - (t - 0.3) / 0.7, 0.72)) + 0.0006;
    const th = wd * 0.5;
    const c = mix(color, tip, smooth(Math.max(0, (t - 0.42) / 0.58)) * 0.95);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, x = Math.cos(a) * wd, y = Math.sin(a) * th * (Math.sin(a) > 0 ? 1.15 : 0.7);
      m.vertex([p.x + side.x * x + up.x * y, p.y + side.y * x + up.y * y, p.z + side.z * x + up.z * y], c, w, 0.85 * t * t);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) {
    const a = base + i * sides + j, b = base + i * sides + ((j + 1) % sides), d = a + sides, e = b + sides;
    m.quad(a, d, e, b);
  }
  m.end(edit);
}

function curl(m: MeshBuilder, p: V3, r: number, color: RGB, tip: RGB, edit: (p: V3, n: THREE.Vector3) => void, w: readonly [number, number, number]): void {
  const g = new THREE.IcosahedronGeometry(r, m.detail < 1 ? 0 : 1), pos = g.attributes.position!;
  m.begin();
  const base = m.count;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / r;
    m.vertex([p[0] + pos.getX(i), p[1] + pos.getY(i), p[2] + pos.getZ(i)], mix(color, tip, Math.max(0, y) * 0.6), w, 0.25);
  }
  for (let i = 0; i < pos.count; i += 3) m.tri(base + i, base + i + 1, base + i + 2);
  m.end(edit);
}
