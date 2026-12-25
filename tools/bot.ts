import { ATK, BEATS, CATCH, DEF, GUESS, KEEP, PERSONA, SHOTS, SPOT, type Cmd, type GuessCmd, type RingCmd, type SpotCmd } from '../src/data/squads.ts';
import { canShoot } from '../src/sim/match/shots.ts';
import { dirOf, foe, goalDist, sits, type KickKey, type Match, type Side } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';

type Real = RingCmd;
const blank = (): Input => ({ mx: 0, mz: 0, sprint: false, shoot: false, pass: false, through: false, lob: false, mod: false, curl: false, slide: false, swap: false, call: false, keeper: false, fx: 0, fz: 0, fn: 0 });
/**
 * Người chơi giả: chạy về phía khung thành, chuyền khi bị áp sát, đọc câu "khịa" theo tính cách. skill 0..1.
 * `pro` là mức dùng các thao tác nâng cao (canh lực, qua người, xoạc, chọc khe): 0 thì chỉ bấm hai nút cơ bản.
 */
export class Bot {
  private t = 0; private wait = 0; private out = blank(); private readonly skill: number; private readonly rnd: () => number; private readonly pro: number;
  private hold: { key: KickKey; left: number } | null = null; private dodge = 0;
  private readonly side: Side;
  constructor(skill: number, rnd: () => number, pro = 0, side: Side = 0) { this.skill = skill; this.rnd = rnd; this.pro = pro; this.side = side; }
  private read(m: Match, list: readonly Real[], id: number, tell: Cmd): number {
    if (m.human === 2 || this.rnd() > this.skill) return Math.floor(this.rnd() * 3);
    const h = PERSONA[m.men[id]!.cap.persona].honest, guess = (h > 0.5 ? tell : (Object.keys(BEATS) as Real[]).find((c) => c !== tell && (ATK.includes(c as never) === ATK.includes(tell as never)) && (DEF.includes(c as never) === DEF.includes(tell as never)) && (SHOTS.includes(c as never) === SHOTS.includes(tell as never)) && KEEP.includes(c as never) === KEEP.includes(tell as never))!) as Real;
    return Math.max(0, list.findIndex((c) => BEATS[c] === guess));
  }
  /** Phạt đền: tin hay không tin câu khịa tùy tính người nói, rồi bay về góc đó hoặc sút né ra. */
  private spot(m: Match, id: number, tell: Cmd, shooting: boolean): number {
    if (m.human === 2 || this.rnd() > this.skill) return Math.floor(this.rnd() * 3); const trust = PERSONA[m.men[id]!.cap.persona].honest > 0.5;
    if (!shooting) { const hit = trust ? tell : SPOT.filter((c) => c !== tell)[Math.floor(this.rnd() * 2)]!; return GUESS.findIndex((c) => CATCH[c] === hit); }
    const shut = CATCH[tell as GuessCmd]; return trust ? SPOT.indexOf(SPOT.filter((c) => c !== shut)[Math.floor(this.rnd() * 2)]!) : SPOT.indexOf(shut as SpotCmd);
  }
  private flick(x: number, z: number): void { this.out.fx = x; this.out.fz = z; this.out.fn!++; }
  step(m: Match, dt: number): Input {
    const h = this.side, P = m.pads[h]!, i = this.out, free = { shoot: false, pass: false, through: false, lob: false }; this.t -= dt;
    if (m.phase === 'duel' && m.duel!.stage === 'choose' && sits(m.duel!.user, h)) { this.hold = null; this.wait += dt; if (this.wait > 0.8) { this.wait = 0; const D = m.duel!, mine = m.men[D.a]!.side === h; P.pick = m.spirit[h] > 60 && this.rnd() < 0.5 ? 3 : this.read(m, mine ? ATK : DEF, mine ? D.d : D.a, D.tell); } return { ...i, ...free }; }
    if (m.phase === 'shot') { this.hold = null; const S = m.shot!; if (S.live) return { ...i, ...free }; if (S.stage === 'choose' && S.t > 0.8) P.pick = m.spirit[h] > 50 && this.rnd() < 0.6 ? 3 : S.pen ? this.spot(m, m.men[S.by]!.side === h ? S.gk : S.by, S.tell, m.men[S.by]!.side === h) : this.read(m, m.men[S.by]!.side === h ? SHOTS : KEEP, m.men[S.by]!.side === h ? S.gk : S.by, S.tell); else if (S.stage === 'wind' && S.t > 1.05 * (0.8 + (this.rnd() - 0.5) * (1 - this.skill) * 0.8) && S.tap[m.men[S.by]!.side === h ? 0 : 1] < 0) P.tap = Math.min(1, S.t / 1.05); return { ...i, ...free }; }
    const me = m.men[P.active]!, b = m.ball, s = dirOf(h);
    // Thấy đối thủ lấy đà xoạc thì vuốt né sau một nhịp phản xạ
    if (this.pro > 0 && b.owner === me.id) { const w = m.men.find((q) => q.side !== h && (q.wind > 0 || (q.tackle && !q.tackle.hit)) && Math.hypot(q.x - me.x, q.z - me.z) < 3.8); if (w) { this.dodge += dt; if (this.dodge > 0.26 && this.dodge - dt <= 0.26 && this.rnd() < this.skill * this.pro) { const d = this.rnd() < 0.5 ? 1 : -1; this.flick(Math.cos(me.heading) * d, -Math.sin(me.heading) * d); } } else this.dodge = 0; }
    if (this.hold) { this.hold.left -= dt; if (this.hold.left > 0) { i[this.hold.key] = true; if (b.owner >= 0 && m.men[b.owner]!.side !== h) this.hold = null; return i; } i[this.hold.key] = false; i.mod = i.curl = false; this.hold = null; this.t = 0.2; return i; }
    if (this.t > 0) return i; this.t = 0.18; i.shoot = i.pass = i.through = i.lob = i.slide = i.swap = i.call = i.keeper = i.mod = i.curl = false; i.sprint = me.stam > 0.3; const pro = this.rnd() < this.pro;
    if (b.owner === me.id) {
      let z = -me.z / Math.max(10, goalDist(me)), near = 9; for (const q of m.men) if (q.side !== h && !q.gag) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < near) { near = d; if (d < 6) z -= Math.sign(q.z - me.z) * 0.7; } }
      i.mx = s; i.mz = z; const keep = (key: KickKey, sec: number) => { this.hold = { key, left: sec }; i[key] = true; };
      if (canShoot(me) && goalDist(me) < 21 && this.rnd() < 0.35) { if (pro) { i.mz = this.rnd() < 0.5 ? -0.8 : 0.8; i.mx = s * 0.6; i.curl = goalDist(me) > 13 && this.rnd() < 0.4; keep('shoot', 0.69 + (this.rnd() - 0.5) * (1.1 - this.skill) * 0.6); } else i.shoot = true; }
      else if (pro && near < 2.9 && near > 1.2 && this.rnd() < 0.45) { const d = this.rnd() < 0.5 ? 1 : -1; this.flick(Math.cos(me.heading) * d, -Math.sin(me.heading) * d); }
      else if (pro && Math.abs(me.z) > 12 && me.x * s > 28 && this.rnd() < 0.4) keep('lob', 0.3 + this.rnd() * 0.4);
      else if (pro && this.rnd() < 0.09) keep('through', 0.12 + this.rnd() * 0.4);
      else if (near < 4 && this.rnd() < 0.4) { i.mz = -Math.sign(me.z || 1) * this.rnd(); if (pro) { i.mod = this.rnd() < 0.3; keep('pass', 0.1 + this.rnd() * 0.3); } else i.pass = true; }
    } else if (b.owner >= 0 && m.men[b.owner]!.side === foe(h)) {
      i.mx = i.mz = 0; i.pass = true; const d = Math.hypot(me.x - b.x, me.z - b.z); if (d > 14) { i.pass = false; i.swap = !P.prev.swap; } if (pro) { i.call = d < 14; if (d > 1.8 && d < 3.3 && this.rnd() < 0.14) i.slide = true; if (goalDist({ x: b.x, z: b.z, side: foe(h) }) < 15) i.keeper = this.rnd() < 0.4; }
    } else { i.mx = i.mz = 0; if (pro && b.y > 1.5 && goalDist(me) < 16) i.shoot = this.rnd() < 0.5; }
    return i;
  }
}
