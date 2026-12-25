import type { Cmd } from '../data/squads.ts';
import type { GagId } from '../sim/match/state.ts';
import { clamp01, lerp, smooth, TAU } from '../sim/math.ts';
import { sample, LEAP, SHOT } from './clips.ts';
import { newPose, P, type Pose, type PoseKey } from './pose.ts';
import type { Rig } from './rig.ts';

const D = Math.PI / 180;
/** Chuyển động của cả thân người ngoài phần khớp xương: chúi, lật nghiêng, xoay, nhấc khỏi mặt đất. */
export interface Lift { pitch: number; roll: number; yaw: number; y: number; z: number }
/** Các trò của lõi, cộng thêm động tác qua người chỉ để vẽ. */
export type PoseId = GagId | 'step' | 'roul' | 'drag' | 'fake' | 'ride' | 'strut' | 'offer' | 'snap' | 'hush' | 'point' | 'twirl' | 'lift' | 'blow';
export interface GagView { id: PoseId; t: number; dur: number; side: number; seed: number }

let o: Pose = newPose(), w = 1;
/** Đặt nhiều khớp một lúc: góc viết bằng độ, độ dài bằng mét. */
const LEN = new Set<string>(['hx', 'hy', 'hz', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz']);
function set(v: Partial<Record<PoseKey, number>>, k = 1): void { for (const n in v) { const i = P[n as PoseKey], x = v[n as PoseKey]!; o[i] = lerp(o[i]!, LEN.has(n) ? x : x * D, k * w); } }
const arms = (sw: number, out: number, bend: number, tw = 0, k = 1): void => set({ Lw: sw, La: out, Le: bend, Lt: tw, Rw: sw, Ra: out, Re: bend, Rt: tw }, k);

/** Ngồi bệt: mông chạm cỏ, hai chân duỗi trước, tay chống sau. */
function sit(rig: Rig, k: number, a = rig.ankleY): void {
  set({ hx: 0, hy: 0.17 - rig.hipY, hz: -0.08, hp: -16, hyaw: 0, hr: 0, sp: 10, cp: 8, sr: 0, cr: 0, syaw: 0, cyaw: 0, np: -4, nr: 0, Lx: 0.17, Ly: a + 0.02, Lz: 0.6, Lp: -34, Lo: 16, Lk: 12, Lb: 0, Rx: 0.19, Ry: a + 0.02, Rz: 0.52, Rp: -30, Ro: 20, Rk: 16, Rb: 0 }, k);
  arms(-34, 26, 14, 0, k);
}
/** Xoay cả người quanh tâm thân thay vì quanh gót chân. */
const tumble = (l: Lift, a: number, c = 0.85): void => { l.pitch = a; l.y += c - c * Math.cos(a); l.z += -c * Math.sin(a); };
/** Nằm sấp hoặc ngửa: k = 1 là sấp, -1 là ngửa. */
const lie = (l: Lift, k: number): void => { l.pitch = k * 90 * D; l.y += Math.abs(k) * 0.15; l.z -= k * 0.7; };

/** Diễn một trò. Trả về độ đậm của trò đó so với dáng chạy bình thường. */
export function gagPose(rig: Rig, g: GagView, clock: number, out: Pose, l: Lift): number {
  o = out; w = 1; const { t, dur, side } = g, up = rig.ankleY, end = smooth(dur, dur - 0.32, t), q = Math.sin(clock * 9 + g.seed), beat = Math.sin(clock * 13);
  switch (g.id) {
    case 'bum': case 'bounce': {
      const hit = g.id === 'bounce', a = smooth(0, 0.16, t), b = smooth(0.2, 0.36, t); w = a * end;
      if (hit) { l.pitch = -38 * D * a * (1 - b); l.y += Math.sin(Math.PI * clamp01(t / 0.36)) * 0.42; }
      set({ hp: -22, sp: -12, np: 10, Lx: 0.14, Ly: up + 0.16, Lz: 0.36, Lp: -30, Rx: 0.16, Ry: up, Rz: 0.1 }); arms(70, 62, 30 + 20 * beat);
      sit(rig, b); set({ hy: 0.17 - rig.hipY + 0.07 * Math.abs(Math.sin(t * 16)) * Math.exp(-(t - 0.36) * 6) }, b);
      if (t > 0.75) { set({ nyaw: 26 * Math.sin((t - 0.75) * 15) * Math.exp(-(t - 0.75) * 1.6), np: 4, Rw: 128, Ra: 34, Re: 128, Rt: -20 }, smooth(0.75, 0.95, t)); } break;
    }
    case 'slip': {
      // Vỏ chuối: hai chân bay lên trời, người nằm ngang giữa không trung rồi rơi bịch
      const a = smooth(0, 0.3, t), fall = smooth(0.42, 0.62, t); w = smooth(0, 0.08, t) * end; const rise = smooth(dur - 0.6, dur - 0.05, t);
      l.pitch = -92 * D * a * (1 - rise); l.y += (Math.sin(Math.PI * 0.5 * a) * 0.95 * (1 - fall) + 0.15 * fall) * (1 - rise); l.z += 0.7 * a * (1 - rise);
      set({ hp: 28 * (1 - fall), sp: 12, np: 22, Lx: 0.16, Ly: 0.62 + 0.2 * q * (1 - fall), Lz: 0.42, Lp: 20, Rx: 0.18, Ry: 0.5 - 0.2 * q * (1 - fall), Rz: 0.56, Rp: 10 }); arms(60 + 50 * q * (1 - fall), 82, 26);
      if (fall > 0) set({ Ly: 0.32 + 0.05 * q, Lz: 0.14, Ry: 0.2, Rz: 0.1 }, fall * 0.8); break;
    }
    case 'face': {
      const a = smooth(0, 0.34, t), rise = smooth(dur - 0.55, dur, t); w = smooth(0, 0.1, t) * end; const k = a * (1 - rise); lie(l, k); l.y += Math.sin(Math.PI * clamp01(t / 0.36)) * 0.3;
      set({ hp: -8, sp: -10, cp: -10, np: -30 + 34 * smooth(0.4, 0.55, t), Lx: 0.13, Ly: up + 0.05, Lz: -0.05, Lp: 60, Rx: 0.13, Ry: up + 0.05, Rz: -0.05, Rp: 60 }); arms(168, 24, 12);
      if (t > 0.7) set({ Ly: up + 0.16 + 0.12 * Math.max(0, Math.sin(t * 17)), Lz: -0.34 }, 0.9); break;
    }
    case 'flip': {
      const k = clamp01(t / 0.55), e = smooth(0, 1, k), b = smooth(0.5, 0.62, t); w = smooth(0, 0.08, t) * end; if (k < 1) tumble(l, e * TAU); l.y += Math.sin(Math.PI * k) * 0.95;
      set({ hp: 40, sp: 34, cp: 20, np: 20, Lx: 0.13, Ly: 0.55, Lz: 0.2, Lp: 40, Rx: 0.13, Ry: 0.5, Rz: 0.26, Rp: 40 }, 1 - b); arms(76, 26, 76, 0, 1 - b); sit(rig, b);
      if (t > 0.85) set({ nyaw: 30 * Math.sin((t - 0.85) * 13) * Math.exp(-(t - 0.85) * 1.5), Lw: 126, La: 38, Le: 126, Rw: 126, Ra: 38, Re: 126 }, smooth(0.85, 1.05, t)); break;
    }
    case 'spin': {
      const s = Math.min(1, t / 1.1), a = 1 - (1 - s) * (1 - s); w = smooth(0, 0.12, t) * end; l.yaw = side * TAU * 3 * a; const z = smooth(1, 1.25, t), c = clock * 7;
      set({ hy: -0.03, hp: 4, np: -6, Lx: 0.1, Ly: up + 0.02, Lz: 0, Lp: 22, Lb: 22, Rx: 0.2, Ry: up + 0.34, Rz: -0.24, Rp: 60 }, 1 - z); arms(8, 86, 10, 0, 1 - z);
      // Hết xoay thì lảo đảo như say sóng
      if (z > 0) { l.roll = Math.sin(c) * 9 * D * z; l.pitch = Math.cos(c) * 7 * D * z; set({ hy: -0.09, hx: Math.sin(c) * 0.06, hp: 6, np: 14, nr: 16 * Math.sin(c + 0.6), Lx: 0.2, Ly: up, Lz: 0.04, Lo: 20, Rx: 0.2, Ry: up, Rz: -0.02, Ro: 20 }, z); arms(26 + 14 * Math.sin(c), 40, 40, 0, z); } break;
    }
    case 'split': {
      // Dạng chân cúi nhìn xem bóng chui đi đâu, rồi ngã chúi ra sau
      const a = smooth(0, 0.16, t), b = smooth(1.15, 1.42, t); w = a * end;
      set({ hy: -0.36, hz: -0.1, hp: 74, sp: 26, cp: 16, np: 38, nyaw: 12 * Math.sin(t * 6), Lx: 0.52, Ly: up, Lz: 0, Lo: 34, Lk: 10, Rx: 0.52, Ry: up, Rz: 0, Ro: 34, Rk: 10 }); arms(14, 20, 26);
      if (b > 0) { l.y += Math.sin(Math.PI * b) * 0.12; sit(rig, b); set({ Rw: 132, Ra: 30, Re: 130, Rt: -30, np: 6, nr: 12 }, smooth(1.45, 1.6, t)); } break;
    }
    case 'bonk': {
      const a = smooth(0, 0.1, t); w = a * end; l.pitch = -20 * D * Math.exp(-t * 3.4) * a; set({ hy: -0.06 + 0.05 * Math.abs(q), hp: 10, sp: 14, np: 18, nr: 8 * q, Lx: 0.16, Ly: up + 0.05 * Math.max(0, q), Lz: 0.03, Rx: 0.16, Ry: up + 0.05 * Math.max(0, -q), Rz: 0 }); set({ Lw: 116, La: 46, Le: 138, Lt: 6, Rw: 116, Ra: 46, Re: 138, Rt: 6 }); break;
    }
    case 'dream': {
      // Vẫn chạy ngon lành, một lúc sau mới ngó xuống chân: ủa bóng đâu?
      const a = smooth(dur * 0.52, dur * 0.62, t); w = a * end; if (a <= 0) return 0;
      set({ hp: 8, sp: 6, np: 30, nyaw: 38 * Math.sin((t - dur * 0.55) * 7), Lx: 0.13, Ly: up, Lz: 0.06, Rx: 0.13, Ry: up, Rz: -0.05, Rw: 150, Ra: 26, Re: 134 + 8 * beat, Rt: -10, Lw: 10, La: 40, Le: 70, Lt: -50 }); break;
    }
    case 'read': {
      w = smooth(0, 0.2, t) * end; set({ hy: -0.02, hp: 2, sp: 6, cp: 6, np: 26 + 2 * q, nr: 10 * Math.sin(clock * 2.4), hr: 3 * Math.sin(clock * 2.4), Lx: 0.08, Ly: up, Lz: 0.03, Rx: 0.08, Ry: up, Rz: -0.02, Lw: 52, La: 6, Le: 78, Lt: 26, Rw: 52, Ra: 6, Re: 78, Rt: 26 }); break;
    }
    case 'sleep': {
      const n = (t * 0.9) % 1, nod = smooth(0, 0.75, n) * (1 - smooth(0.86, 0.94, n)); w = smooth(0, 0.35, t) * end; l.pitch = 6 * D * nod; l.roll = 5 * D * Math.sin(clock * 1.7);
      set({ hy: -0.05, hp: 6, sp: 12 + 8 * nod, cp: 10, np: 12 + 34 * nod, nr: 14, Lx: 0.1, Ly: up, Lz: 0.03, Rx: 0.1, Ry: up, Rz: -0.03 }); arms(2, 9, 8); break;
    }
    case 'tiptoe': {
      const c = clock * 7.5, a = Math.max(0, Math.sin(c)), b = Math.max(0, -Math.sin(c)); w = smooth(0, 0.2, t) * end;
      set({ hy: 0.05, hp: 10, sp: 12, np: -4, nyaw: 26 * Math.sin(clock * 3), Lx: 0.08, Ly: up + 0.09 + 0.24 * a, Lz: 0.05 + 0.12 * a, Lp: 46, Lb: 40, Rx: 0.08, Ry: up + 0.09 + 0.24 * b, Rz: 0.05 + 0.12 * b, Rp: 46, Rb: 40, Lw: 46, La: 22, Le: 112, Rw: 46, Ra: 22, Re: 112 }); break;
    }
    case 'ticket': {
      const c = Math.floor(t * 3.4) % 3; w = smooth(0, 0.18, t) * end;
      set({ hp: 8, sp: 12, np: 28, nyaw: [24, -24, 0][c]!, Lx: 0.13, Ly: up, Lz: 0.04, Rx: 0.13, Ry: up, Rz: -0.04, Lw: [18, 48, -26][c]! + 5 * beat, La: [16, 2, 24][c]!, Le: [62, 116, 50][c]!, Lt: 30, Rw: [48, 18, -26][c]! - 5 * beat, Ra: [2, 16, 24][c]!, Re: [116, 62, 50][c]!, Rt: 30 }); break;
    }
    case 'shiver': {
      const j = Math.sin(clock * 52); w = smooth(0, 0.12, t) * end; l.roll = 1.6 * D * j; set({ hy: -0.13 + 0.006 * j, hp: 12, sp: 14, np: -6, nyaw: 7 * j, Lx: 0.13, Ly: up, Lz: 0.03, Lk: -9 + 8 * j, Lo: -8, Rx: 0.13, Ry: up, Rz: -0.02, Rk: -9 - 8 * j, Ro: -8, Lw: 62, La: 4, Le: 128, Lt: 40, Rw: 62, Ra: 4, Re: 128, Rt: 40 }); break;
    }
    case 'row': {
      const r = Math.sin(clock * 5.4), c = Math.cos(clock * 5.4); w = smooth(0, 0.2, t) * end;
      set({ hp: 16 + 13 * r, sp: 8 + 9 * r, hy: -0.09 - 0.02 * r, hyaw: -20, cyaw: -7, Lw: 62 + 16 * r, Rw: 52 + 16 * r, La: 2, Ra: 6, Lt: -28, Rt: -22, Le: 52 - 38 * r + 6 * c, Re: 58 - 40 * r + 6 * c, Lz: 0.2, Rz: -0.2, Lx: 0.17, Rx: 0.17, Ly: up, Ry: up, np: -14 - 7 * r }); break;
    }
    case 'bow': {
      const n = Math.sin(Math.min(1, t / 0.45) * Math.PI * 0.5) * (0.82 + 0.18 * Math.sin(t * 9)); w = smooth(0, 0.12, t) * end; set({ hy: -0.04, hz: -0.08, hp: 58 * n, sp: 20 * n, np: 4, Lx: 0.07, Ly: up, Lz: 0.02, Rx: 0.07, Ry: up, Rz: 0, Lw: 96, La: 4, Le: 16, Rw: 96, Ra: 4, Re: 16 }); break;
    }
    case 'pack': {
      // Ôm khư khư ổ bánh mì, liếc trái liếc phải
      w = smooth(0, 0.16, t) * end; l.yaw = side * 40 * D * smooth(0.1, 0.4, t); set({ hy: -0.06, hp: 14, sp: 18, cp: 10, np: 0, nyaw: 44 * Math.sign(Math.sin(t * 4.6)), Lx: 0.12, Ly: up, Lz: 0.05, Rx: 0.12, Ry: up, Rz: -0.04, Lw: 44, La: -2, Le: 122, Lt: 46, Rw: 36, Ra: -2, Re: 116, Rt: 46 }); break;
    }
    case 'palm': {
      const a = smooth(0, 0.3, t), k = smooth(0.25, 0.55, t); w = a * end; set({ Lw: 142, La: 44, Le: 124, Rw: 142, Ra: 44, Re: 124, np: -20 + 44 * k, hp: 6 });
      if (g.seed % 2 < 1) set({ hy: 0.47 - rig.hipY, hz: 0.02, hp: 10, sp: 14, Lx: 0.13, Ly: up + 0.02, Lz: -0.36, Lp: 72, Rx: 0.13, Ry: up + 0.02, Rz: -0.36, Rp: 72 }, k); break;
    }
    case 'slide': {
      const a = smooth(0, 0.14, t); w = a * end; l.y += 0.02; set({ hx: 0, hy: 0.2 - rig.hipY, hz: -0.2, hp: -30, hr: side * 14, hyaw: side * 16, sp: 8, cp: 10, np: 12, Lx: 0.1, Ly: up + 0.05, Lz: 0.66, Lp: -30, Rx: 0.34, Ry: up + 0.02, Rz: 0.02, Rp: 30, Rk: 40, Lw: 40, La: 66, Le: 24, Rw: -46, Ra: 40, Re: 14 }); break;
    }
    case 'clamp': stance(rig, 'clamp', clock, 1, side); w = end; break;
    case 'stand': stance(rig, 'stand', clock, 1, side); w = end; break;
    case 'dive': case 'early': {
      const a = smooth(0, 0.3, t), land = smooth(0.4, 0.55, t), rise = smooth(dur - 0.45, dur, t); w = smooth(0, 0.08, t) * end; l.roll = side * 82 * D * a * (1 - rise); l.y += (Math.sin(Math.PI * clamp01(t / 0.52)) * 0.72 + 0.17 * land) * (1 - rise);
      set({ hp: -4, sp: -6, np: -10, nr: -side * 20, Lx: 0.1, Ly: up + 0.1, Lz: side > 0 ? 0.22 : -0.12, Lp: 40, Rx: 0.1, Ry: up + 0.1, Rz: side > 0 ? -0.12 : 0.22, Rp: 40 }); arms(172, 12, 8);
      if (g.id === 'early' && t > 0.8) set({ Lw: 150 + 26 * Math.max(0, Math.sin(t * 15)), Rw: 150, np: 26 }, smooth(0.8, 0.95, t)); break;
    }
    case 'smother': {
      const a = smooth(0, 0.16, t); w = a * end; set({ hy: 0.42 - rig.hipY, hz: -0.02, hp: 36, sp: 24, cp: 16, np: -26, Lx: 0.13, Ly: up + 0.02, Lz: -0.34, Lp: 70, Rx: 0.17, Ry: up, Rz: 0.2, Rp: 0, Lw: 46, La: 8, Le: 84, Lt: 34, Rw: 46, Ra: 8, Re: 84, Rt: 34 }); break;
    }
    case 'joy': w = smooth(0, 0.2, t) * end; joy(rig, g, clock, l); break;
    // Nâng chén hai tay, ngửa cổ nhấp một ngụm rồi khà một tiếng
    case 'sip': {
      const c = t % 1.35, k = smooth(0.25, 0.55, c) * (1 - smooth(0.85, 1.1, c)); w = smooth(0, 0.18, t) * end;
      set({ hy: -0.02, hp: 2, sp: 2 - 6 * k, np: lerp(12, -20, k), nr: 6 * Math.sin(clock * 2), Lx: 0.08, Ly: up, Lz: 0.03, Rx: 0.08, Ry: up, Rz: -0.02, Lw: lerp(54, 74, k), La: 3, Le: lerp(92, 124, k), Lt: 38, Rw: lerp(54, 74, k), Ra: 3, Re: lerp(92, 124, k), Rt: 38 }); break;
    }
    // Ho sặc: gập người từng cơn, một tay che miệng, tay kia quạt lấy quạt để
    case 'cough': {
      const j = Math.pow(Math.max(0, Math.sin(t * 11)), 3) * (Math.sin(t * 2.6) > -0.5 ? 1 : 0.2), f = Math.sin(clock * 19); w = smooth(0, 0.12, t) * end; l.pitch = 5 * D * j;
      set({ hy: -0.08 - 0.03 * j, hp: 20 + 12 * j, sp: 16 + 10 * j, cp: 6, np: 6 + 14 * j, Lx: 0.16, Ly: up, Lz: 0.05, Rx: 0.16, Ry: up, Rz: -0.04, Rw: 72, Ra: 2, Re: 130, Rt: 42, Lw: 84, La: 14 + 24 * f, Le: 92, Lt: 6 }); break;
    }
    // Tạo dáng: cứ chưa đầy một giây đổi một kiểu, dáng nào cũng rất nghiêm túc
    case 'pose': {
      const i = Math.floor(t / 0.86), n = (t / 0.86) % 1, k = smooth(0, 0.16, n), m = i % 3; w = smooth(0, 0.1, t) * end; l.y += 0.07 * Math.sin(Math.PI * clamp01(n / 0.22));
      if (m === 0) set({ hx: 0.06, hr: -10, sr: 8, np: -6, nr: 16, Lx: 0.1, Ly: up, Lz: 0.12, Lp: 14, Rx: 0.14, Ry: up, Rz: -0.04, Rw: 112, Ra: 44, Re: 130, Rt: 4, Lw: -4, La: 40, Le: 78, Lt: -50 }, k);
      else if (m === 1) set({ hy: -0.12, hp: -4, sp: -8, cp: -8, np: -14, nyaw: 30, Lx: 0.34, Ly: up, Lz: 0.02, Lo: 28, Rx: 0.34, Ry: up, Rz: 0, Ro: 28, Rw: 166, Ra: 34, Re: 4, Lw: -4, La: 44, Le: 80, Lt: -50 }, k);
      else set({ hy: 0.44 - rig.hipY, hz: 0.02, hp: 8, sp: 4, np: -10, nr: -10, Lx: 0.13, Ly: up + 0.02, Lz: -0.32, Lp: 70, Rx: 0.17, Ry: up, Rz: 0.24, Lw: 64, La: 2, Le: 120, Lt: 40, Rw: 50, Ra: 24, Re: 84, Rt: 10 }, k); break;
    }
    // Nhẩm tính: chỉ từng ngón tay, bí quá thì ngước lên trời gãi đầu
    case 'count': {
      const c = t % 1.9, up2 = smooth(1.15, 1.35, c) * (1 - smooth(1.75, 1.9, c)), tap = Math.max(0, Math.sin(t * 13)); w = smooth(0, 0.18, t) * end;
      set({ hy: -0.03, hp: 4, sp: 8 - 12 * up2, np: lerp(26, -22, up2), nr: 8 * up2, nyaw: 14 * up2, Lx: 0.11, Ly: up, Lz: 0.04, Rx: 0.11, Ry: up, Rz: -0.03, Lw: 48, La: 2, Le: 86, Lt: 30, Rw: lerp(50 + 7 * tap, 148, up2), Ra: lerp(2, 28, up2), Re: lerp(96, 134, up2), Rt: lerp(36, -8, up2) }); break;
    }
    // Chói mắt: tay áo che mặt, lùi dần, tay kia xua đi
    case 'blind': {
      const c = clock * 6.5, a = Math.max(0, Math.sin(c)), b = Math.max(0, -Math.sin(c)); w = smooth(0, 0.1, t) * end; l.pitch = -9 * D; l.roll = 5 * D * Math.sin(c * 0.5);
      set({ hy: -0.08, hp: -6, sp: -8, np: 10, nyaw: -24, Lx: 0.16, Ly: up + 0.12 * a, Lz: 0.04 - 0.12 * a, Rx: 0.16, Ry: up + 0.12 * b, Rz: 0.02 - 0.12 * b, Lw: 104, La: 6, Le: 112, Lt: 44, Rw: 72 + 10 * Math.sin(clock * 11), Ra: 20 + 16 * Math.sin(clock * 9), Re: 20 }); break;
    }
    // Mò trong sương: hai tay quờ quạng phía trước, bước thấp bước cao
    case 'grope': {
      const c = clock * 5, a = Math.max(0, Math.sin(c)), b = Math.max(0, -Math.sin(c)); w = smooth(0, 0.15, t) * end; l.yaw = 0.5 * Math.sin(t * 2.1) * side;
      set({ hy: -0.05, hp: 10, sp: 6, np: -10, nyaw: 22 * Math.sin(c * 0.6), Lx: 0.13, Ly: up + 0.16 * a, Lz: 0.05 + 0.1 * a, Rx: 0.13, Ry: up + 0.16 * b, Rz: 0.05 + 0.1 * b, Lw: 82 + 12 * Math.sin(c * 1.3), La: 12 + 16 * Math.sin(c * 0.9), Le: 8, Rw: 82 - 12 * Math.sin(c * 1.3), Ra: 12 - 16 * Math.sin(c * 0.9 + 1), Re: 8 }); break;
    }
    // Ký tên lia lịa, thỉnh thoảng ngắm lại chữ ký
    case 'sign': {
      const q2 = Math.sin(t * 24), see = smooth(0.7, 0.8, (t * 0.7) % 1) * (1 - smooth(0.94, 1, (t * 0.7) % 1)); w = smooth(0, 0.18, t) * end;
      set({ hy: -0.02, hp: 4, sp: 8, np: lerp(28, 12, see), nr: 10 * see, Lx: 0.1, Ly: up, Lz: 0.03, Rx: 0.1, Ry: up, Rz: -0.03, Lw: lerp(50, 66, see), La: 2, Le: 86, Lt: 32, Rw: 54 + 4 * q2 * (1 - see), Ra: 2 + 5 * Math.sin(t * 9), Re: 92 + 7 * Math.cos(t * 24) * (1 - see), Rt: 34 }); break;
    }
    // Vỗ tay nhảy tưng tưng
    case 'clap': {
      const k = Math.abs(Math.sin(t * 13)), h = Math.abs(Math.sin(t * 6.5)); w = smooth(0, 0.15, t) * end; l.y += 0.09 * h;
      set({ hy: -0.03, hp: 2, np: -8, nr: 5 * Math.sin(t * 6.5), Lx: 0.11, Ly: up, Lz: 0.03, Lp: 20 * h, Rx: 0.11, Ry: up, Rz: -0.02, Rp: 20 * h, Lw: 74, La: 4 + 24 * k, Le: 66, Lt: 26, Rw: 74, Ra: 4 + 24 * k, Re: 66, Rt: 26 }); break;
    }

    // ----- dáng của người tung chiêu -----
    case 'ride': { const r = Math.sin(clock * 17); w = smooth(0, 0.14, t) * end; l.y += 0.24 + 0.012 * r; l.roll = 2 * D * r; set({ hy: -0.34, hp: 30, sp: 8, np: -34, Lx: 0.13, Ly: up, Lz: 0.14, Rx: 0.13, Ry: up, Rz: -0.02, Lw: 158 + 8 * r, La: 24, Le: 10, Rw: 158 - 8 * r, Ra: 24, Re: 10 }); break; }
    case 'strut': w = smooth(0, 0.16, t) * end; set({ hp: -4, sp: -8, cp: -8, np: -8, nyaw: 24 * Math.sin(clock * 3), Rw: 150, Ra: 40 + 14 * Math.sin(clock * 12), Re: 28, Lw: -6, La: 42, Le: 80, Lt: -50 }); break;
    case 'offer': w = smooth(0, 0.16, t) * end; set({ hy: -0.04, hp: 20, sp: 12, np: 2, Lx: 0.08, Ly: up, Lz: 0.03, Rx: 0.08, Ry: up, Rz: -0.02, Lw: 78, La: 2, Le: 26, Lt: 12, Rw: 78, Ra: 2, Re: 26, Rt: 12 }); break;
    case 'snap': w = smooth(0, 0.14, t) * end; set({ hy: -0.12, hp: 16, sp: 10, np: 4, nr: -6, Lx: 0.2, Ly: up, Lz: 0.12, Rx: 0.2, Ry: up, Rz: -0.1, Lw: 84, La: 14, Le: 116, Lt: 34, Rw: 84, Ra: 14, Re: 116, Rt: 34 }); break;
    case 'hush': w = smooth(0, 0.14, t) * end; set({ hy: -0.03, hp: 14, sp: 10, np: -8, Lx: 0.1, Ly: up, Lz: 0.03, Rx: 0.1, Ry: up, Rz: -0.02, Rw: 74, Ra: -2, Re: 134, Rt: 44, Lw: -4, La: 40, Le: 78, Lt: -50 }); break;
    // Thổi còi: má phồng, tay kia giơ thẳng lên trời
    case 'blow': w = smooth(0, 0.1, t) * end; l.y += 0.03 * Math.max(0, Math.sin(clock * 21)) * smooth(0.5, 0.1, t); set({ hy: -0.02, hp: 2, sp: -4, np: -10, Lx: 0.12, Ly: up, Lz: 0.03, Rx: 0.12, Ry: up, Rz: -0.03, Rw: 74, Ra: -2, Re: 134, Rt: 44, Lw: 164, La: 14, Le: 6 }); break;
    // Đứng khoanh tay úp mặt, thỉnh thoảng lén liếc lại
    case 'punish': { const peek = Math.max(smooth(0.9, 0.97, Math.sin(clock * 0.9 + g.seed)), smooth(0.7, 0.95, t) * smooth(1.75, 1.5, t)); w = smooth(0, 0.3, t) * end; set({ hp: 3, sp: 7, np: lerp(24, 4, peek), nyaw: 62 * peek * side, Lx: 0.07, Ly: up, Lz: 0.02, Rx: 0.07, Ry: up, Rz: 0, Lw: 44, La: 8, Le: 98, Lt: -66, Rw: 34, Ra: 8, Re: 100, Rt: -66 }); break; }
    // Hàng rào: tay che chỗ hiểm, mắt nhắm tịt; bóng đi là nhảy lên
    case 'wall': { const rest = dur - t, u = rest < 0.9 ? 1 - rest / 0.9 : 0, j = Math.sin(Math.PI * clamp01(u * 1.25)); w = smooth(0, 0.12, t); l.y += 0.52 * j; set({ hy: -0.05 - 0.05 * Math.sin(Math.PI * clamp01(u * 5)), hp: 7, sp: 6, np: 8 + 2 * q, nr: 5 * Math.sin(clock * 3 + g.seed), Lx: 0.09, Ly: up + 0.05 * j, Lz: 0.02 - 0.1 * j, Lp: 40 * j, Rx: 0.09, Ry: up + 0.05 * j, Rz: 0 - 0.14 * j, Rp: 46 * j, Lw: 24, La: -9, Le: 44, Lt: 46, Rw: 27, Ra: -9, Re: 46, Rt: 46 }); break; }
    case 'point': w = smooth(0, 0.14, t) * end; set({ hy: -0.03, hp: 2, sp: -2, np: -4, Lx: 0.14, Ly: up, Lz: 0.03, Rx: 0.14, Ry: up, Rz: -0.02, Rw: 96, Ra: 22, Re: 6, Lw: -4, La: 40, Le: 78, Lt: -50 }); break;
    case 'lift': { const r = Math.abs(Math.sin(clock * 7)); w = smooth(0, 0.2, t) * end; l.y += 0.07 * r; set({ hy: -0.03 * (1 - r), hp: -2, sp: -8, cp: -6, np: -22, Lx: 0.13, Ly: up, Lz: 0.03, Rx: 0.13, Ry: up, Rz: -0.02, Lw: 170, La: 10, Le: 8, Rw: 170, Ra: 10, Re: 8 }); break; }
    // Quay như compa: đứng trên một mũi chân, một chân duỗi ngang vạch vòng tròn
    case 'twirl': { w = smooth(0, 0.12, t) * end; l.yaw = side * TAU * 2 * smooth(0, dur, t); set({ hy: 0.02, hp: 4, np: -8, Lx: 0.03, Ly: up + 0.05, Lz: 0, Lp: 30, Lb: 30, Rx: 0.62, Ry: up + 0.2, Rz: 0, Rp: 20, Rk: 0 }); arms(168, 6, 10); break; }
    // Lách ngang: đảo vai một bên, hông bật sang bên kia
    case 'step': {
      const a = Math.sin(Math.PI * clamp01(t / dur)), b = Math.sin(TAU * clamp01(t / dur)); w = a; l.roll = -side * 19 * D * a; set({ hy: -0.13, hx: side * 0.09 * a, hr: side * 14 * b, sr: -side * 16 * b, cr: -side * 10 * b, nyaw: -side * 26 * b, hp: 16, np: -14 }, 0.85); set({ Lw: 24, La: 56, Le: 46, Rw: 24, Ra: 56, Re: 46 }, 0.8); break;
    }
    // Xoay compa: quay trọn một vòng quanh trái bóng, hai tay dang giữ thăng bằng
    case 'roul': {
      const k = clamp01(t / dur), a = Math.sin(Math.PI * Math.min(1, k * 1.08)); w = smooth(0, 0.1, t) * smooth(dur, dur - 0.1, t); l.yaw = side * TAU * smooth(0, 1, k); l.y += 0.05 * a;
      set({ hy: -0.1, hp: 8, sp: -4, np: -6, Lx: 0.08, Ly: up + 0.16 * a, Lz: 0.24 * a, Lp: 16, Rx: 0.1, Ry: up, Rz: -0.08, Rp: 30, Rb: 24 }, 0.9); arms(16, 66, 26); break;
    }
    // Kéo bóng quay lại: ngả người ra sau, gầm giày đè bóng
    case 'drag': { const a = Math.sin(Math.PI * clamp01(t / dur)); w = a; l.pitch = -9 * D * a; set({ hy: -0.12, hp: -6, sp: 6, np: 16, Lx: 0.08, Ly: up + 0.17, Lz: 0.36, Lp: -14, Rx: 0.12, Ry: up, Rz: -0.1 }, 0.9); arms(-8, 48, 40); break; }
    // Vờ sút: vung chân thật cao rồi hãm lại, đá vào không khí
    case 'fake': { const k = clamp01(t / dur), a = Math.sin(Math.PI * k); w = a; sample(SHOT, lerp(-0.2, -0.05, smooth(0, 0.75, k)), o); o[P.Ly]! += up - 0.085; o[P.Ry]! += up - 0.085; break; }
    // Đánh đầu: bật nhảy, ưỡn ra sau rồi gật mạnh
    case 'nod': {
      const snap = smooth(0.02, 0.13, t), rise = smooth(0, 0.08, t); w = rise * end; l.y += Math.sin(Math.PI * clamp01((t + 0.2) / 0.62)) * 0.46;
      set({ hp: lerp(-10, 24, snap), sp: lerp(-16, 20, snap), cp: lerp(-12, 14, snap), np: lerp(-30, 26, snap), Lx: 0.13, Ly: up + 0.1, Lz: -0.26, Lp: 50, Rx: 0.13, Ry: up + 0.06, Rz: -0.16, Rp: 46 }); arms(lerp(70, 10, snap), 52, 60); break;
    }
  }
  return w;
}

/** Bốn điệu ăn mừng, mỗi người một kiểu. */
function joy(rig: Rig, g: GagView, c: number, l: Lift): void {
  const up = rig.ankleY, k = g.seed % 4, b = Math.sin(c * 8), h = Math.abs(Math.sin(c * 6.5));
  if (k < 1) { sample(LEAP, g.t % 1.5, o); o[P.Ly]! += up - 0.085; o[P.Ry]! += up - 0.085; }
  else if (k < 2) { l.y += h * 0.34; set({ hy: -0.05, np: -14, Lx: 0.12 + 0.16 * h, Ly: up, Lz: 0, Lp: 30 * h, Rx: 0.12 + 0.16 * h, Ry: up, Rz: 0, Rp: 30 * h }); arms(10, 60 + 100 * h, 10); }
  else if (k < 3) { set({ hx: 0.09 * b, hr: -14 * b, sr: 16 * b, cr: 10 * b, hy: -0.12, np: -6, nr: -10 * b, Lx: 0.2, Ly: up, Lz: 0, Lo: 24, Lk: 14, Rx: 0.2, Ry: up, Rz: 0, Ro: 24, Rk: 14, Lw: 150, La: 48, Le: 132, Rw: 150, Ra: 48, Re: 132 }); }
  else { l.yaw = c * 5; set({ hy: -0.04, hr: 12, np: -8, Lx: 0.12, Ly: up + 0.14 * Math.max(0, b), Lz: 0.06, Lp: 18, Rx: 0.12, Ry: up + 0.14 * Math.max(0, -b), Rz: -0.06, Rp: 18 }); arms(4, 88, 4); }
}

/** Dáng đứng "khịa" trong lúc chờ chọn lệnh, khớp với câu vừa nói ra miệng. */
export function stancePose(rig: Rig, cmd: Cmd, clock: number, k: number, out: Pose, side: number): void { o = out; w = 1; stance(rig, cmd, clock, k, side); }
function stance(rig: Rig, cmd: Cmd, c: number, k: number, side: number): void {
  const up = rig.ankleY, b = Math.sin(c * 6), f = Math.max(0, Math.sin(c * 5));
  switch (cmd) {
    // Bò tót cào đất
    case 'slide': set({ hy: -0.2, hp: 38, sp: 16, np: -46, hyaw: side * 8, Lx: 0.16, Ly: up, Lz: 0.24, Rx: 0.16, Ry: up + 0.12 * f, Rz: -0.24 - 0.14 * f, Rp: 34, Lw: 24, La: 30, Le: 92, Rw: 24, Ra: 30, Re: 92 }, k); break;
    // Khép chặt hai gối, tay chặn đùi
    case 'clamp': set({ hy: -0.17 + 0.012 * b, hp: 26, sp: 16, np: -26, Lx: 0.1, Ly: up, Lz: 0.03, Lk: -13, Lo: -12, Rx: 0.1, Ry: up, Rz: 0, Rk: -13, Ro: -12, Lw: 26, La: 10, Le: 34, Lt: 24, Rw: 26, Ra: 10, Re: 34, Rt: 24 }, k); break;
    // Cột điện: dạng chân, dang tay, ưỡn ngực
    case 'stand': set({ hy: -0.1, hp: -4, sp: -6, cp: -8, np: -8, Lx: 0.36, Ly: up, Lz: 0.02, Lo: 26, Lk: 10, Rx: 0.36, Ry: up, Rz: 0, Ro: 26, Rk: 10, Lw: 4, La: 84, Le: 4 + 3 * b, Rw: 4, Ra: 84, Re: 4 - 3 * b }, k); break;
    // Lắc hông đảo chân
    case 'dribble': set({ hx: 0.08 * b, hy: -0.1, hp: 14, hr: -8 * b, cr: 8 * b, np: -12, Lx: 0.18, Ly: up + 0.05 * Math.max(0, b), Lz: 0.08, Rx: 0.18, Ry: up + 0.05 * Math.max(0, -b), Rz: -0.02, Lw: 20 * b, La: 40, Le: 50, Rw: -20 * b, Ra: 40, Re: 50 }, k); break;
    // Cúi nhìn chằm chằm vào hai chân đối thủ
    case 'meg': set({ hy: -0.16, hp: 34, sp: 18, np: 6 + 4 * b, Lx: 0.14, Ly: up, Lz: 0.12, Rx: 0.14, Ry: up, Rz: -0.14, Lw: 34, La: 14, Le: 58, Rw: 100 + 10 * b, Ra: 12, Re: 30 }, k); break;
    // Ngước lên trời, tay che nắng
    case 'flick': set({ hy: -0.04, hp: -6, sp: -8, np: -34, nyaw: 10 * Math.sin(c * 2), Lx: 0.13, Ly: up, Lz: 0.06, Rx: 0.13, Ry: up, Rz: -0.04, Rw: 128, Ra: 24, Re: 118, Rt: -18, Lw: 0, La: 38, Le: 74, Lt: -50 }, k); break;
    case 'power': set({ hy: -0.08, hp: 12, sp: 8, np: -14, Lx: 0.13, Ly: up, Lz: 0.12, Rx: 0.13, Ry: up + 0.1 * f, Rz: -0.24, Rp: 30, Lw: 40, La: 34, Le: 96, Rw: 170 * Math.max(0, b), Ra: 30, Re: 70 }, k); break;
    case 'chip': set({ hy: -0.04, hp: 4, np: -20, nr: 10, Lx: 0.1, Ly: up, Lz: 0.06, Rx: 0.1, Ry: up + 0.03, Rz: 0.12, Rp: 30, Lw: 6, La: 38, Le: 74, Lt: -50, Rw: 6, Ra: 38, Re: 74, Rt: -50 }, k); break;
    case 'fake': set({ hx: 0.05 * b, hy: -0.08, hp: 10, np: -8, nyaw: 34 * Math.sign(Math.sin(c * 4)), Lx: 0.13, Ly: up, Lz: 0.1, Rx: 0.13, Ry: up + 0.08 * f, Rz: -0.1 + 0.2 * f, Lw: 20, La: 26, Le: 60, Rw: 116, Ra: 20, Re: 132, Rt: -14 }, k); break;
    case 'dive': set({ hy: -0.24 + 0.03 * b, hx: 0.05 * Math.sin(c * 3), hp: 24, sp: 6, np: -26, Lx: 0.3, Ly: up, Lz: 0.05, Lo: 20, Rx: 0.3, Ry: up, Rz: 0.05, Ro: 20, Lw: 34, La: 62 + 10 * b, Le: 30, Rw: 34, Ra: 62 - 10 * b, Re: 30 }, k); break;
    case 'stay': set({ hy: -0.03, hp: 0, sp: -4, np: -6, Lx: 0.16, Ly: up, Lz: 0.03, Rx: 0.16, Ry: up + 0.03 * f, Rz: 0.08, Rp: -14 * f, Lw: 44, La: 8, Le: 98, Lt: -66, Rw: 34, Ra: 8, Re: 100, Rt: -66 }, k); break;
    case 'rush': set({ hy: -0.3, hz: 0.1, hp: 52, sp: 14, np: -52, Lx: 0.12, Ly: up, Lz: 0.24, Rx: 0.12, Ry: up + 0.06, Rz: -0.34, Rp: 50, Rb: 40, Lw: 70 + 6 * b, La: 14, Le: 20, Rw: 6, Ra: 20, Re: 80 }, k); break;
    case 'move': arms(60, 40, 90, 0, k); break;
  }
}
