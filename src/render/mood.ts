import type { RivalId } from '../data/squads.ts';
import { light } from './toon.ts';

/** Sân đang đá: bến cảng của Bến Gió, hoặc sân nhà của một trường bạn. */
export type VenueId = 'bengio' | RivalId;
export type V3 = readonly [number, number, number];

/** Không khí của một sân. Mọi vật trên sân, cả cầu thủ, đều ăn theo bảng màu này. */
export interface Mood {
  sun: V3; rimDir: V3; /** Màu mảng sáng và mảng tối của cầu thủ, cảnh vật. */ tint: V3; shade: V3; rim: V3; fog: V3; haze: readonly [number, number];
  /** Trời từ chân trời lên đỉnh đầu, rồi quầng sáng quanh mặt trời. */
  sky: readonly [V3, V3, V3, V3, V3, V3]; glow: V3; glowDir: V3; glowK: number;
  /** Mây: hai mảng sáng, mảng giữa, hai mảng tối, độ đậm. */
  cloud: { lit: readonly [string, string]; mid: string; dark: readonly [string, string]; wisp: readonly [string, string]; alpha: number };
  /** Cỏ: sọc sáng, sọc tối, mảng úa, mảng đậm. Kiểu cắt: 0 sọc dọc xen ngang, 1 sọc ngang, 2 lượn như luống chè, 3 ô cờ, 4 vòng tròn đồng tâm, 5 loang lổ. */
  grass: readonly [V3, V3, V3, V3]; cut: 0 | 1 | 2 | 3 | 4 | 5; soil: readonly [V3, V3]; wear: number;
  /** Đất hai đầu sân và nền lát phía xa. */ dirt: readonly [V3, V3]; pave: readonly [V3, V3];
  /** Màu sáng tối riêng của mặt sân. */ lit: V3; dark: V3; drift: number; /** Màu nền xóa màn hình. */ clear: number; ink: number;
}

const HOME: Mood = {
  sun: [-0.66, 0.62, 0.42], rimDir: [0.75, 0.35, -0.65], tint: [1.05, 1, 0.93], shade: [0.7, 0.6, 0.79], rim: [1, 0.86, 0.66], fog: [0.98, 0.8, 0.66], haze: [60, 700],
  sky: [[0.995, 0.835, 0.64], [0.988, 0.73, 0.575], [0.925, 0.69, 0.64], [0.58, 0.775, 0.765], [0.3, 0.64, 0.7], [0.17, 0.5, 0.61]], glow: [1, 0.82, 0.58], glowDir: [-0.8, 0.22, 0.55], glowK: 0.6,
  cloud: { lit: ['#fff4e2', '#ffe8cd'], mid: '#ffcfa4', dark: ['#e7a596', '#cf929c'], wisp: ['255 232 206', '255 214 190'], alpha: 1 },
  grass: [[0.56, 0.735, 0.3], [0.462, 0.662, 0.278], [0.64, 0.722, 0.292], [0.366, 0.6, 0.306]], cut: 0, soil: [[0.8, 0.64, 0.42], [0.73, 0.56, 0.36]], wear: 1,
  dirt: [[0.858, 0.71, 0.49], [0.792, 0.632, 0.42]], pave: [[0.89, 0.79, 0.66], [0.835, 0.725, 0.59]], lit: [1.06, 1.02, 0.9], dark: [0.56, 0.64, 0.72], drift: 0.32, clear: 0xf0b98e, ink: 0x3a2a3c,
};

export const MOODS: Record<VenueId, Mood> = {
  bengio: HOME,
  // Sân ga giữa trưa hè: trời xanh gắt, mây trắng, cỏ hơi úa
  gaxep: {
    sun: [-0.5, 0.78, 0.4], rimDir: [0.75, 0.4, -0.6], tint: [1.06, 1.03, 0.96], shade: [0.62, 0.66, 0.86], rim: [1, 0.98, 0.88], fog: [0.8, 0.9, 0.95], haze: [90, 820],
    sky: [[0.93, 0.97, 0.95], [0.8, 0.92, 0.96], [0.63, 0.85, 0.95], [0.43, 0.74, 0.93], [0.27, 0.61, 0.87], [0.16, 0.48, 0.79]], glow: [1, 0.98, 0.86], glowDir: [-0.6, 0.6, 0.5], glowK: 0.35,
    cloud: { lit: ['#ffffff', '#f4f9fc'], mid: '#d9e8f2', dark: ['#adc7dc', '#93b3ce'], wisp: ['255 255 255', '236 246 252'], alpha: 1 },
    grass: [[0.655, 0.745, 0.33], [0.565, 0.675, 0.3], [0.78, 0.745, 0.36], [0.45, 0.63, 0.32]], cut: 1, soil: [[0.8, 0.69, 0.5], [0.72, 0.6, 0.42]], wear: 1.12,
    dirt: [[0.79, 0.76, 0.71], [0.71, 0.68, 0.63]], pave: [[0.86, 0.86, 0.83], [0.78, 0.78, 0.76]], lit: [1.07, 1.05, 0.96], dark: [0.56, 0.64, 0.8], drift: 0.3, clear: 0xb9dcee, ink: 0x2c3044,
  },
  // Đồi chè sáng sớm: sương xanh lùa thấp, cỏ non, đất đỏ
  doiche: {
    sun: [-0.52, 0.62, 0.58], rimDir: [0.7, 0.4, -0.65], tint: [1.05, 1.05, 0.93], shade: [0.62, 0.75, 0.73], rim: [1, 1, 0.82], fog: [0.86, 0.93, 0.85], haze: [44, 430],
    sky: [[0.96, 0.98, 0.88], [0.89, 0.95, 0.86], [0.79, 0.91, 0.85], [0.66, 0.85, 0.84], [0.53, 0.77, 0.8], [0.4, 0.66, 0.74]], glow: [1, 1, 0.78], glowDir: [-0.7, 0.35, 0.5], glowK: 0.55,
    cloud: { lit: ['#fdfff6', '#f3f9ec'], mid: '#dcebda', dark: ['#bfd6c9', '#abc6bb'], wisp: ['255 255 244', '240 250 236'], alpha: 0.92 },
    grass: [[0.53, 0.785, 0.33], [0.425, 0.705, 0.295], [0.67, 0.81, 0.35], [0.31, 0.61, 0.32]], cut: 2, soil: [[0.74, 0.5, 0.34], [0.65, 0.42, 0.28]], wear: 1,
    dirt: [[0.77, 0.55, 0.39], [0.69, 0.47, 0.33]], pave: [[0.75, 0.6, 0.42], [0.67, 0.52, 0.36]], lit: [1.05, 1.05, 0.92], dark: [0.58, 0.72, 0.68], drift: 0.24, clear: 0xd7e8d6, ink: 0x2c3a32,
  },
  // Mỏ than chạng vạng: trời khói tím nâu, bụi than, đèn cao áp vàng
  mothan: {
    sun: [-0.36, 0.76, 0.54], rimDir: [0.7, 0.3, -0.7], tint: [1.06, 0.95, 0.82], shade: [0.47, 0.43, 0.62], rim: [1, 0.66, 0.36], fog: [0.5, 0.39, 0.45], haze: [52, 560],
    sky: [[0.95, 0.6, 0.36], [0.8, 0.46, 0.38], [0.56, 0.37, 0.43], [0.37, 0.29, 0.42], [0.24, 0.21, 0.36], [0.14, 0.14, 0.27]], glow: [1, 0.6, 0.3], glowDir: [-0.7, 0.05, -0.7], glowK: 0.7,
    cloud: { lit: ['#e2a07a', '#c98570'], mid: '#99686b', dark: ['#6a4e61', '#4d3e55'], wisp: ['226 150 118', '150 100 104'], alpha: 0.95 },
    grass: [[0.52, 0.575, 0.33], [0.435, 0.5, 0.3], [0.6, 0.555, 0.33], [0.335, 0.43, 0.3]], cut: 5, soil: [[0.33, 0.3, 0.33], [0.25, 0.235, 0.275]], wear: 1.42,
    dirt: [[0.37, 0.34, 0.37], [0.29, 0.27, 0.31]], pave: [[0.47, 0.44, 0.47], [0.39, 0.37, 0.41]], lit: [1.08, 0.98, 0.84], dark: [0.5, 0.48, 0.66], drift: 0.12, clear: 0x8a5a58, ink: 0x1d1826,
  },
  // Học viện ban đêm: đèn pha trắng, cỏ ô cờ phẳng như thảm
  anhden: {
    sun: [-0.3, 0.9, 0.34], rimDir: [0.7, 0.45, -0.6], tint: [1.07, 1.08, 1.13], shade: [0.45, 0.48, 0.76], rim: [0.72, 0.88, 1], fog: [0.17, 0.17, 0.37], haze: [80, 900],
    sky: [[0.44, 0.31, 0.56], [0.29, 0.23, 0.5], [0.18, 0.17, 0.42], [0.11, 0.12, 0.34], [0.07, 0.08, 0.26], [0.04, 0.05, 0.19]], glow: [0.6, 0.4, 0.75], glowDir: [0.3, 0.02, -0.95], glowK: 0.5,
    cloud: { lit: ['#7263a6', '#5f5293'], mid: '#493f7b', dark: ['#393165', '#2d2856'], wisp: ['120 104 176', '90 78 146'], alpha: 0.75 },
    grass: [[0.31, 0.735, 0.41], [0.225, 0.63, 0.365], [0.35, 0.75, 0.42], [0.2, 0.585, 0.365]], cut: 3, soil: [[0.3, 0.6, 0.36], [0.27, 0.56, 0.34]], wear: 0.2,
    dirt: [[0.38, 0.35, 0.6], [0.34, 0.31, 0.55]], pave: [[0.5, 0.47, 0.72], [0.43, 0.41, 0.66]], lit: [0.98, 1.01, 1.08], dark: [0.42, 0.5, 0.78], drift: 0, clear: 0x2a2550, ink: 0x17152e,
  },
  // Đỉnh tháp trên mây: nắng sớm trong veo, đá xám, trời xanh thẳm
  dinhthap: {
    sun: [-0.62, 0.6, 0.5], rimDir: [0.75, 0.35, -0.6], tint: [1.08, 1.02, 0.92], shade: [0.6, 0.62, 0.87], rim: [1, 0.92, 0.76], fog: [0.92, 0.9, 0.93], haze: [80, 640],
    sky: [[1, 0.94, 0.8], [0.99, 0.87, 0.81], [0.83, 0.81, 0.89], [0.58, 0.69, 0.89], [0.35, 0.51, 0.81], [0.18, 0.32, 0.65]], glow: [1, 0.9, 0.66], glowDir: [-0.75, 0.2, -0.5], glowK: 0.7,
    cloud: { lit: ['#ffffff', '#fff5ea'], mid: '#f7ddd6', dark: ['#d3c1d6', '#b6aecf'], wisp: ['255 250 242', '250 228 222'], alpha: 1 },
    grass: [[0.53, 0.725, 0.47], [0.435, 0.645, 0.43], [0.63, 0.75, 0.47], [0.35, 0.57, 0.43]], cut: 4, soil: [[0.77, 0.74, 0.69], [0.67, 0.64, 0.61]], wear: 0.8,
    dirt: [[0.75, 0.74, 0.75], [0.67, 0.66, 0.69]], pave: [[0.81, 0.79, 0.78], [0.71, 0.7, 0.72]], lit: [1.07, 1.03, 0.93], dark: [0.55, 0.62, 0.83], drift: 0.26, clear: 0xf3dfd6, ink: 0x2e2a44,
  },
};

/** Đổi nắng gió của cả game sang không khí này; `back` là khi sân đang xoay nửa vòng cho người cầm đội khách. */
export function shine(M: Mood, back: boolean): void {
  const s = back ? -1 : 1; light.uSun.value.set(M.sun[0] * s, M.sun[1], M.sun[2] * s).normalize(); light.uRimDir.value.set(M.rimDir[0] * s, M.rimDir[1], M.rimDir[2] * s).normalize();
  light.uSunTint.value.setRGB(...M.tint); light.uShade.value.setRGB(...M.shade); light.uRim.value.setRGB(...M.rim); light.uFog.value.setRGB(...M.fog); light.uFogRange.value.set(...M.haze);
}
