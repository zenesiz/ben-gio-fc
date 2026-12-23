import { stepLength } from '../sim/constants.ts';
import { clamp01, fract, lerp, smooth, TAU } from '../sim/math.ts';
import { P, type Pose } from './pose.ts';
import type { Rig } from './rig.ts';

const D = Math.PI / 180;
/** Các mốc vận tốc: đứng, đi bộ, chạy chậm, chạy, nước rút. */
const V = [0, 1.6, 3.5, 5.5, 8.2];
function at(v: number, k: readonly number[]): number {
  let i = 0; while (i < 3 && v > V[i + 1]!) i++;
  return lerp(k[i]!, k[i + 1]!, clamp01((v - V[i]!) / (V[i + 1]! - V[i]!)));
}

/** Góc hông và gối ở ba mốc khi chân vung: [thời điểm, hông, gối] theo từng vận tốc. */
const SWING = {
  t: [0.28, 0.56, 0.82],
  hip: [[4, 8, 4, 2, -2], [12, 28, 32, 42, 56], [14, 30, 42, 54, 70]],
  knee: [[30, 58, 86, 108, 124], [28, 48, 88, 110, 124], [12, 16, 42, 56, 62]],
};

const hipHeight = (rig: Rig, v: number, ph: number, duty: number): number => {
  const amp = at(v, [0, 0.013, 0.026, 0.034, 0.036]), lag = lerp(0, duty / 2, smooth(1.8, 3.4, v));
  return rig.hipY - at(v, [0.02, 0.016, 0.034, 0.046, 0.062]) - amp * Math.cos(2 * TAU * (ph - lag));
};

const foot = { y: 0, z: 0, pitch: 0, bend: 0 };

/** Giai đoạn bàn chân bám đất: ức chân đứng yên trên cỏ, gót nhấc dần rồi rời đất. */
function stance(rig: Rig, v: number, s: number, duty: number): void {
  const travel = duty * 2 * stepLength(v), ahead = at(v, [0.5, 0.52, 0.47, 0.42, 0.36]);
  const land = at(v, [0, -16, -7, 4, 16]) * D, off = at(v, [4, 46, 52, 56, 60]) * D;
  const lift = at(v, [0.5, 0.5, 0.4, 0.3, 0.12]);
  const pitch = s < 0.16 ? lerp(land, 0, s / 0.16) : s < lift ? 0 : off * Math.pow((s - lift) / (1 - lift), 1.7);
  const pivot = pitch >= 0 ? rig.ballZ : -0.07, c = Math.cos(pitch), n = Math.sin(pitch);
  foot.y = rig.ankleY * c + pivot * n;
  foot.z = travel * (ahead - s) + pivot + rig.ankleY * n - pivot * c;
  foot.pitch = pitch; foot.bend = Math.max(0, pitch);
}

/** Từ vị trí cổ chân suy ra góc hông và gối (mặt phẳng dọc). */
function angles(rig: Rig, hipY: number, y: number, z: number): [number, number] {
  const a = rig.thigh, b = rig.shin, dy = hipY - y, d = Math.min(Math.hypot(dy, z), (a + b) * 0.998);
  const knee = Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b));
  const hip = Math.atan2(z, dy) + Math.acos((a * a + d * d - b * b) / (2 * a * d));
  return [hip, knee];
}

function hermite(u: number, t: number[], p: number[], m0: number, m1: number): number {
  let i = 0; while (i < t.length - 2 && u > t[i + 1]!) i++;
  const h = t[i + 1]! - t[i]!, x = (u - t[i]!) / h;
  const tan = (k: number) => (k === 0 ? m0 : k === t.length - 1 ? m1 : (p[k + 1]! - p[k - 1]!) / (t[k + 1]! - t[k - 1]!));
  const x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * p[i]! + (x3 - 2 * x2 + x) * h * tan(i) + (-2 * x3 + 3 * x2) * p[i + 1]! + (x3 - x2) * h * tan(i + 1);
}

/** Dáng đi, chạy, nước rút là một hàm liên tục theo vận tốc, nên tăng tốc không bao giờ bị giật dáng. */
export function locomotion(rig: Rig, phase: number, v: number, out: Pose): void {
  const duty = at(v, [0.65, 0.62, 0.45, 0.34, 0.25]);
  const c = Math.cos(TAU * phase);
  const hy = hipHeight(rig, v, phase, duty);
  out[P.hx] = Math.sin(TAU * (phase + 0.1)) * at(v, [0, 0.02, 0.012, 0.008, 0.006]);
  out[P.hy] = hy - rig.hipY;
  out[P.hz] = at(v, [0, 0, 0.01, 0.02, 0.03]);
  const hyaw = -at(v, [0, 6, 8, 10, 13]) * D * c, roll = at(v, [0, 3, 3, 4, 4]) * D * Math.sin(TAU * (phase + 0.1));
  const lean = at(v, [2, 3, 7, 10, 15]) * D, spine = at(v, [2, 2, 4, 5, 7]) * D;
  out[P.hp] = lean; out[P.hyaw] = hyaw; out[P.hr] = roll;
  const turn = at(v, [0, 7, 12, 15, 19]) * D * c;
  out[P.sp] = spine; out[P.syaw] = (turn - hyaw) * 0.45; out[P.sr] = -roll * 0.6;
  out[P.cp] = spine * 0.5; out[P.cyaw] = (turn - hyaw) * 0.55; out[P.cr] = -roll * 0.6;
  out[P.np] = -(lean + spine * 1.5) * 0.8; out[P.nyaw] = -turn * 0.95; out[P.nr] = 0;

  const ca = Math.cos(TAU * (phase - 0.025)), W = at(v, [2, 20, 36, 48, 60]) * D, w0 = at(v, [4, 2, 0, 4, 8]) * D;
  const elbow = at(v, [14, 22, 74, 90, 98]) * D, open = at(v, [0, 6, 10, 14, 20]) * D;
  const abd = at(v, [9, 9, 15, 17, 16]) * D, tw = at(v, [0, -6, -20, -26, -24]) * D;
  for (const [o, k] of [[P.Rw, ca], [P.Lw, -ca]] as const) {
    out[o] = w0 + W * k; out[o + 1] = abd + (k < 0 ? -k * 6 * D : 0); out[o + 2] = tw * (0.6 + 0.4 * k); out[o + 3] = elbow + open * k;
  }

  const width = at(v, [0.105, 0.088, 0.07, 0.056, 0.045]), toeOut = at(v, [14, 9, 5, 3, 1]) * D;
  for (const [o, off] of [[P.Lx, 0], [P.Rx, 0.5]] as const) {
    const f = fract(phase - off);
    if (f < duty) stance(rig, v, f / duty, duty);
    else {
      const u = (f - duty) / (1 - duty);
      stance(rig, v, 1, duty); const p1 = foot.pitch;
      const [h0, k0] = angles(rig, hipHeight(rig, v, duty, duty), foot.y, foot.z);
      stance(rig, v, 0, duty); const p0 = foot.pitch;
      const [h1, k1] = angles(rig, hipHeight(rig, v, 0, duty), foot.y, foot.z);
      const t = [0, ...SWING.t, 1];
      const H = [h0, ...SWING.hip.map((k) => at(v, k) * D), h1], K = [k0, ...SWING.knee.map((k) => at(v, k) * D), k1];
      const h = hermite(u, t, H, (H[1]! - h0) / t[1]! * 0.7, -at(v, [0, 0.4, 1.2, 1.6, 2.2]));
      const k = Math.max(0.05, hermite(u, t, K, (K[1]! - k0) / t[1]! * 1.1, -at(v, [0, 0, 0.6, 0.8, 0.6])));
      foot.z = rig.thigh * Math.sin(h) + rig.shin * Math.sin(h - k);
      foot.y = Math.max(rig.ankleY * 0.95, hy - rig.thigh * Math.cos(h) - rig.shin * Math.cos(h - k));
      // Mũi chân duỗi khi thu gót, vểnh lại trước khi tiếp đất
      foot.pitch = u < 0.2 ? lerp(p1, p1 + 0.28, u / 0.2) : lerp(p1 + 0.28, p0, smooth(0.2, 0.92, u));
      foot.bend = p1 * (1 - smooth(0, 0.18, u));
    }
    out[o] = width + (f > duty ? 0.012 * Math.sin((Math.PI * (f - duty)) / (1 - duty)) : 0);
    out[o + 1] = foot.y; out[o + 2] = foot.z; out[o + 3] = foot.pitch; out[o + 4] = toeOut; out[o + 5] = 0.02; out[o + 6] = foot.bend;
  }
}

/** Đứng tại chỗ: gối chùng, thở, dồn trọng tâm qua lại, sẵn sàng bật đi. */
export function idle(rig: Rig, t: number, out: Pose, alert = 1): void {
  const br = Math.sin(t * 2.3), sw = Math.sin(t * 0.8);
  out.fill(0);
  out[P.hx] = sw * 0.016; out[P.hy] = -0.026 - 0.028 * alert + br * 0.004; out[P.hz] = -0.012;
  out[P.hp] = (3 + 7 * alert) * D; out[P.hyaw] = -7 * D; out[P.hr] = sw * 1.8 * D;
  out[P.sp] = (2 + 4 * alert) * D + br * 0.012; out[P.syaw] = 2 * D; out[P.sr] = -sw * 1.2 * D;
  out[P.cp] = 2 * D + br * 0.018; out[P.cyaw] = 3 * D;
  out[P.np] = -(5 + 8 * alert) * D - br * 0.012;
  out[P.Lw] = (2 + 10 * alert) * D + br * 0.02; out[P.La] = (11 + 7 * alert) * D; out[P.Lt] = -14 * D; out[P.Le] = (16 + 26 * alert) * D;
  out[P.Rw] = (-3 + 6 * alert) * D - br * 0.02; out[P.Ra] = (11 + 8 * alert) * D; out[P.Rt] = -14 * D; out[P.Re] = (14 + 24 * alert) * D;
  out[P.Lx] = 0.125; out[P.Ly] = rig.ankleY; out[P.Lz] = 0.075; out[P.Lo] = 14 * D; out[P.Lk] = 0.06;
  out[P.Rx] = 0.128; out[P.Ry] = rig.ankleY + 0.008 * alert; out[P.Rz] = -0.075; out[P.Rp] = 0.07 * alert; out[P.Ro] = 19 * D; out[P.Rk] = 0.08; out[P.Rb] = 0.07 * alert;
}
