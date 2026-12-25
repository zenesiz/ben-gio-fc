import { LADDER, MOVES, RIVALS, SQUAD_BENGIO, type Cap, type MoveId, type RivalId, type Squad } from '../data/squads.ts';
import type { Level } from '../sim/match/state.ts';

type Stat = 'spd' | 'dri' | 'pas' | 'sht' | 'def' | 'gk' | 'sta';
export interface Drill { id: Stat; name: string; what: string; note: string; /** Kết quả buổi tập, mỗi bậc một câu. */ log: string[]; /** Câu Hải nói trong lúc tập. */ say: string }
/** Bảy bài tập của thầy trò Bến Gió. Bài nào cũng có lý, trừ cách tập. */
export const DRILLS: Drill[] = [
  { id: 'spd', name: 'Rượt con Vện', what: 'Tốc độ', note: 'Nó ngậm dép, cả đội rượt theo', say: 'Vện! Trả dép đây!', log: ['Mất hai chiếc dép, chạy nhanh hơn hẳn.', 'Vện mệt trước. Lần đầu tiên trong lịch sử.', 'Rượt nhầm con Vện của xóm bên, càng nhanh hơn.', 'Cả đội chạy tới tận chợ, tiện mua luôn rau.', 'Vện xin nghỉ hưu.'] },
  { id: 'dri', name: 'Bưng nước mía', what: 'Rê bóng', note: 'Sáu ly qua hàng cọc, đổ là rửa ly', say: 'Sáu ly… năm ly… bốn ly…', log: ['Đổ bốn ly. Hai ly còn lại Đạt uống.', 'Lách như lươn, tay dính như keo.', 'Đổ đúng một ly, trúng thầy.', 'Không đổ giọt nào. Vì ly trống.', 'Bà chủ quán mời ở lại làm luôn.'] },
  { id: 'pas', name: 'Quăng dép trúng xô', what: 'Chuyền bóng', note: 'Mười mét, trúng mới được về', say: 'Trúng xô! …Trúng luôn thầy.', log: ['Mười lần trúng một. Xô hơi nhỏ.', 'Trúng xô, bật ra trúng đầu Tùng, tính hai điểm.', 'Quý quăng xoáy, dép tự quay về chân.', 'Xô đầy dép, không ai còn dép để về.', 'Bịt mắt vẫn trúng. Mở mắt lại trật.'] },
  { id: 'sht', name: 'Sút rụng dừa', what: 'Dứt điểm', note: 'Rụng trái nào uống trái đó', say: 'Rụng rồi! Né! NÉ!', log: ['Rụng một trái, trúng đầu Trọng, dừa bể.', 'Sút trúng tổ kiến. Chạy cũng tính là tập.', 'Rụng nguyên buồng, cả đội uống no.', 'Cây dừa bắt đầu tự thả trái khi thấy Trọng.', 'Chủ vườn dựng hàng rào.'] },
  { id: 'def', name: 'Canh xoong chè', what: 'Phòng thủ', note: 'Cả xóm rình múc trộm chè bà Bảy', say: 'Ai múc trộm đó?!', log: ['Mất nửa xoong. Thủ phạm: Đạt.', 'Kèm sát từng cái muỗng.', 'Sơn đứng chắn, gió cũng không qua được.', 'Bà Bảy muốn múc cũng phải xin phép.', 'Xoong chè sang ngày thứ ba, hơi có mùi.'] },
  { id: 'gk', name: 'Chụp cá thu', what: 'Thủ môn', note: 'Bác Ba quăng cá, Kiên chụp', say: 'Trơn quá! Nó nhìn em kìa bác!', log: ['Chụp trượt mười hai con, con mèo no ba ngày.', 'Bắt dính! Mùi cũng dính.', 'Chụp hai con một lúc, một con cãi lại.', 'Mẹ Kiên hỏi: đi tập hay đi chợ?', 'Cá thấy Kiên là tự nhảy vào tay.'] },
  { id: 'sta', name: 'Leo dốc hải đăng', what: 'Bền sức', note: 'Một trăm bậc, ai lên sau rửa chén', say: 'Bậc thứ chín mươi… lẻ… mấy…', log: ['Lên tới nơi mới nhớ quên bóng dưới chân dốc.', 'Tùng vừa leo vừa nói, thở bằng tai.', 'Lên nhanh tới mức xuống nhầm hai lần.', 'Ông giữ đèn nhờ mang giùm bao gạo.', 'Đi thang máy. Hải đăng không có thang máy.'] },
];
/** Mỗi bậc cộng 3 điểm chỉ số cho cả đội; giá tăng dần. */
export const STEP = 3, MAXLV = 5, PRICE = [4, 5, 6, 8, 10];

/** Tuyệt chiêu nhà phải thắng mới nhớ ra: thắng vòng nào mở chiêu đó. */
export const LOCKED: { round: number; who: string; move: MoveId; why: string }[] = [
  { round: 1, who: 'nhat', move: 'giaybay', why: 'Nhật quên buộc dây giày, thầy bảo cứ để vậy.' },
  { round: 2, who: 'hai', move: 'giochuong', why: 'Bác Ba dạy Hải xem hướng gió bằng ống quần.' },
  { round: 3, who: 'trong', move: 'trongtruong', why: 'Bác bảo vệ cho Trọng mượn cái trống trường.' },
];
/** Học lỏm: thắng trường nào thì có thể xin học một chiêu của trường đó. */
export const LESSONS: { from: RivalId; who: string; move: MoveId; note: string }[] = [
  { from: 'gaxep', who: 'trong', move: 'tausuot', note: 'Trọng học hú còi trước, học rê sau.' },
  { from: 'doiche', who: 'dat', move: 'rottra', note: 'Đạt chỉ nhớ phần bánh ăn kèm.' },
  { from: 'mothan', who: 'son', move: 'xegoong', note: 'Sơn ngồi vừa khít, khỏi xuống xe.' },
  { from: 'anhden', who: 'quy', move: 'chuphinh', note: 'Quý chụp nghiêng, bóng vẫn lấy thẳng.' },
  { from: 'dinhthap', who: 'vu', move: 'suyt', note: 'Vũ vốn im sẵn, học đúng một giây.' },
];
export const LESSON_PRICE = 12;

export interface Cup {
  /** Vòng đang chờ đá, 0 tới 4; 5 là đã nâng cúp. */ round: number; season: number; cups: number; points: number;
  lv: number[]; learned: number; won: number; lost: number; gf: number; ga: number; level: Level;
  /** Tỉ số các vòng đã thắng, chỉ để xem lại; mã lưu không mang theo. */ log: [number, number][];
}
export const newCup = (level: Level = 'easy'): Cup => ({ round: 0, season: 0, cups: 0, points: 0, lv: DRILLS.map(() => 0), learned: 0, won: 0, lost: 0, gf: 0, ga: 0, level, log: [] });
/** Số vòng đã từng vượt qua: mùa sau vẫn giữ mọi chiêu đã mở. */
const reached = (c: Cup): number => (c.season > 0 ? 5 : c.round);
export const hasLesson = (c: Cup, i: number): boolean => (c.learned & (1 << i)) !== 0;
export const canLearn = (c: Cup, i: number): boolean => reached(c) > i && !hasLesson(c, i);

/** Đội hình Bến Gió sau tập luyện: chỉ số cộng thêm, chiêu chưa mở thì tạm cất. */
export function homeSquad(c: Cup): Squad {
  const up = (k: Stat): number => c.lv[DRILLS.findIndex((d) => d.id === k)]! * STEP, top = (v: number, k: Stat, w = 1): number => Math.min(97, Math.round(v + up(k) * w));
  return { ...SQUAD_BENGIO, men: SQUAD_BENGIO.men.map((p): Cap => {
    const shut = LOCKED.filter((l) => l.who === p.id && reached(c) < l.round).map((l) => l.move), more = LESSONS.filter((l, i) => l.who === p.id && hasLesson(c, i)).map((l) => l.move);
    return { ...p, spd: top(p.spd, 'spd', 0.7), dri: top(p.dri, 'dri'), pas: top(p.pas, 'pas'), sht: top(p.sht, 'sht'), def: top(p.def, 'def'), gk: p.duty === 'GK' ? top(p.gk, 'gk') : p.gk, sta: Math.min(99, p.sta + up('sta')), moves: [...p.moves.filter((m) => !shut.includes(m)), ...more] };
  }) };
}
/** Đối thủ của một vòng. Mùa sau ai cũng tập cả hè nên khá hơn một chút. */
export function rivalSquad(c: Cup, round = c.round): Squad {
  const s = RIVALS[LADDER[Math.min(4, round)]!], k = Math.min(4, c.season) * 3; if (!k) return s; const up = (v: number): number => (v < 25 ? v : Math.min(97, v + k));
  return { ...s, men: s.men.map((p) => ({ ...p, spd: up(p.spd), dri: up(p.dri), pas: up(p.pas), sht: up(p.sht), def: up(p.def), gk: up(p.gk) })) };
}

export interface Prize { points: number; win: boolean; move: (typeof LOCKED)[number] | null; lesson: number; champion: boolean; parts: [string, number][] }
/** Ghi kết quả một trận của giải và trả về phần thưởng. Thua thì đá lại vòng đó, vẫn được nửa điểm. */
/** Ghi sổ một trận. `win` là kết quả sau cùng, vì hòa trong giờ còn phải đá luân lưu. */
export function settle(c: Cup, us: number, them: number, win = us > them): Prize {
  const base = 10 + 2 * c.round; c.gf += us; c.ga += them;
  if (!win) { const p = Math.round(base / 2); c.lost++; c.points += p; return { points: p, win, move: null, lesson: -1, champion: false, parts: [['Công chạy cả trận', p]] }; }
  const parts: [string, number][] = [['Thắng trận', base]]; if (us) parts.push([`${us} bàn thắng`, Math.min(4, us)]); if (!them) parts.push(['Sạch lưới', 2]);
  const p = parts.reduce((s, x) => s + x[1], 0), first = c.season === 0, at = c.round; c.won++; c.points += p; c.log[at] = [us, them]; c.round++;
  const champion = c.round === 5; if (champion) c.cups++;
  return { points: p, win, move: first ? LOCKED.find((l) => l.round === c.round) ?? null : null, lesson: hasLesson(c, at) || !first ? -1 : at, champion, parts };
}
/** Nâng cúp xong thì sang mùa mới, giữ nguyên công sức tập luyện. */
export function nextSeason(c: Cup): void { c.season++; c.round = 0; c.log = []; }

export const priceOf = (c: Cup, i: number): number | null => (c.lv[i]! >= MAXLV ? null : PRICE[c.lv[i]!]!);
/** Tập một bài. Trả về câu nhật ký, hoặc null nếu không đủ điểm hay đã tối đa. */
export function train(c: Cup, i: number): string | null { const p = priceOf(c, i); if (p === null || c.points < p) return null; c.points -= p; const line = DRILLS[i]!.log[c.lv[i]!]!; c.lv[i]!++; return line; }
export function learn(c: Cup, i: number): boolean { if (!canLearn(c, i) || c.points < LESSON_PRICE) return false; c.points -= LESSON_PRICE; c.learned |= 1 << i; return true; }
export const nameOf = (id: string): string => SQUAD_BENGIO.men.find((p) => p.id === id)!.name;
export const moveName = (id: MoveId): string => MOVES[id].name;

// ---------- mã lưu ----------
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', LEVELS: Level[] = ['easy', 'mid', 'hard'];
/** Các ô của mã: [số bit, cách đọc, cách ghi]. Thêm ô mới thì tăng số phiên bản. */
const FIELDS: [number, (c: Cup) => number, (c: Cup, v: number) => void][] = [
  [3, (c) => c.round, (c, v) => { c.round = Math.min(5, v); }], [4, (c) => c.season, (c, v) => { c.season = v; }], [4, (c) => c.cups, (c, v) => { c.cups = v; }], [9, (c) => c.points, (c, v) => { c.points = v; }],
  ...DRILLS.map((_, i): [number, (c: Cup) => number, (c: Cup, v: number) => void] => [3, (c) => c.lv[i]!, (c, v) => { c.lv[i] = Math.min(MAXLV, v); }]),
  [5, (c) => c.learned, (c, v) => { c.learned = v; }], [7, (c) => c.won, (c, v) => { c.won = v; }], [7, (c) => c.lost, (c, v) => { c.lost = v; }], [9, (c) => c.gf, (c, v) => { c.gf = v; }], [9, (c) => c.ga, (c, v) => { c.ga = v; }],
  [2, (c) => LEVELS.indexOf(c.level), (c, v) => { c.level = LEVELS[v] ?? 'easy'; }],
];
const VERSION = 1, sum = (b: number[]): number => { let h = 0x1d0f; for (let i = 0; i < b.length; i++) h = ((h * 31) ^ (b[i]! + i * 7)) & 0xffff; return h; };
/** Hai mươi ký tự, chia năm nhóm: gõ tay từ máy tính sang điện thoại cũng được. */
export function encode(c: Cup): string {
  const bits: number[] = [], put = (v: number, n: number): void => { const x = Math.max(0, Math.min(2 ** n - 1, Math.round(v))); for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); };
  put(VERSION, 4); for (const [n, get] of FIELDS) put(get(c), n); put(sum(bits), 16); while (bits.length % 5) bits.push(0);
  let s = ''; for (let i = 0; i < bits.length; i += 5) s += ABC[(bits[i]! << 4) | (bits[i + 1]! << 3) | (bits[i + 2]! << 2) | (bits[i + 3]! << 1) | bits[i + 4]!]; return s.replace(/(.{4})(?=.)/g, '$1-');
}
/** Đọc mã, chấp nhận chữ thường, khoảng trắng và vài ký tự hay gõ nhầm. Sai mã thì trả về null. */
export function decode(text: string): Cup | null {
  const s = text.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V').replace(/[^0-9A-Z]/g, ''), bits: number[] = []; for (const ch of s) { const v = ABC.indexOf(ch); if (v < 0) return null; for (let i = 4; i >= 0; i--) bits.push((v >> i) & 1); }
  const size = 4 + FIELDS.reduce((a, f) => a + f[0], 0); if (bits.length !== Math.ceil((size + 16) / 5) * 5) return null; let at = 0; const get = (n: number): number => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | bits[at++]!; return v; };
  if (get(4) !== VERSION) return null; const c = newCup(); for (const [n, , set] of FIELDS) set(c, get(n)); return get(16) === sum(bits.slice(0, size)) ? c : null;
}

/** Đọc bản lưu trên máy; thiếu ô hay hỏng thì coi như chưa có. */
export function revive(text: string | null): Cup | null {
  if (!text) return null; try { const o = JSON.parse(text) as Partial<Cup>, c = newCup(); if (typeof o.round !== 'number' || !Array.isArray(o.lv)) return null; Object.assign(c, o); c.lv = DRILLS.map((_, i) => Math.max(0, Math.min(MAXLV, Number(o.lv![i]) || 0))); c.log = Array.isArray(o.log) ? o.log : []; if (!LEVELS.includes(c.level)) c.level = 'easy'; return c; } catch { return null; }
}
