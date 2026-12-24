import type { RivalId } from '../data/squads.ts';
import { hex } from './loft.ts';
import type { Look } from './look.ts';
import type { Mold, Mood } from './mold.ts';
import type { Sticker, WearId } from './wear.ts';

/** Vài khuôn mặt nền, mỗi người lệch đi một chút theo tên để không ai giống hệt ai. */
const FACE = {
  square: { jaw: 1.05, square: 0.36, chin: 0.3, eyeW: 0.96, eyeH: 0.84, browT: 1.7, browA: 4, nose: 1.15, noseW: 1.25, mouth: 1.15 },
  round: { jaw: 1.02, square: 0.18, cheek: 0.7, wide: 1.03, chin: -0.3, eyeH: 1.02, browT: 1.3, browA: -6, noseW: 1.2, mouth: 1.05 },
  slim: { jaw: 0.92, chin: 0.4, eyeH: 0.94, browT: 0.85, browA: -2, mouth: 0.9 },
  sharp: { jaw: 0.95, chin: 0.3, tilt: 6, eyeW: 1.02, eyeH: 0.86, browT: 1.35, browA: 8, mouth: 1.12 },
  soft: { jaw: 0.97, chin: -0.2, eyeW: 1.05, eyeH: 1.12, browY: 0.003, browT: 0.95, browA: -7, mouth: 0.92, nose: 0.85 },
  long: { jaw: 0.94, square: 0.1, chin: 1, eyeH: 0.86, lid: 0.35, tilt: -4, browA: -7, browT: 1.1, mouth: 0.95, nose: 1.1 },
  sly: { jaw: 0.94, chin: 0.2, eyeW: 1.05, eyeH: 0.88, lid: 0.45, tilt: 4, browY: 0.002, browA: -2, mouth: 1.2 },
  mild: { jaw: 0.99, eyeH: 1, browA: -3, mouth: 1 },
} satisfies Record<string, Mold>;
const MOOD = {
  calm: {}, smile: { mouth: { grin: 1 } }, smirk: { mouth: { grin: 1.2 } }, cheer: { mouth: { happy: 0.7 } }, daze: { mouth: { happy: 0.32 }, eyes: { sad: 0.2 } },
  worry: { mouth: { sad: 0.9 }, eyes: { sad: 0.55 } }, angry: { mouth: { sad: 0.7 }, eyes: { focus: 0.7 } }, keen: { mouth: { happy: 0.5 }, eyes: { focus: 0.5 } }, stern: { mouth: { sad: 0.35 }, eyes: { focus: 0.35 } },
  bow: { mouth: { grin: 1.1 }, eyes: { happy: 1 } }, zen: { mouth: { grin: 0.4 }, eyes: { blink: 0.92 } }, roar: { mouth: { shout: 0.55 }, eyes: { focus: 0.7 } },
} satisfies Record<string, Mood>;

const soot = (n: number): Sticker[] => [[30, 1.571, 0.0075], [-24, 1.586, 0.0055], [-38, 1.556, 0.008], [8, 1.668, 0.0065], [40, 1.6, 0.005]].filter((_, i) => (n + i) % 5 < 2).map(([th, y, size]) => ({ th: th!, y: y!, color: '#6b4c40', shape: 'blob', size: size!, long: size! * 1.5, turn: n * 37 }));
const tape = (th: number, y: number, turn: number): Sticker => ({ th, y, color: '#fff3e2', shape: 'strip', size: 0.0058, long: 0.017, turn });
const star = (th: number, y: number, color: string): Sticker => ({ th, y, color, shape: 'star', size: 0.0085, lift: 0.0012 });
const blush: Sticker[] = [1, -1].map((s) => ({ th: 34 * s, y: 1.571, color: '#f08a7c', shape: 'blob', size: 0.0085, long: 0.015, lift: 0.0007 }));

type Row = [coif: NonNullable<Look['coif']>, face: keyof typeof FACE, mood: keyof typeof MOOD, hair: string, tip: string, iris: string, extra?: { wear?: WearId[]; sticker?: Sticker[]; gear?: boolean; flip?: boolean; fade?: number; mold?: Mold; tall?: number; wide?: number; belly?: number; skin?: 'light' | 'mid' | 'tan' | 'deep' }];

/** Mười một khuôn mặt của mỗi trường, thứ tự khớp với đội hình trong squads.ts. `gear` là người đeo phụ kiện chung của trường. */
const ROWS: Record<RivalId, Row[]> = {
  // Ga Xép: khói tàu, sân ga, tóc bạt gió
  gaxep: [
    ['under', 'square', 'smile', '#2a2430', '#4a4356', '#3a5a8a', { wear: ['cap'], wide: 1.12, tall: 1.05 }],
    ['mop', 'soft', 'worry', '#3a3f5c', '#5a6a9a', '#4a5a7a'],
    ['mohawk', 'square', 'angry', '#2a2430', '#4b7bb0', '#5a4a3a', { fade: 0.3, skin: 'tan' }],
    ['crop', 'round', 'smile', '#5a3826', '#7a5236', '#5a4222', { belly: 0.3, wide: 1.08 }],
    ['curtain', 'long', 'daze', '#6f6a75', '#9a94a6', '#5a6a7a', { tall: 1.04 }],
    ['spike', 'sharp', 'keen', '#2a2430', '#4b8ad0', '#2f6fb0', { sticker: [tape(36, 1.566, 38)] }],
    ['slick', 'slim', 'stern', '#26263a', '#3a4a7a', '#3a4a6a', { wear: ['pencil'] }],
    ['swept', 'sly', 'smirk', '#5a3826', '#a5764a', '#6a4a22', { flip: true }],
    ['comet', 'sly', 'smirk', '#2b2f4f', '#5f8fe0', '#3f7fe0', { wear: ['watch'], tall: 1.03 }],
    ['steam', 'round', 'daze', '#7a8296', '#eef1f6', '#6a7a9a', { tall: 0.96, mold: { lid: 0.4 } }],
    ['boiler', 'square', 'angry', '#241f2b', '#8a93a8', '#3a2f2a', { skin: 'tan', tall: 1.05, wide: 1.16, mold: { browT: 2, browA: 8 } }],
  ],
  // Đồi Chè: nón lá, mầm chè, lúc nào cũng cười lễ phép
  doiche: [
    ['under', 'round', 'bow', '#2c3329', '#4c6146', '#4a5a2a', { gear: true, wide: 1.08, belly: 0.2 }],
    ['under', 'soft', 'smile', '#3a2f28', '#5e4c3c', '#5a4a2a', { gear: true }],
    ['bowl', 'long', 'worry', '#23302c', '#4c6146', '#4a4a32', { tall: 1.05 }],
    ['under', 'slim', 'smile', '#2c3329', '#4c6146', '#3f6b2f', { gear: true, skin: 'tan' }],
    ['under', 'long', 'daze', '#3a2f28', '#5e4c3c', '#5a4a2a', { gear: true }],
    ['leaf', 'soft', 'cheer', '#2f3d2b', '#86b558', '#4f8a3a'],
    ['tail', 'slim', 'smile', '#23302c', '#4c6146', '#3f6b2f'],
    ['lowtail', 'mild', 'stern', '#3a2f28', '#7a6248', '#6a5a2a', { wear: ['brush'] }],
    ['silk', 'slim', 'bow', '#28332c', '#7aa564', '#4f8a3a', { tall: 1.05 }],
    ['under', 'sly', 'smile', '#2c3329', '#4c6146', '#4a5a2a', { gear: true, skin: 'tan' }],
    ['crop', 'round', 'worry', '#3a2f28', '#6a5640', '#5a4a2a', { wear: ['sprout'], sticker: blush, tall: 1.2, wide: 1.2, belly: 0.35, mold: { cheek: 1, eyeH: 0.94, eyeW: 0.92 } }],
  ],
  // Mỏ Than: hàm vuông, mũ đèn, mặt lem nhem
  mothan: [
    ['under', 'square', 'stern', '#1f1d24', '#3a3642', '#4a3a2a', { gear: true, tall: 1.06, wide: 1.16, mold: { square: 0.52, eyeH: 0.74, browT: 2.1 } }],
    ['under', 'square', 'angry', '#2a2430', '#4a4356', '#5a4222', { gear: true }],
    ['flat', 'square', 'angry', '#26222a', '#4a4356', '#3a2f2a', { wear: ['towel'], sticker: [tape(-26, 1.644, 24)], wide: 1.06 }],
    ['under', 'round', 'smile', '#1f1d24', '#3a3642', '#5a4222', { gear: true, belly: 0.4, wide: 1.06 }],
    ['under', 'soft', 'worry', '#2a2430', '#4a4356', '#4a3a2a', { gear: true }],
    ['spike', 'sharp', 'keen', '#1f1d24', '#e0902c', '#a5661c', { wear: ['cross'] }],
    ['under', 'long', 'calm', '#26222a', '#3a3642', '#4a3a2a', { gear: true, wear: ['stache'], mold: { square: 0.3 } }],
    ['afro', 'round', 'cheer', '#1f1d24', '#3a3642', '#5a4222', { wear: ['towel'], skin: 'deep' }],
    ['mane', 'square', 'smile', '#4a2f22', '#c07a3a', '#a5661c', { wear: ['bandana'], tall: 1.05, wide: 1.06, mold: { square: 0.28, browT: 1.9, browA: 0, eyeH: 0.92 } }],
    ['curls', 'long', 'daze', '#26222a', '#4a4356', '#4a3a2a'],
    ['under', 'square', 'roar', '#1f1d24', '#3a3642', '#6a3a1c', { gear: true, tall: 1.03, mold: { tilt: 5, browA: 9 } }],
  ],
  // Học viện Ánh Đèn: mỗi người một màu tóc, ai cũng tưởng có máy quay
  anhden: [
    ['slick', 'sly', 'smirk', '#e6bf5c', '#fff0c0', '#8a5ac0', { gear: true, tall: 1.04 }],
    ['swept', 'soft', 'smirk', '#e07fae', '#ffd0e4', '#d0488a', { sticker: [star(-37, 1.574, '#ffd35a')] }],
    ['mohawk', 'sharp', 'angry', '#4f7fd8', '#cfe2ff', '#3f7fe0', { gear: true, fade: 0.35 }],
    ['curtain', 'slim', 'smile', '#d9d2ea', '#fbf8ff', '#7a6ad0', { wear: ['pick'] }],
    ['mop', 'soft', 'cheer', '#8a6ad0', '#d6bcff', '#8a5ac0', { sticker: [star(36, 1.576, '#8fe0ff')] }],
    ['spike', 'sly', 'smirk', '#f09a4a', '#ffd8a0', '#c0661c', { gear: true }],
    ['part', 'mild', 'stern', '#3a3350', '#7a6ad0', '#5a4a9a', { gear: true }],
    ['swept', 'sly', 'cheer', '#2a2430', '#f0d27a', '#c09a2c', { flip: true }],
    ['encore', 'sly', 'smirk', '#e9b93f', '#ff9ac4', '#d0388a', { wear: ['fringe'], sticker: [star(-35, 1.573, '#ffffff')], tall: 1.03 }],
    ['silk', 'slim', 'smirk', '#7fcbe0', '#eafaff', '#2f9ac0', { flip: true }],
    ['mane', 'sharp', 'roar', '#b83a34', '#ffb45a', '#c0381c', { gear: true }],
  ],
  // Đỉnh Tháp: mỗi người một môn học
  dinhthap: [
    ['bowl', 'long', 'stern', '#2b3350', '#46507a', '#2f6f8a', { gear: true, tall: 1.05 }],
    ['lowtail', 'slim', 'zen', '#3a3444', '#6a6480', '#5a6a8a', { tall: 1.03 }],
    ['flat', 'square', 'stern', '#23283c', '#46507a', '#2f4a7a', { gear: true }],
    ['spike', 'round', 'roar', '#23283c', '#62e0a0', '#2f9a6a', { sticker: soot(3), belly: 0.15 }],
    ['knot', 'long', 'smile', '#2a2430', '#4a4356', '#4a3a2a', { skin: 'tan', wear: ['stache'] }],
    ['curtain', 'soft', 'daze', '#4a3a34', '#8a6a54', '#6a4a32', { wear: ['brush'], flip: true }],
    ['crop', 'round', 'stern', '#2a2430', '#46507a', '#3a5a7a', { gear: true, wear: ['pencil'], tall: 0.95 }],
    ['swept', 'sly', 'smirk', '#32324a', '#5a6ab0', '#4a5ab0', { gear: true }],
    ['tower', 'sharp', 'smirk', '#2b3350', '#a6eadb', '#1f9a8a', { gear: true }],
    ['mohawk', 'sharp', 'angry', '#2a2430', '#3f7fd8', '#2f63b0', { fade: 0.28, skin: 'tan' }],
    ['slick', 'sly', 'smirk', '#23283c', '#7a86b8', '#4a5a9a', { sticker: [star(36, 1.574, '#e8443a')] }],
  ],
};

export function rivalFace(i: number, team: RivalId): Partial<Look> & { tall: number; wide: number; belly: number; skinName?: 'light' | 'mid' | 'tan' | 'deep' } {
  const [coif, face, mood, hair, tip, iris, x = {}] = ROWS[team][i]!, seed = (k: number): number => ((Math.sin((i + 1) * 12.9898 + team.length * 78.233 + k * 37.719) * 43758.5453) % 1), m: Mold = { ...FACE[face], ...x.mold };
  const jit = (k: number, a: number, base: number): number => base + seed(k) * a;
  const mold: Mold = { ...m, jaw: jit(1, 0.02, m.jaw ?? 1), chin: jit(2, 0.18, m.chin ?? 0), eyeW: jit(3, 0.03, m.eyeW ?? 1), eyeH: jit(4, 0.04, m.eyeH ?? 1), tilt: jit(5, 1.6, m.tilt ?? 0), browA: jit(6, 2, m.browA ?? 0), browT: jit(7, 0.12, m.browT ?? 1), browY: jit(8, 0.0014, m.browY ?? 0), nose: jit(9, 0.12, m.nose ?? 1), mouth: jit(10, 0.06, m.mouth ?? 1), gap: jit(11, 0.0012, 0) };
  return { coif, mold, mood: MOOD[mood], hairColor: hex(hair), hairTip: hex(tip), iris, gear: x.gear ?? false, tall: x.tall ?? 1, wide: x.wide ?? 1, belly: x.belly ?? 0, sticker: [...(x.sticker ?? []), ...(team === 'mothan' ? soot(i) : [])], ...(x.wear ? { wear: x.wear } : {}), ...(x.flip ? { flip: true } : {}), ...(x.fade ? { fade: x.fade } : {}), ...(x.skin ? { skinName: x.skin } : {}) };
}
