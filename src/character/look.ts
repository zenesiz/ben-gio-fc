import { hex, type RGB } from './loft.ts';
import type { Build } from './rig.ts';
import type { HairStyle } from './hair.ts';

export interface Kit {
  shirt: RGB; sleeve: RGB; trim: RGB; collar: RGB;
  shorts: RGB; stripe: RGB; sock: RGB; sockBand: RGB;
  number: string; numberEdge: string;
  /** Họa tiết thân áo vẽ lên ảnh. */
  pattern: 'wave' | 'rail' | 'keeper' | 'plain';
  word: string;
}

export interface Look {
  id: string;
  name: string;
  number: number;
  build: Build;
  skin: RGB;
  hair: HairStyle;
  hairColor: RGB; hairTip: RGB;
  iris: string; brow: string;
  /** Độ dày lông mày và độ xếch của mắt. */
  browSize: number; eyeTilt: number; eyeSize: number;
  boots: RGB; bootSole: RGB; bootAccent?: RGB;
  socks?: readonly [RGB, RGB];
  gloves?: RGB;
  captain?: boolean;
  headband?: RGB;
  bracelet?: RGB;
  glasses?: boolean;
  rolled?: boolean;
  sunburn?: number;
  kit: Kit;
}

const CORAL = hex('#f2603c'), TEAL = hex('#129c9b'), CREAM = hex('#fff1dc'), NAVY = hex('#1f3a63');

export const KIT_BENGIO: Kit = {
  shirt: CORAL, sleeve: TEAL, trim: CREAM, collar: CREAM, shorts: NAVY, stripe: CREAM,
  sock: TEAL, sockBand: CREAM, number: '#fff6e6', numberEdge: '#1f3a63', pattern: 'wave', word: 'BẾN GIÓ',
};
export const KIT_BENGIO_GK: Kit = {
  shirt: hex('#ffc53a'), sleeve: hex('#ffc53a'), trim: hex('#2d2a45'), collar: hex('#2d2a45'), shorts: hex('#2d2a45'), stripe: hex('#ffc53a'),
  sock: hex('#ffc53a'), sockBand: hex('#2d2a45'), number: '#2d2a45', numberEdge: '#fff6e6', pattern: 'keeper', word: 'BẾN GIÓ',
};
export const KIT_GAXEP: Kit = {
  shirt: hex('#eef1f4'), sleeve: hex('#4350c4'), trim: hex('#2b2f77'), collar: hex('#2b2f77'), shorts: hex('#4350c4'), stripe: hex('#eef1f4'),
  sock: hex('#eef1f4'), sockBand: hex('#4350c4'), number: '#2b2f77', numberEdge: '#ffffff', pattern: 'rail', word: 'GA XÉP',
};
export const KIT_GAXEP_GK: Kit = {
  shirt: hex('#7bc67e'), sleeve: hex('#7bc67e'), trim: hex('#23303a'), collar: hex('#23303a'), shorts: hex('#23303a'), stripe: hex('#7bc67e'),
  sock: hex('#23303a'), sockBand: hex('#7bc67e'), number: '#23303a', numberEdge: '#ffffff', pattern: 'keeper', word: 'GA XÉP',
};

const SKIN = { light: hex('#f6cba6'), mid: hex('#ebb287'), tan: hex('#e7ab7e'), deep: hex('#b97b50') };
const HAIR = { ink: hex('#2a2430'), brown: hex('#5a3826'), sun: hex('#7a4a2a'), rust: hex('#a5552b'), ash: hex('#6f6a75') };
const std: Build = { height: 1, width: 1, belly: 0, shoulders: 1 };

const base = {
  build: std, skin: SKIN.mid, hair: 'crop' as HairStyle, hairColor: HAIR.ink, hairTip: hex('#4a4356'),
  iris: '#4a3222', brow: '#2a2430', browSize: 1, eyeTilt: 0, eyeSize: 1,
  boots: hex('#2b2d38'), bootSole: hex('#f4f4f4'), kit: KIT_BENGIO,
};

/** Mười một cầu thủ Bến Gió, theo bảng nhân vật trong tài liệu thiết kế. Vị trí đầu là Hải, người chơi điều khiển. */
export const BENGIO: Look[] = [
  { ...base, id: 'hai', name: 'Hải', number: 10, skin: SKIN.tan, hair: 'windswept', hairColor: HAIR.brown, hairTip: hex('#c07a3a'), iris: '#1b8f94', brow: '#4a2c1c', browSize: 1.15, eyeTilt: 0.06, boots: hex('#ffd23f'), bootSole: hex('#fffaf0'), bootAccent: hex('#ff5a36'), captain: true, bracelet: hex('#d8432b'), sunburn: 1 },
  { ...base, id: 'kien', name: 'Kiên', number: 1, build: { height: 1.05, width: 1.18, belly: 0.25, shoulders: 1.14 }, hair: 'buzz', kit: KIT_BENGIO_GK, gloves: hex('#e8e2d0'), browSize: 1.5, eyeSize: 0.86, skin: SKIN.tan },
  { ...base, id: 'tung', name: 'Tùng', number: 2, hair: 'crop', headband: hex('#fff1dc'), hairColor: HAIR.rust, hairTip: hex('#d98442'), iris: '#7a4a1c', eyeSize: 1.08, skin: SKIN.light },
  { ...base, id: 'son', name: 'Sơn', number: 4, build: { height: 1.13, width: 1.08, belly: 0, shoulders: 1.08 }, hair: 'bowl', eyeSize: 0.92, eyeTilt: -0.08 },
  { ...base, id: 'dat', name: 'Đạt', number: 5, build: { height: 1.02, width: 1.2, belly: 0.55, shoulders: 1.1 }, hair: 'crop', rolled: true, eyeSize: 0.95, hairColor: HAIR.brown, hairTip: hex('#7a5236') },
  { ...base, id: 'bao', name: 'Bảo', number: 3, build: { height: 0.96, width: 0.94, belly: 0, shoulders: 0.95 }, hair: 'curtain', glasses: true, skin: SKIN.light },
  { ...base, id: 'lam', name: 'Lâm', number: 6, hair: 'ponytail', skin: SKIN.deep, iris: '#3f6b2f', hairColor: HAIR.ink, hairTip: hex('#51483f') },
  { ...base, id: 'quy', name: 'Quý', number: 8, build: { height: 0.98, width: 0.96, belly: 0, shoulders: 0.98 }, hair: 'curly', hairColor: HAIR.sun, hairTip: hex('#a56a3c') },
  { ...base, id: 'nhat', name: 'Nhật', number: 7, build: { height: 0.93, width: 0.94, belly: 0, shoulders: 0.94 }, hair: 'spiky', socks: [hex('#ffd23f'), hex('#129c9b')], eyeSize: 1.14, iris: '#8a5a1c', hairColor: HAIR.ink, hairTip: hex('#f2603c') },
  { ...base, id: 'vu', name: 'Vũ', number: 11, hair: 'veil', hairColor: HAIR.ash, hairTip: hex('#a29bab'), iris: '#5a4a8a', eyeTilt: 0.05, skin: SKIN.light },
  { ...base, id: 'trong', name: 'Trọng', number: 9, build: { height: 1.07, width: 1.14, belly: 0.05, shoulders: 1.2 }, hair: 'flat', browSize: 1.6, eyeSize: 0.88, eyeTilt: 0.08, skin: SKIN.tan },
];

const pick = <T>(a: readonly T[], i: number): T => a[((i % a.length) + a.length) % a.length]!;

/** Đối thủ chạy mẫu: ghép ngẫu nhiên có quy luật từ các mảnh sẵn có. */
export function rivalLook(i: number): Look {
  const keeper = i === 0;
  const styles: HairStyle[] = ['buzz', 'crop', 'spiky', 'flat', 'bowl', 'curly', 'curtain', 'crop', 'ponytail', 'windswept', 'spiky'];
  return {
    ...base, id: `gx${i}`, name: '', number: [1, 2, 4, 5, 3, 7, 6, 8, 10, 11, 9][i]!,
    build: { height: 0.95 + ((i * 37) % 17) / 100, width: 0.95 + ((i * 23) % 19) / 100, belly: 0, shoulders: 0.96 + ((i * 29) % 13) / 100 },
    skin: pick([SKIN.mid, SKIN.light, SKIN.tan, SKIN.mid, SKIN.deep], i * 3), hair: styles[i]!,
    hairColor: pick([HAIR.ink, HAIR.brown, HAIR.ink, HAIR.ash], i), hairTip: pick([hex('#4a4356'), hex('#7a5236'), hex('#4b6b9a')], i),
    kit: keeper ? KIT_GAXEP_GK : KIT_GAXEP, ...(keeper ? { gloves: hex('#f4f4f4') } : {}),
    boots: pick([hex('#2b2d38'), hex('#e8e8ee'), hex('#d8432b')], i),
  };
}
