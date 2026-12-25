import { hex, type RGB } from './loft.ts';
import type { Coif } from './hairs.ts';
import type { Mold, Mood } from './mold.ts';
import type { Sticker, WearId } from './wear.ts';
import type { Build } from './rig.ts';
import type { HairStyle } from './hair.ts';
import { RIVALS, type RivalId, type TeamId } from '../data/squads.ts';
import { rivalFace } from './rivals.ts';

export interface Kit {
  shirt: RGB; sleeve: RGB; trim: RGB; collar: RGB;
  shorts: RGB; stripe: RGB; sock: RGB; sockBand: RGB;
  number: string; numberEdge: string;
  /** Họa tiết thân áo vẽ lên ảnh. */
  pattern: 'wave' | 'rail' | 'keeper' | 'plain' | 'terrace' | 'coal' | 'spot' | 'grid';
  word: string; /** Phù hiệu trên ngực áo. */ crest: TeamId;
  /** Áo không số, không phù hiệu, chỉ có dòng chữ này sau lưng. */ back?: string;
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
  /** Kiểu tóc dựng bằng mã và nét mặt riêng. Không khai báo thì dùng nguyên mẫu đầu gốc. */
  coif?: Coif; mold?: Mold; /** Tóc cạo sát: màu da đầu pha bao nhiêu phần màu da. */ fade?: number; /** Soi gương kiểu tóc. */ flip?: boolean; /** Có đeo phụ kiện chung của trường (nón lá, mũ mỏ, kính) hay không. */ gear?: boolean;
  /** Phụ kiện gắn thẳng vào người và miếng dán trên mặt. */
  wear?: readonly WearId[]; sticker?: readonly Sticker[]; /** Nét mặt lúc đứng yên. */ mood?: Mood;
  kit: Kit;
}

const CORAL = hex('#f2603c'), TEAL = hex('#129c9b'), CREAM = hex('#fff1dc'), NAVY = hex('#1f3a63');

export const KIT_BENGIO: Kit = {
  shirt: CORAL, sleeve: TEAL, trim: CREAM, collar: CREAM, shorts: NAVY, stripe: CREAM,
  sock: TEAL, sockBand: CREAM, number: '#fff6e6', numberEdge: '#1f3a63', pattern: 'wave', word: 'BẾN GIÓ', crest: 'bengio',
};
export const KIT_BENGIO_GK: Kit = {
  shirt: hex('#ffc53a'), sleeve: hex('#ffc53a'), trim: hex('#2d2a45'), collar: hex('#2d2a45'), shorts: hex('#2d2a45'), stripe: hex('#ffc53a'),
  sock: hex('#ffc53a'), sockBand: hex('#2d2a45'), number: '#2d2a45', numberEdge: '#fff6e6', pattern: 'keeper', word: 'BẾN GIÓ', crest: 'bengio',
};
export const KIT_GAXEP: Kit = {
  shirt: hex('#eef1f4'), sleeve: hex('#4350c4'), trim: hex('#2b2f77'), collar: hex('#2b2f77'), shorts: hex('#4350c4'), stripe: hex('#eef1f4'),
  sock: hex('#eef1f4'), sockBand: hex('#4350c4'), number: '#2b2f77', numberEdge: '#ffffff', pattern: 'rail', word: 'GA XÉP', crest: 'gaxep',
};
export const KIT_GAXEP_GK: Kit = {
  shirt: hex('#7bc67e'), sleeve: hex('#7bc67e'), trim: hex('#23303a'), collar: hex('#23303a'), shorts: hex('#23303a'), stripe: hex('#7bc67e'),
  sock: hex('#23303a'), sockBand: hex('#7bc67e'), number: '#23303a', numberEdge: '#ffffff', pattern: 'keeper', word: 'GA XÉP', crest: 'gaxep',
};

const SKIN = { light: hex('#f6cba6'), mid: hex('#ebb287'), tan: hex('#e7ab7e'), deep: hex('#b97b50') };
const HAIR = { ink: hex('#2a2430'), brown: hex('#5a3826'), sun: hex('#7a4a2a'), rust: hex('#a5552b'), ash: hex('#6f6a75') };
const std: Build = { height: 1, width: 1, belly: 0, shoulders: 1 };

const base = {
  build: std, skin: SKIN.mid, hair: 'crop' as HairStyle, hairColor: HAIR.ink, hairTip: hex('#4a4356'),
  iris: '#4a3222', brow: '#2a2430', browSize: 1, eyeTilt: 0, eyeSize: 1,
  boots: hex('#2b2d38'), bootSole: hex('#f4f4f4'), kit: KIT_BENGIO,
};

const freckles: Sticker[] = [[27, 1.578], [36, 1.571], [33, 1.585], [44, 1.58], [40, 1.562]].flatMap(([th, y]) => [1, -1].map((s) => ({ th: th! * s + (s < 0 ? 1.5 : 0), y: y!, color: '#d98a5c', shape: 'dot' as const, size: 0.0026 })));
/** Mười một cầu thủ Bến Gió, theo bảng nhân vật trong tài liệu thiết kế. Vị trí đầu là Hải, người chơi điều khiển. */
export const BENGIO: Look[] = [
  { ...base, id: 'hai', name: 'Hải', number: 10, skin: SKIN.tan, hair: 'windswept', hairColor: HAIR.brown, hairTip: hex('#c07a3a'), iris: '#1b8f94', brow: '#4a2c1c', browSize: 1.15, eyeTilt: 0.06, boots: hex('#ffd23f'), bootSole: hex('#fffaf0'), bootAccent: hex('#ff5a36'), captain: true, bracelet: hex('#d8432b'), sunburn: 1 },
  { ...base, id: 'kien', name: 'Kiên', number: 1, build: { height: 1.05, width: 1.18, belly: 0.25, shoulders: 1.14 }, hair: 'buzz', kit: KIT_BENGIO_GK, gloves: hex('#e8e2d0'), browSize: 1.5, eyeSize: 0.86, skin: SKIN.tan, coif: 'buzz', fade: 0.12, mold: { jaw: 1.05, square: 0.42, chin: 0.35, wide: 1.03, eyeW: 0.95, eyeH: 0.82, browT: 2, browA: 5, browY: 0, browW: 1.06, nose: 1.25, noseW: 1.35, mouth: 1.2 }, wear: ['scarf'], mood: { eyes: { focus: 0.5 }, mouth: { sad: 0.5 } } },
  { ...base, id: 'tung', name: 'Tùng', number: 2, hair: 'crop', headband: hex('#fff1dc'), hairColor: HAIR.rust, hairTip: hex('#d98442'), iris: '#7a4a1c', eyeSize: 1.08, skin: SKIN.light, coif: 'flame', mold: { jaw: 0.97, eyeW: 1.05, eyeH: 1.12, browY: 0.004, browA: -7, mouth: 1.4, ear: 1.1, nose: 0.9, browT: 1.2 }, wear: ['band'], mood: { mouth: { happy: 0.62 } }, sticker: freckles },
  { ...base, id: 'son', name: 'Sơn', number: 4, build: { height: 1.13, width: 1.08, belly: 0, shoulders: 1.08 }, hair: 'bowl', eyeSize: 0.92, eyeTilt: -0.08, coif: 'bowl', mold: { jaw: 0.95, square: 0.12, chin: 1.1, eyeW: 1, eyeH: 0.84, lid: 0.5, tilt: -5, browA: -9, browT: 1.1, mouth: 0.82, mouthY: -0.002, nose: 1.1, iris: 0.92 }, wear: ['garlic'], mood: { eyes: { sad: 0.5 }, mouth: { sad: 0.9 } } },
  { ...base, id: 'dat', name: 'Đạt', number: 5, build: { height: 1.02, width: 1.2, belly: 0.55, shoulders: 1.1 }, hair: 'crop', rolled: true, eyeSize: 0.95, hairColor: HAIR.brown, hairTip: hex('#7a5236'), coif: 'tuft', fade: 0.3, mold: { jaw: 1.03, square: 0.26, cheek: 0.95, wide: 1.05, eyeW: 0.96, eyeH: 0.9, browT: 1.6, browA: -7, nose: 1.05, noseW: 1.35, mouth: 1.12, chin: -0.2 }, wear: ['string', 'bread'], mood: { mouth: { happy: 0.75 }, eyes: { sad: 0.25 } }, sticker: [{ th: 37, y: 1.551, color: '#fffdf6', shape: 'dot', size: 0.0034, long: 0.0058, turn: 30, lift: 0.0016 }] },
  { ...base, id: 'bao', name: 'Bảo', number: 3, build: { height: 0.96, width: 0.94, belly: 0, shoulders: 0.95 }, hair: 'curtain', glasses: true, skin: SKIN.light, coif: 'part', mold: { jaw: 0.93, eyeW: 1.02, eyeH: 1.06, browT: 0.85, browA: -5, mouth: 0.8, nose: 0.85, chin: -0.3 }, wear: ['goggles', 'whistle'], mood: { eyes: { focus: 0.3 }, mouth: { sad: 0.4 } } },
  { ...base, id: 'lam', name: 'Lâm', number: 6, hair: 'ponytail', skin: SKIN.deep, iris: '#3f6b2f', hairColor: HAIR.ink, hairTip: hex('#51483f'), coif: 'tail', mold: { jaw: 0.97, eyeH: 0.98, tilt: -2, browT: 0.95, browA: -4, mouth: 1, nose: 1, noseW: 1.1 }, wear: ['flower'], mood: { mouth: { grin: 1 } } },
  { ...base, id: 'quy', name: 'Quý', number: 8, build: { height: 0.98, width: 0.96, belly: 0, shoulders: 0.98 }, hair: 'curly', hairColor: HAIR.sun, hairTip: hex('#a56a3c'), coif: 'curls', mold: { jaw: 0.94, eyeW: 1.06, eyeH: 0.88, lid: 0.5, tilt: 4, browA: -3, browY: 0.002, browT: 1.05, mouth: 1.22, chin: 0.2 }, wear: ['pencil', 'paper'], mood: { mouth: { grin: 1.15 } } },
  { ...base, id: 'nhat', name: 'Nhật', number: 7, build: { height: 0.93, width: 0.94, belly: 0, shoulders: 0.94 }, hair: 'spiky', socks: [hex('#ffd23f'), hex('#129c9b')], eyeSize: 1.14, iris: '#8a5a1c', hairColor: HAIR.ink, hairTip: hex('#f2603c'), coif: 'burst', mold: { jaw: 0.94, chin: -0.5, cheek: 0.35, eyeW: 1.12, eyeH: 1.2, browY: 0.003, browT: 1.25, browA: 3, mouth: 1.25, nose: 0.75 }, wear: ['kneePatch'], mood: { mouth: { happy: 0.95 } }, sticker: [{ th: 0, y: 1.588, color: '#fff3e2', shape: 'strip', size: 0.0066, long: 0.022, turn: -8 }] },
  { ...base, id: 'vu', name: 'Vũ', number: 11, hair: 'veil', hairColor: HAIR.ash, hairTip: hex('#a29bab'), iris: '#5a4a8a', eyeTilt: 0.05, skin: SKIN.light, coif: 'veil', mold: { jaw: 0.9, chin: 0.4, eyeW: 1.02, eyeH: 0.92, tilt: 4, browT: 0.75, browA: -3, mouth: 0.8, nose: 1.1 }, wear: ['charm'] },
  { ...base, id: 'trong', name: 'Trọng', number: 9, build: { height: 1.07, width: 1.14, belly: 0.05, shoulders: 1.2 }, hair: 'flat', browSize: 1.6, eyeSize: 0.88, eyeTilt: 0.08, skin: SKIN.tan, coif: 'knot', fade: 0.22, mold: { jaw: 1.08, square: 0.34, chin: 0.6, wide: 1.02, eyeW: 0.96, eyeH: 0.82, tilt: 4, browT: 1.9, browA: 9, browY: 0.001, browW: 1.06, nose: 1.25, noseW: 1.2, mouth: 1.25 }, wear: ['drumstick'], mood: { eyes: { focus: 0.6 }, mouth: { sad: 0.8 } } },
];

const pick = <T>(a: readonly T[], i: number): T => a[((i % a.length) + a.length) % a.length]!;

const CREST_OF: Record<string, TeamId> = { 'ĐỒI CHÈ': 'doiche', 'MỎ THAN': 'mothan', 'ÁNH ĐÈN': 'anhden', 'ĐỈNH THÁP': 'dinhthap' };
const kit = (word: string, shirt: string, sleeve: string, trim: string, shorts: string, stripe: string, sock: string, band: string, number: string, edge: string, pattern: Kit['pattern'], collar = trim): Kit => ({ shirt: hex(shirt), sleeve: hex(sleeve), trim: hex(trim), collar: hex(collar), shorts: hex(shorts), stripe: hex(stripe), sock: hex(sock), sockBand: hex(band), number, numberEdge: edge, pattern, word, crest: CREST_OF[word]! });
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
/** Màu da, giày và tầm vóc chung của từng trường; khuôn mặt và kiểu tóc nằm trong rivals.ts. */
const CAST: Record<RivalId, { skin: (keyof typeof SKIN)[]; boots: string[]; gloves: string; tall: number; wide: number }> = {
  gaxep: { skin: ['mid', 'light', 'tan', 'mid', 'light'], boots: ['#2b2d38', '#e8e8ee', '#d8432b', '#4350c4'], gloves: '#f4f4f4', tall: 1, wide: 1 },
  doiche: { skin: ['light', 'mid', 'light', 'tan'], boots: ['#fff4d6', '#5a3826', '#8ec063'], gloves: '#fff4d6', tall: 0.98, wide: 0.95 },
  mothan: { skin: ['tan', 'deep', 'tan', 'mid'], boots: ['#2b2d38', '#6b4a34', '#ffb62e'], gloves: '#ffb62e', tall: 1.06, wide: 1.17 },
  anhden: { skin: ['light', 'mid', 'light'], boots: ['#ffd35a', '#ffffff', '#e2478a', '#7a3fb8'], gloves: '#e2478a', tall: 1.02, wide: 0.95 },
  dinhthap: { skin: ['light', 'mid', 'light', 'tan'], boots: ['#2f63b0', '#f3f8ff', '#2b2d38'], gloves: '#9fe0d0', tall: 1.01, wide: 0.98 },
};

/** Cầu thủ đối phương: số áo và tên lấy từ đội hình, khuôn mặt lấy từ bảng của trường đó. */
export function rivalLook(i: number, team: RivalId = 'gaxep'): Look {
  const keeper = i === 0, c = RIVALS[team].men[i]!, P = CAST[team], [out, gk] = KITS[team], { tall, wide, belly, skinName, ...face } = rivalFace(i, team);
  return {
    ...base, ...face, id: `${team}${i}`, name: c.name, number: c.num,
    build: { height: P.tall * tall * (0.97 + ((i * 37) % 11) / 200), width: P.wide * wide * (0.97 + ((i * 23) % 13) / 200), belly, shoulders: P.wide * (1 + (wide - 1) * 0.6) * (0.97 + ((i * 29) % 11) / 180) },
    skin: SKIN[skinName ?? pick(P.skin, i * 3)], kit: keeper ? gk : out, ...(keeper ? { gloves: hex(P.gloves) } : {}), boots: hex(pick(P.boots, i)), captain: c.num === 10,
  };
}

/** Thầy giám thị Nghiêm: thổi còi cả trận. Tóc vuốt che chỗ hói, kính dày, cà vạt đi với quần đùi. */
export const REF: Look = {
  ...base, id: 'thaynghiem', name: '', number: 0, build: { height: 1.05, width: 1.1, belly: 0.75, shoulders: 1.03 }, skin: SKIN.tan, hairColor: hex('#3a3436'), hairTip: hex('#6d6668'), fade: 0.93, coif: 'combover',
  iris: '#3b2f2a', brow: '#2f2a2e', browSize: 1.5, eyeTilt: 2, eyeSize: 0.9, boots: hex('#3a2a22'), bootSole: hex('#c9b38c'),
  mold: { jaw: 1.07, square: 0.42, chin: 0.45, cheek: 0.35, eyeW: 0.9, eyeH: 0.78, lid: 0.25, browT: 1.9, browA: 9, nose: 1.3, noseW: 1.35, mouth: 1.15 }, mood: { mouth: { sad: 0.55 }, eyes: { focus: 0.45 } }, wear: ['specs', 'tie', 'whistle', 'pens'],
  kit: { shirt: hex('#efe6cf'), sleeve: hex('#efe6cf'), trim: hex('#d8c9a3'), collar: hex('#fff8e8'), shorts: hex('#4f4138'), stripe: hex('#4f4138'), sock: hex('#2f2a33'), sockBand: hex('#8a2f33'), number: '#4a3226', numberEdge: '#efe6cf', pattern: 'plain', word: '', crest: 'bengio', back: 'GIÁM THỊ' },
};
