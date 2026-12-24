import { P, type Pose, type PoseKey } from './pose.ts';

const D = Math.PI / 180, LEN = new Set<string>(['hx', 'hy', 'hz', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz']);
type Set = Partial<Record<PoseKey, number>>;
export type PhotoId = 'kien' | 'tung' | 'son' | 'dat' | 'bao' | 'lam' | 'quy' | 'nhat' | 'vu' | 'trong';

/** Dáng đứng chụp ảnh của từng người ở màn hình chính. Góc viết bằng độ, độ dài bằng mét. */
const POSES: Record<PhotoId, (t: number, up: number) => Set> = {
  // Khoanh tay, đứng tấn như trấn cửa
  kien: (t, up) => ({ hp: -2, sp: -4 + Math.sin(t * 1.6), np: -2, Lx: 0.2, Ly: up, Lz: 0.04, Lo: 18, Rx: 0.2, Ry: up, Rz: 0, Ro: 18, Lw: 44, La: 8, Le: 98, Lt: -66, Rw: 34, Ra: 8, Re: 100, Rt: -66 }),
  // Vẫy tay lia lịa, miệng không ngừng
  tung: (t, up) => ({ hx: 0.03 * Math.sin(t * 5), sr: 5 * Math.sin(t * 5), nr: 6 * Math.sin(t * 5 + 1), Lx: 0.12, Ly: up, Lz: 0.06, Rx: 0.13, Ry: up + 0.02, Rz: -0.05, Rw: 156, Ra: 34 + 12 * Math.sin(t * 11), Re: 34 + 14 * Math.sin(t * 11), Lw: -20, La: 42, Le: 94, Lt: -60 }),
  // Hai gối run cầm cập, tay ôm xâu tỏi
  son: (t, up) => ({ hx: 0.006 * Math.sin(t * 47), hy: -0.07, hp: 8, sp: 8, np: -4, nyaw: 26 * Math.sin(t * 1.3), Lx: 0.09, Ly: up, Lz: 0.03, Lk: -14, Lo: -10, Rx: 0.09, Ry: up, Rz: 0, Rk: -14, Ro: -10, Lw: 40, La: 6, Le: 122, Lt: -44, Rw: 40, Ra: 6, Re: 122, Rt: -44 }),
  // Một tay xoa bụng, một tay lau miệng
  dat: (t, up) => ({ sp: -5, cp: -3, np: 4, Lx: 0.17, Ly: up, Lz: 0.05, Lo: 14, Rx: 0.17, Ry: up, Rz: 0, Ro: 14, Rw: 24 + 7 * Math.sin(t * 3), Ra: 6 + 5 * Math.cos(t * 3), Re: 84, Rt: -62, Lw: 70, La: 12 + 4 * Math.sin(t * 8), Le: 134, Lt: -30 }),
  // Đẩy gọng kính
  bao: (t, up) => { const k = Math.max(0, Math.sin(t * 1.1)) ** 3; return { np: -5 * k, Lx: 0.1, Ly: up, Lz: 0.03, Rx: 0.1, Ry: up, Rz: 0, Rw: 44 + 44 * k, Ra: 8 + 6 * k, Re: 104 + 32 * k, Rt: -52 + 22 * k, Lw: -16, La: 14, Le: 26 }; },
  // Đưa tay chỉnh bông hoa cài tai
  lam: (t, up) => ({ hx: 0.03, sr: -5, nr: -9, Lx: 0.13, Ly: up, Lz: 0.07, Rx: 0.1, Ry: up, Rz: -0.03, Lw: 104, La: 52, Le: 126 + 3 * Math.sin(t * 2), Lt: -6, Rw: -6, Ra: 13, Re: 18 }),
  // Chào kiểu nhướng mày, tay kia đút lưng quần
  quy: (t, up) => ({ hx: -0.045, hr: 5, sr: -7, cr: -4, nr: 7, Lx: 0.18, Ly: up, Lz: 0.08, Lo: 22, Rx: 0.08, Ry: up, Rz: -0.02, Rw: 108 + 4 * Math.sin(t * 2.2), Ra: 46, Re: 118, Rt: -10, Lw: -24, La: 24, Le: 62, Lt: -30 }),
  // Nhảy cẫng, đáp xuống lệch chân
  nhat: (t, up) => { const c = (t * 1.15) % 1, j = c < 0.5 ? Math.sin((c / 0.5) * Math.PI) : 0, w = c > 0.5 ? Math.sin(((c - 0.5) / 0.5) * Math.PI * 2) * (1 - c) * 2 : 0; return { hy: -0.05 + 0.2 * j, sr: 9 * w, hr: -6 * w, Lx: 0.14, Ly: up + 0.24 * j, Lz: 0.1 + 0.06 * j, Lp: 24 * j, Rx: 0.14, Ry: up + 0.17 * j, Rz: -0.06 - 0.12 * j, Rp: 34 * j, Lw: 120 + 46 * j, La: 34, Le: 40 - 20 * j, Rw: 120 + 46 * j, Ra: 34, Re: 40 - 20 * j }; },
  // Đứng im như ma, hai cổ tay thõng trước ngực
  vu: (t, up) => ({ hy: -0.01 + 0.008 * Math.sin(t * 1.2), sp: 7, np: 9, nr: 10, Lx: 0.07, Ly: up, Lz: 0.02, Rx: 0.07, Ry: up, Rz: 0, Lw: 58, La: 6, Le: 62 + 4 * Math.sin(t * 1.2), Lt: 8, Rw: 52, Ra: 6, Re: 70 + 4 * Math.sin(t * 1.2 + 1), Rt: 8 }),
  // Gồng hai bắp tay
  trong: (t, up) => { const k = 0.5 + 0.5 * Math.sin(t * 2.6); return { hp: -3, sp: -6, cp: -6, np: -2, Lx: 0.2, Ly: up, Lz: 0.05, Lo: 20, Rx: 0.2, Ry: up, Rz: 0, Ro: 20, Lw: 4, La: 80, Le: 96 + 20 * k, Lt: 84, Rw: 4, Ra: 80, Re: 96 + 20 * k, Rt: 84 }; },
};
export function photoPose(id: PhotoId, t: number, up: number, out: Pose): void { const v = POSES[id](t, up); for (const n in v) out[P[n as PoseKey]] = v[n as PoseKey]! * (LEN.has(n) ? 1 : D); }

/** Chỗ đứng so với đội trưởng: sang phải ống kính, lùi ra sau (mét). Hàng sau đứng trên ghế băng cho khỏi khuất. */
export const BENCH = { x: -0.55, z: 2.5, y: 0.4 };
export const PHOTO: { id: PhotoId; x: number; z: number; turn: number; up?: true }[] = [
  { id: 'kien', x: 1.72, z: 2.5, turn: -0.3, up: true }, { id: 'tung', x: -0.95, z: 1.05, turn: 0.2 }, { id: 'son', x: 0.86, z: 2.5, turn: -0.1, up: true }, { id: 'dat', x: -1.92, z: 2.5, turn: 0.3, up: true }, { id: 'bao', x: -1.86, z: 1.1, turn: 0.35 },
  { id: 'lam', x: -2.6, z: 2.5, turn: 0.4, up: true }, { id: 'quy', x: -1.41, z: 1.2, turn: 0.3 }, { id: 'nhat', x: 1.02, z: 1.1, turn: -0.15 }, { id: 'vu', x: -0.72, z: 2.5, turn: 0.1, up: true }, { id: 'trong', x: -1.3, z: 2.5, turn: 0.2, up: true },
];
