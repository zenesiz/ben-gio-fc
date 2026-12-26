import { makeBall } from '../sim/ball.ts';
import { DT } from '../sim/constants.ts';
import { startDuel } from '../sim/match/duel.ts';
import { drop, type GagId, type Man, type Match, type MatchEvent } from '../sim/match/state.ts';
import type { Input } from '../sim/types.ts';

/** Nút đang được chỉ tới: sáng lên và đập nhịp, các nút khác mờ đi. */
export type Cue = 'stick' | 'pass' | 'through' | 'lob' | 'shoot' | 'swipe' | 'card0' | 'card1';
/** Tên nút theo thiết bị đang cầm. */
export interface Names { touch: boolean; run: string; sprint: string; pass: string; through: string; press: string; slide: string; shoot: string; trick: string }
export interface LessonKit {
  names: () => Names; /** Đang chơi kiểu hai nút, không có nút chọc khe. */ two: () => boolean;
  coach: (text: string, mood: 'do' | 'good' | 'bad', at: number, of: number) => void; cue: (list: readonly Cue[]) => void;
  /** Vòng sáng trên cỏ, hoặc mũi tên trên đầu một người; null là cất. */ mark: (at: { x: number; z: number } | number | null) => void;
  say: (id: number, text: string, wait?: number) => void; wipe: () => void; /** Vừa dựng lại cảnh: ai đang diễn sẵn thì đừng kêu lên lần nữa. */ hush: () => void; ding: (good: boolean) => void; end: () => void;
}
type Key = keyof Input;
/** Mỗi nút trên màn hình, kèm việc nó làm khi mất bóng. */
const BUTTONS: readonly (readonly Key[])[] = [['shoot', 'swap'], ['pass'], ['through', 'call'], ['lob', 'slide']];
interface Step {
  text: (n: Names) => string; cue: readonly Cue[]; allow: readonly Key[]; /** Chỉ dạy ở bố cục đủ bốn nút, hoặc chỉ ở bố cục gọn hai nút. */ only?: 'four' | 'two'; /** Kéo màn trước khi dựng cảnh. */ cut?: boolean;
  set: () => void; each?: () => void; ok: (ev: readonly MatchEvent[]) => boolean; /** Hỏng thì nói vì sao rồi dựng lại cảnh. */ miss?: (ev: readonly MatchEvent[]) => string | null;
  /** Lời khen, và mấy câu bật ra từ người trong sân. */ yay: string; shout: readonly (readonly [number, string])[]; /** Đợi chữ to giữa màn hình tan bớt rồi mới lên tiếng. */ late?: number; rest: number;
}

const HAI = 0, TUNG = 2, NHAT = 8, VU = 9, CUONG = 11, TOAN = 14, RUN: readonly Key[] = ['mx', 'mz', 'sprint'];
/** Dáng của mấy đứa đứng ngoài coi. */
const IDLE: readonly GagId[] = ['clap', 'sip', 'count', 'clap', 'pose', 'sleep', 'clap', 'row'];
const far = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Bài nhập môn khoảng 90 giây. Chạy ngay trên lõi trận thật nên thao tác học được là thao tác trong trận;
 * chỉ khác là người ngoài cuộc ra đứng mép sân, đồng hồ đứng yên, và làm đúng động tác thì chắc chắn ăn.
 */
export class Lesson {
  private readonly m: Match; private readonly k: LessonKit; private readonly steps: Step[]; private i = -1; private t = 0; private at: 'wait' | 'cut' | 'do' | 'good' | 'bad' | 'over' = 'wait';
  private spot = { x: 0, z: 0 }; private top = 0; private lap = 0; private near = false; private won: 'a' | 'd' | 'loose' | null = null; private power = 0; private slid = -1; private tries = 0; private raw = 0; private fn = 0; private nagT = 0; private pushed = false; /** Lời dặn đang hiện. */ private order = ''; private said = '';
  constructor(m: Match, k: LessonKit) { this.m = m; this.k = k; m.tutor = true; m.dog.due = -1; m.prank = null; this.cast([]); this.steps = this.plan().filter((s) => !s.only || (s.only === 'two') === k.two()); k.hush(); }

  get done(): boolean { return this.at === 'over'; }
  get count(): number { return this.steps.length; }
  /** Đang học tới chiêu thứ mấy, tính từ 0. */ get step(): number { return this.i; }
  start(): void { this.next(); }
  private next(): void { this.i++; this.tries = 0; const s = this.steps[this.i]; if (!s) { this.at = 'over'; this.k.cue([]); this.k.mark(null); this.k.end(); return; } if (s.cut) { this.at = 'cut'; this.t = 0; this.k.cue([]); this.k.mark(null); this.k.wipe(); } else this.begin(); }
  private begin(): void { const s = this.steps[this.i]!; this.near = false; this.nagT = 0; this.won = null; this.slid = -1; this.power = 0; this.at = 'do'; this.t = 0; s.set(); this.k.hush(); this.k.cue(s.cue); this.tell(s.text(this.k.names())); }
  /** Đổi lời hướng dẫn giữa chừng; nói trùng câu cũ thì thôi. */
  private tell(text: string, mood: 'do' | 'good' | 'bad' = 'do'): void { const key = `${this.i}${mood}${text}`; if (key === this.said) return; this.said = key; this.order = text; this.nagT = 0; this.k.coach(text, mood, this.i, this.steps.length); }

  /** Gọi trước mỗi bước mô phỏng: giữ đồng hồ đứng yên, dắt người phụ diễn, và chỉ cho qua những nút của chiêu đang học. */
  before(i: Input): Input {
    const m = this.m, s = this.steps[this.i]; m.clock = 0; m.cool = 9; m.stops = 0; m.spirit[0] = m.spirit[1] = 0; for (const id of [HAI, NHAT, VU]) m.men[id]!.stam = 1; this.t += DT; if (this.at === 'over' || m.phase === 'goal') m.phaseT = Math.min(m.phaseT, 2.7);
    if (this.at === 'cut' && this.t >= 0.46) this.begin(); else if (this.at === 'bad' && this.t >= 1.7) { this.at = 'cut'; this.t = 0; this.k.wipe(); } else if (this.at === 'good' && this.t >= s!.rest) this.next(); else if (this.at === 'do') s!.each?.();
    const open: readonly Key[] = this.at === 'do' ? this.steps[this.i]!.allow : this.at === 'good' ? RUN : [], has = (k: Key): boolean => open.includes(k); if (i.fn !== undefined && i.fn !== this.raw) { this.raw = i.fn; if (has('fn')) this.fn++; } this.nag(i, has);
    return { mx: has('mx') ? i.mx : 0, mz: has('mz') ? i.mz : 0, sprint: has('sprint') && i.sprint, shoot: has('shoot') && i.shoot, pass: has('pass') && i.pass, through: has('through') && !!i.through, lob: false, mod: false, curl: false, slide: has('slide') && !!i.slide, swap: false, call: false, keeper: false, fx: i.fx ?? 0, fz: i.fz ?? 0, fn: this.fn, two: i.two ?? false };
  }
  /** Bấm trúng nút chưa học tới thì phải nói một câu, im re là người ta tưởng máy hỏng. */
  private nag(i: Input, has: (k: Key) => boolean): void {
    const wrong = this.at === 'do' && BUTTONS.some(([k, ...also]) => !!i[k] && !has(k) && !also.some(has)); if (this.nagT > 0 && (this.nagT -= DT) <= 0 && this.at === 'do') this.k.coach(this.order, 'do', this.i, this.steps.length);
    if (wrong && !this.pushed) { this.nagT = 2.2; this.k.coach(`Nút đó học sau. ${this.order}`, 'bad', this.i, this.steps.length); } this.pushed = wrong;
  }
  /** Gọi sau mỗi bước, kèm những gì vừa xảy ra. */
  after(ev: readonly MatchEvent[]): void {
    if (this.at !== 'do') return; const s = this.steps[this.i]!;
    if (s.ok(ev)) { this.at = 'good'; this.t = 0; this.k.ding(true); this.k.cue([]); this.k.mark(null); this.tell(s.yay, 'good'); s.shout.forEach(([id, text], n) => this.k.say(id, text, (s.late ?? 0.25) + n * 1.1)); return; }
    const why = s.miss?.(ev) ?? null; if (why) { this.at = 'bad'; this.t = 0; this.tries++; this.k.ding(false); this.k.cue([]); this.tell(why, 'bad'); }
  }

  // ---------- dựng cảnh ----------
  private man(id: number): Man { return this.m.men[id]!; }
  /** Ai có tên thì vào sân, ai không có thì ra đứng mép sân coi. */
  private cast(ids: readonly number[]): void { for (const p of this.m.men) { if (ids.includes(p.id)) continue; const n = p.id, x = 1 + n * 2.35; if (p.gag && p.gag.dur > 1e8 && Math.abs(p.x - x) < 0.1) continue; this.put(n, x, -20 - (n % 2) * 1.2, 0, IDLE[(n * 5) % IDLE.length]!); } }
  private put(id: number, x: number, z: number, heading = Math.PI / 2, gag: GagId | null = null): Man { return Object.assign(this.man(id), { x, z, heading, speed: 0, turn: 0, accel: 0, act: 'move', kick: null, trick: null, trickWait: 0, tackle: null, wind: 0, lockout: 0, immune: 0, runT: 0, held: 0, stam: 1, aiX: x, aiZ: z, aiIdle: true, aiFast: false, gag: gag ? { id: gag, t: 0, dur: 1e9, vx: 0, vz: 0, side: 1 } : null }); }
  private give(id: number, active = HAI): void {
    const m = this.m, p = this.man(id); Object.assign(m.ball, makeBall(p.x + Math.sin(p.heading) * 0.5, p.z + Math.cos(p.heading) * 0.5)); m.ball.owner = id; m.ball.live = true; m.ballDir = p.heading; m.lastSide = m.ownSide = p.side; m.lastBy = id; m.passTo = -1; m.freeT = 0; m.since = 9; m.phase = 'play'; m.phaseT = 0; m.duel = m.shot = m.restart = null; m.wantShot = 0; m.plan.t = 0; drop(m); m.pads[0]!.active = active;
  }
  /** Bóng đi lạc: ra ngoài, hoặc lăn mãi không ai đón. */
  private lost(): boolean { const m = this.m; return m.phase === 'dead' || (m.ball.owner < 0 && m.freeT > 2.8) || (m.ball.owner >= 0 && Math.abs(this.man(m.ball.owner).x - 26) > 24); }
  /** Màn chạm trán dựng sẵn: Toàn thật thà, nói sao làm vậy. */
  private face(dc: 'stand' | 'clamp'): void { this.cast([HAI, TOAN]); this.put(HAI, 24, 0); this.put(TOAN, 25.9, 0, -Math.PI / 2); this.give(HAI); startDuel(this.m, this.man(HAI), this.man(TOAN), 0); Object.assign(this.m.duel!, { dc, dm: null, tell: dc, honest: true }); }
  private readonly hold = (): void => { const D = this.m.duel; if (D?.stage === 'choose') D.t = Math.min(D.t, 0.4); };
  private readonly judge = (ev: readonly MatchEvent[], want: boolean): boolean => { if (ev.some((e) => e.type === 'clash')) this.won = this.m.duel!.win; return this.won !== null && this.m.phase === 'play' && (this.won === 'a') === want; };

  private plan(): Step[] {
    const A = this.man(HAI), T = this.man(TOAN), W = [[24, -7], [17, 1], [26, 8], [35, 1]] as const;
    return [
      { text: (n) => `${n.run} để dẫn bóng tới vòng sáng`, cue: ['stick'], allow: RUN, rest: 0.9, yay: 'Biết chạy rồi đó!', shout: [[TUNG, 'Kỷ lục trường là lúc chạy trốn thầy Nghiêm!']], cut: true,
        set: () => { this.cast([HAI, TUNG]); this.put(HAI, 6, 5, 2); this.put(TUNG, 9, -6, 0.2, 'clap'); this.give(HAI); this.k.mark((this.spot = { x: 15, z: -1 })); }, ok: () => far(A, this.spot) < 1.7 },
      { text: (n) => `${n.sprint} để bứt tốc tới vòng kế`, cue: ['stick'], allow: RUN, rest: 1, yay: 'Nhanh dữ! Nhớ là chạy hoài cũng mệt.', shout: [[4, 'Chạy chi dữ vậy, căn tin chưa mở mà!']],
        set: () => { this.top = 0; this.k.mark((this.spot = { x: 33, z: 5 })); },
        each: () => { this.top = Math.max(this.top, A.speed); if (far(A, this.spot) < 1.8 && this.top < 6.4) { this.top = 0; this.k.mark((this.spot = A.x > 22 ? { x: 12, z: -3 } : { x: 33, z: 5 })); this.tell(`Đi dạo hả? ${this.k.names().sprint}, chạy thiệt nhanh vô!`); } }, ok: () => far(A, this.spot) < 1.8 && this.top >= 6.4 },
      { text: (n) => `Hướng về phía Nhật rồi ${n.pass}`, cue: ['pass', 'stick'], allow: [...RUN, 'pass'], rest: 1.3, yay: 'Ngọt! Chuyền xong là bạn cầm luôn người nhận.', shout: [[NHAT, 'Bóng tới! Mà tao chưa té luôn nè!']], cut: true,
        set: () => { this.cast([HAI, NHAT]); this.put(HAI, 20, 5, 1.9); this.put(NHAT, 32, -2, -1); this.give(HAI); this.k.mark(NHAT); }, ok: () => this.m.ball.owner === NHAT, miss: () => (this.lost() ? 'Bóng đi lạc rồi. Hướng về phía mũi tên rồi hẵng chuyền.' : null) },
      { text: (n) => `${n.through}: bóng vào chỗ trống trước mặt Vũ`, cue: ['through', 'stick'], allow: [...RUN, 'through'], only: 'four', rest: 1.3, yay: 'Chọc khe đẹp! Đồng đội tự băng lên đón.', shout: [[VU, '…Nhanh.'], [TUNG, 'Vũ nói một chữ kìa! Ghi lại mau!']], cut: true,
        set: () => { this.cast([NHAT, VU]); this.put(NHAT, 20, 4, 1.8); this.put(VU, 31, -3); this.give(NHAT, NHAT); this.k.mark(VU); }, ok: () => this.m.ball.owner === VU, miss: () => (this.lost() ? 'Lệch rồi. Hướng về phía Vũ rồi hẵng chọc.' : null) },
      { text: () => 'Dẫn bóng tới sát Toàn', cue: ['stick'], allow: [...RUN, 'fn'], rest: 2.1, late: 0.8, yay: 'Qua đẹp! Canh lúc nó áp sát mới ăn.', shout: [[TOAN, 'Ơ… bạn đi đâu rồi?']], cut: true,
        set: () => { this.cast([HAI, TOAN]); this.put(HAI, 17, 0); this.put(TOAN, 28, 0, -Math.PI / 2); this.give(HAI); this.k.mark(TOAN); },
        each: () => { const d = far(A, T); T.aiX = T.x; T.aiZ = d < 3 ? T.z : Math.max(-9, Math.min(9, A.z)); const near = d < 3.4; if (near !== this.near) { this.near = near; this.k.cue(near ? ['swipe'] : ['stick']); this.tell(near ? `Ngay bây giờ! ${this.k.names().trick}!` : 'Dẫn bóng tới sát Toàn'); } },
        ok: (ev) => ev.some((e) => e.type === 'trick' && e.foe === TOAN && e.win), miss: (ev) => (ev.some((e) => e.type === 'trick' && e.foe < 0) ? 'Sớm quá! Chờ tới sát Toàn rồi hẵng làm.' : A.x > T.x + 1.4 || this.lost() ? 'Lỡ mất rồi. Làm lúc Toàn đứng ngay trước mặt nha.' : null) },
      { text: (n) => `Toàn đang giữ bóng. ${n.press} để đuổi theo`, cue: ['pass'], allow: [...RUN, 'pass', 'slide'], only: 'four', rest: 2.1, late: 0.8, yay: 'Cướp gọn! Xoạc hụt là nằm sân, nên nhớ tới gần.', shout: [[TOAN, 'Bạn ơi, bóng mình mới mượn mà!']], cut: true,
        set: () => { this.cast([HAI, TOAN]); this.put(TOAN, 34, -4, -Math.PI / 2); this.put(HAI, 23, 4, 1.8); this.give(TOAN); this.lap = 0; this.k.mark(TOAN); },
        each: () => {
          const w = W[this.lap]!; T.aiX = w[0]; T.aiZ = w[1]; if (far(T, { x: w[0], z: w[1] }) < 1.6) this.lap = (this.lap + 1) % W.length; const near = far(A, T) < 2.9; if (this.slid >= 0 && (this.slid += DT) > 1.1) { this.slid = -1; this.tell('Hụt! Đuổi sát hơn rồi hẵng xoạc.'); }
          if (near !== this.near && this.slid < 0) { this.near = near; this.k.cue(near ? ['lob'] : ['pass']); this.tell(near ? `Tới gần rồi: ${this.k.names().slide}!` : this.steps[this.i]!.text(this.k.names())); }
        },
        ok: (ev) => { if (ev.some((e) => e.type === 'slide' && e.id === HAI)) this.slid = 0; return ev.some((e) => e.type === 'tackle' && e.id === HAI && e.win); }, miss: () => (this.m.phase === 'dead' ? 'Bóng ra ngoài mất rồi, làm lại nha.' : null) },
      { text: (n) => `Toàn đang giữ bóng. ${n.press} để đuổi theo`, cue: ['pass'], allow: [...RUN, 'pass'], only: 'two', rest: 1.6, yay: 'Bám dính luôn! Tới sát là chạm trán.', shout: [[TOAN, 'Bạn đứng gần quá, mình ngại!']], cut: true,
        set: () => { this.cast([HAI, TOAN]); this.put(TOAN, 34, -4, -Math.PI / 2); this.put(HAI, 23, 4, 1.8); this.give(TOAN); this.lap = 0; this.k.mark(TOAN); },
        each: () => { const w = W[this.lap]!; T.aiX = w[0]; T.aiZ = w[1]; if (far(T, { x: w[0], z: w[1] }) < 1.6) this.lap = (this.lap + 1) % W.length; }, ok: () => far(A, T) < 1.35 },
      { text: () => 'Chạm trán là chọn thẻ. Nó DẠNG CHÂN: xỏ háng!', cue: ['card1'], allow: [], rest: 0.9, yay: 'Đúng thẻ là ăn đứt!', shout: [[TOAN, 'Mình có thấy gì đâu ta…']], cut: true,
        set: () => { this.face('stand'); }, each: this.hold, ok: (ev) => this.judge(ev, true), miss: (ev) => (this.judge(ev, false) ? 'Chưa đúng thẻ. Nó dạng chân thì cho bóng chui qua giữa.' : null) },
      { text: () => (this.tries ? 'Khép chân thì hết chui, vậy RÊ QUA!' : 'Giờ nó KHÉP CHÂN. Thẻ nào ăn Kẹp chân?'), cue: [], allow: [], rest: 0.9, yay: 'Chuẩn! Mỗi thẻ ăn một thẻ, nhìn chữ nhỏ là biết.', shout: [[TOAN, 'Khép cũng dính, dạng cũng dính!']], cut: true,
        set: () => { this.face('clamp'); if (this.tries) this.k.cue(['card0']); }, each: this.hold, ok: (ev) => this.judge(ev, true), miss: (ev) => (this.judge(ev, false) ? 'Chưa đúng. Tìm thẻ có ghi: Ăn Kẹp chân.' : null) },
      { text: (n) => `Cường ngủ gật kìa! ${n.shoot}`, cue: ['shoot'], allow: [...RUN, 'shoot'], rest: 3.2, late: 1.4, yay: 'VÀO! Xong hết bài rồi đó!', shout: [[CUONG, 'Ủa… trận đấu bắt đầu chưa?']], cut: true,
        set: () => { this.cast([HAI, CUONG]); this.put(HAI, 33, 1.5); this.put(CUONG, 51.5, 0.5, -Math.PI / 2, 'sleep'); this.give(HAI); this.m.stopMode = 'off'; this.k.mark(null); },
        ok: (ev) => { if (this.m.shot) this.power = this.m.shot.pw; return ev.some((e) => e.type === 'score'); }, miss: (ev) => (ev.some((e) => e.type === 'end' && e.end !== 'goal') ? (this.power < 0.45 ? 'Nhẹ quá. Giữ lâu hơn, tới vùng xanh mới thả.' : 'Giữ lố rồi! Thả ngay khi vòng sáng xanh.') : this.lost() ? 'Bóng ra ngoài mất rồi, làm lại nha.' : null) },
    ];
  }
}
