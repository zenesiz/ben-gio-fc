import { newPose, P, type Pose, type PoseKey } from './pose.ts';

const D = Math.PI / 180;
const LENGTHS = new Set<PoseKey>(['hx', 'hy', 'hz', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz']);

interface Key { t: number; p: Partial<Record<PoseKey, number>> }
export interface Clip { t: number[]; poses: Pose[]; from: number; to: number }

/** Các mốc viết bằng độ và mét; giá trị không ghi thì giữ như mốc trước. */
function clip(keys: Key[]): Clip {
  const poses: Pose[] = [];
  const cur = newPose();
  for (const k of keys) {
    for (const [n, v] of Object.entries(k.p) as [PoseKey, number][]) cur[P[n]] = LENGTHS.has(n) ? v : v * D;
    poses.push(cur.slice());
  }
  return { t: keys.map((k) => k.t), poses, from: keys[0]!.t, to: keys[keys.length - 1]!.t };
}

/** Nội suy trơn qua các mốc (Catmull-Rom theo thời gian không đều). */
export function sample(c: Clip, time: number, out: Pose): Pose {
  const { t, poses } = c, n = t.length;
  if (time <= t[0]!) { out.set(poses[0]!); return out; }
  if (time >= t[n - 1]!) { out.set(poses[n - 1]!); return out; }
  let i = 0; while (time > t[i + 1]!) i++;
  const a = poses[i]!, b = poses[i + 1]!, pre = poses[Math.max(0, i - 1)]!, post = poses[Math.min(n - 1, i + 2)]!;
  const h = t[i + 1]! - t[i]!, x = (time - t[i]!) / h, x2 = x * x, x3 = x2 * x;
  const ta = t[i + 1]! - t[Math.max(0, i - 1)]!, tb = t[Math.min(n - 1, i + 2)]! - t[i]!;
  const h00 = 2 * x3 - 3 * x2 + 1, h10 = (x3 - 2 * x2 + x) * h, h01 = -2 * x3 + 3 * x2, h11 = (x3 - x2) * h;
  for (let k = 0; k < out.length; k++) {
    out[k] = h00 * a[k]! + h10 * ((b[k]! - pre[k]!) / ta) + h01 * b[k]! + h11 * ((post[k]! - a[k]!) / tb);
  }
  return out;
}

/** Sút bằng mu chân trái. Mốc 0 là lúc chạm bóng. */
export const SHOT = clip([
  { t: -0.2, p: {
    hy: -0.04, hp: 6, hyaw: 10, hr: 2, sp: 2, cp: 2, syaw: 2, cyaw: 6, np: -6, nyaw: -14,
    Lw: -38, La: 32, Lt: -10, Le: 40, Rw: 34, Ra: 58, Rt: -10, Re: 38,
    Lx: 0.1, Ly: 0.3, Lz: -0.42, Lp: 72, Lo: 4, Lk: 4, Lb: 10, Rx: 0.1, Ry: 0.12, Rz: 0.26, Rp: -8, Ro: 6, Rk: 0, Rb: 0 } },
  { t: -0.105, p: {
    hy: -0.05, hz: -0.03, hp: -10, hyaw: 32, hr: 10, sp: -9, cp: -9, syaw: 5, cyaw: 14, np: 24, nyaw: -40,
    Lw: -62, La: 50, Le: 22, Rw: 36, Ra: 84, Rt: 0, Re: 14,
    Lx: 0.19, Ly: 0.7, Lz: -0.5, Lp: 108, Lo: 12, Lk: 18, Lb: 0, Rx: 0.13, Ry: 0.085, Rz: 0.1, Rp: 0 } },
  { t: -0.045, p: {
    hy: -0.07, hz: 0, hp: 1, hyaw: 12, hr: 13, sp: 1, cp: 1, syaw: 0, cyaw: 8, np: 20, nyaw: -16,
    Lw: -34, La: 56, Le: 24, Rw: 32, Ra: 84, Re: 14, Lx: 0.17, Ly: 0.42, Lz: -0.34, Lp: 80, Lk: 12 } },
  { t: 0, p: {
    hy: -0.055, hz: 0.02, hp: 4, hyaw: -16, hr: 14, sp: 12, cp: 9, syaw: 2, cyaw: 6, np: 18, nyaw: 8,
    Lw: 14, La: 56, Le: 24, Rw: 10, Ra: 70, Re: 18, Lx: 0.1, Ly: 0.155, Lz: 0.33, Lp: 42, Lo: 6, Lk: 4, Rz: 0.0, Rp: 6, Rb: 6 } },
  { t: 0.07, p: {
    hy: 0, hz: 0.05, hp: -10, hyaw: -30, hr: 13, sp: 15, cp: 11, syaw: 6, cyaw: 14, np: 6, nyaw: 12,
    Lw: 58, La: 54, Le: 16, Rw: -44, Ra: 56, Re: 18, Lx: 0.03, Ly: 0.66, Lz: 0.79, Lp: 36, Lk: 0, Ry: 0.12, Rz: -0.1, Rp: 30, Rb: 30 } },
  { t: 0.17, p: {
    hy: 0.1, hz: 0.05, hp: -21, hyaw: -40, hr: 12, sp: 16, cp: 12, syaw: 8, cyaw: 20, np: 2, nyaw: 14,
    Lw: 86, La: 58, Le: 8, Rw: -66, Ra: 58, Re: 14, Lx: -0.12, Ly: 1.2, Lz: 0.68, Lp: 22, Ry: 0.25, Rz: -0.1, Rp: 52, Rb: 6 } },
  { t: 0.29, p: {
    hy: 0.01, hz: 0.04, hp: -2, hyaw: -20, hr: 5, sp: 9, cp: 6, syaw: 4, cyaw: 11, np: -4, nyaw: 5,
    Lw: 44, La: 46, Le: 30, Rw: -24, Ra: 38, Re: 38, Lx: 0.02, Ly: 0.6, Lz: 0.55, Lp: 14, Ry: 0.1, Rz: -0.1, Rp: 12, Rb: 6 } },
  { t: 0.42, p: {
    hy: -0.045, hz: 0.02, hp: 9, hyaw: -9, hr: 1, sp: 5, cp: 3, syaw: 2, cyaw: 8, np: -10, nyaw: 0,
    Lw: -36, La: 18, Lt: -20, Le: 70, Rw: 40, Ra: 18, Rt: -20, Re: 84, Lx: 0.07, Ly: 0.13, Lz: 0.36, Lp: -6, Lo: 3, Ry: 0.24, Rz: -0.34, Rp: 62, Rb: 30, Rx: 0.07 } },
]);

/** Chuyền bằng lòng trong chân trái. */
export const PASS = clip([
  { t: -0.12, p: {
    hy: -0.04, hp: 8, hyaw: 10, hr: 3, sp: 4, cp: 3, cyaw: 6, np: 0, nyaw: -10,
    Lw: -24, La: 26, Lt: -10, Le: 40, Rw: 26, Ra: 34, Rt: -10, Re: 36,
    Lx: 0.13, Ly: 0.24, Lz: -0.26, Lp: 30, Lo: 40, Lk: 14, Lb: 0, Rx: 0.11, Ry: 0.09, Rz: 0.12, Rp: 0, Ro: 8, Rk: 0, Rb: 0 } },
  { t: -0.04, p: { hy: -0.055, hyaw: 4, hr: 5, np: 14, nyaw: -4, Lx: 0.14, Ly: 0.17, Lz: -0.06, Lp: 4, Lo: 70, Lk: 26, Rz: 0.05 } },
  { t: 0, p: { hyaw: -4, hr: 5, np: 14, Lw: 0, Rw: 10, Lx: 0.1, Ly: 0.135, Lz: 0.31, Lp: -4, Lo: 76, Lk: 24, Rz: -0.02, Rp: 4, Rb: 4 } },
  { t: 0.09, p: { hy: -0.03, hp: 5, hyaw: -14, hr: 5, np: 4, Lw: 24, La: 34, Rw: -20, Lx: 0.02, Ly: 0.3, Lz: 0.52, Lp: 0, Lo: 56, Lk: 14, Ry: 0.11, Rz: -0.12, Rp: 20, Rb: 20 } },
  { t: 0.24, p: { hy: -0.04, hp: 8, hyaw: -8, hr: 1, np: -8, Lw: -30, La: 16, Lt: -18, Le: 66, Rw: 34, Ra: 16, Rt: -18, Re: 78, Lx: 0.07, Ly: 0.12, Lz: 0.34, Lp: -5, Lo: 4, Lk: 0, Ry: 0.2, Rz: -0.32, Rp: 56, Rb: 28 } },
]);

/** Chuyền bổng: vung như sút nhưng người ngả ra sau, chân múc dưới bóng. */
export const LOB = clip([
  { t: -0.12, p: {
    hy: -0.05, hp: -4, hyaw: 18, hr: 6, sp: -4, cp: -4, cyaw: 10, np: 12, nyaw: -20,
    Lw: -44, La: 40, Lt: -6, Le: 30, Rw: 54, Ra: 60, Rt: 0, Re: 20,
    Lx: 0.18, Ly: 0.44, Lz: -0.4, Lp: 80, Lo: 20, Lk: 14, Lb: 0, Rx: 0.13, Ry: 0.085, Rz: 0.12, Rp: 0, Ro: 8, Rk: 0, Rb: 0 } },
  { t: 0, p: { hy: -0.05, hp: -5, hyaw: -10, hr: 9, sp: 3, cp: 2, np: 14, nyaw: 4, Lw: 14, La: 48, Rw: 12, Ra: 60, Lx: 0.11, Ly: 0.125, Lz: 0.32, Lp: 22, Lo: 26, Lk: 8, Rz: 0 } },
  { t: 0.09, p: { hy: 0, hp: -9, hyaw: -22, sp: 8, cp: 5, np: 0, Lw: 46, Rw: -30, Ra: 46, Lx: 0.04, Ly: 0.62, Lz: 0.66, Lp: 16, Lo: 14, Ry: 0.12, Rz: -0.1, Rp: 26, Rb: 26 } },
  { t: 0.2, p: { hy: 0.02, hp: -4, hyaw: -20, Lw: 48, Rw: -36, Lx: 0, Ly: 0.62, Lz: 0.52, Lp: 12, Rp: 24 } },
  { t: 0.34, p: { hy: -0.045, hp: 8, hyaw: -8, hr: 1, sp: 5, cp: 3, cyaw: 8, np: -9, nyaw: 0, Lw: -32, La: 18, Lt: -20, Le: 68, Rw: 38, Ra: 18, Rt: -20, Re: 80, Lx: 0.07, Ly: 0.13, Lz: 0.36, Lp: -6, Lo: 3, Lk: 0, Ry: 0.22, Rz: -0.33, Rp: 60, Rb: 30, Rx: 0.07 } },
]);

/** Ghi bàn: nhún xuống, bật lên đấm trời, đáp đất rồi siết nắm tay. */
export const LEAP = clip([
  { t: 0, p: { hy: -0.03, hp: 4, np: -6, Lw: 0, La: 14, Le: 30, Rw: 0, Ra: 14, Re: 30, Lx: 0.1, Ly: 0.085, Lz: 0.04, Lo: 8, Rx: 0.1, Ry: 0.085, Rz: -0.04, Ro: 8 } },
  { t: 0.2, p: { hy: -0.2, hp: 30, sp: 14, cp: 8, np: -22, Lw: -52, La: 26, Le: 62, Rw: -52, Ra: 26, Re: 62 } },
  { t: 0.36, p: { hy: 0.04, hp: 0, sp: -4, cp: -4, np: -18, Lw: -4, La: 32, Lt: -20, Le: 96, Rw: 150, Ra: 18, Re: 22, Ly: 0.2, Lz: -0.06, Lp: 42, Lb: 20, Ry: 0.17, Rp: 44, Rb: 20 } },
  { t: 0.6, p: { hy: 0.36, hp: -6, sp: -8, cp: -8, cr: 5, np: -24, Lw: -22, La: 34, Le: 92, Rw: 172, Ra: 10, Re: 6, Ly: 0.72, Lz: -0.3, Lp: 78, Lk: 8, Lb: 0, Ry: 0.4, Rz: 0.05, Rp: 52, Rb: 0 } },
  { t: 0.84, p: { hy: 0.02, hp: 2, sp: 0, cp: -2, cr: 2, np: -14, Rw: 164, Re: 16, Ly: 0.22, Lz: -0.08, Lp: 34, Lk: 2, Ry: 0.13, Rz: 0.06, Rp: 26 } },
  { t: 1, p: { hy: -0.15, hp: 18, sp: 10, cp: 4, cr: 0, np: -16, Lw: 8, La: 22, Le: 84, Rw: 104, Ra: 20, Re: 74, Ly: 0.085, Lz: 0.08, Lp: 0, Lb: 0, Ry: 0.085, Rz: -0.06, Rp: 0, Rb: 0 } },
  { t: 1.24, p: { hy: -0.05, hp: 6, sp: 2, np: -10, cyaw: 10, Lw: -14, La: 20, Le: 74, Rw: 44, Ra: 20, Rt: -24, Re: 128 } },
  { t: 1.5, p: { hy: -0.05, hp: 5, sp: 2, np: -8, cyaw: 8, Lw: -10, Le: 60, Rw: 40, Re: 122 } },
]);
