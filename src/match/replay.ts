import type { Expr } from '../character/face.ts';
import type { GagView } from '../character/gags.ts';
import { PITCH } from '../sim/constants.ts';
import { clamp01 } from '../sim/math.ts';
import { CHEER, dirOf, isGk, type Man, type Match } from '../sim/match/state.ts';
import type { Ball, KickAction, SimEvent } from '../sim/types.ts';
import type { Take } from '../render/cameraRig.ts';

/** Một cầu thủ ở một nhịp: đủ để dựng lại dáng người mà không cần chạy lại trận. */
export interface Still { x: number; z: number; heading: number; speed: number; phase: number; turn: number; accel: number; actT: number; trapT: number; hug: boolean; kick: KickAction | null; gag: GagView | null; mood: Expr }
/** Cả sân ở một nhịp. `cut` là nhịp vừa có người hoặc bóng nhảy chỗ, phim không được vắt qua đó. */
export interface Cell { men: Still[]; ball: Ball; cut: boolean; kick: number; by: number; net: number }
/** Một góc quay: chiếu từ nhịp nào tới nhịp nào, trong bao nhiêu giây. */
interface Leg { from: number; to: number; dur: number; take: Take }

const LEN = 320, STEP = 1 / 60;
const blank = (): Still => ({ x: 0, z: 0, heading: 0, speed: 0, phase: 0, turn: 0, accel: 0, actT: 0, trapT: 9, hug: false, kick: null, gag: null, mood: 'neutral' });

/** Cuộn băng: lúc nào cũng nhớ hơn năm giây vừa đá, ghi đè lên chính nó. */
export class Tape {
  private readonly ring: Cell[]; private n = 0; private torn = true; /** Nhịp bóng qua vạch vôi; -1 là chưa có. */ private goal = -1;
  constructor(size: number) { this.ring = Array.from({ length: LEN }, () => ({ men: Array.from({ length: size }, blank), ball: {} as Ball, cut: false, kick: 0, by: -1, net: 0 })); }
  clear(): void { this.n = 0; this.torn = true; this.goal = -1; }
  at(k: number): Cell { return this.ring[k % LEN]!; }

  /** Ghi một nhịp mô phỏng. Lúc đứng chờ chọn thẻ thì không ghi, nên phim chạy thẳng từ pha dẫn bóng sang cú sút. */
  push(m: Match, hits: readonly SimEvent[], gag: (p: Man) => GagView | null, mood: (p: Man) => Expr): void {
    const S = m.shot, D = m.duel; if (m.phase === 'goal' ? m.phaseT > 0.62 : m.phase !== 'play' && m.phase !== 'shot' && m.phase !== 'duel') { if (m.phase !== 'goal') { this.torn = true; this.goal = -1; } return; }
    if ((D && D.user >= 0 && D.stage !== 'act') || (S && !S.live && (S.stage === 'choose' || (S.stage === 'wind' && S.t < 0.7)))) return;
    const c = this.at(this.n), was = this.n ? this.at(this.n - 1) : null, b = m.ball; c.kick = c.net = 0; c.by = m.lastBy; c.cut = this.torn || !was || Math.hypot(b.x - was.ball.x, b.z - was.ball.z) > 1.4 + Math.hypot(b.vx, b.vz) * STEP * 2; this.torn = false;
    for (const e of hits) { if (e.type === 'kick') c.kick = Math.max(0.2, e.kick.power); else if (e.type === 'net') c.net = e.hard; }
    m.men.forEach((p, i) => {
      const s = c.men[i]!, q = was?.men[i]; if (q && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 > 1 && Math.hypot(p.x - b.x, p.z - b.z) < 14) c.cut = true;
      s.x = p.x; s.z = p.z; s.heading = p.heading; s.speed = p.speed; s.phase = p.phase; s.turn = p.turn; s.accel = p.accel; s.actT = p.actT; s.trapT = p.trapT; s.hug = b.owner === i && isGk(p); s.kick = p.kick ? (q?.kick && q.actT <= p.actT && q.kick.done === p.kick.done ? q.kick : { ...p.kick }) : null; s.gag = gag(p); s.mood = mood(p);
    });
    Object.assign(c.ball, b); if (m.phase === 'goal' && this.goal < 0) this.goal = this.n; this.n++;
  }

  /** Dựng phim của bàn thắng vừa ghi: một góc từ xa thấy cả pha bóng, rồi một góc sát khung thành thật chậm. */
  clip(m: Match): Reel | null {
    const G = this.goal, end = this.n - 1; if (G < 0 || end - G < 6) return null; let lo = Math.max(0, this.n - LEN + 2); for (let k = G; k > lo; k--) if (this.at(k).cut) { lo = k; break; }
    let kick = G; while (kick > lo && !this.at(kick).kick) kick--; if (G - lo < 14) return null;
    const total = m.tally[0] + m.tally[1], s = dirOf(this.at(G).ball.x > 0 ? 0 : 1), a = Math.max(lo, kick - 44), b = Math.max(lo, kick - 4, G - 48), B = this.at(Math.max(lo, kick - 1)).ball; let top = 0; for (let k = kick; k <= G; k++) { const q = this.at(k).ball; top = Math.max(top, Math.hypot(q.vx, q.vy, q.vz)); }
    const legs: Leg[] = [{ from: a, to: Math.min(end, G + 14), dur: 2.3, take: total % 2 ? 'side' : 'crane' }, { from: b, to: end, dur: CHEER.end - CHEER.joy - 2.3, take: (['net', 'post', 'top'] as const)[total % 3]! }];
    return new Reel(this, legs, s, this.at(G).ball.z, { x: B.x, z: B.z }, Math.round(top * 3.6), Math.round(Math.hypot(PITCH.hl * s - B.x, B.z)));
  }
}

/** Đoạn phim đang chiếu. Đồng hồ là đồng hồ của trận nên hai máy cùng xem một khung hình. */
export class Reel {
  readonly tape: Tape; private readonly legs: Leg[]; /** Khung thành bị thủng lưới: +1 hoặc -1. */ readonly end: 1 | -1; readonly aimZ: number; readonly spot: { x: number; z: number }; /** Km/giờ và mét, để khoe trên màn hình. */ readonly speed: number; readonly dist: number;
  leg = -1; /** Vị trí đang chiếu, tính bằng nhịp có lẻ. */ now = 0; /** Vừa sang góc mới, các khớp phải dựng lại từ đầu. */ fresh = false; /** Phim vừa trôi thêm bao nhiêu giây của trận. */ dt = 0; private last = -1;
  constructor(tape: Tape, legs: Leg[], end: 1 | -1, aimZ: number, spot: { x: number; z: number }, speed: number, dist: number) { this.tape = tape; this.legs = legs; this.end = end; this.aimZ = aimZ; this.spot = spot; this.speed = speed; this.dist = dist; }
  get take(): Take { return this.legs[Math.max(0, this.leg)]!.take; }
  /** Nhảy tới giây thứ `t` của phim. Trả về các nhịp vừa đi qua, để phát lại tiếng. */
  seek(t: number): Cell[] {
    // Bấm bỏ qua thì đồng hồ trận nhảy cóc: đứng lại ở khung hình cũ, chờ màn quẹt che đi
    if (this.last >= 0 && t - this.last > 0.35) { this.dt = 0; this.fresh = false; return []; } this.last = t;
    let i = 0, at = t; while (i < this.legs.length - 1 && at >= this.legs[i]!.dur) at -= this.legs[i++]!.dur; const L = this.legs[i]!, k = L.from + (L.to - L.from) * clamp01(at / L.dur), was = this.now; this.fresh = i !== this.leg; this.leg = i; this.now = k; this.dt = this.fresh ? 0 : Math.max(0, k - was) * STEP;
    const out: Cell[] = []; if (!this.fresh) for (let n = Math.floor(was) + 1; n <= Math.floor(k); n++) out.push(this.tape.at(n)); return out;
  }
  /** Hai nhịp hai bên khung hình đang chiếu, và tỉ lệ giữa chúng. */
  get pair(): [Cell, Cell, number] { const k = Math.floor(this.now), L = this.legs[Math.max(0, this.leg)]!, next = Math.min(L.to, k + 1), B = this.tape.at(next); return [this.tape.at(k), B.cut ? this.tape.at(k) : B, this.now - k]; }
  /** Các nhịp ngay trước khung hình đầu, để khớp xương kịp vào dáng. */
  lead(n: number): Cell[] { const L = this.legs[Math.max(0, this.leg)]!, k = Math.floor(L.from), out: Cell[] = []; for (let i = n; i > 0; i--) out.push(this.tape.at(Math.max(k, Math.floor(this.now) - i))); return out; }
}
