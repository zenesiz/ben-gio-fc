import { hex, type RGB } from './loft.ts';
import type { Build } from './rig.ts';
import type { HairStyle } from './hair.ts';
import { RIVALS, type RivalId } from '../data/squads.ts';

export interface Kit {
  shirt: RGB; sleeve: RGB; trim: RGB; collar: RGB;
  shorts: RGB; stripe: RGB; sock: RGB; sockBand: RGB;
  number: string; numberEdge: string;
  /** Họa tiết thân áo vẽ lên ảnh. */
  pattern: 'wave' | 'rail' | 'keeper' | 'plain' | 'terrace' | 'coal' | 'spot' | 'grid';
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

const kit = (word: string, shirt: string, sleeve: string, trim: string, shorts: string, stripe: string, sock: string, band: string, number: string, edge: string, pattern: Kit['pattern'], collar = trim): Kit => ({ shirt: hex(shirt), sleeve: hex(sleeve), trim: hex(trim), collar: hex(collar), shorts: hex(shorts), stripe: hex(stripe), sock: hex(sock), sockBand: hex(band), number, numberEdge: edge, pattern, word });
/** Áo của từng trường: [áo cầu thủ, áo thủ môn]. */
export const KITS: Record<RivalId, [Kit, Kit]> = {
  gaxep: [KIT_GAXEP, KIT_GAXEP_GK],
  // Ruộng bậc thang: các dải cong xanh đậm nhạt
  doiche: [kit('ĐỒI CHÈ', '#8ec063', '#3f7d4a', '#fff4d6', '#fff4d6', '#3f7d4a', '#3f7d4a', '#fff4d6', '#fffbe8', '#2c5b38', 'terrace'), kit('ĐỒI CHÈ', '#e59bb4', '#e59bb4', '#6b3350', '#6b3350', '#e59bb4', '#6b3350', '#e59bb4', '#6b3350', '#ffffff', 'keeper')],
  // Than đen, vạch cảnh báo vàng ở gấu áo
  mothan: [kit('MỎ THAN', '#3b4050', '#2a2d3a', '#ffb62e', '#2a2d3a', '#ffb62e', '#3b4050', '#ffb62e', '#ffcf5a', '#1b1d27', 'coal'), kit('MỎ THAN', '#ff8b4a', '#ff8b4a', '#2a2d3a', '#2a2d3a', '#ff8b4a', '#2a2d3a', '#ff8b4a', '#2a2d3a', '#fff1dc', 'keeper')],
  // Tím sân khấu, chấm sáng như đèn rọi
  anhden: [kit('ÁNH ĐÈN', '#7a3fb8', '#e2478a', '#ffd35a', '#fff6e6', '#e2478a', '#fff6e6', '#e2478a', '#ffe9a0', '#3f1c66', 'spot'), kit('ÁNH ĐÈN', '#f4f1fa', '#f4f1fa', '#e2478a', '#7a3fb8', '#ffd35a', '#7a3fb8', '#ffd35a', '#7a3fb8', '#ffffff', 'keeper')],
  // Giấy kẻ ô, một đường lề đỏ
  dinhthap: [kit('ĐỈNH THÁP', '#f3f8ff', '#2f63b0', '#2f4a78', '#2f4a78', '#f3f8ff', '#f3f8ff', '#2f63b0', '#2f4a78', '#ffffff', 'grid'), kit('ĐỈNH THÁP', '#4a4f63', '#4a4f63', '#9fe0d0', '#2c3042', '#9fe0d0', '#2c3042', '#9fe0d0', '#d8fff4', '#23263a', 'keeper')],
};
/** Bảng màu tóc, màu da, giày và nét riêng của từng trường. */
const CAST: Record<RivalId, { hair: string[]; tip: string[]; skin: (keyof typeof SKIN)[]; boots: string[]; gloves: string; tall: number; wide: number }> = {
  gaxep: { hair: ['#2a2430', '#5a3826', '#2a2430', '#6f6a75'], tip: ['#4a4356', '#7a5236', '#4b6b9a'], skin: ['mid', 'light', 'tan', 'mid', 'deep'], boots: ['#2b2d38', '#e8e8ee', '#d8432b'], gloves: '#f4f4f4', tall: 1, wide: 1 },
  doiche: { hair: ['#2c3329', '#3a2f28', '#23302c'], tip: ['#4c6146', '#5e4c3c'], skin: ['light', 'mid', 'light', 'tan'], boots: ['#fff4d6', '#5a3826', '#8ec063'], gloves: '#fff4d6', tall: 0.98, wide: 0.95 },
  mothan: { hair: ['#1f1d24', '#2a2430', '#26222a'], tip: ['#3a3642', '#4a4356'], skin: ['tan', 'deep', 'tan', 'mid'], boots: ['#2b2d38', '#6b4a34'], gloves: '#ffb62e', tall: 1.06, wide: 1.17 },
  anhden: { hair: ['#f0d27a', '#e889b4', '#8fb4f0', '#e9e4f2', '#c98ae0', '#f3a86a'], tip: ['#fff0c0', '#ffd0e4', '#d8e8ff'], skin: ['light', 'mid', 'light'], boots: ['#ffd35a', '#ffffff', '#e2478a'], gloves: '#e2478a', tall: 1.02, wide: 0.95 },
  dinhthap: { hair: ['#23283c', '#2a2430', '#32324a', '#4a3a34'], tip: ['#46507a', '#4a4356'], skin: ['light', 'mid', 'light', 'tan'], boots: ['#2f63b0', '#f3f8ff', '#2b2d38'], gloves: '#9fe0d0', tall: 1.01, wide: 0.98 },
};

/** Cầu thủ đối phương: số áo và tên lấy từ đội hình, dáng dấp ghép có quy luật từ bảng màu của trường đó. */
export function rivalLook(i: number, team: RivalId = 'gaxep'): Look {
  const keeper = i === 0, c = RIVALS[team].men[i]!, P = CAST[team], [out, gk] = KITS[team], styles: HairStyle[] = ['buzz', 'crop', 'spiky', 'flat', 'bowl', 'curly', 'curtain', 'crop', 'ponytail', 'windswept', 'spiky'];
  return {
    ...base, id: `${team}${i}`, name: c.name, number: c.num,
    build: { height: P.tall * (0.95 + ((i * 37) % 17) / 100) * (c.id === 'bup' ? 1.16 : 1), width: P.wide * (0.95 + ((i * 23) % 19) / 100), belly: team === 'mothan' && i % 3 === 1 ? 0.35 : 0, shoulders: P.wide * (0.96 + ((i * 29) % 13) / 100) },
    skin: SKIN[pick(P.skin, i * 3)], hair: styles[i]!, hairColor: hex(pick(P.hair, i)), hairTip: hex(pick(P.tip, i)), kit: keeper ? gk : out, ...(keeper ? { gloves: hex(P.gloves) } : {}), boots: hex(pick(P.boots, i)), captain: c.num === 10,
  };
}
