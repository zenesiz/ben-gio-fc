import { hypot } from '../math.ts';
import type { Cap, Cmd, MoveId, Squad, TeamId } from '../../data/squads.ts';
import { FORMS, SQUAD_BENGIO, SQUAD_GAXEP } from '../../data/squads.ts';
import { PITCH } from '../constants.ts';
import { makeBall } from '../ball.ts';
import { makePlayer } from '../player.ts';
import type { Input, Player, TrickId } from '../types.ts';
import { makePrank, type Prank, type PrankId } from './prank.ts';
import { makeWorld, type World } from '../world.ts';

export type Side = 0 | 1;
export type Level = 'easy' | 'mid' | 'hard';
/** Chạm trán có dừng hình chọn thẻ hay không: đủ như thường, chỉ pha gần khung thành, hoặc đá liền mạch. */
export type StopMode = 'full' | 'few' | 'off';
/** Hướng tấn công: Bến Gió luôn đá về +X để người chơi khỏi rối. */
export const dirOf = (s: Side): 1 | -1 => (s === 0 ? 1 : -1);
export const foe = (s: Side): Side => (s === 0 ? 1 : 0);
/** Ai được cầm máy hoặc chọn thẻ: một bên, cả hai bên (2), hoặc không ai (-1). */
export type Seat = Side | 2 | -1;
export const sits = (u: Seat, s: Side): boolean => u === 2 || u === s;

/** Trạng thái "tấu hài": trong lúc này cầu thủ không nghe lệnh ai. */
export type GagId =
  | 'bum' | 'face' | 'spin' | 'split' | 'flip' | 'bonk' | 'dream' | 'bounce' | 'slip'
  | 'read' | 'sleep' | 'tiptoe' | 'ticket' | 'shiver' | 'row' | 'bow' | 'pack' | 'palm'
  | 'sip' | 'cough' | 'pose' | 'count' | 'blind' | 'grope' | 'sign' | 'clap'
  | 'slide' | 'clamp' | 'stand' | 'dive' | 'early' | 'smother' | 'joy' | 'nod' | 'punish' | 'wall';
export interface Gag { id: GagId; t: number; dur: number; vx: number; vz: number; /** Bên đổ người hoặc chiều xoay. */ side: 1 | -1 }

export interface Man extends Player {
  cap: Cap; side: Side; gag: Gag | null;
  /** Thể lực 0..1. */
  stam: number;
  /** Giây được miễn đối đầu sau khi vừa thắng. */
  immune: number;
  /** Giây đã cầm bóng, để AI không chuyền ngay tức khắc. */
  held: number;
  aiFast: boolean;
  /** Giây còn lại của pha băng lên xin bóng sau khi chuyền. */
  runT: number;
  /** Cú xoạc đang trượt: hướng và đã chạm ai chưa. */
  tackle: { ux: number; uz: number; hit: boolean } | null;
  /** Máy lấy đà trước khi xoạc, đủ lâu để người chơi kịp né. */
  wind: number;
  /** Bao nhiêu lần có tên trong sổ của thầy giám thị. */
  book: number;
}

export type Phase = 'intro' | 'kickoff' | 'play' | 'duel' | 'shot' | 'goal' | 'dead' | 'half' | 'full' | 'pens';

export interface Duel {
  a: number; d: number;
  /** Bên nào có người thật chọn thẻ; đá hai người thì cả hai cùng chọn kín. */
  user: Seat;
  stage: 'meet' | 'choose' | 'act';
  t: number; wait: number;
  ac: Cmd | null; dc: Cmd | null; am: MoveId | null; dm: MoveId | null;
  /** Lệnh mà đối thủ "khịa" ra miệng, có thể là nói dối. */
  tell: Cmd; honest: boolean;
  p: number; win: 'a' | 'd' | 'loose';
  ux: number; uz: number; ax: number; az: number; dx: number; dz: number; side: 1 | -1; mate: number; fired: boolean;
}

export type Mark = 'perfect' | 'good' | 'miss' | 'none';
export type ShotEnd = 'goal' | 'save' | 'parry' | 'block' | 'post' | 'wide';
export interface ShotPlay {
  by: number; gk: number; user: Seat;
  stage: 'choose' | 'wind' | 'fly' | 'walk';
  t: number; wait: number;
  sc: Cmd | null; kc: Cmd | null; sm: MoveId | null; km: MoveId | null;
  tell: Cmd; honest: boolean;
  dist: number; blockers: number[];
  /** Nhịp canh giờ của người sút [0] và thủ môn [1]: chạm lúc nào trong 0..1, -1 là chưa chạm. */
  tap: [number, number]; mark: [Mark, Mark];
  p: number; end: ShotEnd; blocker: number;
  aimY: number; aimZ: number; eta: number; flyT: number; done: boolean; side: 1 | -1; keepZ: number;
  /** Cú sút liền mạch: không dừng hình, không đổi góc máy. */
  live: LiveKind | null; open: boolean; /** Lực đã canh, 0..1, quá 1 là giữ lố. */ pw: number;
  /** Quả sút từ chấm phạt đền, và phía bóng đi, phía thủ môn bay theo trục ngang của sân (-1, 0, 1). */ pen: boolean; bz: number; gz: number; /** Góc bị hàng rào che khi sút phạt; 0 là không có hàng rào. */ wz: number;
}
type Tally = [number, number, number];
/** Loạt luân lưu: mỗi bên năm lượt, hết năm lượt còn ngang thì đá từng cặp tới khi lệch. */
export interface Pens {
  stage: 'walk' | 'kick' | 'after'; t: number; side: Side; by: number; order: [number[], number[]]; marks: [boolean[], boolean[]]; score: [number, number];
  /** Cú vừa rồi kết thúc ra sao. */ last: ShotEnd | null;
  /** Mỗi bên đã sút góc nào, đã bay góc nào bao nhiêu lần; góc tính theo mắt người sút. Hiện lên thẻ để hai bên đoán ý nhau. */ kicks: [Tally, Tally]; dives: [Tally, Tally]; /** Thủ môn mỗi bên đã đoán đúng hướng mấy lần. */ reads: [number, number];
}
export type LiveKind = 'drive' | 'curl' | 'chip' | 'head' | 'volley';
/** Bốn nút đá bóng; giữ lâu hay chóng thì ra lực. */
export type KickKey = 'pass' | 'through' | 'lob' | 'shoot';
export interface Want { key: KickKey; power: number; tap: boolean; mod: boolean; curl: boolean; t: number }

/** Bàn điều khiển của một người thật. Đá với máy thì chỉ một bên có; đá hai người thì bên nào cũng có một bàn. */
export interface Pad {
  side: Side;
  /** Cầu thủ đang cầm. */ active: number;
  /** Nút đá đang giữ, cú đá bấm sẵn chờ bóng tới, và đích đang nhắm để vẽ dấu trên cỏ. */
  hold: { key: KickKey | null; t: number; mod: boolean; curl: boolean }; want: Want | null; aim: { id: number; x: number; z: number } | null;
  /** Đang gọi đồng đội áp sát, đang gọi thủ môn lao ra. */
  call: boolean; rush: boolean;
  /** Đối thủ "nhờn" tới đâu với động tác qua người của mình. */
  heat: number;
  /** Lệnh vừa bấm: 0..2 là ba thẻ, 3 là tuyệt chiêu, -1 là chưa bấm. */
  pick: number;
  /** Nhịp vừa chạm khi canh sút hoặc bắt bóng, 0..1; -1 là chưa chạm. */
  tap: number;
  /** Đã xin bỏ qua màn ăn mừng. */
  skip: boolean;
  /** Thói quen chọn lệnh, để "mọt sách" bên kia ghi chép. */
  habit: Partial<Record<Cmd, number>>;
  prev: Input;
}

/** Sau bàn thắng: ăn mừng tới `joy`, chiếu chậm lại tới `end` rồi giao bóng. Từ `skip` trở đi được xin bỏ qua. */
export const CHEER = { skip: 1.4, joy: 3.6, end: 9 };
/** `free` là phạt gián tiếp, `direct` là sút phạt có hàng rào, `pen` là phạt đền. */
export interface Restart { kind: 'throw' | 'corner' | 'goalkick' | 'kickoff' | 'free' | 'direct' | 'pen'; side: Side; x: number; z: number; taker: number; t: number; /** Lỗi vừa bị thổi: ai phạm với ai; 1 là ghi sổ, 2 là phạt đứng góc sân. */ foul?: { by: number; on: number; card: 0 | 1 | 2; /** Có màn hỏi tội hay chỉ thổi rồi đá tiếp. */ long: boolean } | null }

export type MatchEvent =
  | { type: 'whistle'; why: 'start' | 'half' | 'full' | 'out' | 'extra' | 'pens' }
  | { type: 'foul'; by: number; on: number; kind: Restart['kind']; card: 0 | 1 | 2; behind: boolean }
  | { type: 'pens'; what: 'walk' | 'sudden'; side: Side; by: number }
  | { type: 'pen'; side: Side; by: number; goal: boolean; done: boolean }
  | { type: 'kickoff'; side: Side }
  | { type: 'pass'; from: number; to: number; lob: boolean; move: MoveId | null }
  | { type: 'gain'; id: number; from: 'free' | 'steal' }
  | { type: 'duel'; user: boolean }
  | { type: 'clash'; user: boolean }
  | { type: 'quick'; a: number; d: number; win: 'a' | 'd' | 'loose' }
  | { type: 'shot' }
  | { type: 'wind' } | { type: 'fire' }
  | { type: 'end'; end: ShotEnd }
  | { type: 'score'; side: Side; by: number }
  | { type: 'out'; kind: Restart['kind']; side: Side; sea: boolean }
  | { type: 'switch'; id: number }
  | { type: 'tired'; id: number }
  | { type: 'trick'; id: number; trick: TrickId; foe: number; win: boolean }
  | { type: 'windup'; id: number } | { type: 'slide'; id: number }
  | { type: 'tackle'; id: number; on: number; win: boolean; behind: boolean }
  | { type: 'live'; id: number; kind: LiveKind }
  | { type: 'cry'; what: 'press' | 'keeper' | 'onetwo'; id: number }
  | { type: 'push'; side: Side; v: number }
  | { type: 'form'; side: Side; form: FormId }
  | { type: 'prank'; id: PrankId; what: 'start' | 'end' | 'hit' | 'bump' | 'slip'; who?: number }
  | { type: 'dog'; what: 'enter' | 'grab' | 'lost' | 'leave' };

export interface Stats { shots: number; duels: number; won: number; pass: number; good: number; saves: number; poss: number }

/** Sơ đồ đang đá: 433 là chỗ đứng gốc trong đội hình, hai sơ đồ kia chỉ Đỉnh Tháp dùng. */
export type FormId = '433' | '343' | '541';

/** Con Vện: chú chó của chú Tư bánh mì, lâu lâu lẻn vào sân tha bóng. */
export interface Dog { on: boolean; x: number; z: number; heading: number; speed: number; phase: number; has: boolean; t: number; due: number; gone: boolean }

export interface Match extends World {
  men: Man[]; squads: [Squad, Squad]; level: Level;
  /** Bên nào do người thật điều khiển: một bên, cả hai (2), hoặc -1 là máy đá với máy. Bàn điều khiển của bên đó nằm trong `pads`. */
  human: Seat; pads: [Pad | null, Pad | null];
  phase: Phase; phaseT: number;
  /** Hiệp 3 là hiệp phụ bàn thắng vàng, chỉ có ở trận bắt buộc phân thắng bại. */
  half: 1 | 2 | 3; golden: boolean; /** Loạt luân lưu đang đá hoặc đã đá xong. */ pens: Pens | null; clock: number; halfLen: number;
  tally: [number, number]; stats: [Stats, Stats]; scorers: { name: string; side: Side; min: number }[];
  spirit: [number, number];
  duel: Duel | null; shot: ShotPlay | null; restart: Restart | null; dog: Dog; /** Trò quậy của sân đang đá; sân nhà Bến Gió không có trò nào ngoài con Vện. */ prank: Prank | null; /** Lần gần nhất thầy giám thị dừng trận để hỏi tội, tính theo giờ của trận. */ scoldAt: number;
  lastSide: Side; lastBy: number; passTo: number; freeT: number;
  /** Giây còn lại trước khi được phép có pha đối đầu dừng hình kế tiếp. */
  cool: number; stops: number; stopAt: number;
  wantShot: number; gkHold: number;
  plan: { t: number; path: { x: number; y: number; z: number }[]; chase: [number, number]; press: [number, number]; cover: [number, number]; line: [number, number] };
  ev: MatchEvent[];
  kickSide: Side; restT: number;
  stopMode: StopMode;
  /** Đang ở bài nhập môn: ai không cầm máy thì chỉ đứng hoặc chạy tới chỗ được chỉ, và làm đúng động tác là chắc chắn ăn. */ tutor: boolean;
  /** Thế trận từng bên: -1 lùi sâu, 0 cân bằng, 1 dâng cao. */
  push: [number, number];
  /** Giây kể từ khi bóng đổi bên, để không tính nhầm cú bấm còn dở của nút cũ. */
  since: number; ownSide: Side;
  /** Thời gian nghỉ giữa hai cú xoạc của máy. */
  slideCool: number; noAir: boolean;
  /** Sơ đồ từng bên, lần đổi gần nhất, và thời gian nghỉ giữa hai lần máy tự biểu diễn động tác qua người. */
  form: [FormId, FormId]; formAt: number; flair: number;
}

const stats = (): Stats => ({ shots: 0, duels: 0, won: 0, pass: 0, good: 0, saves: 0, poss: 0 });

const pad = (side: Side): Pad => ({ side, active: side * 11 + (side === 0 ? 0 : 8), hold: { key: null, t: 0, mod: false, curl: false }, want: null, aim: null, call: false, rush: false, heat: 0, pick: -1, tap: -1, skip: false, habit: {}, prev: { mx: 0, mz: 0, sprint: false, shoot: false, pass: false } });
/** Người thật duy nhất đang chơi; đá hai người hoặc máy đá với máy thì không có. */
export const solo = (m: Match): Pad | null => (m.pads[0] && !m.pads[1] ? m.pads[0] : m.pads[1] && !m.pads[0] ? m.pads[1] : null);
/** Bỏ hết cú đá còn canh dở của mọi người chơi. */
export const drop = (m: Match): void => { for (const P of m.pads) if (P) { P.want = null; P.hold.key = null; P.aim = null; } };

export interface MatchOpt { /** Đá ở sân trường nào. */ venue?: TeamId; level?: Level; halfLen?: number; human?: Seat; stops?: StopMode; home?: Squad; away?: Squad; golden?: boolean }
export function makeMatch(seed: number, opt: MatchOpt = {}): Match {
  const w = makeWorld(seed), squads: [Squad, Squad] = [opt.home ?? SQUAD_BENGIO, opt.away ?? SQUAD_GAXEP], men: Man[] = [];
  for (const side of [0, 1] as const) squads[side].men.forEach((cap, i) => {
    const s = dirOf(side), id = side * 11 + i;
    men.push({ ...makePlayer(id, side, s * Math.min(cap.u, -2), s * cap.w, side === 0 ? Math.PI / 2 : -Math.PI / 2, cap.id === 'hai' || w.rng() < 0.2 ? 'L' : 'R'), cap, side, gag: null, stam: 1, immune: 0, held: 0, aiFast: false, runT: 0, tackle: null, wind: 0, book: 0, aiLag: w.rng() * 0.2, phase: w.rng() });
  });
  const human = opt.human ?? 0, m: Match = Object.assign(w, {
    men, squads, level: opt.level ?? 'mid', human, pads: [sits(human, 0) ? pad(0) : null, sits(human, 1) ? pad(1) : null] as [Pad | null, Pad | null],
    phase: 'intro' as Phase, phaseT: 0, half: 1 as 1 | 2 | 3, pens: null, golden: opt.golden ?? false, clock: 0, halfLen: opt.halfLen ?? 180,
    tally: [0, 0] as [number, number], stats: [stats(), stats()] as [Stats, Stats], scorers: [],
    spirit: [30, 30] as [number, number], duel: null, shot: null, restart: null,
    prank: null as Prank | null, scoldAt: -99, dog: { on: false, x: 0, z: 0, heading: 0, speed: 0, phase: 0, has: false, t: 0, due: -1, gone: false },
    lastSide: 0 as Side, lastBy: 0, passTo: -1, freeT: 0, cool: 3, stops: 0, stopAt: -9, wantShot: 0, gkHold: 0,
    plan: { t: 0, path: [], chase: [-1, -1] as [number, number], press: [-1, -1] as [number, number], cover: [-1, -1] as [number, number], line: [-20, -20] as [number, number] },
    ev: [], kickSide: 0 as Side, restT: 0,
    stopMode: opt.stops ?? ('full' as StopMode), tutor: false, push: [0, 0] as [number, number], since: 9, ownSide: 0 as Side, slideCool: 4, noAir: false,
    form: ['433', '433'] as [FormId, FormId], formAt: 0, flair: 5,
  });
  m.players = men; m.keeper.on = false; m.targets = []; Object.assign(m.ball, makeBall(0, 0)); m.ball.owner = -1;
  // Con Vện chỉ ra sân khoảng một phần ba số trận, vào lúc bất kỳ
  if (m.rng() < (opt.venue && opt.venue !== 'bengio' ? 0.22 : 0.4)) m.dog.due = (0.25 + m.rng() * 1.5) * m.halfLen;
  m.prank = makePrank(opt.venue ?? 'bengio', m.rng, m.halfLen); return m;
}

export const rate = (p: Man, k: 'dri' | 'pas' | 'sht' | 'def' | 'gk'): number => p.cap[k] * (0.7 + 0.3 * p.stam);
export const pace = (p: Man): number => (0.86 + p.cap.spd * 0.0021) * (0.84 + 0.16 * p.stam);
export const isGk = (p: Man): boolean => p.cap.duty === 'GK';
/** Bên nào thắng trận: có luân lưu thì tính theo luân lưu; -1 là hòa. */
export const winner = (m: Match): Side | -1 => { const [a, b] = m.pens ? m.pens.score : m.tally; return a > b ? 0 : a < b ? 1 : -1; };
/** Khoảng cách tới tâm khung thành mà cầu thủ đang tấn công. */
export const goalDist = (p: { x: number; z: number; side: Side }): number => hypot(PITCH.hl * dirOf(p.side) - p.x, p.z);
export const startGag = (p: Man, id: GagId, dur: number, vx = 0, vz = 0, side: 1 | -1 = 1): void => { p.gag = { id, t: 0, dur, vx, vz, side }; p.act = 'move'; p.kick = null; p.trick = null; p.tackle = null; p.wind = 0; };
export const cheer = (m: Match, side: Side, n: number): void => { m.spirit[side] = Math.max(0, Math.min(100, m.spirit[side] + (n > 0 ? n * m.squads[side].style.spirit : n))); };
/** Chỗ đứng gốc và vai trò của một cầu thủ theo sơ đồ đang đá. */
export function post(m: Match, p: Man): { u: number; w: number; duty: Cap['duty'] } {
  const f = m.form[p.side], c = p.cap, i = p.id % 11; if (f === '433' || c.duty === 'GK') return c;
  const [u, w] = FORMS[f][i - 1]!; return { u, w, duty: u <= -28 ? 'DF' : c.duty === 'DF' && u > -15 ? 'MF' : c.duty };
}
