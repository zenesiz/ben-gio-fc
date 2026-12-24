/** Đội hình, chỉ số, tính cách và tuyệt chiêu. Toàn bộ là dữ liệu, sửa ở đây không phải động vào lõi. */

export type Duty = 'GK' | 'DF' | 'MF' | 'WG' | 'FW';
export type AtkCmd = 'dribble' | 'meg' | 'flick';
export type DefCmd = 'slide' | 'clamp' | 'stand';
export type ShotCmd = 'power' | 'chip' | 'fake';
export type KeepCmd = 'dive' | 'stay' | 'rush';
export type Cmd = AtkCmd | DefCmd | ShotCmd | KeepCmd | 'move';

/**
 * Mỗi lệnh thắng đúng một lệnh của đối phương, thua một lệnh, còn lại là ngang.
 * Khắc chế đọc được bằng mắt: đứng dạng chân thì bị xỏ háng, khép chân thì bị rê qua, xoạc thì bị hất bóng qua đầu.
 */
export const BEATS: Record<Exclude<Cmd, 'move'>, Exclude<Cmd, 'move'>> = {
  dribble: 'clamp', meg: 'stand', flick: 'slide',
  slide: 'dribble', clamp: 'meg', stand: 'flick',
  power: 'stay', chip: 'rush', fake: 'dive',
  dive: 'power', stay: 'chip', rush: 'fake',
};
export const ATK: AtkCmd[] = ['dribble', 'meg', 'flick'];
export const DEF: DefCmd[] = ['slide', 'clamp', 'stand'];
export const SHOTS: ShotCmd[] = ['power', 'chip', 'fake'];
export const KEEP: KeepCmd[] = ['dive', 'stay', 'rush'];

export const CMD_NAME: Record<Exclude<Cmd, 'move'>, string> = {
  dribble: 'Rê qua', meg: 'Xỏ háng', flick: 'Hất qua đầu',
  slide: 'Xoạc bóng', clamp: 'Kẹp chân', stand: 'Đứng lì',
  power: 'Sút căng', chip: 'Lốp nhẹ', fake: 'Sút giả',
  dive: 'Bay người', stay: 'Đứng chờ', rush: 'Lao ra',
};

export type MoveId =
  | 'luoi' | 'noinhieu' | 'cuacuon' | 'xinmieng' | 'dungluat' | 'giuco' | 'thutay' | 'vochuoi' | 'giaybay' | 'giochuong' | 'cheodo' | 'bongma' | 'trongtruong'
  | 'barie' | 'soatve' | 'tausuot' | 'trechuyen' | 'daumay' | 'chuyentau';
export type MoveKind = 'dribble' | 'pass' | 'guard' | 'shot' | 'save';

export interface Move {
  id: MoveId; name: string; kind: MoveKind; cost: number; note: string;
  /** Cú sút: hệ số lực. Đối đầu: xác suất thắng. Thủ môn: phần giảm cơ hội ghi bàn. */
  k: number;
  /** Lệnh khắc được chiêu này và mức giảm. */
  weak?: { cmd: Cmd; by: number };
}

const mv = (id: MoveId, name: string, kind: MoveKind, cost: number, k: number, note: string, weak?: Move['weak']): Move => ({ id, name, kind, cost, k, note, ...(weak ? { weak } : {}) });
export const MOVES: Record<MoveId, Move> = {
  giochuong: mv('giochuong', 'Gió Chướng', 'shot', 45, 1.28, 'Bóng đổi hướng giữa trời'),
  giaybay: mv('giaybay', 'Giày Bay', 'shot', 30, 1.14, 'Thủ môn hay bắt nhầm giày'),
  trongtruong: mv('trongtruong', 'Trống Tan Trường', 'shot', 55, 1.36, 'Hàng thủ tưởng tan học'),
  cheodo: mv('cheodo', 'Chèo Đò', 'dribble', 25, 0.9, 'Lướt qua như qua sông', { cmd: 'stand', by: 0.3 }),
  vochuoi: mv('vochuoi', 'Vỏ Chuối', 'dribble', 25, 0.94, 'Trượt chân, trừ khi đứng lì', { cmd: 'stand', by: 0.4 }),
  bongma: mv('bongma', 'Bóng Ma Giờ Ra Chơi', 'dribble', 35, 0.97, 'Đi xuyên người, ít ai cản nổi'),
  thutay: mv('thutay', 'Thư Tay', 'pass', 30, 0.95, 'Đối thủ mải đọc thư'),
  noinhieu: mv('noinhieu', 'Nói Nhiều', 'guard', 25, 0.88, 'Nói tới khi nó ngủ gật'),
  cuacuon: mv('cuacuon', 'Cửa Cuốn', 'guard', 30, 0.93, 'Quán nghỉ trưa, rầm!'),
  xinmieng: mv('xinmieng', 'Xin Miếng', 'guard', 20, 0.84, 'Nó lo giấu bánh mì'),
  dungluat: mv('dungluat', 'Đúng Luật', 'guard', 25, 0.88, 'Đọc luật tới khi nó nộp bóng'),
  giuco: mv('giuco', 'Cấm Giẫm Cỏ', 'guard', 20, 0.84, 'Nó rón rén đi ra'),
  luoi: mv('luoi', 'Lưới Đánh Cá', 'save', 40, 0.34, 'Bắt cả cá mập'),
  soatve: mv('soatve', 'Soát Vé', 'guard', 25, 0.86, 'Không vé thì xuống'),
  tausuot: mv('tausuot', 'Tàu Suốt', 'dribble', 30, 0.9, 'Không dừng ga nào', { cmd: 'stand', by: 0.45 }),
  chuyentau: mv('chuyentau', 'Chuyển Tàu', 'pass', 30, 0.92, 'Mời hành khách đổi chuyến'),
  trechuyen: mv('trechuyen', 'Trễ Chuyến', 'shot', 40, 1.24, 'Bóng tới trễ', { cmd: 'stay', by: 0.3 }),
  daumay: mv('daumay', 'Đầu Máy', 'shot', 45, 1.34, 'Thẳng, nặng, xì khói', { cmd: 'dive', by: 0.12 }),
  barie: mv('barie', 'Hạ Barie', 'save', 40, 0.32, 'Tàu qua, cấm vượt'),
};

export type Persona = 'that' | 'xao' | 'nong' | 'nhat' | 'mo' | 'mot';
interface Trait {
  tag: string; hint: string;
  /** Xác suất câu "khịa" trước khi vào pha là thật lòng. */
  honest: number;
  atk: [number, number, number]; def: [number, number, number]; shot: [number, number, number]; keep: [number, number, number];
}
export const PERSONA: Record<Persona, Trait> = {
  that: { tag: 'Thật thà', hint: 'nói sao làm vậy', honest: 0.92, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1], keep: [1, 1, 1] },
  xao: { tag: 'Ba xạo', hint: 'nói một đằng làm một nẻo', honest: 0.08, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1.2], keep: [1, 1, 1] },
  nong: { tag: 'Nóng tính', hint: 'thích xông vào', honest: 0.7, atk: [2.2, 0.7, 1], def: [2.6, 0.7, 0.6], shot: [2.6, 0.6, 0.5], keep: [1, 0.4, 2.2] },
  nhat: { tag: 'Nhát gan', hint: 'thích đứng xa', honest: 0.75, atk: [0.6, 1, 2.2], def: [0.5, 1.1, 2.4], shot: [0.8, 1.4, 1], keep: [0.8, 2.4, 0.4] },
  mo: { tag: 'Mơ màng', hint: 'chính nó cũng không biết', honest: 0.34, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1], keep: [1, 1, 1] },
  mot: { tag: 'Mọt sách', hint: 'ghi lại thói quen của bạn', honest: 0.45, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1], keep: [1, 1, 1] },
};

export interface Cap {
  id: string; name: string; num: number; duty: Duty; persona: Persona;
  /** Chỗ đứng gốc trong sơ đồ: dọc sân (âm là sân nhà) và ngang sân (dương là cánh phải). */
  u: number; w: number;
  spd: number; dri: number; pas: number; sht: number; def: number; gk: number; sta: number;
  moves: MoveId[];
}
const cap = (id: string, name: string, num: number, duty: Duty, persona: Persona, u: number, w: number, s: [number, number, number, number, number, number, number], ...moves: MoveId[]): Cap =>
  ({ id, name, num, duty, persona, u, w, spd: s[0], dri: s[1], pas: s[2], sht: s[3], def: s[4], gk: s[5], sta: s[6], moves });

export interface Squad { name: string; short: string; men: Cap[] }

/** Thứ tự khớp với bảng tạo hình BENGIO trong look.ts: vị trí đầu là đội trưởng Hải. */
export const SQUAD_BENGIO: Squad = {
  name: 'Bến Gió', short: 'BẾN GIÓ', men: [
    cap('hai', 'Hải', 10, 'FW', 'that', 12, 1, [80, 81, 77, 83, 52, 20, 88], 'cheodo', 'giochuong'),
    cap('kien', 'Kiên', 1, 'GK', 'nong', -50, 0, [46, 30, 50, 40, 60, 74, 70], 'luoi'),
    cap('tung', 'Tùng', 2, 'DF', 'mo', -26, 21, [75, 58, 61, 48, 67, 10, 88], 'noinhieu'),
    cap('son', 'Sơn', 4, 'DF', 'nhat', -31, 7, [60, 42, 54, 45, 76, 15, 74], 'cuacuon'),
    cap('dat', 'Đạt', 5, 'DF', 'that', -31, -7, [54, 44, 56, 50, 75, 15, 68], 'xinmieng'),
    cap('bao', 'Bảo', 3, 'DF', 'mot', -26, -21, [71, 56, 64, 46, 69, 10, 78], 'dungluat'),
    cap('lam', 'Lâm', 6, 'MF', 'that', -14, 8, [65, 61, 69, 56, 73, 10, 85], 'giuco'),
    cap('quy', 'Quý', 8, 'MF', 'xao', -10, -8, [69, 68, 81, 63, 58, 10, 82], 'thutay'),
    cap('nhat', 'Nhật', 7, 'WG', 'mo', 10, 23, [85, 77, 60, 71, 38, 10, 72], 'vochuoi', 'giaybay'),
    cap('vu', 'Vũ', 11, 'WG', 'xao', 10, -23, [81, 80, 66, 73, 40, 10, 70], 'bongma'),
    cap('trong', 'Trọng', 9, 'FW', 'nong', 25, 0, [68, 60, 55, 82, 45, 10, 76], 'trongtruong'),
  ],
};

/** Trường Ga Xép: học trò ở thị trấn nhà ga, chạy nhanh, chuyện gì cũng quy ra tàu hỏa. Thứ tự khớp với rivalLook. */
export const SQUAD_GAXEP: Squad = {
  name: 'Ga Xép', short: 'GA XÉP', men: [
    cap('cuong', 'Cường', 1, 'GK', 'that', -50, 0, [48, 30, 58, 40, 60, 80, 72], 'barie'),
    cap('phuc', 'Phúc', 2, 'DF', 'nhat', -27, 20, [80, 60, 64, 45, 72, 10, 82]),
    cap('thinh', 'Thịnh', 4, 'DF', 'nong', -32, 6, [70, 48, 60, 42, 81, 10, 76], 'soatve'),
    cap('toan', 'Toàn', 5, 'DF', 'that', -32, -6, [67, 46, 62, 40, 80, 10, 75], 'soatve'),
    cap('dung', 'Dũng', 3, 'DF', 'mo', -27, -20, [79, 62, 64, 46, 71, 10, 84]),
    cap('tuan', 'Tuấn', 7, 'WG', 'nong', 8, 22, [90, 82, 64, 74, 46, 10, 80], 'tausuot'),
    cap('long', 'Long', 6, 'MF', 'mot', -15, 5, [73, 62, 70, 55, 79, 10, 85], 'soatve'),
    cap('minh', 'Minh', 8, 'MF', 'xao', -11, -8, [75, 70, 82, 64, 65, 10, 84], 'chuyentau'),
    cap('khang', 'Khang', 10, 'FW', 'xao', 10, 0, [81, 83, 78, 81, 56, 10, 85], 'trechuyen'),
    cap('hao', 'Hào', 11, 'WG', 'mo', 9, -22, [87, 80, 66, 72, 45, 10, 80], 'tausuot'),
    cap('luc', 'Lực', 9, 'FW', 'nong', 23, 1, [78, 71, 58, 84, 50, 10, 82], 'daumay'),
  ],
};
