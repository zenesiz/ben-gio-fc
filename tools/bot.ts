import { ATK, BEATS, DEF, KEEP, PERSONA, SHOTS, type Cmd } from '../src/data/squads.ts';
import { canShoot } from '../src/sim/match/shots.ts';
import { dirOf, foe, goalDist, type Match, type Side } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';

type Real = Exclude<Cmd, 'move'>;
/** Người chơi giả: chạy về phía khung thành, chuyền khi bị áp sát, đọc câu "khịa" theo tính cách. skill 0..1. */
export class Bot {
  private t = 0; private wait = 0; private out: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false }; private readonly skill: number; private readonly rnd: () => number;
  constructor(skill: number, rnd: () => number) { this.skill = skill; this.rnd = rnd; }
  private read(m: Match, list: readonly Real[], id: number, tell: Cmd): number {
    if (this.rnd() > this.skill) return Math.floor(this.rnd() * 3);
    const h = PERSONA[m.men[id]!.cap.persona].honest, guess = (h > 0.5 ? tell : (Object.keys(BEATS) as Real[]).find((c) => c !== tell && (ATK.includes(c as never) === ATK.includes(tell as never)) && (DEF.includes(c as never) === DEF.includes(tell as never)) && (SHOTS.includes(c as never) === SHOTS.includes(tell as never)) && KEEP.includes(c as never) === KEEP.includes(tell as never))!) as Real;
    return Math.max(0, list.findIndex((c) => BEATS[c] === guess));
  }
  step(m: Match, dt: number): Input {
    const h = m.human as Side, i = this.out; this.t -= dt;
    if (m.phase === 'duel' && m.duel!.stage === 'choose' && m.duel!.user === h) { this.wait += dt; if (this.wait > 0.8) { this.wait = 0; const D = m.duel!, mine = m.men[D.a]!.side === h; m.pick = m.spirit[h] > 60 && this.rnd() < 0.5 ? 3 : this.read(m, mine ? ATK : DEF, mine ? D.d : D.a, D.tell); } return { ...i, shoot: false, pass: false }; }
    if (m.phase === 'shot') { const S = m.shot!; if (S.stage === 'choose' && S.t > 0.8) m.pick = m.spirit[h] > 50 && this.rnd() < 0.6 ? 3 : this.read(m, m.men[S.by]!.side === h ? SHOTS : KEEP, m.men[S.by]!.side === h ? S.gk : S.by, S.tell); else if (S.stage === 'wind' && S.t > 1.05 * (0.8 + (this.rnd() - 0.5) * (1 - this.skill) * 0.8)) m.tapped = true; return { ...i, shoot: false, pass: false }; }
    if (this.t > 0) return i; this.t = 0.18; const me = m.men[m.active]!, b = m.ball, s = dirOf(h); i.shoot = i.pass = false; i.sprint = me.stam > 0.3;
    if (b.owner === me.id) {
      let z = -me.z / Math.max(10, goalDist(me)), near = 9; for (const q of m.men) if (q.side !== h && !q.gag) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < near) { near = d; if (d < 6) z -= Math.sign(q.z - me.z) * 0.7; } }
      i.mx = s; i.mz = z; if (canShoot(me) && goalDist(me) < 21 && this.rnd() < 0.35) i.shoot = true; else if (near < 4 && this.rnd() < 0.4) { i.pass = true; i.mz = -Math.sign(me.z || 1) * this.rnd(); }
    } else if (b.owner >= 0 && m.men[b.owner]!.side === foe(h)) { i.mx = i.mz = 0; i.pass = true; if (Math.hypot(me.x - b.x, me.z - b.z) > 14) { i.shoot = !m.prev.shoot; } } else { i.mx = i.mz = 0; }
    return i;
  }
}
