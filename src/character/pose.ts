import { B, BONES, PARENT, type Rig } from './rig.ts';

/**
 * Tư thế là một dãy số phẳng nên trộn hai tư thế chỉ là trộn từng số.
 * Quy ước: góc gập tới trước là dương, sang trái là dương với trục xoay quanh thân;
 * với tay và chân, "ra ngoài" luôn dương cho cả hai bên.
 */
export const P = {
  hx: 0, hy: 1, hz: 2, hp: 3, hyaw: 4, hr: 5,
  sp: 6, syaw: 7, sr: 8, cp: 9, cyaw: 10, cr: 11, np: 12, nyaw: 13, nr: 14,
  /** Tay: vung (0 buông, 90 ra trước, 180 giơ cao), dang, xoáy, gập khuỷu. */
  Lw: 15, La: 16, Lt: 17, Le: 18, Rw: 19, Ra: 20, Rt: 21, Re: 22,
  /** Chân: vị trí cổ chân, chúi mũi chân, xoay ngoài, gối ngoài, gập ngón. */
  Lx: 23, Ly: 24, Lz: 25, Lp: 26, Lo: 27, Lk: 28, Lb: 29,
  Rx: 30, Ry: 31, Rz: 32, Rp: 33, Ro: 34, Rk: 35, Rb: 36,
} as const;
export const NP = 37;
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(NP);
export type PoseKey = keyof typeof P;

const MIRROR_NEG = [P.hx, P.hyaw, P.hr, P.syaw, P.sr, P.cyaw, P.cr, P.nyaw, P.nr];

/** Lật trái phải: một động tác viết cho chân trái dùng luôn cho chân phải. */
export function mirror(a: Pose, out: Pose): Pose {
  for (let i = 0; i < 15; i++) out[i] = a[i]!;
  for (const i of MIRROR_NEG) out[i] = -a[i]!;
  for (let i = 0; i < 4; i++) { const l = a[15 + i]!, r = a[19 + i]!; out[15 + i] = r; out[19 + i] = l; }
  for (let i = 0; i < 7; i++) { const l = a[23 + i]!, r = a[30 + i]!; out[23 + i] = r; out[30 + i] = l; }
  return out;
}

export function blend(a: Pose, b: Pose, t: number, out: Pose): Pose {
  for (let i = 0; i < NP; i++) out[i] = a[i]! + (b[i]! - a[i]!) * t;
  return out;
}

const R = new Float64Array(BONES * 9), J = new Float64Array(BONES * 3);
const T0 = new Float64Array(9), T1 = new Float64Array(9);

/** m = Ry(y) * Rx(x) * Rz(z) */
function eulerYXZ(m: Float64Array, y: number, x: number, z: number): void {
  const cy = Math.cos(y), sy = Math.sin(y), cx = Math.cos(x), sx = Math.sin(x), cz = Math.cos(z), sz = Math.sin(z);
  m[0] = cy * cz + sy * sx * sz; m[1] = -cy * sz + sy * sx * cz; m[2] = sy * cx;
  m[3] = cx * sz; m[4] = cx * cz; m[5] = -sx;
  m[6] = -sy * cz + cy * sx * sz; m[7] = sy * sz + cy * sx * cz; m[8] = cy * cx;
}

function mulTo(bone: number, a: number, b: Float64Array): void {
  const o = bone * 9, p = a * 9;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    R[o + r * 3 + c] = R[p + r * 3]! * b[c]! + R[p + r * 3 + 1]! * b[3 + c]! + R[p + r * 3 + 2]! * b[6 + c]!;
  }
}

function place(rig: Rig, b: number): void {
  const p = PARENT[b]!, r = rig.rest, i = b * 3, k = p * 3, o = p * 9;
  const x = r[i]! - r[k]!, y = r[i + 1]! - r[k + 1]!, z = r[i + 2]! - r[k + 2]!;
  J[i] = J[k]! + R[o]! * x + R[o + 1]! * y + R[o + 2]! * z;
  J[i + 1] = J[k + 1]! + R[o + 3]! * x + R[o + 4]! * y + R[o + 5]! * z;
  J[i + 2] = J[k + 2]! + R[o + 6]! * x + R[o + 7]! * y + R[o + 8]! * z;
}

/** Vị trí khớp sau lần giải gần nhất, trong hệ trục nhân vật. */
export const jointAt = (b: number, out: { x: number; y: number; z: number }): void => { out.x = J[b * 3]!; out.y = J[b * 3 + 1]!; out.z = J[b * 3 + 2]!; };

/** Giải tư thế thành ma trận xương 3x4 cho shader. */
export function solve(rig: Rig, p: Pose, bones: Float32Array): void {
  const rest = rig.rest;
  J[0] = rest[0]! + p[P.hx]!; J[1] = rest[1]! + p[P.hy]!; J[2] = rest[2]! + p[P.hz]!;
  eulerYXZ(T0, p[P.hyaw]!, p[P.hp]!, p[P.hr]!);
  for (let i = 0; i < 9; i++) R[i] = T0[i]!;
  place(rig, B.spine); eulerYXZ(T0, p[P.syaw]!, p[P.sp]!, p[P.sr]!); mulTo(B.spine, B.hips, T0);
  place(rig, B.chest); eulerYXZ(T0, p[P.cyaw]!, p[P.cp]!, p[P.cr]!); mulTo(B.chest, B.spine, T0);
  place(rig, B.neck); eulerYXZ(T0, p[P.nyaw]! * 0.4, p[P.np]! * 0.4, p[P.nr]! * 0.4); mulTo(B.neck, B.chest, T0);
  place(rig, B.head); eulerYXZ(T0, p[P.nyaw]! * 0.6, p[P.np]! * 0.6, p[P.nr]! * 0.6); mulTo(B.head, B.neck, T0);
  arm(rig, 1, B.clavL, p[P.Lw]!, p[P.La]!, p[P.Lt]!, p[P.Le]!);
  arm(rig, -1, B.clavR, p[P.Rw]!, p[P.Ra]!, p[P.Rt]!, p[P.Re]!);
  leg(rig, 1, B.thighL, p, P.Lx);
  leg(rig, -1, B.thighR, p, P.Rx);

  const sk = rig.skin;
  if (sk) {
    const q = sk.pre, bd = sk.bind;
    for (let b = 0; b < BONES; b++) {
      const o = b * 12, r = b * 9, i = b * 3, x = bd[i]!, y = bd[i + 1]!, z = bd[i + 2]!;
      for (let k = 0; k < 3; k++) {
        const u = R[r + k * 3]!, v = R[r + k * 3 + 1]!, w = R[r + k * 3 + 2]!;
        const a = u * q[r]! + v * q[r + 3]! + w * q[r + 6]!, c = u * q[r + 1]! + v * q[r + 4]! + w * q[r + 7]!, d = u * q[r + 2]! + v * q[r + 5]! + w * q[r + 8]!;
        bones[o + k * 4] = a; bones[o + k * 4 + 1] = c; bones[o + k * 4 + 2] = d;
        bones[o + k * 4 + 3] = J[i + k]! - (a * x + c * y + d * z);
      }
    }
    return;
  }
  for (let b = 0; b < BONES; b++) {
    const o = b * 12, r = b * 9, i = b * 3, x = rest[i]!, y = rest[i + 1]!, z = rest[i + 2]!;
    for (let k = 0; k < 3; k++) {
      const a = R[r + k * 3]!, c = R[r + k * 3 + 1]!, d = R[r + k * 3 + 2]!;
      bones[o + k * 4] = a; bones[o + k * 4 + 1] = c; bones[o + k * 4 + 2] = d;
      bones[o + k * 4 + 3] = J[i + k]! - (a * x + c * y + d * z);
    }
  }
}

function arm(rig: Rig, s: 1 | -1, clav: number, w: number, a: number, t: number, e: number): void {
  // Giơ tay cao thì vai nhô lên theo
  const up = Math.acos(Math.max(-1, Math.min(1, Math.cos(a) * Math.cos(w))));
  const lift = Math.max(0, up - 0.9) * 0.24;
  place(rig, clav); eulerYXZ(T0, 0, 0, s * lift); mulTo(clav, B.chest, T0);
  place(rig, clav + 1);
  // Rx(-w) * Rz(s a) * Ry(s t)
  const cw = Math.cos(w), sw = -Math.sin(w), ca = Math.cos(a), sa = s * Math.sin(a), ct = Math.cos(t), st = s * Math.sin(t);
  T1[0] = ca * ct; T1[1] = -sa; T1[2] = ca * st;
  const y0 = sa * ct, y1 = ca, y2 = sa * st, z0 = -st, z2 = ct;
  T1[3] = cw * y0 - sw * z0; T1[4] = cw * y1; T1[5] = cw * y2 - sw * z2;
  T1[6] = sw * y0 + cw * z0; T1[7] = sw * y1; T1[8] = sw * y2 + cw * z2;
  mulTo(clav + 1, clav, T1);
  place(rig, clav + 2); eulerYXZ(T0, 0, -e, 0); mulTo(clav + 2, clav + 1, T0);
  place(rig, clav + 3); eulerYXZ(T0, 0, -0.12, s * -0.1); mulTo(clav + 3, clav + 2, T0);
}

/** Chân hai khúc: biết hông và cổ chân thì suy ra gối, gối luôn gập về phía trước. */
function leg(rig: Rig, s: 1 | -1, th: number, p: Pose, o: number): void {
  place(rig, th);
  const h = th * 3, l1 = rig.thigh, l2 = rig.shin;
  const hx = J[h]!, hy = J[h + 1]!, hz = J[h + 2]!;
  let dx = s * p[o]! - hx, dy = p[o + 1]! - hy, dz = p[o + 2]! - hz;
  const len = Math.hypot(dx, dy, dz) || 1e-6, d = Math.min(Math.max(len, 0.2), (l1 + l2) * 0.9985);
  dx /= len; dy /= len; dz /= len;
  // Hướng gập gối = hướng chân xoay 90 độ lên trước quanh trục ngang hông:
  // chân buông thì gối chĩa trước, chân đá lên cao thì gối chĩa lên trời.
  const yaw = p[P.hyaw]! * 0.6 + s * (p[o + 5]! + p[o + 4]! * 0.5), lx = Math.cos(yaw), lz = -Math.sin(yaw);
  let kx = dy * lz, ky = dz * lx - dx * lz, kz = -dy * lx;
  const kl = Math.hypot(kx, ky, kz) || 1; kx /= kl; ky /= kl; kz /= kl;
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sn = Math.sqrt(1 - c * c);
  const ax = dx * c + kx * sn, ay = dy * c + ky * sn, az = dz * c + kz * sn;
  const nx = ky * dz - kz * dy, ny = kz * dx - kx * dz, nz = kx * dy - ky * dx;
  basis(th, nx, ny, nz, -ax, -ay, -az);
  const k = h + 3; J[k] = hx + ax * l1; J[k + 1] = hy + ay * l1; J[k + 2] = hz + az * l1;
  const ex = hx + dx * d, ey = hy + dy * d, ez = hz + dz * d;
  basis(th + 1, nx, ny, nz, (J[k]! - ex) / l2, (J[k + 1]! - ey) / l2, (J[k + 2]! - ez) / l2);
  J[k + 3] = ex; J[k + 4] = ey; J[k + 5] = ez;
  eulerYXZ(T0, s * p[o + 4]! + p[P.hyaw]! * 0.25, p[o + 3]!, 0);
  const f = (th + 2) * 9; for (let i = 0; i < 9; i++) R[f + i] = T0[i]!;
  place(rig, th + 3); eulerYXZ(T1, 0, -p[o + 6]!, 0); mulTo(th + 3, th + 2, T1);
}

function basis(b: number, xx: number, xy: number, xz: number, yx: number, yy: number, yz: number): void {
  const o = b * 9;
  R[o] = xx; R[o + 3] = xy; R[o + 6] = xz;
  R[o + 1] = yx; R[o + 4] = yy; R[o + 7] = yz;
  R[o + 2] = xy * yz - xz * yy; R[o + 5] = xz * yx - xx * yz; R[o + 8] = xx * yy - xy * yx;
}
