import * as THREE from 'three';
import { clamp, clamp01, damp, lerp, smooth, wrap } from '../sim/math.ts';
import type { KickAction } from '../sim/types.ts';
import { FOLLOW } from '../sim/world.ts';
import type { Actor } from './actor.ts';
import { LOB, PASS, sample, SHOT, LEAP } from './clips.ts';
import type { Cmd } from '../data/squads.ts';
import type { Expr } from './face.ts';
import { gagPose, stancePose, type GagView, type Lift } from './gags.ts';
import { idle, locomotion } from './locomotion.ts';
import { photoPose, type PhotoId } from './photo.ts';
import { blend, mirror, newPose, P, solve, type Pose } from './pose.ts';

/** Trạng thái một cầu thủ tại thời điểm vẽ, đã nội suy giữa hai bước mô phỏng. */
export interface BodyState {
  x: number; z: number; heading: number;
  speed: number; phase: number; turn: number; accel: number;
  kick: KickAction | null; kickT: number;
  trapT: number;
  hasBall: boolean;
  charge: number;
  alert: number;
  /** Ăn mừng: 0 là không, 1 là hết cỡ. */
  cheer: number;
  /** Dáng chụp hình ở màn chính: gác chân lên bóng, tay chống hông. */
  pose: number;
  /** Trò hài đang diễn, dáng khịa khi đối mặt, và tay ôm bóng của thủ môn. */
  gag?: GagView | null; stance?: Cmd | null; hug?: number; /** Dáng chụp ảnh chung ở màn hình chính. */ photo?: PhotoId;
}

const D = Math.PI / 180;
const HUG: [number, number][] = [[P.Lw, 42], [P.La, 6], [P.Le, 88], [P.Lt, 34], [P.Rw, 42], [P.Ra, 6], [P.Re, 88], [P.Rt, 34]];
const L: Lift = { pitch: 0, roll: 0, yaw: 0, y: 0, z: 0 };
const A = newPose(), I = newPose(), K = newPose(), M = newPose();

export class Animator {
  private readonly pose: Pose = newPose();
  private t: number;
  private lean = 0;
  private roll = 0;
  private yaw = 0;
  private pitch = 0;
  private readonly sway = new THREE.Vector3();
  private readonly swayV = new THREE.Vector3();
  private lastSpeed = 0;
  private lock = { on: false, x: 0, z: 0 };
  private blinkIn = 1.5;
  private blinkFor = 0;
  private cheerT = 0;
  private stanceK = 0;
  private stanceCmd: Cmd = 'stand';
  mood: Expr = 'neutral';

  constructor(seed = 0) { this.t = seed * 7.3; this.blinkIn = 0.6 + ((seed * 0.37) % 1) * 3; }

  update(ch: Actor, s: BodyState, look: THREE.Vector3, ball: THREE.Vector3, dt: number): void {
    this.t += dt;
    const { rig } = ch, o = this.pose, v = s.speed;
    const go = smooth(0.12, 1.1, v);
    idle(rig, this.t, I, s.alert);
    if (go > 0) { locomotion(rig, s.phase, Math.max(v, 0.5), A); blend(I, A, go, o); } else o.set(I);

    // Bốc người khi tăng tốc, ngả ra khi hãm
    this.lean += (clamp(s.accel * 0.02, -0.34, 0.26) - this.lean) * damp(9, dt);
    o[P.hp]! += this.lean * 0.6; o[P.sp]! += this.lean * 0.4; o[P.np]! -= this.lean * 0.6;
    if (this.lean < 0) { o[P.hy]! += this.lean * 0.2; o[P.La]! -= this.lean * 0.9; o[P.Ra]! -= this.lean * 0.9; }
    // Nghiêng người vào cua
    this.roll += (clamp(v * s.turn * 0.02, -0.4, 0.4) - this.roll) * damp(9, dt);

    if (s.hasBall && !s.kick) {
      // Dang tay giữ thăng bằng khi có bóng
      o[P.La]! += 0.12 * go; o[P.Ra]! += 0.12 * go;
    }
    if (s.charge > 0) {
      const c = smooth(0, 0.4, s.charge);
      o[P.La]! += 0.3 * c; o[P.Ra]! += 0.42 * c; o[P.hy]! -= 0.025 * c; o[P.hp]! += 0.07 * c;
    }
    if (s.trapT < 0.24 && !s.kick) this.reach(o, s, ball, Math.sin((Math.PI * s.trapT) / 0.24) * 0.75);
    if (s.kick) this.kick(ch, o, s, s.kick, ball); else this.lock.on = false;
    if (s.cheer > 0) { this.cheer(ch, o, s.cheer, go); this.cheerT += dt * (1 - go); } else this.cheerT = 0;
    if (s.pose > 0) this.swagger(o, s.pose, ch.rig.ankleY - 0.085); if (s.photo) photoPose(s.photo, this.t, ch.rig.ankleY, o);
    L.pitch = L.roll = L.yaw = L.y = L.z = 0; let g = 0;
    this.stanceK += ((s.stance ? 1 : 0) - this.stanceK) * damp(12, dt); if (s.stance) this.stanceCmd = s.stance;
    if (this.stanceK > 0.01) stancePose(rig, this.stanceCmd, this.t, this.stanceK, o, 1);
    if (s.hug) { const h = s.hug; for (const [i, x] of HUG) o[i] = lerp(o[i]!, x * D, h); }
    if (s.gag) { M.set(o); g = gagPose(rig, s.gag, this.t, M, L); blend(o, M, g > 0 ? 1 : 0, o); }
    if (g < 0.5) this.look(o, s, look, dt);

    const c = Math.cos(s.heading), n = Math.sin(s.heading); ch.root.position.set(s.x + n * L.z, L.y, s.z + c * L.z);
    ch.root.rotation.set(L.pitch, s.heading + L.yaw, -this.roll * (1 - g) - L.roll, 'YXZ');
    this.cloth(ch, s, dt);
    solve(rig, o, ch.u.uBones.value);
    this.face(ch, s, dt);
  }

  /** Đưa chân gần bóng ra đón. */
  private reach(o: Pose, s: BodyState, ball: THREE.Vector3, w: number): void {
    const dx = ball.x - s.x, dz = ball.z - s.z, c = Math.cos(s.heading), n = Math.sin(s.heading);
    const lx = dx * c - dz * n, lz = dx * n + dz * c;
    if (lz < 0 || lz > 1 || Math.abs(lx) > 0.7) return;
    const left = lx > 0, k = left ? P.Lx : P.Rx;
    o[k] = lerp(o[k]!, (left ? lx : -lx) * 0.8, w); o[k + 1] = lerp(o[k + 1]!, 0.15, w); o[k + 2] = lerp(o[k + 2]!, Math.min(0.42, lz - 0.17), w);
    o[k + 3] = lerp(o[k + 3]!, -0.25, w); o[k + 4] = lerp(o[k + 4]!, 0.7, w);
  }

  private kick(ch: Actor, o: Pose, s: BodyState, k: KickAction, ball: THREE.Vector3): void {
    const clip = k.type === 'shot' ? SHOT : k.type === 'pass' ? PASS : LOB;
    const after = s.kickT - k.contact;
    const time = after < 0 ? (after * -clip.from) / k.contact : after;
    sample(clip, time, K);
    // Mốc trong động tác viết cho cổ chân cao 8,5 cm; giày cao hơn thì nhấc cả hai cổ chân lên theo
    const up = ch.rig.ankleY - 0.085; K[P.Ly]! += up; K[P.Ry]! += up;
    const right = k.foot === 'R', p = right ? mirror(K, M) : K;
    const dur = k.contact + FOLLOW[k.type];
    const w = smooth(0, 0.07, s.kickT) * (1 - smooth(dur - 0.12, dur, s.kickT));
    // Chân trụ dính cỏ, thân người trượt qua phía trên
    const sup = right ? P.Lx : P.Rx, sg = right ? 1 : -1;
    const c = Math.cos(s.heading), n = Math.sin(s.heading);
    if (time > -0.12 && time < 0.17) {
      if (!this.lock.on) {
        const lx = sg * p[sup]!, lz = 0.27;
        this.lock = { on: true, x: s.x + lx * c + lz * n, z: s.z - lx * n + lz * c };
      }
      const dx = this.lock.x - s.x, dz = this.lock.z - s.z, h = 1 - smooth(0.08, 0.17, time);
      p[sup] = lerp(p[sup]!, sg * (dx * c - dz * n), h);
      p[sup + 2] = lerp(p[sup + 2]!, clamp(dx * n + dz * c, -0.42, 0.4), h);
    }
    // Mu chân tìm đúng quả bóng ở khoảnh khắc chạm
    const hit = after < 0.02 ? Math.exp(-((time / 0.045) ** 2)) : 0;
    if (hit > 0.01) {
      const kk = right ? P.Rx : P.Lx, dx = ball.x - s.x, dz = ball.z - s.z;
      p[kk] = lerp(p[kk]!, (right ? -1 : 1) * (dx * c - dz * n) * 0.9, hit);
      p[kk + 2] = lerp(p[kk + 2]!, clamp(dx * n + dz * c - 0.19, 0.1, 0.6), hit);
    }
    blend(o, p, w, o);
  }

  private swagger(o: Pose, w: number, up: number): void {
    const br = Math.sin(this.t * 2.1), set = (i: number, x: number) => { o[i] = lerp(o[i]!, x, w); };
    set(P.hx, -0.045); set(P.hy, -0.012 + br * 0.003); set(P.hr, 5 * D); set(P.hyaw, 6 * D); set(P.hp, -2 * D); set(P.sp, -1 * D + br * 0.01); set(P.sr, -5 * D); set(P.cp, -3 * D + br * 0.014); set(P.cr, -4 * D); set(P.syaw, 2 * D); set(P.cyaw, 4 * D); set(P.nr, 5 * D);
    // Tay phải chống hông, tay trái buông thả
    set(P.Rw, -26 * D); set(P.Ra, 44 * D); set(P.Rt, -62 * D); set(P.Re, 98 * D);
    set(P.Lw, 6 * D + br * 0.02); set(P.La, 17 * D); set(P.Lt, -12 * D); set(P.Le, 24 * D);
    // Chân trái gác lên bóng
    set(P.Lx, 0.06); set(P.Ly, 0.345 + up); set(P.Lz, 0.33 + Math.sin(this.t * 1.3) * 0.012); set(P.Lp, -7 * D); set(P.Lo, 6 * D); set(P.Lk, 9 * D); set(P.Lb, 0);
    set(P.Rx, 0.11); set(P.Ry, 0.085 + up); set(P.Rz, -0.05); set(P.Rp, 0); set(P.Ro, 20 * D); set(P.Rk, 0.08); set(P.Rb, 0);
  }

  /** Ăn mừng của Hải: đang chạy thì dang tay như hải âu, đứng lại thì chèo đò. */
  private cheer(ch: Actor, o: Pose, w: number, go: number): void {
    // Đứng tại chỗ thì bật nhảy đấm trời một nhịp trước khi chèo đò
    const T = this.cheerT, row = smooth(1.35, 1.75, T);
    const f = Math.sin(this.t * 7), r = Math.sin(this.t * 5.4), q = Math.cos(this.t * 5.4);
    const g = w * go, b = w * (1 - go) * row, j = w * (1 - go) * (1 - row);
    if (j > 0) { sample(LEAP, T, K); const up = ch.rig.ankleY - 0.085; K[P.Ly]! += up; K[P.Ry]! += up; blend(o, K, j, o); }
    const set = (i: number, x: number, k: number) => { o[i] = lerp(o[i]!, x, k); };
    set(P.La, (88 + f * 12) * D, g); set(P.Ra, (88 + f * 12) * D, g); set(P.Lw, 0.1, g); set(P.Rw, 0.1, g);
    set(P.Le, (12 - f * 10) * D, g); set(P.Re, (12 - f * 10) * D, g); set(P.Lt, 0, g); set(P.Rt, 0, g); set(P.np, -0.35, g);
    set(P.hp, (16 + 13 * r) * D, b); set(P.sp, (8 + 9 * r) * D, b); set(P.hy, -0.09 - 0.02 * r, b); set(P.hyaw, -0.35, b); set(P.cyaw, -0.12, b);
    set(P.Lw, (62 + 16 * r) * D, b); set(P.Rw, (52 + 16 * r) * D, b); set(P.La, 0.04, b); set(P.Ra, 0.1, b); set(P.Lt, -0.5, b); set(P.Rt, -0.4, b);
    set(P.Le, (52 - 38 * r + 6 * q) * D, b); set(P.Re, (58 - 40 * r + 6 * q) * D, b);
    set(P.Lz, 0.2, b); set(P.Rz, -0.2, b); set(P.Lx, 0.17, b); set(P.Rx, 0.17, b); set(P.np, -0.4 - 0.12 * r, b);
  }

  private look(o: Pose, s: BodyState, t: THREE.Vector3, dt: number): void {
    const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz);
    let yaw = wrap(Math.atan2(dx, dz) - s.heading), pitch = Math.atan2(1.45 - t.y, Math.max(d, 0.5));
    if (Math.abs(yaw) > 2.3) { yaw = 0; pitch = 0.1; }
    const max = s.kick ? 0.5 : 1.15;
    this.yaw += (clamp(yaw, -max, max) - this.yaw) * damp(9, dt);
    this.pitch += (clamp(pitch, -0.35, 0.62) - this.pitch) * damp(9, dt);
    const body = o[P.hyaw]! + o[P.syaw]! + o[P.cyaw]!, tip = o[P.hp]! + o[P.sp]! + o[P.cp]!;
    const k = s.cheer > 0.5 ? 0.2 : 0.85;
    o[P.nyaw] = clamp(lerp(o[P.nyaw]!, this.yaw - body, k), -1.25, 1.25);
    o[P.np] = clamp(lerp(o[P.np]!, this.pitch * 0.7 - tip, k), -0.85, 0.7);
  }

  /** Tóc, gấu áo, ống quần trễ theo chuyển động như có lò xo. */
  private cloth(ch: Actor, s: BodyState, dt: number): void {
    const u = ch.u.uSway.value, h = Math.min(dt, 1 / 30);
    const acc = dt > 0 ? (s.speed - this.lastSpeed) / dt : 0; this.lastSpeed = s.speed;
    const beat = Math.sin(s.phase * Math.PI * 4 + 0.6) * Math.min(1, s.speed / 4);
    const tx = -s.turn * 0.012 + Math.sin(this.t * 1.7) * 0.006, ty = 0.02 * beat + 0.004 * s.speed * 0.5, tz = -0.0085 * s.speed - clamp(acc, -20, 20) * 0.0016 + Math.sin(this.t * 2.3) * 0.004;
    const k = 190, c = 13;
    for (const [i, t] of [['x', tx], ['y', ty], ['z', tz]] as const) {
      this.swayV[i] += ((t - this.sway[i]) * k - this.swayV[i] * c) * h;
      this.sway[i] = clamp(this.sway[i] + this.swayV[i] * h, -0.1, 0.1);
    }
    u.copy(this.sway);
  }

  private face(ch: Actor, s: BodyState, dt: number): void {
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) { this.blinkFor = 0.11; this.blinkIn = 1.6 + ((this.t * 13.7) % 1) * 3.2; }
    this.blinkFor -= dt;
    let e: Expr = this.mood;
    if (s.kick) { const a = s.kickT - s.kick.contact; if (s.kick.type === 'shot') e = a > -0.05 && s.kick.power > 0.4 ? 'shout' : 'focus'; }
    else if (s.charge > 0) e = 'focus';
    else if (e === 'neutral' && this.blinkFor > 0) e = 'blink';
    ch.setExpr(e); ch.tick(dt);
    void clamp01;
  }
}
