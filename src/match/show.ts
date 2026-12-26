import type * as THREE from 'three';
import type { Sound } from '../audio/audio.ts';
import type { GagView, PoseId } from '../character/gags.ts';
import type { Expr } from '../character/face.ts';
import { ATK, CATCH, CMD_NAME, DEF, GUESS, KEEP, MIRROR, MOVES, PERSONA, RIVALS, SHOTS, SPOT, type Cmd, type GuessCmd, type MoveId, type RingCmd, type RivalId, type SpotCmd, type Squad } from '../data/squads.ts';
import type { PrankId } from '../sim/match/prank.ts';
import type { VenueId } from '../render/mood.ts';
import type { CameraRig, Shot } from '../render/cameraRig.ts';
import type { Emotes } from '../render/emotes.ts';
import type { Fx } from '../render/fx.ts';
import type { PropBox } from '../render/gagProps.ts';
import { PITCH } from '../sim/constants.ts';
import { clamp, clamp01, lerp, smooth } from '../sim/math.ts';
import { anyMove, DUEL } from '../sim/match/duel.ts';
import { kickoff, minuteOf, secondHalf, startPens } from '../sim/match/match.ts';
import { PENS, verge } from '../sim/match/pens.ts';
import { markOf, SHOT } from '../sim/match/shots.ts';
import { powerOf } from '../sim/match/human.ts';
import { none, obey, type Order } from '../net/frame.ts';
import { makeRng } from '../sim/math.ts';
import { CHEER, dirOf, foe, goalDist, isGk, makeMatch, winner, type Level, type Man, type Match, type MatchEvent, type Pad, type Seat, type ShotPlay, type Side, type StopMode } from '../sim/match/state.ts';
import type { SimEvent } from '../sim/types.ts';
import { dock, FOUL, sceneOf, tried } from '../sim/match/foul.ts';
import type { Hud } from '../ui/hud.ts';
import { REF_ID, type Referee } from './referee.ts';
import { Tape, type Reel } from './replay.ts';
import { GROUND, type Ground } from './grounds.ts';
import { BRAG, CHAT, CHAT_AWAY, LIVE_SAY, LOA, LOOSE, MOVE_SAY, OUCH, pick, REF_SAY, SHOT_SAY, TELL } from './lines.ts';
import { Lesson, type Names } from './lesson.ts';
import { playStunt, windupStunt, type StuntKit } from './stunts.ts';
import { FINALE, HALF_HOME, VOICE, type Voice } from './voices.ts';
import type { Device } from '../input/input.ts';
import type { Faces } from '../character/portrait.ts';
import { MatchUi, type CardSpec } from './ui.ts';

/** Những thứ của sân khấu mà đạo diễn trận đấu được phép chạm vào. */
export interface Stagehand {
  rig: CameraRig; sound: Sound; fx: Fx; emotes: Emotes; props: PropBox; hud: Hud; size: { w: number; h: number };
  ball: THREE.Vector3; cineOn: () => boolean; touch: () => boolean;
  body: (id: number) => { x: number; y: number; z: number }; project: (x: number, y: number, z: number) => { x: number; y: number; on: boolean };
  rumble: (k: number, ms: number) => void; device: () => Device; flash: (id: number, v: number) => void; /** Bôi muội than lên mặt một cầu thủ trong vài giây. */ soot: (id: number, s: number) => void; /** Chân dung một cầu thủ trên sân. */ face: (id: number) => Faces | null; freeze: (s: number) => void; streaks: (s: number) => void; heat: (v: number) => void;
  /** Thầy giám thị; null khi máy yếu chưa dựng được. */ ref: () => Referee | null;
  /** Vòng sáng hoặc mũi tên chỉ đường của bài nhập môn. */ mark: (at: { x: number; z: number } | number | null) => void; /** Kiểu nút đang dùng: sơ đồ phím và bố cục hai nút. */ layout: () => { arrows: boolean; two: boolean }; /** Học xong bài nhập môn. */ graduate: () => void;
  /** Trận vừa kết thúc: người gọi ghi sổ giải đấu (nếu có) và cho biết bảng kết quả cần nói gì. */ done: (m: Match) => Wrap | null;
}
/** Lời bình trên bảng kết quả. `champion` thì diễn thêm màn nâng cúp trước khi hiện bảng. */
export interface Wrap { title: string; go: string; back?: string; notes: [string, string][]; champion?: boolean }
export interface Bill { level: Level; half: number; seed: number; stops: StopMode; rival: RivalId; /** Đá ở sân nào; bỏ trống là sân nhà. */ venue?: VenueId; home?: Squad; away?: Squad; golden?: boolean; /** Vào luân lưu luôn, không đá trận. */ pens?: boolean; /** Bài nhập môn cho người mới, không phải trận đấu. */ lesson?: boolean; /** Đá hai người: máy này cầm đội nào, và nơi nhận lệnh để gửi sang máy kia. */ duo?: Duo }
/** Đầu dây sang máy kia, nhìn từ phía đạo diễn. */
export interface Duo { side: Side; give: (o: Partial<Order>) => void; /** Gửi câu khịa: lệnh nói tới và số thứ tự câu. */ tease: (cmd: Real, n: number) => void }
type Real = Exclude<Cmd, 'move'>;
/** Trò nào là của sân nào. */
const PRANK_AT: Record<PrankId, RivalId> = { train: 'gaxep', buffalo: 'doiche', blackout: 'mothan', spray: 'anhden', gust: 'dinhthap' };
interface Act { t: number; dur: number; run?: (t: number, k: number) => void; end?: () => void }
type Line = [number, number, string];

const FACE: Partial<Record<string, Expr>> = { bum: 'sad', bounce: 'sad', slip: 'shout', face: 'blink', flip: 'shout', spin: 'shout', split: 'shout', bonk: 'blink', dream: 'happy', read: 'happy', sleep: 'blink', tiptoe: 'sad', ticket: 'sad', shiver: 'shout', row: 'happy', bow: 'blink', pack: 'sad', palm: 'sad', slide: 'shout', clamp: 'focus', stand: 'happy', dive: 'shout', early: 'shout', smother: 'focus', joy: 'happy', nod: 'shout', sip: 'happy', cough: 'shout', pose: 'happy', count: 'focus', blind: 'blink', grope: 'sad', sign: 'happy', clap: 'happy', punish: 'sad', wall: 'blink' };

/** Đạo diễn trận đấu: nghe sự kiện của lõi rồi lo góc máy, thoại, đạo cụ, âm thanh, thẻ lệnh. */
export class MatchShow {
  m!: Match; readonly ui = new MatchUi(); private readonly st: Stagehand;
  /** Máy này cầm đội nào. Đá với máy thì luôn là Bến Gió. */ me: Side = 0; duo: Duo | null = null;
  /** Việc phải đợi cả hai máy cùng xong mới được làm, và việc hẹn sau bao nhiêu bước mô phỏng nữa. */ private hold2: (() => void) | null = null; private due: { n: number; f: () => void } | null = null; private dice: () => number = Math.random;
  /** Phản hồi tức thì trên máy này, trong lúc lệnh còn đang bay sang máy kia. */ private echo = { pick: -1, tap: -1 }; private bluff: Real | null = null; private locked = '';
  private acts: Act[] = []; private talk: { list: Line[]; i: number; t: number; then: () => void; alone: boolean } | null = null; private gagOf: (object | null)[] = []; private stage = ''; private tips = 0; private tipT = 0;
  private cried = 0; private chatT = 6; private loaIn = 14; private wiped = false; private ended = false; private label = ''; private voice: Voice = VOICE.gaxep; private rival: RivalId = 'gaxep'; /** Chuyện trò của sân khách; null là đang đá ở Bến Gió. */ private away: Ground | null = null; private stepIn = 0; /** Bài nhập môn đang dạy; null là trận đấu thật. */ lesson: Lesson | null = null;
  /** Dáng diễn của người tung chiêu, chồng lên động tác bình thường trong chốc lát. */ private part: { who: number; pose: PoseId; t: number; dur: number } | null = null; private readonly kit: StuntKit;
  /** Cuộn băng ghi trận và đoạn phim bàn thắng đang chiếu lại. */ private readonly tape = new Tape(22); reel: Reel | null = null; private aired = false; private curtain = false; private feat = '';
  constructor(st: Stagehand) { this.st = st; this.kit = { m: () => this.m, props: st.props, sound: st.sound, fx: st.fx, emotes: st.emotes, rig: st.rig, ball: st.ball, body: st.body, head: this.head, toCam: (x, z) => this.toCam(x, z), during: (d, r, e, w) => this.during(d, r, e, w), later: (w, f) => this.later(w, f), hold: (i, w, d, y, z, o) => this.hold(i, w, d, y, z, o), role: (who, pose, dur) => { this.part = { who, pose, t: 0, dur }; }, flash: st.flash, soot: st.soot, shout: (id, v) => this.say(id, pick(MOVE_SAY[v].say), 1.6, 'yell') }; this.ui.onPick = (i) => { if (this.duo && this.echo.pick >= 0) return; this.give({ pick: i }); this.st.sound.card(); if (this.duo) this.lock(i); }; try { this.tips = Number(localStorage.getItem('bengio.tips2') ?? 0); } catch { /* chế độ riêng tư */ } }

  /** Bàn điều khiển của người đang cầm máy này. */
  get pad(): Pad { return this.m.pads[this.me]!; }
  /** Trong một pha dừng hình, người cầm máy này đứng bên nào. */
  private seat(u: Seat): Side | -1 { return u === 2 ? this.me : u; }
  /** Đá với máy thì lệnh vào trận ngay; đá hai người thì xếp vào khung kế tiếp để hai máy áp cùng một lúc. */
  private give(o: Partial<Order>): void { if (this.duo) this.duo.give(o); else obey(this.m, this.me, { ...none(), ...o }); }
  /** Làm việc này khi cả hai máy đều đã xong phần của mình. */
  private both(f: () => void): void { if (!this.duo) { f(); return; } this.hold2 = f; this.duo.give({ ready: true }); this.ui.wait('Đợi máy kia một chút…'); }
  /** Cả hai máy vừa cùng sẵn sàng, ngay tại một bước chung. */
  open(): void { const f = this.hold2; this.hold2 = null; this.duo?.give({ ready: false }); this.ui.wait(null); f?.(); }
  /** Gọi đúng một lần mỗi bước mô phỏng khi đá hai người: việc hẹn giờ mà đụng tới trận thì đếm bằng bước, không đếm bằng đồng hồ. */
  beat(): void { const D = this.due; if (D && --D.n <= 0) { this.due = null; D.f(); } }

  begin(o: Bill): Match {
    this.duo = o.duo ?? null; this.me = o.duo?.side ?? 0; this.hold2 = null; this.due = null; this.echo = { pick: -1, tap: -1 }; this.dice = o.duo ? makeRng(o.seed ^ 0x2c1b) : Math.random; this.ui.wait(null);
    const m = (this.m = makeMatch(o.seed, { level: o.level, halfLen: o.half, human: o.duo ? 2 : 0, stops: o.stops, venue: o.venue ?? 'bengio', away: o.away ?? RIVALS[o.rival], ...(o.home ? { home: o.home } : {}), ...(o.golden ? { golden: true } : {}) })); this.acts = []; this.rival = o.rival; this.voice = VOICE[o.rival]; this.away = o.venue === o.rival ? GROUND[o.rival] : null; this.st.sound.place(o.venue ?? 'bengio'); this.part = null; this.label = ''; this.tape.clear(); this.reel = null; this.aired = this.curtain = false; this.ui.reel(null); this.ui.team(m.squads[this.me], m.squads[foe(this.me)], this.me); this.gagOf = m.men.map(() => null); this.stage = ''; this.ended = false; this.wiped = false; this.st.emotes.clear(); this.st.props.clear(); this.ui.open(true);
    this.lesson = null; this.st.mark(null); this.ui.school(o.lesson === true);
    if (o.lesson) { const L = (this.lesson = this.school(m)); this.scene([[0, 2, `Bài nhập môn! ${L.count} chiêu, chín mươi giây, tao nói mau lắm!`], [0, 0, 'Mày nói mau thì tao mới sợ.']], () => { m.phase = 'play'; this.st.rig.cut('play'); this.st.sound.whistle(1); L.start(); }); this.st.rig.cut('talk'); return m; }
    const list = this.one(this.away?.open ?? this.voice.open); this.scene(list, () => { if (o.pens) { this.st.sound.whistle(1); startPens(m); this.loa(LOA.pens); return; } this.st.sound.whistle(1); kickoff(m, o.duo ? ((o.seed & 1) as Side) : 0); this.st.rig.cut('play'); this.ui.loa(pick(this.away?.start ?? LOA.start)); this.st.sound.loa(); }); this.st.rig.cut('talk'); return m;
  }
  /** Dựng người dạy: nối bài nhập môn với bảng chữ, vòng sáng, âm thanh. */
  private school(m: Match): Lesson {
    const { sound: s, rig } = this.st, face = () => this.st.face(2);
    return new Lesson(m, {
      names: () => this.names(), two: () => this.st.layout().two && this.st.device() === 'touch', coach: (t, mood, at, of) => this.ui.coach(t, mood, at, of, (mood === 'good' ? face()?.win : mood === 'bad' ? face()?.lose : face()?.plain) ?? null), cue: (c) => this.ui.cue(c), mark: (a) => this.st.mark(a),
      say: (id, t, w = 0) => this.later(w, () => this.say(id, t, 2.1)), wipe: () => { this.ui.wipe(); this.later(0.3, () => { this.ui.quiet(); this.ui.hideVersus(); }); }, hush: () => { this.gagOf = m.men.map((p) => p.gag); rig.cut('play'); }, ding: (ok) => { if (ok) { s.sting(true); this.st.heat(1.2); } else s.pop(0); }, end: () => { this.acts = []; this.ui.quiet(); this.ui.cue([]); this.ui.coach('', 'good', 0, 0, null); this.st.hud.hush(); this.st.hud.cine(false); this.st.graduate(); },
    });
  }
  /** Tên nút viết theo thiết bị đang cầm. */
  private names(): Names {
    const d = this.st.device(), g = this.ui.keys; if (d === 'touch') return { touch: true, run: 'Kéo cần bên trái', sprint: 'Kéo cần hết cỡ', pass: 'chạm CHUYỀN', through: 'Chạm CHỌC KHE', press: 'Giữ ÁP SÁT', slide: 'bấm XOẠC', shoot: 'Giữ SÚT tới vùng xanh rồi thả', trick: 'Vuốt nhanh ở nửa phải màn hình' };
    const k = d === 'keys', arrows = this.st.layout().arrows; return { touch: false, run: k ? (arrows ? 'Bấm phím mũi tên' : 'Bấm W A S D') : 'Đẩy cần trái', sprint: k ? (arrows ? 'Giữ thêm E' : 'Giữ thêm Shift') : d === 'ps' ? 'Giữ thêm R1' : 'Giữ thêm RB', pass: `bấm ${g.pass}`, through: `Bấm ${g.through}`, press: `Giữ ${g.pass}`, slide: `bấm ${g.lob}`, shoot: `Giữ ${g.shoot} tới vùng xanh rồi thả`, trick: k ? 'Bấm phím cách' : 'Hất cần phải' };
  }
  stop(): void { this.lesson = null; this.st.mark(null); this.ui.school(false); this.reel = null; this.ui.reel(null); this.st.rig.crown = 0; this.ui.pens(null, null, 0); this.ui.open(false); this.acts = []; this.talk = null; this.st.emotes.clear(); this.st.props.clear(); this.st.hud.hint(''); }

  private one<T>(a: readonly T[]): T { return a[Math.floor(this.dice() * a.length)]!; }

  // ---------- màn cà khịa ----------
  /** `alone` là màn chỉ diễn trên máy này, không phải đợi máy kia. */
  private scene(list: Line[], then: () => void, alone = false): void {
    const m = this.m, a = m.men[list.find((l) => l[0] === 0)![1]]!, away = list.find((l) => l[0] === 1), b = away ? m.men[11 + away[1]]! : null, r = this.st.rig;
    const lone = !list.some((l) => l[0] === 1), q = lone ? m.men[list.find((l) => l[0] === 0 && l[1] !== a.id)![1]]! : b!;
    for (const [p, x] of [[a, -0.95], [q, 0.95]] as const) { p.x = x; p.z = 0; p.speed = 0; p.gag = null; p.act = 'move'; p.kick = null; p.heading = x < 0 ? Math.PI / 2 : -Math.PI / 2; }
    let k = 0; for (const l of list) { const p = m.men[l[0] * 11 + l[1]]!; if (p === a || p === q) continue; p.x = (k++ ? 1.9 : 0) + (l[0] ? 1.9 : -1.9); p.z = -1.4; p.heading = 0.3 * (l[0] ? -1 : 1); }
    for (const p of m.men) if (p !== a && p !== q && Math.hypot(p.x, p.z) < 4.5 && !list.some((l) => l[0] * 11 + l[1] === p.id)) { p.x = Math.sign(p.x || 1) * 6; p.z -= 4; }
    Object.assign(r.pair, { ax: a.x, az: a.z, bx: q.x, bz: q.z }); m.ball.owner = -1; m.ball.x = 0; m.ball.z = 0.5; m.ball.y = 0.135; m.ball.vx = m.ball.vy = m.ball.vz = 0; this.talk = { list, i: -1, t: 0.7, then, alone };
  }
  private stepTalk(real: number): void {
    const T = this.talk!; T.t -= real; if (T.t > 0) return; T.i++;
    if (T.i >= T.list.length) { const close = () => { this.talk = null; this.ui.quiet(); T.then(); }; if (this.duo && !T.alone) { T.t = 1e9; this.both(() => { this.ui.wipe(); this.due = { n: 28, f: close }; }); return; } if (T.i === T.list.length) { this.ui.wipe(); T.t = 0.46; return; } close(); return; }
    const [s, i, text] = T.list[T.i]!, id = s * 11 + i; this.say(id, text, 1.5 + text.length * 0.05); this.st.sound.pop(s); T.t = 1.15 + text.length * 0.043; if (text.startsWith('…')) this.st.emotes.pop('sweat', this.head(id), 1.4, { dx: 0.24, dy: 0.1, size: 0.3 });
  }
  /** Chạm màn hình: bỏ qua thoại hoặc canh nhịp sút. */
  tap(): void { const T = this.talk; if (T) { if (T.i < T.list.length) T.t = Math.min(T.t, 0.02); return; } if (this.court) { if (!this.pad.skip) { this.give({ skip: true }); if (this.duo) this.ui.wait('Đợi máy kia nghe thầy giảng xong…'); } return; } if (this.m.phase === 'goal' && this.m.phaseT > CHEER.skip && this.m.phaseT < CHEER.end - 0.5) { if (!this.pad.skip) { this.give({ skip: true }); if (this.duo) this.ui.wait('Đợi máy kia ăn mừng xong…'); } return; }
    const S = this.m.shot, i = this.post(S); if (S?.stage === 'wind' && i >= 0 && S.tap[i as 0 | 1] < 0 && this.echo.tap < 0 && S.t > 0.2) { const k = clamp01(S.t / SHOT.wind); this.echo.tap = k; this.give({ tap: k }); this.ui.gaugeHit(); this.st.sound.tick(); } }
  /** Trong cú sút này, người cầm máy là người sút (0) hay thủ môn (1); -1 là không phải ai. */
  private post(S: ShotPlay | null): 0 | 1 | -1 { const s = S ? this.seat(S.user) : -1; return s < 0 ? -1 : this.m.men[S!.by]!.side === s ? 0 : 1; }

  /** Cú sút có dừng hình, có góc máy riêng. Cú sút liền mạch thì trận cứ chạy bình thường. */
  private get shot(): ShotPlay | null { const S = this.m.shot; return S && !S.live ? S : null; }
  /** Đổi thế trận: 1 là dâng, -1 là lùi, không ghi gì thì xoay vòng. */
  push(d?: number): void { const now = this.m.push[this.me], v = (d === undefined ? (now === 0 ? 1 : now === 1 ? -1 : 0) : Math.max(-1, Math.min(1, now + d))) as -1 | 0 | 1; if (v === now) return; this.st.sound.card(); this.ui.push(v); this.give({ push: v }); }

  // ---------- tiện ích ----------
  private readonly head = (id: number) => () => { const b = this.st.body(id), g = this.m.men[id]?.gag; return { x: b.x, y: b.y + (g && LOW.has(g.id) && g.t > 0.3 && g.t < g.dur - 0.4 ? 1.12 : 1.86), z: b.z }; };
  private say(id: number, text: string, s = 1.9, kind: '' | 'yell' | 'tiny' = ''): void { const h = this.head(id); this.ui.say(id, text, s, () => { const p = h(); return this.st.project(p.x, p.y + 0.04, p.z); }, kind); }
  private later(wait: number, f: () => void): void { this.acts.push({ t: -wait, dur: 0, end: f }); }
  private during(dur: number, run: Act['run'], end?: () => void, wait = 0): void { this.acts.push({ t: -wait, dur, ...(run ? { run } : {}), ...(end ? { end } : {}) }); }
  private loa(a: readonly string[], force = true): void { if (this.lesson || (!force && this.ui.loaBusy)) return; const t = pick(a); this.ui.loa(t, 2.6 + t.length * 0.045); this.st.sound.loa(); this.loaIn = 17 + Math.random() * 12; }

  /** Tốc độ thời gian: chậm lại ở những khoảnh khắc đáng xem. */
  speed(): number {
    const D = this.m.duel, S = this.shot; if (D && D.user >= 0) return D.stage === 'act' && D.t < 0.1 ? 0.4 : 1;
    if (S?.stage === 'fly') { const p = this.m.men[S.by]!; if (p.kick && !p.kick.done) return 0.36; const left = S.eta - S.flyT; if (S.eta > 8) return 0.3; return left < 0.16 && left > -0.12 ? 0.3 : S.flyT < 0.12 ? 0.35 : S.done ? 0.85 : S.sm ? 0.55 : 0.68; }
    if (S?.stage === 'walk' && S.t < 0.5) return 0.5; return 1;
  }
  /** Đang ở màn thầy giám thị hỏi tội (sau khi khán giả đã kịp thấy cú xoạc). */
  private get court(): boolean { const R = this.m.restart; return this.m.phase === 'dead' && tried(R) && R!.t >= FOUL.call; }
  /** Người đang đứng úp mặt chịu phạt, để con Vện biết chỗ tới ngồi cạnh. */
  get grounded(): Man | null { return this.m.men.find((p) => p.gag?.id === 'punish') ?? null; }
  /** Khi đang chờ chọn lệnh, chỉ hai người trong cuộc còn cử động. */
  frozen(id: number): boolean { const D = this.m.duel, S = this.shot; return (D !== null && D.user >= 0 && D.stage !== 'act' && id !== D.a && id !== D.d) || (S !== null && (S.stage === 'choose' || S.stage === 'wind') && id !== S.by && id !== S.gk); }
  stance(p: Man): Cmd | null { const c = this.pose(p); return c && c in MIRROR ? ((SPOT as readonly Cmd[]).includes(c) ? 'power' : 'dive') : c; }
  private pose(p: Man): Cmd | null {
    const D = this.m.duel, S = this.shot; if (this.talk || p.gag) return null;
    if (D && D.user >= 0 && D.stage !== 'act') { if (p.id !== D.a && p.id !== D.d) return null; return p.side === this.seat(D.user) ? (p.id === D.a ? 'dribble' : 'clamp') : D.stage === 'choose' ? (this.duo ? this.bluff ?? (p.id === D.a ? 'dribble' : 'clamp') : D.tell) : null; }
    if (S && (S.stage === 'choose' || S.stage === 'wind')) { if (p.id !== S.by && p.id !== S.gk) return null; return p.side === this.seat(S.user) ? (p.id === S.by ? 'power' : 'dive') : S.stage === 'choose' ? (this.duo ? this.bluff ?? (p.id === S.by ? 'power' : 'dive') : S.tell) : p.id === S.by ? 'power' : S.kc === 'move' ? 'dive' : S.kc; } return null;
  }
  gag(p: Man, a: number): GagView | null { const R = this.part; if (R && R.who === p.id && !p.gag && !(this.m.phase === 'play' && p.speed > 1.6)) return { id: R.pose, t: R.t + a / 60, dur: R.dur, side: 1, seed: p.id }; if (!p.gag && p.trick && p.trick.id !== 'knock') return { id: p.trick.id, t: p.trick.t + a / 60, dur: p.trick.dur, side: p.trick.side, seed: p.id }; return p.gag ? { id: p.gag.id, t: p.gag.t + a / 60, dur: p.gag.dur, side: p.gag.side, seed: p.id } : null; }
  mood(p: Man): Expr {
    if (p.gag) return p.gag.id === 'dream' && p.gag.t > p.gag.dur * 0.55 ? 'sad' : FACE[p.gag.id] ?? 'neutral'; const T = this.talk, D = this.m.duel, S = this.shot; if (p.wind > 0) return 'shout'; if (p.trick) return p.trick.win ? 'happy' : 'focus';
    if (T && T.i >= 0 && T.i < T.list.length) { const l = T.list[T.i]!; return l[0] * 11 + l[1] === p.id ? (l[2].startsWith('…') ? 'sad' : 'shout') : 'neutral'; }
    if (D && (p.id === D.a || p.id === D.d)) return p.side === this.seat(D.user) ? 'focus' : 'happy'; if (S && p.id === S.gk) return 'focus'; return 'neutral';
  }

  // ---------- mỗi khung hình ----------
  update(dt: number, real: number): void {
    const m = this.m, ui = this.ui, { size } = this.st; if (this.talk) this.stepTalk(real);
    if (this.part && (this.part.t += dt) > this.part.dur) this.part = null; if (!this.reel) for (const a of [...this.acts]) { a.t += dt; if (a.t < 0) continue; a.run?.(a.t, a.dur ? clamp01(a.t / a.dur) : 1); if (a.t >= a.dur) { this.acts.splice(this.acts.indexOf(a), 1); a.end?.(); } }
    for (const p of m.men) if (this.gagOf[p.id] !== p.gag) { this.gagOf[p.id] = p.gag; if (p.gag && !this.reel) this.onGag(p); }
    this.screening(); this.quake(real); this.panels(); this.camera(real); if (!this.lesson) { if (!this.reel) this.chatter(real); this.teach(real); }
    const P = this.pad, us = this.me; ui.score(m.tally[us], m.tally[foe(us)], minuteOf(m)); const me = m.men[P.active]!, mv = anyMove(me, ['dribble', 'pass', 'guard', 'shot']); ui.spirit(m.spirit[us], mv?.cost ?? 40); ui.map(m, real);
    const own = m.ball.owner >= 0 ? m.men[m.ball.owner]!.side : m.passTo >= 0 ? m.men[m.passTo]!.side : us; ui.role(own === us, own === foe(us) && Math.hypot(m.ball.x + PITCH.hl * dirOf(us), m.ball.z) < 36);
    const H = P.hold, busy = H.key !== null && m.phase === 'play' && H.t > 0.1; ui.power(busy ? H.key : null, busy ? powerOf(H.key!, H.t) : 0, H.mod, H.curl); const A = m.phase === 'play' ? P.aim : null; ui.aim(A ? m.men[A.id]!.cap.name.toUpperCase() : null, A ? this.st.project(A.x, 0, A.z) : null, size.w, size.h);
    const b = this.st.body(me.id), q = this.st.project(b.x, -0.02, b.z), live = !this.talk && this.st.rig.shot === 'play' && (m.phase === 'play' || m.phase === 'shot' || m.phase === 'kickoff' || m.phase === 'dead'); ui.tag(me.cap.name.toUpperCase(), q.x, q.y + 9, live && q.on);
    if (m.phase === 'goal' && m.phaseT > CHEER.end - 0.48 && !this.wiped) { this.wiped = true; ui.wipe(); } if (m.phase === 'kickoff') { this.wiped = false; if (this.duo && !this.hold2) ui.wait(null); }
    if (this.duo) this.rivalTag(live);
    const R = m.restart; if (tried(R) && R!.t > sceneOf(R!) - 0.46 && !this.wiped) { this.wiped = true; ui.wipe(); } if (m.phase === 'play' || m.phase === 'shot') this.wiped = false;
    const X = m.pens; ui.pens(X && m.phase !== 'full' && !this.talk ? X : null, m, us); if (X?.stage === 'after' && X.t > PENS.after - 0.46 && !this.wiped) { this.wiped = true; ui.wipe(); }
    ui.update(real, size.w, size.h);
  }

  // ---------- trò quậy của sân ----------
  /** Trò bắt đầu, kết thúc, hoặc vừa có đứa dính chưởng. */
  private prank(what: 'start' | 'end' | 'hit' | 'bump' | 'slip', who?: number): void {
    const q = this.m.prank, m = this.m, { hud, sound: s, rig } = this.st, G = GROUND[PRANK_AT[q!.id]]; if (this.reel) return;
    if (what === 'start') {
      // Hướng gió nói theo mắt người cầm máy này: đội khách nhìn sân từ phía ngược lại
      hud.call(G.call, 'gold', true); hud.hint(G.hint.replace('{}', q!.dir * dirOf(this.me) > 0 ? 'phải' : 'trái'), 5200); this.tipT = Math.max(this.tipT, 5.6); this.loa(G.on); ({ train: () => { s.bell(); this.later(1.1, () => s.horn()); }, buffalo: () => s.moo(), blackout: () => { s.power(false); rig.kick(0.3); s.groan(); }, spray: () => { this.st.sound.roar(0.4, 0.8); }, gust: () => { s.bong(); this.later(0.9, () => s.gust()); } })[q!.id]();
      const near = (side: 0 | 1): Man | undefined => m.men.filter((p) => p.side === side && !p.gag && !isGk(p)).sort((a, b) => Math.hypot(a.x - m.ball.x, a.z - m.ball.z) - Math.hypot(b.x - m.ball.x, b.z - m.ball.z))[1], cry = this.one([G.cry.filter((c) => c[0] === 0)])[Math.random() < 0.5 ? 0 : 1]!, back = G.cry.filter((c) => c[0] === 1)[Math.random() < 0.5 ? 0 : 1]!;
      this.later(0.7, () => { const a = near(0); if (a) this.say(a.id, cry[1], 1.9); }); this.later(1.9, () => { const b = near(1); if (b) this.say(b.id, back[1], 2); }); return;
    }
    if (what === 'end') { if (q!.id === 'blackout') { s.power(true); s.roar(0.6, 0.7); } this.loa(G.off, false); return; }
    if (what === 'hit') { s.thud(); s.moo(); rig.kick(0.3); this.st.fx.impact(m.ball.x, m.ball.y, m.ball.z, 0.35, false); if (G.hit) this.loa(G.hit, false); return; }
    if (what === 'bump') { s.moo(); if (G.bump) this.loa(G.bump, false); if (who !== undefined) this.st.emotes.pop('sweat', this.head(who), 1.6, { dx: 0.24, size: 0.3 }); return; }
    if (G.slip && Math.random() < 0.5) this.loa(G.slip, false);
  }
  /** Mỗi khung hình: tiếng kéo dài và mặt đất rung theo trò đang diễn ra. */
  private quake(real: number): void {
    const q = this.m.prank, s = this.st.sound; if (!q) return; const k = q.on && !this.reel ? q.k : 0; s.drone('rumble', q.id === 'train' ? k : 0); s.drone('wind', q.id === 'gust' ? k : 0); s.drone('spray', q.id === 'spray' ? k : 0);
    if (q.id === 'train' && k > 0.1 && this.st.rig.shot !== 'talk') this.st.rig.kick(0.2 + 0.12 * k); if (q.id === 'buffalo' && k && q.speed > 1) { this.stepIn -= real * q.speed; if (this.stepIn < 0) { this.stepIn = 2.4; s.knock(); } }
  }
  /** Bóng bay qua mép sân phía xa: xuống biển, xuống mương, xuống mỏ, lên khán đài hay rớt xuống mây là tùy sân. */
  private overboard(): void {
    const { sound: s, hud, fx } = this.st, O = this.away?.out, x = this.m.ball.x, z = -50 * dirOf(this.me), how = O?.how ?? 'water'; hud.call(O?.call ?? 'BÕM!', '', true); this.loa(O?.say ?? LOA.sea);
    if (how === 'water') { s.splash(); fx.splash(x, z); } else if (how === 'dust') { this.later(0.5, () => { s.thud(); s.board(9); }); fx.dust(x, z * 0.95, 8, 0, 0, 1.6); } else if (how === 'crowd') s.roar(0.7, 0.9); else s.slideUp(false, 1);
  }

  /** Ghi một nhịp vào cuộn băng, gọi ngay sau mỗi bước mô phỏng. */
  record(hits: readonly SimEvent[]): void { this.tape.push(this.m, hits, (p) => this.gag(p, 0), (p) => this.mood(p)); }
  /** Ăn mừng xong thì kéo màn, chiếu chậm bàn vừa ghi, rồi kéo màn giao bóng. */
  private screening(): void {
    const m = this.m, { hud, sound: s, rig } = this.st; if (m.phase !== 'goal') { if (this.reel) { this.reel = null; this.ui.reel(null); } this.aired = this.curtain = false; return; }
    if (m.phaseT > CHEER.joy - 0.46 && m.phaseT < CHEER.joy && !this.curtain) { this.curtain = true; this.ui.wipe(); }
    if (m.phaseT < CHEER.joy || this.aired) return; this.aired = true; if (m.phaseT > CHEER.end - 0.6) return;
    const R = (this.reel = this.tape.clip(m)); if (!R) return; for (const a of this.acts) if (a.t >= 0) a.end?.(); this.acts = []; this.ui.quiet(); this.st.emotes.clear(); this.st.props.clear(); hud.hush();
    rig.end = R.end; rig.aimZ = clamp(R.aimZ, -3.2, 3.2); rig.spot.x = R.spot.x; rig.spot.z = R.spot.z; const w = m.scorers.at(-1)!, ours = w.side === this.me; this.ui.reel(w.name.toUpperCase(), [this.feat, `${R.speed} km/giờ`, R.dist < 6 ? `cách có ${Math.max(1, R.dist)} m, hụt mới tài` : `cách ${R.dist} m`].filter(Boolean).join(' · '), `Loa phường: ${this.one(w.side === 0 ? LOA.again : LOA.never)}`); s.loa(); s.slideUp(ours, 0.2);
  }

  private panels(): void {
    const m = this.m, D = m.duel, S = this.shot, ui = this.ui, key = this.talk ? 'talk' : D && D.user >= 0 ? `d${D.stage}` : S ? `s${S.stage}` : m.phase === 'goal' ? 'goal' : m.phase === 'pens' ? `p${m.pens!.stage}` : this.court ? 'court' : '';
    if (key !== this.stage) {
      const was = this.stage; this.stage = key; ui.duel(key !== '', key === 'goal');
      if (key === 'dchoose' || key === 'schoose' || key === 'swind') { this.echo = { pick: -1, tap: -1 }; this.bluff = null; this.locked = ''; }
      if (key === 'dchoose') { const mine = m.men[D!.a]!.side === this.seat(D!.user), me = m.men[mine ? D!.a : D!.d]!, it = m.men[mine ? D!.d : D!.a]!; this.taunt(it, D!.tell as Real); this.deal(me, mine ? ATK : DEF, mine ? ['dribble', 'pass'] : ['guard']); this.st.sound.tension(); }
      if (key === 'schoose') { const mine = m.men[S!.by]!.side === this.seat(S!.user), me = m.men[mine ? S!.by : S!.gk]!, it = m.men[mine ? S!.gk : S!.by]!; if (S!.user >= 0) { this.taunt(it, S!.tell as Real); if (S!.pen) this.aimCards(me, mine); else this.deal(me, mine ? SHOTS : KEEP, mine ? ['shot'] : ['save'], mine && S!.dist > 23); this.st.sound.tension(); } }
      if (key === 'court') this.st.hud.hush(); if (was === 'court') { ui.quiet(); this.st.emotes.clear(); if (this.duo && !this.hold2) ui.wait(null); }
      if (was.endsWith('choose')) { ui.hideCards(); $foe(false); } if (key !== 'swind' && key !== 'sfly' && key !== 'swalk') ui.gauge(null);
    }
    if (this.duo && key.endsWith('choose')) { const k = this.rushed() ? 'done' : 'think'; if (k !== this.locked) { this.locked = k; if (k === 'done') { ui.says('Nó <u>chốt thẻ</u> rồi! Tới lượt bạn.'); this.st.sound.pop(1); } } }
    if (key === 'dchoose') ui.time(1 - D!.t / DUEL.choose); if (key === 'schoose' && S!.user >= 0) ui.time(1 - Math.max(0, S!.t) / SHOT.choose);
    if (key === 'swind' && S!.user >= 0) { const i = this.post(S) as 0 | 1, tap = S!.tap[i] >= 0 ? S!.tap[i] : this.echo.tap; ui.gauge(tap >= 0 ? tap : clamp01(S!.t / SHOT.wind), tap >= 0 ? { perfect: 'CHUẨN!', good: 'ĐƯỢC!', miss: 'TRẬT…', none: '' }[markOf(tap)] : i === 0 ? 'ĐÁ!' : 'BẮT!', tap >= 0 ? (this.duo ? 'Đợi máy kia chạm' : '') : 'Chạm màn hình ở vùng xanh'); }
    else if (S && key.startsWith('s') && key !== 'schoose' && S!.t > 0.3) ui.gauge(null);
  }
  /** Đã chọn thẻ xong khi đá hai người: cất bài, mời khịa đối thủ một câu trong lúc chờ. */
  private lock(i: number): void {
    const m = this.m, D = m.duel, S = this.shot; this.echo.pick = i; const mine = D ? m.men[D.a]!.side === this.me : S ? m.men[S.by]!.side === this.me : true, list = (D ? (mine ? ATK : DEF) : S?.pen ? (mine ? SPOT : GUESS) : mine ? SHOTS : KEEP) as readonly Real[];
    this.ui.tease(list.map((c) => { const all = this.lines(this.me, c), n = Math.floor(Math.random() * all.length); return { cmd: c, name: CMD_NAME[c], text: this.fill(all[n]!, c, this.me), pick: () => { this.teased(this.me, c, n); this.duo?.tease(c, n); } }; }));
  }
  /** Người bên kia đã chọn xong chưa. */
  private rushed(): boolean { const m = this.m, D = m.duel, S = this.shot; return D ? (m.men[D.a]!.side === this.me ? D.dc : D.ac) !== null : S ? (m.men[S.by]!.side === this.me ? S.kc : S.sc) !== null : false; }
  /** Một lệnh nhìn từ màn hình này: bên trái của đối thủ là bên phải của mình. */
  private view(c: Real, side: Side): Real { return side === this.me || !(c in MIRROR) ? c : MIRROR[c as SpotCmd | GuessCmd]; }
  /** Vẽ mũi tên chỉ hướng vào câu khịa, theo mắt của người đang nhìn màn hình này. */
  private fill(text: string, c: Real, side: Side): string { const v = this.view(c, side); return text.replace('{}', v === 'left' || v === 'gleft' ? '←' : v === 'right' || v === 'gright' ? '→' : ''); }
  /** Lệnh đối thủ vừa buột miệng, viết cho người chơi hiểu. */
  private heard(c: Real, side: Side): string { return c in MIRROR ? (c === 'mid' ? 'sút chính giữa' : c === 'gmid' ? 'đứng giữa' : `${c === 'left' || c === 'right' ? 'sút' : 'bay'} bên ${this.fill('{}', c, side)}`) : CMD_NAME[c]; }
  /** Thẻ chọn hướng của quả phạt đền, kèm số lần bên kia đã chọn góc đó trong loạt luân lưu. */
  private aimCards(me: Man, shooting: boolean): void {
    const S = this.m.shot!, s = dirOf(this.m.men[S.by]!.side), fence = (c: Cmd): boolean => S.wz !== 0 && S.wz === (c === 'left' || c === 'gright' ? -s : c === 'right' || c === 'gleft' ? s : 0), X = this.m.pens, it = foe(me.side), v = anyMove(me, shooting ? ['shot'] : ['save']), cards: CardSpec[] = (shooting ? SPOT : GUESS).map((cmd, i) => { const n = !X ? 0 : shooting ? X.dives[it][i as 0]! : X.kicks[it][SPOT.indexOf(CATCH[cmd as GuessCmd]) as 0]!; return { cmd, note: X ? [shooting ? 'Nó từng bay đây' : 'Nó từng sút đây', n ? `${n} lần` : 'Chưa lần nào'] : S.wz ? (fence(cmd) ? [shooting ? 'Vòng qua hàng rào' : 'Hàng rào che hộ', shooting ? 'Khó hơn chút' : 'Khó sút vào hơn'] : [shooting ? 'Không ai che' : 'Phải tự lo', shooting ? 'Dễ bị canh' : 'Trống hoác']) : [shooting ? 'Sút vào góc này' : 'Canh góc này', ''] }; });
    cards.push({ cmd: 'move', move: v, ready: !!v && this.m.spirit[me.side] >= v.cost }); this.ui.cards(cards);
  }
  private lines(side: Side, c: Real): readonly string[] { return (side === 1 && this.voice.tell[c]) || TELL[c]; }
  /** Một câu khịa vừa buông ra, từ máy này hoặc từ máy kia. Chỉ để dọa nhau, không đổi gì trong trận. */
  teased(side: Side, c: Real, n: number): void {
    const m = this.m, D = m.duel, S = this.shot, who = D ? (m.men[D.a]!.side === side ? D.a : D.d) : S ? (m.men[S.by]!.side === side ? S.by : S.gk) : -1; if (who < 0) return; const all = this.lines(side, c); this.say(who, this.fill(all[n % all.length]!, c, side), 5); this.st.sound.pop(side === this.me ? 0 : 1); if (side !== this.me) this.bluff = c;
  }
  private taunt(it: Man, tell: Real): void { const T = PERSONA[it.cap.persona]; if (this.duo) { this.ui.foe(`${it.cap.name.toUpperCase()} ${it.cap.num}`, 'Người thật', 'Nó đang tính…', this.st.face(it.id)?.plain ?? null); return; } this.ui.foe(`${it.cap.name.toUpperCase()} ${it.cap.num}`, T.tag, `Miệng nói: <u>${this.heard(tell, it.side)}</u><br>Tính nó: ${T.hint}`, this.st.face(it.id)?.plain ?? null); const own = this.voice.tell[tell], all = TELL[tell]; this.say(it.id, this.fill(pick(own && (this.rival !== 'gaxep' || Math.random() < 0.5) ? own : all), tell, it.side), 6); this.st.sound.pop(1); }
  private deal(me: Man, list: readonly Cmd[], kinds: Parameters<typeof anyMove>[1], far = false): void { const v = anyMove(me, kinds), cards: CardSpec[] = list.map((cmd) => (far && cmd === 'fake' ? { cmd, lock: 'Xa quá, lại gần đã' } : { cmd })); cards.push({ cmd: 'move', move: v, ready: !!v && this.m.spirit[me.side] >= v.cost }); this.ui.cards(cards); }

  /** Tên người mà bên kia đang cầm, để hai người biết mình đang kèm ai. */
  private rivalTag(live: boolean): void { const it = this.m.men[this.m.pads[foe(this.me)]!.active]!, b = this.st.body(it.id), q = this.st.project(b.x, -0.02, b.z); this.ui.tag2(it.cap.name.toUpperCase(), q.x, q.y + 9, live && q.on); }

  // ---------- góc máy ----------
  private camera(real: number): void {
    const m = this.m, { rig } = this.st, D = m.duel, S = this.shot, cine = this.st.cineOn(); let want: Shot = 'play', ease = false, side = 1;
    if (this.talk) want = 'talk';
    else if (D && D.user >= 0) { want = 'duel'; ease = true; const a = m.men[D.a]!, d = m.men[D.d]!, swap = a.side !== this.seat(D.user), p = rig.pair; p.act += ((D.stage === 'act' ? 1 : 0) - p.act) * (1 - Math.exp(-9 * real)); if (D.stage !== 'act') { const [l, r] = swap ? [d, a] : [a, d]; p.ax = l.x; p.az = l.z; p.bx = r.x; p.bz = r.z; } else { const f = 1 - Math.exp(-3 * real), s = swap ? -1 : 1, cx = (a.x + d.x) / 2, cz = (a.z + d.z) / 2, h = 1.1 + Math.min(1.4, Math.hypot(a.x - d.x, a.z - d.z) * 0.3); p.ax += (cx - D.ux * h * s - p.ax) * f; p.az += (cz - D.uz * h * s - p.az) * f; p.bx += (cx + D.ux * h * s - p.bx) * f; p.bz += (cz + D.uz * h * s - p.bz) * f; } }
    else if (S) {
      rig.end = dirOf(m.men[S.by]!.side); rig.aimZ = S.stage === 'walk' ? 0 : S.end === 'goal' ? (m.men[S.gk]!.z + S.aimZ) / 2 : clamp(S.aimZ, -2.6, 2.6); side = Math.sign(S.aimZ || S.side) || 1; const home = m.men[S.by]!.side === (S.user < 0 ? this.me : this.seat(S.user));
      if (S.stage === 'choose') { want = home ? 'aim' : 'guard'; ease = home; } else if (S.stage === 'walk') want = 'save'; else if (S.stage === 'wind') { want = cine ? 'strike' : 'aim'; side = -Math.sign(Math.sin(m.men[S.by]!.heading)) || 1; }
      else { const k = m.men[S.by]!.kick, struck = !k || k.done; want = !cine ? (S.flyT > 0.1 ? 'save' : 'aim') : !struck || S.eta > 8 ? 'strike' : S.end !== 'block' && S.eta - S.flyT < 0.34 ? 'save' : 'flight'; if (want === 'strike') side = -Math.sign(Math.sin(m.men[S.by]!.heading)) || 1; }
    } else if (this.court) { const c = dock(m.restart!), g = this.grounded, p = rig.pair; want = g && m.restart!.foul!.by === g.id ? 'corner' : 'talk'; p.ax = want === 'corner' ? g!.x : c.x - 1; p.az = p.bz = want === 'corner' ? g!.z : c.z; p.bx = c.x + 0.95; p.act = 0; }
    else if (m.phase === 'pens') { const X = m.pens!, mine = X.side === this.me; rig.end = dirOf(X.side); rig.aimZ = 0; want = X.stage === 'after' ? 'goal' : mine ? 'aim' : 'guard'; ease = false; if (X.stage !== 'after') this.wiped = false; }
    else if (m.phase === 'goal') { want = this.reel ? 'replay' : m.phaseT < 0.75 ? rig.shot : m.phaseT < CHEER.end - 0.02 ? 'goal' : 'play'; if (this.reel && this.reel.fresh) { rig.take = this.reel.take; rig.cut('replay'); } }
    if (want !== rig.shot) { if (ease || (want === 'play' && rig.shot === 'duel')) rig.ease(want); else rig.cut(want, side); this.st.hud.cine(want === 'strike' || want === 'flight' || want === 'goal' || want === 'replay'); }
  }
  /** Người đang ở giữa màn diễn thì không bao giờ bị ẩn khỏi khung hình. */
  starring(id: number): boolean { const m = this.m, D = m.duel, S = this.shot, T = this.talk; return D ? id === D.a || id === D.d : S ? id === S.by || id === S.gk || id === S.blocker : m.phase === 'goal' ? id === m.lastBy : m.phase === 'pens' ? id === m.pens!.by || id === (m.pens!.side === 0 ? 11 : 1) : this.court ? id === m.restart!.foul!.by || id === m.restart!.foul!.on : T ? T.list.some((l) => l[0] * 11 + l[1] === id) : false; }
  /** Khoảng trống quanh ống kính, bằng mét. */
  get elbow(): number { return this.m.phase === 'goal' ? 1.5 : 3.6; }
  /** Nhân vật mà máy quay đang theo. */
  subject(): Man { const m = this.m; return m.shot ? m.men[m.shot.by]! : m.phase === 'goal' ? m.men[m.lastBy]! : m.phase === 'pens' ? m.men[m.pens!.stage === 'after' ? m.lastBy : m.pens!.by]! : m.men[this.pad.active]!; }
  get streak(): number { const S = this.shot; return !S ? 0 : S.stage === 'wind' ? 0.35 : S.stage === 'fly' && S.eta > 8 ? 0.7 : S.stage === 'fly' && !S.done ? (S.sm ? 0.7 : 0.45) : 0; }

  // ---------- phản ứng ----------
  physics(e: SimEvent): void {
    const { sound: s, fx, rig } = this.st, b = this.m.ball;
    switch (e.type) {
      case 'touch': if (b.owner === this.pad.active) s.touch(e.hard * 0.7); if (e.hard > 0.8) fx.grass(b.x, b.z, 2, 1.1); break;
      case 'trap': s.touch(clamp(e.hard / 14, 0.3, 1)); break;
      case 'kick': { if (!this.shot) this.feat = ''; /* đá bồi hay sút liền mạch thì không còn là quả phạt hay tuyệt chiêu trước đó */ const k = e.kick, p = k.type === 'shot' ? k.power : 0.32; s.kick(p); fx.impact(b.x, b.y + 0.05, b.z, p * 0.9, k.perfect && k.type === 'shot'); if (k.type === 'shot') { const L = this.m.shot?.live; this.st.freeze(L ? 0.05 : 0.1); rig.kick(L ? 0.3 : 0.5); this.st.rumble(0.7, 130); } break; }
      case 'bounce': s.bounce(e.hard); if (e.hard > 5) fx.grass(e.x, e.z, 4, 1.5); break;
      case 'post': s.post(e.hard); if (e.hard > 4) { rig.kick(0.55); this.st.freeze(0.07); fx.impact(e.x, e.y, e.z, 0.4, false); if (this.m.phase !== 'goal') { this.st.hud.call(e.y > 2.2 ? 'TRÚNG XÀ!' : 'TRÚNG CỘT!', 'coral'); this.loa(LOA.post); s.roar(0.5, 0.5); } } break;
      case 'net': s.net(e.hard); break; case 'board': s.board(e.hard); break; default: break;
    }
  }

  react(ev: MatchEvent[]): void {
    const m = this.m, { sound: s, hud, emotes, fx } = this.st;
    for (const e of ev) switch (e.type) {
      case 'whistle': s.whistle(e.why === 'full' ? 3 : e.why === 'half' || e.why === 'extra' || e.why === 'pens' ? 2 : 1); if (e.why === 'half' || e.why === 'full' || e.why === 'extra' || e.why === 'pens') this.interval(e.why); break;
      case 'kickoff': this.gagOf.fill(null); for (const p of m.men) this.st.flash(p.id, 0); this.st.props.clear(); this.st.rig.cut('play'); hud.cine(false); break;
      case 'gain': if (e.from === 'steal' && m.men[e.id]!.side === 0 && Math.random() < 0.3) this.loa(LOA.steal, false); break;
      case 'clash': this.clash(); break;
      case 'quick': { const w = e.win === 'loose' ? null : m.men[e.win === 'a' ? e.a : e.d]!, l = e.win === 'a' ? m.men[e.d]! : m.men[e.a]!; if (e.win !== 'loose') s.touch(0.8); if (Math.random() < 0.45) this.later(0.3, () => this.say(l.id, pick(OUCH[l.gag?.id ?? 'bum'] ?? LOOSE), 1.7, 'tiny')); if (w) emotes.pop('bang', this.head(l.id), 0.7, { size: 0.36 }); break; }
      case 'fire': { const S = m.shot; if (!S) break; const v = S.sm, k = S.km; this.feat = v ? MOVES[v].name : S.pen ? (S.blockers.length ? 'Sút phạt' : 'Phạt đền') : ''; if (v) this.stunt(v, m.men[S.by]!, m.men[S.gk]!, null); if (k) this.stunt(k, m.men[S.gk]!, m.men[S.by]!, null); break; }
      case 'wind': { const S = m.shot; if (!S) break; const p = m.men[S.by]!; this.ui.quiet(); if (S.sm) { hud.call(MOVE_SAY[S.sm].call, 'gold', true); this.say(p.id, pick(MOVE_SAY[S.sm].say), 1.3, 'yell'); this.windup(S.sm, p); } break; }
      case 'end': this.shotEnd(e.end); break;
      case 'score': {
        // Loa phường là loa nhà của Bến Gió nên lúc nào cũng thiên vị; chữ trên màn hình thì theo đội của người cầm máy
        const ours = e.side === this.me, h = m.men[e.by]!; hud.call(ours ? 'VÀO!!!' : 'THỦNG LƯỚI!', ours ? 'gold' : 'coral'); this.later(0.5, () => this.loa(e.side === 0 ? LOA.goal : LOA.lost)); if (ours) { s.roar(1, 2.4); s.drums(); this.st.heat(2); } else { s.groan(); s.sting(false); } this.st.rig.kick(0.5);
        const x = dirOf(e.side) * (PITCH.hl + 1); for (const z of [-5.4, 5.4]) fx.confetti(x, z, ours ? 34 : 14, -dirOf(e.side)); this.later(1.2, () => this.say(h.id, pick(SHOT_SAY.goal), 2.6, 'yell')); const g = m.men[e.side === 0 ? 11 : 1]!; this.later(3.1, () => this.say(g.id, pick(SHOT_SAY.sad), 1.6)); break;
      }
      case 'foul': this.fouled(e); break;
      case 'pens': { const X = m.pens!; if (e.what === 'sudden') { hud.call('CÁI CHẾT BẤT NGỜ!', 'coral', true); this.loa(LOA.sudden); break; } this.gagOf.fill(null); this.st.props.clear(); const p = m.men[e.by]!, ours = e.side === this.me, v = verge(X); this.later(0.25, () => hud.call(`${p.cap.name.toUpperCase()} SÚT!`, ours ? 'gold' : 'coral', 'mini')); if (v) this.later(0.5, () => this.loa(e.side === 0 ? (v === 'win' ? LOA.verge : LOA.cliff) : v === 'win' ? LOA.wall : LOA.hope)); s.whistle(1); break; }
      case 'pen': {
        const ours = e.side === this.me, h = m.men[e.by]!; this.st.heat(e.goal === (e.side === 0) ? 1.6 : 0.4); this.later(0.35, () => this.loa(e.side === 0 ? (e.goal ? LOA.penIn : LOA.penOut) : e.goal ? LOA.penLost : LOA.penSafe));
        if (!e.goal) { if (ours) s.groan(); else { s.roar(0.8, 1.2); s.sting(true); } if (e.done) this.st.rig.kick(0.4); break; }
        hud.call(ours ? 'VÀO!!!' : 'THỦNG LƯỚI!', ours ? 'gold' : 'coral'); if (ours) { s.roar(1, 1.6); s.drums(); } else { s.groan(); s.sting(false); } this.st.rig.kick(0.4); for (const z of [-5.4, 5.4]) fx.confetti(dirOf(e.side) * (PITCH.hl + 1), z, ours ? 22 : 8, -dirOf(e.side)); this.later(0.4, () => this.say(h.id, pick(SHOT_SAY.goal), 1.6, 'yell')); break;
      }
      case 'out': if (this.me === 1 ? m.ball.y > 1.2 && m.ball.z > PITCH.hw && m.ball.vz > 5 : e.sea) this.overboard(); else if (e.kind === 'corner') { hud.call('PHẠT GÓC!', '', true); if (Math.random() < 0.5) this.loa(LOA.corner, false); } break;
      case 'switch': if (m.men[e.id]!.side === this.me) s.tick(); break;
      case 'tired': emotes.pop('sweat', this.head(e.id), 2, { dx: 0.22, size: 0.3 }); if (Math.random() < 0.2) this.loa(LOA.tired, false); break;
      case 'prank': this.prank(e.what, e.who); break;
      case 'dog': s.bark(e.what === 'grab' ? 3 : 2); if (e.what === 'enter') this.loa(LOA.dogIn); else if (e.what === 'grab') { this.loa(LOA.dogGrab); hud.call('CON VỆN CƯỚP BÓNG!', 'gold', true); const p = m.men.filter((q) => !isGk(q)).sort((a, b) => Math.hypot(a.x - m.dog.x, a.z - m.dog.z) - Math.hypot(b.x - m.dog.x, b.z - m.dog.z)); this.later(0.6, () => { this.say(p[0]!.id, 'Vện! Trả bóng đây!', 2); this.say(p[2]!.id, 'Bắt nó lại tụi bây!', 2); }); } else if (e.what === 'lost') { this.loa(LOA.dogLost); hud.hint(''); } else this.loa(LOA.dogOut, false); break;
      case 'trick': this.tricked(e); break;
      case 'windup': emotes.pop('bang', this.head(e.id), 0.6, { size: 0.55 }); s.pop(4); this.say(e.id, pick(LIVE_SAY.windup), 0.9, 'tiny'); break;
      case 'slide': s.slideUp(false, 0.32); break;
      case 'tackle': this.tackled(e); break;
      case 'live': { const p = m.men[e.id]!; if (e.kind !== 'drive') hud.call({ curl: 'CỨA LÒNG!', chip: 'LỐP BÓNG!', head: 'ĐÁNH ĐẦU!', volley: 'VÔ LÊ!' }[e.kind], p.side === this.me ? 'gold' : 'coral', 'mini'); if (e.kind === 'head') { s.bonk(); emotes.pop('star', this.head(e.id), 0.6, { size: 0.5 }); this.later(0.5, () => this.say(e.id, pick(LIVE_SAY.head), 1.5, 'tiny')); if (Math.random() < 0.4) this.loa(LOA.head, false); } break; }
      case 'cry': { const p = m.men[e.id], now = performance.now(); if (p && now - this.cried > 5000) { this.cried = now; this.say(e.what === 'press' ? m.pads[p.side]?.active ?? e.id : e.id, pick(LIVE_SAY[e.what]), 1.2, 'tiny'); s.pop(e.what === 'keeper' ? 0 : 2); } break; }
      case 'push': if (e.side === this.me && m.human >= 0) this.ui.push(e.v); if (e.side === 0) this.loa(e.v > 0 ? LOA.up : e.v < 0 ? LOA.down : LOA.even); else if (e.v !== 0) this.loa(e.v > 0 ? this.voice.up : this.voice.down); break;
      case 'form': if (e.side === 1) { hud.call('ĐỔI SƠ ĐỒ!', 'coral', 'mini'); if (this.voice.form) this.loa(this.voice.form); this.later(0.5, () => this.say(m.men[17]!.id, { '343': 'Phương án B! Dồn lên!', '541': 'Phương án C! Khóa sổ!', '433': 'Về phương án A!' }[e.form], 1.8)); } break;
      case 'duel': case 'shot': default: break;
    }
  }

  /** Có lỗi: thổi còi, rồi hoặc cho đá tiếp ngay, hoặc gọi thủ phạm lên hỏi tội. */
  private fouled(e: Extract<MatchEvent, { type: 'foul' }>): void {
    const m = this.m, { hud, sound: s, rig, emotes } = this.st, by = m.men[e.by]!, on = m.men[e.on]!, bad = by.side === this.me, R = m.restart!, long = tried(R), ref = this.st.ref(), at = (t: number, f: () => void): void => this.later(t, () => { if (m.restart === R && R.foul) f(); }); this.st.freeze(0.07); rig.kick(0.35); this.st.rumble(0.7, 180); this.ui.quiet(); this.wiped = false;
    hud.call(e.kind === 'pen' ? 'PHẠT ĐỀN!' : 'PHẠM LỖI!', bad ? 'coral' : 'gold', e.kind === 'pen' ? false : long ? true : 'mini'); ref?.act('blow', long ? FOUL.call - 0.05 : 0.9);
    // Hai máy phải nghe cùng một câu, nên bốc hết câu nói ngay lúc có còi, bằng xúc xắc chung
    const short = this.dice() < 0.5, q = this.one(short ? REF_SAY.ouch : REF_SAY.quick), yell = this.one(e.card === 2 ? REF_SAY.out : e.kind === 'pen' ? REF_SAY.pen : REF_SAY.book), sorry = this.one(e.card === 2 ? REF_SAY.sent : REF_SAY.back), alone = this.one(REF_SAY.alone);
    if (!long) { if (e.card) this.later(0.75, () => { hud.call('GHI SỔ!', bad ? 'coral' : 'gold', 'mini'); s.pop(4); }); this.say(short ? on.id : REF_ID, q, 1.6, 'tiny'); return; }
    this.loa(e.kind === 'pen' ? (on.side === 0 ? LOA.penOurs : LOA.penTheirs) : LOA.foul); if (bad) s.groan(); else s.roar(0.5, 0.6);
    // Còi xong thì thầy tới tận nơi: hỏi tội, ghi sổ, nghe chống chế
    at(FOUL.call + 0.12, () => { ref?.act(e.kind === 'pen' ? 'point' : 'sign', 2.1); if (e.kind !== 'pen') this.hold('book', REF_ID, 2, 1.2, 0.34, { tilt: -0.75, size: 0.85 }); this.say(REF_ID, yell, 1.9, 'yell'); s.pop(4); emotes.pop('anger', this.head(REF_ID), 1.2, { dx: 0.22, size: 0.34 }); });
    at(FOUL.call + 2, () => { this.say(by.id, sorry, 1.5); s.pop(1); emotes.pop('sweat', this.head(by.id), 1.2, { dx: 0.24, size: 0.32 }); }); if (e.card === 2) at(FOUL.book + 0.06, () => { this.ui.quiet(); this.loa(LOA.punish); s.bark(1); this.say(by.id, alone, 1.8); }); if (e.kind === 'direct') this.later(sceneOf(R) - 0.3, () => { if (m.phase !== 'play') this.loa(LOA.direct); });
  }

  /** Qua người trong nhịp chạy: ăn thì kẻ bị lừa than, hụt thì chính mình ngẩn ra. */
  private tricked(e: Extract<MatchEvent, { type: 'trick' }>): void {
    const { sound: s, emotes, fx, rig } = this.st, p = this.m.men[e.id]!, b = this.st.body(e.id); s.touch(0.9); fx.dust(b.x, b.z, 3, 0, 0, 0.9); if (e.foe < 0) return;
    if (e.win) { s.pop(3); s.slideUp(true, 0.22); rig.kick(0.22); this.st.rumble(0.35, 90); emotes.pop('ask', this.head(e.foe), 0.9, { size: 0.5 }); if (p.side === this.me) this.st.hud.call(e.trick === 'fake' ? 'HÙ!' : 'QUA RỒI!', 'gold', 'mini'); if (Math.random() < 0.55) this.later(0.35, () => this.say(e.foe, pick(LIVE_SAY.fooled), 1.5, 'tiny')); else this.later(0.4, () => this.say(e.id, pick(e.trick === 'fake' ? LIVE_SAY.fake : LIVE_SAY.trick), 1.5, 'tiny')); if (Math.random() < 0.2) this.loa(LOA.win, false); }
    else emotes.pop('sweat', this.head(e.id), 0.8, { dx: 0.22, size: 0.3 });
  }
  private tackled(e: Extract<MatchEvent, { type: 'tackle' }>): void {
    const { sound: s, fx, rig, hud } = this.st, d = this.m.men[e.id]!, b = this.st.body(e.id), ours = d.side === this.me; if (e.on < 0) { s.touch(1); fx.grass(b.x, b.z, 5, 1.4); return; }
    if (e.win) { s.board(12); rig.kick(0.4); this.st.freeze(0.06); this.st.rumble(0.8, 160); fx.grass(b.x, b.z, 8, 1.8); hud.call(ours ? 'XOẠC SẠCH!' : 'BỊ XOẠC!', ours ? 'gold' : 'coral', 'mini'); if (Math.random() < 0.5) this.later(0.45, () => this.say(e.id, pick(LIVE_SAY.slideWin), 1.6, 'tiny')); else this.later(0.8, () => this.say(e.on, pick(OUCH.flip!), 1.6, 'tiny')); if (e.behind) this.loa(LOA.behind, false); }
    else { this.later(0.5, () => this.say(e.id, pick(LIVE_SAY.slideMiss), 1.6, 'tiny')); if (!ours) hud.call('NÉ ĐƯỢC!', 'gold', 'mini'); }
  }

  private clash(): void {
    const m = this.m, D = m.duel; if (!D) return; const a = m.men[D.a]!, d = m.men[D.d]!, user = D.user >= 0, mine = this.seat(D.user) === d.side ? d : a, { sound: s, rig } = this.st;
    const name = (c: Cmd, v: MoveId | null) => (c === 'move' ? MOVES[v!].name : CMD_NAME[c]).toUpperCase(), my = mine === a ? name(D.ac!, D.am) : name(D.dc!, D.dm), its = mine === a ? name(D.dc!, D.dm) : name(D.ac!, D.am), won = D.win === 'loose' ? 0 : (D.win === 'a') === (mine === a) ? 1 : -1;
    if (user) { const F = (p: Man, w: number) => this.st.face(p.id)?.[w > 0 ? 'win' : w < 0 ? 'lose' : 'plain'] ?? null; this.ui.versus(my, its, won, F(mine, won), F(mine === a ? d : a, -won)); this.ui.quiet(); s.card(); }
    if (D.am) this.stunt(D.am, a, d, D.mate >= 0 ? m.men[D.mate]! : null); if (D.dm) this.stunt(D.dm, d, a, null); if (!user) return;
    if (D.am || D.dm) { const v = (D.dm && (D.win === 'd' || !D.am) ? D.dm : D.am)!, who = v === D.am ? a : d; this.say(who.id, pick(MOVE_SAY[v].say), 1.7, 'yell'); }
    if (D.win === 'loose') this.later(0.35, () => { this.say(a.id, LOOSE[0]!, 1.2); this.say(d.id, LOOSE[1]!, 1.2); s.bonk(); rig.kick(0.4); });
    else { const w = D.win === 'a' ? a : d, l = w === a ? d : a, c = w === a ? D.ac! : D.dc!, v = w === a ? D.am : D.dm; const quiet = this.lesson !== null; /* đang học thì để người dạy nói thôi */ if (!quiet) this.later(0.55, () => this.say(l.id, pick(v ? MOVE_SAY[v].back : OUCH[l.gag?.id ?? 'bum'] ?? OUCH.bum!), 2.1)); if (c !== 'move' && !quiet) this.later(0.95, () => this.say(w.id, pick(BRAG[c as RingCmd]), 1.7)); this.later(0.3, () => { rig.kick(0.3); if (won) s.sting(won > 0); }); if (Math.random() < 0.34) this.later(1.3, () => this.loa(won > 0 ? LOA.win : LOA.lose, false)); }
  }

  /** Mỗi trò té ngã có tiếng động và ký hiệu riêng. */
  private onGag(p: Man): void {
    const g = p.gag!, { emotes: e, sound: s, fx } = this.st, h = this.head(p.id), at = (t: number, f: () => void) => this.later(t, () => { if (p.gag === g) f(); }), b = () => this.st.body(p.id), dust = (n: number) => fx.dust(b().x, b().z, n, 0, 0, 1.3);
    switch (g.id) {
      case 'bum': at(0.28, () => { s.thud(); s.boing(); dust(6); e.pop('star', h, 0.9, { dx: 0.24, size: 0.3 }); }); break;
      case 'bounce': s.bonk(); at(0.34, () => { s.boing(); dust(7); e.dizzy(h, 1.1); }); break;
      case 'slip': s.slideUp(true, 0.34); e.pop('bang', h, 0.6); at(0.56, () => { s.thud(); dust(8); this.st.rig.kick(0.3); e.dizzy(h, 1.5); }); break;
      case 'face': at(0.32, () => { s.thud(); dust(7); e.pop('dots', h, 1.1, { size: 0.36 }); }); break;
      case 'flip': s.slideUp(true, 0.45); at(0.55, () => { s.boing(); s.thud(); dust(7); e.dizzy(h, 1.1); }); break;
      case 'spin': s.slideUp(false, 0.9); at(1, () => e.dizzy(h, Math.max(0.4, g.dur - 1.1))); break;
      case 'split': s.pop(2); e.pop('ask', h, 0.95, { size: 0.5 }); at(1.4, () => { s.thud(); dust(5); }); break;
      case 'bonk': s.bonk(); e.dizzy(h, 1); e.pop('star', h, 0.45, { size: 0.7, dy: -0.2 }); break;
      case 'dream': e.pop('note', h, 1, { dx: 0.24, sway: 0.2 }); e.pop('note', h, 1, { dx: -0.2, wait: 0.35, sway: 0.2 }); at(g.dur * 0.55, () => { e.pop('ask', h, 1.1, { size: 0.55 }); s.pop(0); }); break;
      case 'read': for (let i = 0; i < 3; i++) e.pop('heart', h, 1.1, { wait: 0.3 + i * 0.7, dx: 0.18 * (i % 2 ? -1 : 1), size: 0.3, sway: 0.25 }); break;
      case 'sleep': for (let i = 0; i < 4; i++) e.pop('zzz', h, 1.2, { wait: i * 0.55, dx: 0.16 + (i % 2) * 0.1, size: 0.26 + (i % 3) * 0.06, sway: 0.3 }); break;
      case 'tiptoe': case 'bow': e.pop('sweat', h, 1.3, { dx: 0.22, size: 0.3 }); break;
      case 'ticket': e.pop('ask', h, 0.9, { dx: 0.1 }); e.pop('sweat', h, 1.2, { wait: 0.9, dx: 0.24, size: 0.3 }); break;
      case 'shiver': e.pop('bang', h, 0.8, { size: 0.5 }); e.pop('sweat', h, 1.4, { wait: 0.5, dx: 0.24, size: 0.3 }); break;
      case 'sip': e.pop('heart', h, 1.1, { wait: 0.6, dx: 0.2, size: 0.3, sway: 0.2 }); at(0.9, () => s.slideUp(false, 0.3)); break;
      case 'cough': for (let i = 0; i < 3; i++) at(0.25 + i * 0.62, () => { s.bonk(); fx.smoke(b().x + Math.sin(p.heading) * 0.4, 1.35, b().z + Math.cos(p.heading) * 0.4, 2, [0.3, 0.3, 0.34], { size: 0.45, wide: 0.08, rise: 0.4, life: 0.6 }); }); break;
      case 'pose': e.pop('star', h, 1, { dx: 0.24, size: 0.36 }); e.pop('star', h, 1, { wait: 0.9, dx: -0.22, size: 0.36 }); break;
      case 'count': e.pop('ask', h, 1, { dx: 0.2, size: 0.4 }); e.pop('dots', h, 1.2, { wait: 1.1, dx: 0.16, size: 0.38 }); break;
      case 'blind': e.pop('swirl', h, 1.4, { size: 0.42 }); break; case 'grope': e.pop('ask', h, 1.1, { dx: 0.2, size: 0.44 }); e.pop('sweat', h, 1, { wait: 1, dx: -0.2, size: 0.3 }); break;
      case 'sign': e.pop('heart', h, 1.1, { dx: 0.2, size: 0.32, sway: 0.2 }); break; case 'clap': for (let i = 0; i < 5; i++) at(0.2 + i * 0.36, () => s.touch(1)); e.pop('star', h, 1, { size: 0.4 }); break;
      case 'row': e.pop('note', h, 1.4, { dx: 0.22, sway: 0.15 }); break; case 'pack': e.pop('anger', h, 1.2, { dx: 0.22, size: 0.34 }); break;
      case 'palm': if (Math.random() < 0.5) e.pop('tear', h, 1.6, { dx: 0.16, dy: -0.2, size: 0.22 }); break;
      case 'slide': dust(5); s.touch(1); this.during(Math.min(0.9, g.dur), () => { if (Math.random() < 0.4) dust(1); }); break;
      case 'early': at(0.45, () => { s.thud(); dust(6); }); at(0.8, () => e.pop('sweat', h, 1.1, { dx: 0.24, size: 0.32 })); break; case 'dive': at(0.42, () => { s.thud(); dust(5); }); break;
      case 'joy': if (Math.random() < 0.6) e.pop((['note', 'star', 'heart', 'fire'] as const)[p.id % 4]!, h, 1.4, { wait: Math.random(), dx: 0.2, sway: 0.15, size: 0.32 }); break; default: break;
    }
  }

  private shotEnd(end: string): void {
    // Bóng có thể qua vạch vôi ngay trong nhịp cú sút kết thúc; lúc đó cú sút đã khép lại, phần ăn mừng lo tiếp
    const m = this.m, S = m.shot; if (!S || end === 'goal') return; const p = m.men[S.by]!, g = m.men[S.gk]!, ours = p.side === this.me, home = p.side === 0, { hud, sound: s, rig, emotes } = this.st; this.st.freeze(end === 'save' || end === 'block' ? 0.12 : 0.05);
    if (end === 'save') { hud.call(ours ? 'BỊ BẮT GỌN!' : `${g.cap.name.toUpperCase()} BẮT GỌN!`, ours ? 'coral' : 'gold', true); s.thud(); rig.kick(0.4); if (ours) s.groan(); else { s.roar(0.7, 0.9); s.sting(true); this.st.heat(1); } this.later(0.35, () => this.say(g.id, pick(S.km ? MOVE_SAY[S.km].say : SHOT_SAY.save), 2)); this.loa(home ? LOA.saved : LOA.save, false); if (S.sm) this.later(0.9, () => this.say(p.id, 'Chiêu của tao mà…', 1.6)); }
    else if (end === 'parry') { hud.call('ĐẨY RA!', ours ? 'coral' : 'gold', true); s.board(16); rig.kick(0.5); this.later(0.4, () => this.say(g.id, pick(SHOT_SAY.parry), 1.7)); }
    else if (end === 'block') { const q = m.men[S.blocker]!; hud.call('CHẮN ĐƯỢC!', ours ? 'coral' : 'gold', true); s.bonk(); s.boing(); rig.kick(0.5); emotes.pop('star', this.head(q.id), 0.6, { size: 0.8, dy: -0.4 }); this.later(0.4, () => this.say(q.id, pick(SHOT_SAY.block), 1.9)); }
    else if (end === 'wide') { hud.call(S.aimY > 3 ? 'LÊN TRỜI RỒI!' : 'TRẬT RỒI!', '', true); s.groan(); this.later(0.4, () => this.say(p.id, pick(SHOT_SAY.wide), 1.9)); this.loa(this.away?.wide ?? LOA.wide, false); }
  }

  // ---------- đạo cụ của tuyệt chiêu ----------
  /** Hướng từ một điểm tới ống kính, để đạo cụ luôn quay mặt ra cho người xem thấy. */
  private toCam(x: number, z: number): [number, number] { const c = this.st.rig.cam.position, d = Math.hypot(c.x - x, c.z - z) || 1; return [(c.x - x) / d, (c.z - z) / d]; }
  private hold(id: Parameters<PropBox['get']>[0], who: number, dur: number, y: number, z: number, o: { wait?: number; x?: number; tilt?: number; size?: number } = {}): void {
    this.during(dur, (t, k) => { const q = this.st.props.get(id), p = this.m.men[who] ?? this.st.ref()!, b = this.st.body(who), s = Math.sin(p.heading), c = Math.cos(p.heading), f = Math.min(1, t / 0.14) * Math.min(1, (1 - k) * dur / 0.16), x = o.x ?? 0; const px = b.x + s * z + c * x, pz = b.z + c * z - s * x, [cx, cz] = this.toCam(px, pz); q.position.set(px, b.y + y, pz); q.rotation.set(o.tilt ?? 0, Math.atan2(cx * 0.8 + s * 0.4, cz * 0.8 + c * 0.4), 0.12, 'YXZ'); q.scale.setScalar(Math.max(0.01, f * (o.size ?? 1))); }, () => this.st.props.hide(id), o.wait ?? 0);
  }
  private windup(v: MoveId, p: Man): void {
    if (windupStunt(this.kit, v, p)) return; const { props, sound: s, fx, rig, emotes } = this.st;
    if (v === 'trongtruong') { const x = p.x - Math.sin(p.heading) * 0.2 + Math.cos(p.heading) * 1.15, z = p.z - Math.cos(p.heading) * 0.2 - Math.sin(p.heading) * 1.15; this.during(1.5, (t) => { const o = props.get('drum'); o.position.set(x, 0, z); o.rotation.y = p.heading; o.scale.setScalar(1 + 0.16 * Math.max(0, Math.sin(t * 18)) * Math.exp(-((t * 2.9) % 1) * 5)); }, () => props.hide('drum')); for (let i = 0; i < 3; i++) this.later(i * 0.33, () => { s.bigDrum(); rig.kick(0.4); fx.impact(x, 0.9, z, 0.3, true); }); for (const q of this.m.men) if (q.side !== p.side && !isGk(q) && goalDist(p) > 0 && Math.hypot(q.x - p.x, q.z - p.z) < 16) emotes.pop('note', this.head(q.id), 1.5, { size: 0.36 }); }
    else if (v === 'giochuong') { s.gust(); this.during(1.6, () => this.leaves(p.x, p.z, 2)); } else if (v === 'daumay') { s.horn(); this.during(1.1, () => fx.dust(p.x - Math.sin(p.heading) * 0.4, p.z - Math.cos(p.heading) * 0.4, 1, 0, 0, 1.9)); } else if (v === 'trechuyen') s.bell(); else s.slideUp(true, 0.8);
  }
  private leaves(x: number, z: number, n: number): void { for (let i = 0; i < n; i++) this.st.fx.leaf(x + (Math.random() - 0.5) * 9, 0.4 + Math.random() * 2.6, z + (Math.random() - 0.5) * 7); }

  private stunt(v: MoveId, a: Man, d: Man | null, to: Man | null): void {
    const { props, sound: s, fx, emotes, rig, ball } = this.st;
    if (!playStunt(this.kit, v, a, d, to)) switch (v) {
      case 'vochuoi': { const x = d ? d.x : a.x, z = d ? d.z : a.z, x0 = a.x, z0 = a.z, fly = this.m.duel?.win === 'a'; s.pop(3); this.during(2.3, (t) => { const o = props.get('banana'), k = clamp01(t / 0.2), u = fly && t > 0.24 ? t - 0.24 : 0; o.scale.setScalar(1.25); o.position.set(lerp(x0, x, k), 0.02 + 0.9 * Math.sin(Math.PI * k) + Math.max(0, u * 6.4 - u * u * 6.6), lerp(z0, z, k)); o.rotation.set(u * 9, 0, u * 7); }, () => props.hide('banana')); break; }
      case 'bongma': s.slideUp(false, 1.1); emotes.pop('puff', this.head(a.id), 0.7, { size: 0.7, dy: -0.5 }); this.during(1.5, (_, k) => this.st.flash(a.id, 0.72 * (1 - smooth(0.75, 1, k)) * (0.85 + 0.15 * Math.sin(k * 60))), () => this.st.flash(a.id, 0)); break;
      case 'cheodo': this.kit.role(a.id, 'row', 1.4); s.splash(); this.during(1.12, (t) => { const o = props.get('boat'), b = this.st.body(a.id); o.position.set(b.x, 0.02 + 0.03 * Math.sin(t * 12), b.z); o.rotation.set(0.05 * Math.sin(t * 9), a.heading, 0.06 * Math.sin(t * 7), 'YXZ'); o.scale.setScalar(Math.min(1, t / 0.12)); if (Math.random() < 0.7) fx.dust(b.x + (Math.random() - 0.5), b.z + (Math.random() - 0.5), 1, 0, 0, 1.1); }, () => { props.hide('boat'); this.part = null; }); break;
      case 'tausuot': s.horn(); this.during(1.2, () => { const b = this.st.body(a.id); fx.dust(b.x, b.z, 2, 0, 0, 2.1); }); break;
      case 'thutay': if (d) this.hold('letter', d.id, 2.6, 1.12, 0.34, { wait: 0.15, tilt: -0.7, size: 1.2 }); s.pop(4); break; case 'chuyentau': if (d) this.hold('ticket', d.id, 2.6, 1.12, 0.34, { wait: 0.15, tilt: -0.7, size: 1.3 }); s.bell(); break;
      case 'noinhieu': ['Rồi con mèo nó…', 'Xong bà ngoại tao…', 'Mà mày biết không…'].forEach((t, i) => this.later(0.7 + i * 0.6, () => this.say(a.id, t, 0.7, 'tiny'))); break;
      case 'cuacuon': { const x = a.x + Math.sin(a.heading) * 0.62, z = a.z + Math.cos(a.heading) * 0.62; this.during(1.9, (t) => { const o = props.get('shutter'), k = smooth(0, 0.18, t), u = smooth(1.55, 1.9, t); const [cx, cz] = this.toCam(x, z); o.position.set(x, 3.1 * (1 - k) + 3.1 * u, z); o.rotation.y = Math.atan2(cx * 0.75 + Math.sin(a.heading) * 0.75, cz * 0.75 + Math.cos(a.heading) * 0.75); o.scale.setScalar(1); }, () => props.hide('shutter')); this.later(0.17, () => { s.clang(); rig.kick(0.7); fx.dust(x, z, 9, 0, 0, 1.5); }); break; }
      case 'xinmieng': if (d) this.hold('bread', d.id, 2.3, 1.12, 0.26, { wait: 0.25, size: 1.15 }); emotes.pop('bread', this.head(a.id), 1.2, { size: 0.5 }); break; case 'dungluat': this.hold('book', a.id, 2, 1.5, 0.36, { x: -0.28, size: 1.15 }); s.whistle(1); break;
      case 'giuco': { const [cx, cz] = this.toCam(a.x, a.z), x = a.x + cx * 0.75 + Math.sin(a.heading) * 0.75, z = a.z + cz * 0.75 + Math.cos(a.heading) * 0.75; this.during(2.5, (t, k) => { const o = props.get('sign'); o.position.set(x, -1.4 * (1 - smooth(0, 0.16, t)) - 1.4 * smooth(0.93, 1, k), z); o.rotation.y = Math.atan2(cx, cz); }, () => props.hide('sign')); s.pop(0); this.later(0.15, () => s.thud()); break; }
      case 'soatve': this.hold('ticket', a.id, 1.8, 1.35, 0.5, { size: 1.5 }); s.bell(); break;
      case 'luoi': case 'barie': { const S = this.m.shot, sd = dirOf(a.side), gx = -sd * (PITCH.hl - 0.9); if (v === 'barie') { s.bell(); this.during(2.6, (t) => { const o = props.get('barrier'), k = smooth(0.1, 0.55, t); o.position.set(gx, 1.05, sd * -3.2 * -1); o.rotation.set(0, sd > 0 ? Math.PI / 2 : -Math.PI / 2, 0); o.rotation.z = (1 - k) * 1.45; o.scale.set(1.35, 1.35, 1.35); }, () => props.hide('barrier')); } else this.during(2.4, (t) => { const o = props.get('net'), k = smooth(0.25, 0.6, t), z = S ? clamp(S.aimZ * 0.7, -1.8, 1.8) : 0; o.position.set(gx + sd * 0.5, 1.2, z); o.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; o.scale.set(k + 0.01, k + 0.01, 1); }, () => props.hide('net')); this.say(a.id, pick(MOVE_SAY[v].say), 1.6, 'yell'); break; }
      case 'giaybay': { const S = this.m.shot!, g = this.m.men[S.gk]!, sx = a.x, sz = a.z, won = S.end === 'goal'; this.during(3, (t) => { const o = props.get('shoe'), S2 = this.m.shot, k = S2 && S2.eta < 8 ? clamp01(S2.flyT / S2.eta) : S2 ? 0 : 1, hx = won ? g.x + dirOf(g.side) * 0.35 : g.x + dirOf(g.side) * 2.4, hy = won ? 1.25 : 0.06; o.scale.setScalar(1.35); o.position.set(lerp(sx, hx, k), lerp(0.4, hy, k) + Math.sin(Math.PI * k) * 1.5, lerp(sz, won ? g.z : g.z + 1.4, k)); o.rotation.set(k < 1 ? t * 16 : 0, t * 5 * (k < 1 ? 1 : 0), 0); }, () => props.hide('shoe'), 0.2); this.later(1.1, () => { if (won) this.say(g.id, MOVE_SAY.giaybay.back[0]!, 2); }); break; }
      case 'giochuong': this.during(1.6, () => this.leaves(ball.x, ball.z, 2)); s.gust(); break; case 'daumay': this.during(1.3, () => fx.dust(ball.x, ball.z, 1, 0, 0, 2.2)); break;
      case 'trechuyen': for (let i = 0; i < 5; i++) this.later(0.4 + i * 0.22, () => s.tick()); emotes.pop('zzz', this.head(a.id), 1.4, { size: 0.36 }); break; case 'trongtruong': s.bell(); break;
    }
    if (d && (MOVES[v].kind === 'shot') && this.m.shot?.end === 'goal' && v !== 'giaybay') { const g = d.id; this.later(1.6, () => this.say(g, pick(MOVE_SAY[v].back), 2)); }
  }

  // ---------- chuyện bên lề ----------
  private chatter(real: number): void {
    const m = this.m; if (m.phase !== 'play' || this.talk) return; this.chatT -= real; this.loaIn -= real;
    if (this.chatT <= 0) { this.chatT = 7 + Math.random() * 8; const near = m.men.filter((p) => !p.gag && p.id !== this.pad.active && p.id !== m.ball.owner && !isGk(p) && Math.hypot(p.x - m.ball.x, p.z - m.ball.z) < 15); if (near.length) { const p = near[Math.floor(Math.random() * near.length)]!; this.say(p.id, pick(p.side === 0 ? (this.away ? CHAT_AWAY : CHAT) : this.away?.chat ?? this.voice.chat), 2.3, 'tiny'); } }
    if (this.loaIn <= 0) this.loa(this.away && Math.random() < 0.55 ? this.away.idle : LOA.idle, false);
  }
  /** Mỗi mẹo chỉ hiện trong trận đầu, đúng lúc cần dùng. */
  private teach(real: number): void {
    const m = this.m, h = this.st.hud, t = this.st.device() === 'touch', g = this.ui.keys; this.tipT -= real; if (this.tipT > 0 || m.phase !== 'play' || this.talk) return; const us = this.me, me = m.men[this.pad.active]!, own = m.ball.owner >= 0 ? (m.men[m.ball.owner]!.side === us ? 0 : 1) : -1;
    const tip = (i: number, text: string): boolean => { if (this.tips & (1 << i)) return false; this.tips |= 1 << i; this.tipT = 5; h.hint(text, 4600); try { localStorage.setItem('bengio.tips2', String(this.tips)); } catch { /* bỏ qua */ } return true; };
    const foe = m.men.some((q) => q.side !== us && !q.gag && !isGk(q) && Math.hypot(q.x - me.x, q.z - me.z) < 4.5), off = m.stopMode === 'off';
    if (own === 0 && goalDist(me) < 26) { if (!tip(3, t ? (off ? 'Giữ SÚT tới vùng xanh rồi thả, đẩy cần lên xuống để chọn góc' : 'Chạm SÚT để chọn thẻ, hoặc giữ tới vùng xanh rồi thả để sút luôn') : `Chạm ${g.shoot} để chọn thẻ, giữ tới vùng xanh rồi thả để sút luôn`)) tip(7, t ? 'Đang giữ SÚT: kéo ngang là cứa lòng, kéo lên là lốp' : `Đang giữ ${g.shoot}: thêm ${g.r2} là cứa lòng, thêm ${g.l1} là lốp`); }
    else if (own === 0) { if (!tip(0, t ? 'Kéo cần để chạy, kéo hết cỡ là bứt tốc' : 'Giữ nút bứt tốc để chạy nhanh, đi chậm thì khó mất bóng')) if (!tip(1, t ? 'Chạm CHUYỀN là chuyền gần, giữ lâu hơn là chuyền xa' : `Chạm ${g.pass} là chuyền gần, giữ lâu hơn là chuyền xa`)) if (!(foe && tip(4, t ? 'Đối thủ áp tới: vuốt nhanh ở nửa phải màn hình để qua người' : 'Đối thủ áp tới: phím cách hoặc cần phải để qua người'))) tip(5, t ? 'CHỌC KHE: bóng tới khoảng trống trước mặt đồng đội' : `${g.through}: chọc khe vào khoảng trống trước mặt đồng đội`); }
    else if (own === 1) { if (!tip(2, t ? 'Giữ ÁP SÁT để đuổi bóng, bấm ĐỔI để đổi người' : `Giữ ${g.pass} để áp sát, ${g.l1} để đổi người`)) if (!tip(6, t ? 'XOẠC để cướp bóng, trượt thì nằm sân. GỌI KÈM để kêu thêm một người' : `${g.lob} để xoạc, giữ ${g.shoot} để kêu thêm một người áp sát`)) tip(8, t ? 'Vuốt ở nửa phải màn hình để đổi sang người ở hướng đó' : 'Hất cần phải để đổi sang người ở hướng đó'); }
  }

  private interval(why: 'half' | 'full' | 'extra' | 'pens'): void {
    const m = this.m, ui = this.ui, won = winner(m), us = won === this.me ? 1 : 0, them = won === foe(this.me) ? 1 : 0, duo = this.duo !== null; ui.quiet(); this.loa(why === 'half' ? LOA.half : why === 'extra' ? LOA.extra : why === 'pens' ? LOA.pens : won === 0 ? LOA.fullWin : won === 1 ? LOA.fullLose : LOA.fullDraw); this.label = why;
    if (why !== 'full') { setTimeout(() => { if (this.m === m && this.label === why) ui.rest(why === 'half' ? 'Hết hiệp một' : why === 'pens' ? 'Vẫn hòa! Năm quả định đoạt' : 'Hòa! Ai ghi trước là thắng', why === 'half' ? 'HIỆP HAI' : why === 'pens' ? 'LUÂN LƯU' : 'HIỆP PHỤ', m, null, [], this.me); }, 1500); return; }
    this.ended = true; const W = this.st.done(m); if (us > them) { this.st.sound.drums(); this.st.sound.roar(1, 2.5); this.st.heat(2); }
    const title = duo ? (us > them ? 'Bạn thắng rồi!' : us < them ? 'Thua rồi, phục thù không?' : 'Hòa nhau!') : us > them ? 'Bến Gió thắng!' : us < them ? 'Thua rồi, đá lại nha?' : 'Hòa nhau!';
    // Đá nhanh mà hòa thì mời đá luân lưu cho ra lẽ
    const even = !W && !duo && won === -1; if (even) { this.ended = false; this.label = 'pens'; }
    const board = () => { if (this.m !== m) return; ui.rest(W?.title ?? title, W?.go ?? (even ? 'LUÂN LƯU' : 'ĐÁ LẠI'), m, W ? W.back ?? null : duo ? 'Về phòng chờ' : 'Về màn hình chính', W?.notes ?? [], this.me); };
    // Hết trận thì hai đội bắt tay cà khịa thêm vài câu; vô địch thì có màn nâng cúp
    setTimeout(() => { if (this.m !== m) return; if (us === them) { board(); return; } ui.wipe(); this.scene(won === 0 ? this.away?.won ?? this.voice.won : this.away?.lost ?? this.voice.lost, () => { if (!W?.champion) { board(); return; } this.trophy(board); }, true); this.st.rig.cut('talk'); }, 2300);
  }
  /** Màn nâng Cúp Trái Dừa Vàng. */
  private trophy(then: () => void): void {
    const m = this.m, { props, fx, sound: s } = this.st; this.scene(FINALE, () => { this.part = null; this.st.rig.crown = 0; props.hide('cupGold'); then(); }); this.st.rig.crown = 1; this.st.rig.cut('talk'); s.sting(true); s.drums(); s.roar(1, 4); this.st.heat(3); this.kit.role(0, 'lift', 60);
    this.during(60, (t) => { const o = props.get('cupGold'), b = this.st.body(0), h = m.men[0]!.heading; o.position.set(b.x + Math.sin(h) * 0.06, b.y + 1.98, b.z + Math.cos(h) * 0.06); o.rotation.y = t * 1.4; o.scale.setScalar(1.25); if (Math.random() < 0.12) fx.confetti((Math.random() - 0.5) * 6, -1.5, 3, Math.random() < 0.5 ? 0.3 : -0.3); }, () => props.hide('cupGold'));
  }
  /** Bấm nút lớn trên bảng kết quả. Trả về true nếu trận đã xong hẳn. */
  go(): boolean {
    if (this.ended) return true; const why = this.label; if (why !== 'half' && why !== 'extra' && why !== 'pens') return false; this.label = ''; const m = this.m, on = () => { if (why === 'pens') { startPens(m); return; } secondHalf(m); this.st.rig.cut('play'); this.loa(why === 'half' ? LOA.second : LOA.third); };
    this.both(() => { if (why !== 'half') { on(); return; } this.scene(this.one([...(this.away ? [this.away.half, this.away.half] : []), ...this.voice.half, this.one(HALF_HOME)]), on); this.st.rig.cut('talk'); }); return false;
  }
  /** Đang diễn một màn đối đáp. */
  get talking(): boolean { return this.talk !== null; }
  /** Bỏ qua màn đối đáp sau trận khi người chơi đã rời sân. */
  get finished(): boolean { return this.ended; }
}
const LOW = new Set(['bum', 'bounce', 'face', 'slip', 'flip', 'split', 'slide', 'dive', 'early', 'smother']);
const $foe = (on: boolean): void => { document.getElementById('foe')!.classList.toggle('on', on); };
