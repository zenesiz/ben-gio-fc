import type * as THREE from 'three';
import type { Actor } from '../character/actor.ts';
import { Animator, type BodyState } from '../character/animator.ts';
import type { PoseId } from '../character/gags.ts';
import type { Expr } from '../character/face.ts';
import { PITCH, stepLength } from '../sim/constants.ts';
import { clamp, damp, wrap } from '../sim/math.ts';
import { dock, FOUL, tried } from '../sim/match/foul.ts';
import { dirOf, type Match } from '../sim/match/state.ts';

/** Số thứ tự của thầy trong các hàm hỏi "người thứ mấy": đứng sau 22 cầu thủ. */
export const REF_ID = 22;

/**
 * Thầy giám thị Nghiêm. Chỉ có hình, không dính gì tới lõi trận nên mỗi máy tự diễn cũng không lệch:
 * chạy theo bóng ở một khoảng vừa phải, có lỗi thì tới tận nơi hỏi tội, bàn thắng thì ghi vào sổ.
 */
export class Referee {
  readonly ch: Actor; private readonly an = new Animator(REF_ID); x = 3; z = -12; heading = 0; speed = 0; private phase = 0; private vx = 0; private vz = 0;
  private part: { id: PoseId; t: number; dur: number } | null = null; mood: Expr = 'neutral'; private moodT = 0;
  constructor(ch: Actor) { this.ch = ch; }

  /** Diễn một dáng trong chốc lát: thổi còi, ghi sổ, chỉ tay. */
  act(id: PoseId, dur: number, mood: Expr = 'shout'): void { this.part = { id, t: 0, dur }; this.mood = mood; this.moodT = dur; }

  /** Chỗ cần đứng lúc này, và phải nhìn về đâu. */
  private spot(m: Match, talk: boolean): { x: number; z: number; fx: number; fz: number; snap: boolean } {
    const b = m.ball, R = m.restart;
    if (m.phase === 'dead' && R?.foul) { const d = m.men[R.foul.by]!, c = dock(R); return tried(R) ? { x: c.x + 0.95, z: c.z, fx: c.x - 1, fz: c.z, snap: R.t >= FOUL.call } : { x: R.x + 2.4, z: R.z - 2.2, fx: d.x, fz: d.z, snap: false }; }
    if (talk) return { x: 3.4, z: -6.5, fx: 0, fz: 0, snap: true };
    const S = m.shot; if (m.pens || S?.pen) { const s = dirOf(m.pens ? m.pens.side : m.men[S!.by]!.side), pen = m.pens !== null || !S!.blockers.length; return { x: s * (PITCH.hl - (pen ? 9.5 : 17)), z: pen ? -10.5 : b.z > 0 ? -7 : 9, fx: b.x, fz: b.z, snap: true }; }
    if (m.phase === 'goal') return { x: b.x * 0.55, z: b.z * 0.4 - 6, fx: m.men[m.lastBy]!.x, fz: m.men[m.lastBy]!.z, snap: false };
    return { x: clamp(b.x * 0.9 - 5, -44, 44), z: clamp(b.z * 0.72 - 8, -29, 26), fx: b.x, fz: b.z, snap: false };
  }

  update(m: Match, talk: boolean, dt: number, look: THREE.Vector3, ball: THREE.Vector3): void {
    const q = this.spot(m, talk); if (q.snap && Math.hypot(q.x - this.x, q.z - this.z) > 1.2) { this.x = q.x; this.z = q.z; this.vx = this.vz = 0; this.heading = Math.atan2(q.fx - q.x, q.fz - q.z); }
    // Tuổi đã cao nên chạy lạch bạch, tới gần là đi bộ
    const dx = q.x - this.x, dz = q.z - this.z, d = Math.hypot(dx, dz), v = this.part || d < 0.5 ? 0 : clamp(d * 0.85, 0, 6.4), k = damp(3.6, dt); this.vx += ((d ? dx / d : 0) * v - this.vx) * k; this.vz += ((d ? dz / d : 0) * v - this.vz) * k; this.x += this.vx * dt; this.z += this.vz * dt; this.speed = Math.hypot(this.vx, this.vz);
    const h = this.speed > 1.1 ? Math.atan2(this.vx, this.vz) : Math.atan2(q.fx - this.x, q.fz - this.z), was = this.heading; this.heading = wrap(this.heading + clamp(wrap(h - this.heading), -7 * dt, 7 * dt)); if (this.speed > 0.2) this.phase = (this.phase + (this.speed * dt) / (2 * stepLength(this.speed))) % 1;
    if (this.part && (this.part.t += dt) > this.part.dur) this.part = null; this.moodT -= dt; this.an.mood = this.moodT > 0 ? this.mood : 'neutral'; look.set(q.fx, 1.3, q.fz);
    const s: BodyState = { x: this.x, z: this.z, heading: this.heading, speed: this.speed, phase: this.phase, turn: dt > 0 ? wrap(this.heading - was) / dt : 0, accel: 0, kick: null, kickT: 0, trapT: 9, hasBall: false, charge: 0, alert: 0.4, cheer: 0, pose: 0, ...(this.part ? { gag: { id: this.part.id, t: this.part.t, dur: this.part.dur, side: 1, seed: 7 } } : {}) };
    this.an.update(this.ch, s, look, ball, dt);
  }
}
