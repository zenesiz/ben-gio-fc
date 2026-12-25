/** Đội hình, chỉ số, tính cách và tuyệt chiêu. Toàn bộ là dữ liệu, sửa ở đây không phải động vào lõi. */

export type Duty = 'GK' | 'DF' | 'MF' | 'WG' | 'FW';
export type AtkCmd = 'dribble' | 'meg' | 'flick';
export type DefCmd = 'slide' | 'clamp' | 'stand';
export type ShotCmd = 'power' | 'chip' | 'fake';
export type KeepCmd = 'dive' | 'stay' | 'rush';
/** Hướng của quả luân lưu và phạt đền. Trái, phải luôn tính theo mắt của chính người đang chọn. */
export type SpotCmd = 'left' | 'mid' | 'right';
export type GuessCmd = 'gleft' | 'gmid' | 'gright';
/** Các lệnh khắc chế nhau theo vòng tròn; hướng sút thì không, vì chỉ có trúng hướng hay trật hướng. */
export type RingCmd = AtkCmd | DefCmd | ShotCmd | KeepCmd;
export type Cmd = RingCmd | SpotCmd | GuessCmd | 'move';

/**
 * Mỗi lệnh thắng đúng một lệnh của đối phương, thua một lệnh, còn lại là ngang.
 * Khắc chế đọc được bằng mắt: đứng dạng chân thì bị xỏ háng, khép chân thì bị rê qua, xoạc thì bị hất bóng qua đầu.
 */
export const BEATS: Record<RingCmd, RingCmd> = {
  dribble: 'clamp', meg: 'stand', flick: 'slide',
  slide: 'dribble', clamp: 'meg', stand: 'flick',
  power: 'stay', chip: 'rush', fake: 'dive',
  dive: 'power', stay: 'chip', rush: 'fake',
};
export const ATK: AtkCmd[] = ['dribble', 'meg', 'flick'];
export const DEF: DefCmd[] = ['slide', 'clamp', 'stand'];
export const SHOTS: ShotCmd[] = ['power', 'chip', 'fake'];
export const KEEP: KeepCmd[] = ['dive', 'stay', 'rush'];
export const SPOT: SpotCmd[] = ['left', 'mid', 'right'];
export const GUESS: GuessCmd[] = ['gleft', 'gmid', 'gright'];
/** Hai người đứng đối mặt nên bên trái của người này là bên phải của người kia. */
export const MIRROR: Record<SpotCmd | GuessCmd, SpotCmd | GuessCmd> = { left: 'right', mid: 'mid', right: 'left', gleft: 'gright', gmid: 'gmid', gright: 'gleft' };
/** Thủ môn bay bên nào thì chặn được góc nào, tính theo mắt người sút. */
export const CATCH: Record<GuessCmd, SpotCmd> = { gleft: 'right', gmid: 'mid', gright: 'left' };

export const CMD_NAME: Record<Exclude<Cmd, 'move'>, string> = {
  dribble: 'Rê qua', meg: 'Xỏ háng', flick: 'Hất qua đầu',
  slide: 'Xoạc bóng', clamp: 'Kẹp chân', stand: 'Đứng lì',
  power: 'Sút căng', chip: 'Lốp nhẹ', fake: 'Sút giả',
  dive: 'Bay người', stay: 'Đứng chờ', rush: 'Lao ra',
  left: 'Góc trái', mid: 'Chính giữa', right: 'Góc phải',
  gleft: 'Bay trái', gmid: 'Đứng giữa', gright: 'Bay phải',
};

export type MoveId =
  | 'luoi' | 'noinhieu' | 'cuacuon' | 'xinmieng' | 'dungluat' | 'giuco' | 'thutay' | 'vochuoi' | 'giaybay' | 'giochuong' | 'cheodo' | 'bongma' | 'trongtruong'
  | 'barie' | 'soatve' | 'tausuot' | 'trechuyen' | 'daumay' | 'chuyentau'
  | 'moitra' | 'haiche' | 'suongsom' | 'rottra' | 'tradac' | 'upnon'
  | 'xegoong' | 'khoithan' | 'sapham' | 'denmu' | 'xucthan' | 'khoanda' | 'cualo'
  | 'thamdo' | 'sankhau' | 'chuphinh' | 'xinchuky' | 'dovai' | 'phaogiay' | 'haman'
  | 'compa' | 'giaitoan' | 'suyt' | 'thuocke' | 'roitudo' | 'dapan';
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
  bongma: mv('bongma', 'Bóng Ma Giờ Ra Chơi', 'dribble', 35, 0.97, 'Đi xuyên qua người'),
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
  // Đồi Chè
  moitra: mv('moitra', 'Mời Trà', 'guard', 25, 0.87, 'Nâng chén là quên bóng'),
  haiche: mv('haiche', 'Hái Chè', 'guard', 20, 0.84, 'Hái luôn trái bóng'),
  suongsom: mv('suongsom', 'Sương Sớm', 'dribble', 28, 0.92, 'Tan vào sương', { cmd: 'slide', by: 0.35 }),
  rottra: mv('rottra', 'Rót Trà', 'pass', 26, 0.95, 'Rót đúng chén, đúng người'),
  tradac: mv('tradac', 'Trà Đặc', 'shot', 42, 1.28, 'Đậm tới mức thủ môn mất ngủ', { cmd: 'stay', by: 0.12 }),
  upnon: mv('upnon', 'Úp Nón', 'save', 38, 0.33, 'Nón lá che kín khung thành'),
  // Mỏ Than
  xegoong: mv('xegoong', 'Xe Goòng', 'dribble', 28, 0.9, 'Xuống dốc không phanh', { cmd: 'clamp', by: 0.4 }),
  khoithan: mv('khoithan', 'Khói Than', 'guard', 24, 0.87, 'Ho xong thì mất bóng'),
  sapham: mv('sapham', 'Sập Hầm', 'guard', 30, 0.92, 'Đường hầm đóng cửa, rầm'),
  denmu: mv('denmu', 'Đèn Mũ', 'guard', 22, 0.85, 'Rọi thẳng vào mắt'),
  xucthan: mv('xucthan', 'Xúc Than', 'pass', 26, 0.92, 'Một xẻng qua đầu tất cả'),
  khoanda: mv('khoanda', 'Khoan Đá', 'shot', 46, 1.34, 'Bóng xoáy như mũi khoan', { cmd: 'dive', by: 0.12 }),
  cualo: mv('cualo', 'Đóng Cửa Lò', 'save', 40, 0.35, 'Cửa sắt hai tấn'),
  // Học viện Ánh Đèn
  thamdo: mv('thamdo', 'Thảm Đỏ', 'dribble', 28, 0.91, 'Ai cũng phải nhường lối', { cmd: 'stand', by: 0.35 }),
  sankhau: mv('sankhau', 'Sân Khấu Xoay', 'dribble', 30, 0.94, 'Đối thủ xoay theo đĩa', { cmd: 'stand', by: 0.3 }),
  chuphinh: mv('chuphinh', 'Chụp Hình', 'guard', 25, 0.88, 'Một, hai, ba, cười lên nào'),
  xinchuky: mv('xinchuky', 'Xin Chữ Ký', 'guard', 20, 0.84, 'Ký xong thì bóng đi rồi'),
  dovai: mv('dovai', 'Đổi Vai', 'pass', 28, 0.94, 'Người đóng thế nhận bóng'),
  phaogiay: mv('phaogiay', 'Pháo Giấy', 'shot', 46, 1.3, 'Trái nào mới là bóng thật?', { cmd: 'stay', by: 0.14 }),
  haman: mv('haman', 'Hạ Màn', 'save', 42, 0.36, 'Hết vở, mời về'),
  // Đỉnh Tháp
  compa: mv('compa', 'Compa', 'dribble', 30, 0.93, 'Quay đúng ba trăm sáu mươi độ', { cmd: 'clamp', by: 0.3 }),
  giaitoan: mv('giaitoan', 'Giải Toán', 'guard', 28, 0.9, 'Đếm ngón tay xong thì mất bóng'),
  suyt: mv('suyt', 'Suỵt!', 'guard', 22, 0.86, 'Đây là thư viện'),
  thuocke: mv('thuocke', 'Thước Kẻ', 'pass', 26, 0.95, 'Thẳng tắp, không lệch một li'),
  roitudo: mv('roitudo', 'Rơi Tự Do', 'shot', 50, 1.34, 'Lên thật cao rồi rơi thẳng', { cmd: 'rush', by: 0.14 }),
  dapan: mv('dapan', 'Biết Trước Đáp Án', 'save', 42, 0.38, 'Đã giải đề từ tối qua'),
};

export type Persona = 'that' | 'xao' | 'nong' | 'nhat' | 'mo' | 'mot';
interface Trait {
  tag: string; hint: string;
  /** Xác suất câu "khịa" trước khi vào pha là thật lòng. */
  honest: number;
  atk: [number, number, number]; def: [number, number, number]; shot: [number, number, number]; keep: [number, number, number];
  /** Quả phạt đền: thích sút góc nào, thích bay bên nào (trái, giữa, phải). */ spot: [number, number, number]; leap: [number, number, number];
}
export const PERSONA: Record<Persona, Trait> = {
  that: { tag: 'Thật thà', hint: 'nói sao làm vậy', honest: 0.92, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1], keep: [1, 1, 1], spot: [1, 0.5, 1], leap: [1, 0.5, 1] },
  xao: { tag: 'Ba xạo', hint: 'nói một đằng làm một nẻo', honest: 0.08, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1.2], keep: [1, 1, 1], spot: [1, 0.9, 1], leap: [1, 0.7, 1] },
  nong: { tag: 'Nóng tính', hint: 'thích xông vào', honest: 0.7, atk: [2.2, 0.7, 1], def: [2.6, 0.7, 0.6], shot: [2.6, 0.6, 0.5], keep: [1, 0.4, 2.2], spot: [1.2, 0.2, 1.2], leap: [1.3, 0.15, 1.3] },
  nhat: { tag: 'Nhát gan', hint: 'thích đứng xa', honest: 0.75, atk: [0.6, 1, 2.2], def: [0.5, 1.1, 2.4], shot: [0.8, 1.4, 1], keep: [0.8, 2.4, 0.4], spot: [0.7, 1.2, 0.7], leap: [0.6, 1.6, 0.6] },
  mo: { tag: 'Mơ màng', hint: 'chính nó cũng không biết', honest: 0.34, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1], keep: [1, 1, 1], spot: [1, 1, 1], leap: [1, 1, 1] },
  mot: { tag: 'Mọt sách', hint: 'ghi lại thói quen của bạn', honest: 0.45, atk: [1, 1, 1], def: [1, 1, 1], shot: [1, 1, 1], keep: [1, 1, 1], spot: [1, 0.5, 1], leap: [1, 0.5, 1] },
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

/**
 * Lối đá của một đội. Số 0 là như mọi người; các hệ số này chỉ đổi cách máy ra quyết định, không cộng chỉ số ngầm.
 */
export interface Style {
  /** Thế trận gốc: âm là lùi sâu, dương là dâng cao. */ lift: number;
  /** Ham chuyền sớm và ngắn. */ pass: number;
  /** Ham tự rê. */ dribble: number;
  /** Ham sút xa. */ far: number;
  /** Khoảng kèm người (mét) khi chưa vào pha: nhỏ là áp sát rát. */ press: number;
  /** Mức hay xoạc. */ slide: number;
  /** Phản công: cướp được bóng là cả tuyến trên bứt lên. */ counter: number;
  /** Khí thế tích nhanh hay chậm. */ spirit: number;
  /** Đổi sơ đồ giữa trận. */ shift: boolean;
}
export type RivalId = 'gaxep' | 'doiche' | 'mothan' | 'anhden' | 'dinhthap';
export type TeamId = 'bengio' | RivalId;
export interface Squad { id: TeamId; name: string; short: string; style: Style; men: Cap[] }
const plain: Style = { lift: 0, pass: 0, dribble: 0, far: 0, press: 3.6, slide: 1, counter: 0, spirit: 1, shift: false };

/** Thứ tự khớp với bảng tạo hình BENGIO trong look.ts: vị trí đầu là đội trưởng Hải. */
export const SQUAD_BENGIO: Squad = {
  id: 'bengio', name: 'Bến Gió', short: 'BẾN GIÓ', style: plain, men: [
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
  id: 'gaxep', name: 'Ga Xép', short: 'GA XÉP', style: { ...plain, lift: -0.25, dribble: 0.2, counter: 1 }, men: [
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

/** Trường Đồi Chè: lễ phép tới mức khó chịu, chuyền ngắn không ngừng, vừa cướp bóng vừa xin lỗi. */
export const SQUAD_DOICHE: Squad = {
  id: 'doiche', name: 'Đồi Chè', short: 'ĐỒI CHÈ', style: { ...plain, lift: 0.15, pass: 1, dribble: -0.5, far: -0.3, press: 4.3, slide: 0.3 }, men: [
    cap('thai', 'Thái', 1, 'GK', 'that', -50, 0, [50, 34, 70, 40, 60, 82, 74], 'upnon'),
    cap('loc', 'Lộc', 2, 'DF', 'that', -26, 20, [73, 64, 80, 50, 74, 10, 88], 'haiche'),
    cap('bach', 'Bách', 4, 'DF', 'nhat', -31, 6, [64, 56, 76, 45, 80, 10, 80], 'haiche'),
    cap('tu', 'Tú', 5, 'DF', 'that', -31, -6, [63, 55, 77, 44, 80, 10, 80], 'moitra'),
    cap('nguyen', 'Nguyên', 3, 'DF', 'mo', -26, -20, [74, 65, 79, 50, 73, 10, 88]),
    cap('an', 'An', 7, 'WG', 'that', 7, 21, [79, 76, 82, 73, 50, 10, 84], 'suongsom'),
    cap('tra', 'Trà', 6, 'MF', 'that', -14, 5, [68, 68, 86, 58, 80, 10, 90], 'moitra'),
    cap('phong', 'Phong', 8, 'MF', 'mot', -10, -8, [71, 73, 88, 64, 70, 10, 90], 'rottra'),
    cap('khai', 'Khải', 10, 'FW', 'that', 10, 0, [74, 80, 90, 79, 60, 10, 88], 'suongsom', 'tradac'),
    cap('duy', 'Duy', 11, 'WG', 'mo', 7, -21, [80, 77, 80, 74, 48, 10, 84], 'suongsom'),
    cap('bup', 'Búp', 9, 'FW', 'nhat', 22, 0, [70, 68, 72, 85, 52, 10, 82], 'tradac'),
  ],
};

/** Trường Mỏ Than: to con, ít lời, lùi sâu và va chạm; hiền khô, chỉ hay đói. */
export const SQUAD_MOTHAN: Squad = {
  id: 'mothan', name: 'Mỏ Than', short: 'MỎ THAN', style: { ...plain, lift: -0.35, pass: -0.1, far: 1.2, press: 2.3, slide: 2.5, counter: 1, spirit: 0.95 }, men: [
    cap('thach', 'Thạch', 1, 'GK', 'that', -50, 0, [40, 28, 50, 40, 60, 91, 72], 'cualo'),
    cap('hung', 'Hưng', 2, 'DF', 'nong', -29, 18, [70, 58, 66, 56, 87, 10, 86], 'khoithan'),
    cap('cuongm', 'Cương', 4, 'DF', 'nong', -34, 6, [62, 48, 62, 52, 92, 10, 82], 'sapham'),
    cap('chan', 'Chấn', 5, 'DF', 'that', -34, -6, [61, 48, 63, 52, 92, 10, 82], 'sapham'),
    cap('ben', 'Bền', 3, 'DF', 'nhat', -29, -18, [70, 59, 67, 54, 86, 10, 88], 'denmu'),
    cap('tien', 'Tiến', 7, 'WG', 'nong', 4, 20, [84, 81, 70, 79, 62, 10, 84], 'xegoong'),
    cap('vung', 'Vững', 6, 'MF', 'that', -18, 5, [66, 64, 75, 70, 89, 10, 90], 'khoithan'),
    cap('manh', 'Mạnh', 8, 'MF', 'that', -14, -7, [69, 70, 80, 78, 82, 10, 90], 'xucthan'),
    cap('dai', 'Đại', 10, 'FW', 'that', 5, 0, [78, 81, 78, 90, 70, 10, 86], 'xegoong', 'khoanda'),
    cap('khoi', 'Khôi', 11, 'WG', 'mo', 4, -20, [83, 82, 71, 78, 60, 10, 84], 'xegoong'),
    cap('hungm', 'Hùng', 9, 'FW', 'nong', 18, 0, [77, 77, 62, 92, 60, 10, 82], 'khoanda'),
  ],
};

/** Học viện Ánh Đèn: lúc nào cũng tưởng có máy quay, kỹ thuật cá nhân và nhiều chiêu nhất giải. */
export const SQUAD_ANHDEN: Squad = {
  id: 'anhden', name: 'Ánh Đèn', short: 'ÁNH ĐÈN', style: { ...plain, lift: 0.5, pass: -0.3, dribble: 1, far: 0.3, press: 3.4, slide: 0.8, counter: 0.3, spirit: 1.3 }, men: [
    cap('quang', 'Quang', 1, 'GK', 'xao', -50, 0, [54, 40, 62, 45, 60, 82, 74], 'haman'),
    cap('vinh', 'Vinh', 2, 'DF', 'xao', -25, 21, [81, 76, 70, 58, 70, 10, 84], 'xinchuky'),
    cap('kiet', 'Kiệt', 4, 'DF', 'nong', -31, 6, [72, 64, 66, 52, 77, 10, 80], 'chuphinh'),
    cap('thien', 'Thiên', 5, 'DF', 'xao', -31, -6, [71, 65, 67, 52, 76, 10, 80], 'chuphinh'),
    cap('lamd', 'Lam', 3, 'DF', 'mo', -25, -21, [82, 77, 70, 58, 69, 10, 84], 'xinchuky'),
    cap('hoang', 'Hoàng', 7, 'WG', 'xao', 11, 23, [88, 89, 72, 79, 44, 10, 82], 'thamdo'),
    cap('viet', 'Việt', 6, 'MF', 'mot', -13, 5, [74, 74, 77, 64, 76, 10, 86], 'chuphinh'),
    cap('tai', 'Tài', 8, 'MF', 'xao', -8, -8, [78, 81, 82, 72, 64, 10, 86], 'dovai'),
    cap('vi', 'Vĩ', 10, 'FW', 'xao', 13, 0, [83, 91, 81, 85, 54, 10, 86], 'sankhau', 'phaogiay'),
    cap('phi', 'Phi', 11, 'WG', 'xao', 11, -23, [89, 88, 71, 79, 43, 10, 82], 'thamdo'),
    cap('danh', 'Danh', 9, 'FW', 'nong', 25, 0, [82, 83, 66, 87, 46, 10, 80], 'phaogiay'),
  ],
};

/** Trường Đỉnh Tháp: tính toán mọi thứ, ghi chép thói quen của bạn và đổi sơ đồ giữa trận. */
export const SQUAD_DINHTHAP: Squad = {
  id: 'dinhthap', name: 'Đỉnh Tháp', short: 'ĐỈNH THÁP', style: { ...plain, pass: 0.4, dribble: 0.3, far: 0.3, press: 3, slide: 0.9, counter: 0.5, spirit: 1.2, shift: true }, men: [
    cap('tri', 'Trí', 1, 'GK', 'mot', -50, 0, [52, 38, 70, 45, 64, 90, 78], 'dapan'),
    cap('triet', 'Triết', 2, 'DF', 'mot', -26, 20, [80, 72, 78, 58, 82, 10, 90], 'suyt'),
    cap('ly', 'Lý', 4, 'DF', 'mot', -32, 6, [72, 62, 74, 54, 88, 10, 86], 'giaitoan'),
    cap('hoa', 'Hóa', 5, 'DF', 'nong', -32, -6, [71, 62, 73, 55, 88, 10, 86], 'suyt'),
    cap('su', 'Sử', 3, 'DF', 'that', -26, -20, [80, 73, 77, 58, 81, 10, 90], 'suyt'),
    cap('van', 'Văn', 7, 'WG', 'mo', 9, 22, [88, 86, 80, 82, 56, 10, 86], 'compa'),
    cap('toanh', 'Toán', 6, 'MF', 'mot', -15, 5, [76, 75, 84, 68, 85, 10, 92], 'giaitoan'),
    cap('luan', 'Luận', 8, 'MF', 'xao', -10, -8, [78, 79, 88, 74, 75, 10, 90], 'thuocke'),
    cap('tue', 'Tuệ', 10, 'FW', 'mot', 11, 0, [86, 89, 88, 89, 64, 10, 90], 'compa', 'roitudo'),
    cap('cong', 'Công', 11, 'WG', 'nong', 9, -22, [89, 86, 78, 83, 55, 10, 86], 'compa'),
    cap('diem', 'Điểm', 9, 'FW', 'xao', 24, 0, [85, 82, 72, 92, 54, 10, 84], 'roitudo'),
  ],
};

export const RIVALS: Record<RivalId, Squad> = { gaxep: SQUAD_GAXEP, doiche: SQUAD_DOICHE, mothan: SQUAD_MOTHAN, anhden: SQUAD_ANHDEN, dinhthap: SQUAD_DINHTHAP };
/** Thứ tự gặp trong Giải Mùa Hè. */
export const LADDER: RivalId[] = ['gaxep', 'doiche', 'mothan', 'anhden', 'dinhthap'];

/** Ba sơ đồ của Đỉnh Tháp: chỗ đứng gốc [dọc, ngang] của mười cầu thủ, theo thứ tự trong đội hình. */
export const FORMS: Record<'343' | '541', [number, number][]> = {
  '343': [[-4, 23], [-30, 12], [-30, -12], [-4, -23], [18, 17], [-31, 0], [-8, -7], [-2, 7], [18, -17], [26, 0]],
  '541': [[-30, 22], [-35, 9], [-35, -9], [-30, -22], [-10, 20], [-36, 0], [-16, -7], [-12, 6], [-10, -20], [14, 0]],
};
