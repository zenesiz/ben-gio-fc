import { BALL_R, GOAL, PITCH, SEA } from './constants.ts';
import { makeBall, stepFreeBall } from './ball.ts';
import { spawnCrowd, stepCrowd } from './crowd.ts';
import { clamp, damp, fract, lerp, makeRng, smooth, wrap } from './math.ts';
import { makePlayer, movePlayer, separate } from './player.ts';
import { aimKick, CHARGE, launchKick, styleShot, type ShotStyle } from './shot.ts';
import { beginTrick, stepTrick, trickOf } from './trick.ts';
import type { Ball, Foot, Input, KickType, Player, SimEvent, Target } from './types.ts';

/** Pha sải chân mà mũi chân trái / phải vươn ra xa nhất, ngay trước khi chạm đất. */
const TOUCH_L = 0.94, TOUCH_R = 0.44;

export interface World {
  t: number;
  players: Player[];
  ball: Ball;
  /** Hướng bóng đang nằm so với cầu thủ; trễ hơn hướng thân một nhịp nên bóng "ngoặt" theo chân. */
  ballDir: number;
  ballSide: number;
  touchTau: number;
  charge: { on: boolean; t: number; power: number; style?: ShotStyle };
  passHold: { on: boolean; t: number; lob?: boolean };
  /** Cú đá bấm sẵn khi chưa có bóng, chờ bóng tới chân. */
  queued: { type: KickType; power: number; t: number; style?: ShotStyle } | null;
  keeper: { x: number; z: number; vz: number; on: boolean; hitT: number };
  targets: Target[];
  score: { goals: number; shots: number; streak: number };
  resetIn: number;
  events: SimEvent[];
  rng: () => number;
  prev: Input;
}

const IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };

export function makeWorld(seed = 7): World {
  const w: World = {
    t: 0,
    players: [makePlayer(0, 0, 22, 4, Math.PI / 2, 'L')],
    ball: makeBall(22.6, 4),
    ballDir: Math.PI / 2, ballSide: 0, touchTau: 0,
    charge: { on: false, t: 0, power: 0 },
    passHold: { on: false, t: 0 },
    queued: null,
    keeper: { x: PITCH.hl - 0.35, z: 0, vz: 0, on: true, hitT: 9 },
    targets: [],
    score: { goals: 0, shots: 0, streak: 0 },
    resetIn: 0,
    events: [],
    rng: makeRng(seed),
    prev: { ...IDLE },
  };
  w.ball.owner = 0;
  resetTargets(w);
  return w;
}

export function resetTargets(w: World): void {
  w.targets = [];
  for (const z of [-2.85, 2.85]) for (const y of [0.62, 1.86]) w.targets.push({ goal: 1, y, z, r: 0.5, hit: false, t: 9 });
}

/** Đặt bóng mới vào chân người chơi. */
export function giveBall(w: World, quiet = false): void {
  const p = w.players[0]!, b = w.ball;
  Object.assign(b, makeBall(p.x + Math.sin(p.heading) * 0.7, p.z + Math.cos(p.heading) * 0.7));
  b.owner = 0; w.ballDir = p.heading; w.resetIn = 0; w.queued = null;
  p.lockout = 0; p.trapT = 0;
  if (!quiet) { b.y = BALL_R + 0.5; w.events.push({ type: 'newball' }); }
}

export function setCrowd(w: World, on: boolean): void {
  if (on && w.players.length === 1) spawnCrowd(w.players, w.rng);
  else if (!on) w.players.length = 1;
}

/** Tiến mô phỏng đúng một bước DT. Sự kiện của bước nằm trong w.events, nơi gọi tự dọn. */
export function stepWorld(w: World, input: Input, dt: number): void {
  w.t += dt;
  const me = w.players[0]!;
  for (const p of w.players) {
    p.lockout = Math.max(0, p.lockout - dt);
    p.trapT += dt; p.trickWait = Math.max(0, p.trickWait - dt);
  }
  handleButtons(w, me, input, dt);

  const mag = Math.min(1, Math.hypot(input.mx, input.mz));
  if (me.act === 'kick') stepKick(w, me, input, dt);
  else if (me.trick) stepTrick(me, dt);
  else {
    const slow = w.charge.on ? 0.82 : input.curl ? 0.62 : 1;
    movePlayer(me, input.mx, input.mz, mag * slow, input.sprint && !w.charge.on && !input.curl, w.ball.owner === 0, dt);
  }
  if (w.players.length > 1) { stepCrowd(w.players, w.ball, dt, w.rng); separate(w.players); }

  stepKeeper(w, dt);
  if (w.ball.owner >= 0) dribble(w, w.players[w.ball.owner]!, dt);
  else {
    const px = w.ball.x;
    stepFreeBall(w.ball, dt, w.events);
    hitKeeper(w, px);
    hitTargets(w, px);
    tryControl(w, me);
    watchOut(w);
  }
  for (const t of w.targets) t.t += dt;
  if (w.resetIn > 0) { w.resetIn -= dt; if (w.resetIn <= 0) giveBall(w); }
  w.prev = { ...input };
}

function handleButtons(w: World, me: Player, input: Input, dt: number): void {
  const has = w.ball.owner === 0;
  // Vuốt: động tác qua người
  if (input.fn !== undefined && input.fn !== w.prev.fn && (input.fx || input.fz) && has && me.act !== 'kick' && !me.trick && me.trickWait <= 0) {
    const id = trickOf(me, input.fx!, input.fz!, false); beginTrick(me, id, input.fx!, input.fz!); w.events.push({ type: 'trick', id }); if (id === 'knock') knockOn(w, me, input.fx!, input.fz!);
  }
  // Đang canh lực mà bấm chuyền là vờ sút
  if (w.charge.on && has && input.pass && !w.prev.pass && !me.trick) { w.charge = { on: false, t: 0, power: 0 }; beginTrick(me, 'fake', Math.sin(me.heading), Math.cos(me.heading)); w.events.push({ type: 'trick', id: 'fake' }); return; }
  if (input.shoot && !w.prev.shoot && me.act !== 'kick') w.charge = { on: true, t: 0, power: 0, style: 'drive' };
  if (w.charge.on) {
    if (input.shoot) w.charge.style = input.mod ? 'chip' : input.curl ? 'curl' : 'drive';
    w.charge.t += dt;
    w.charge.power = clamp(w.charge.t / CHARGE.full, 0, 1);
    if (!input.shoot || w.charge.t > CHARGE.max) {
      const power = Math.max(0.12, w.charge.power), style = w.charge.style ?? 'drive';
      w.charge = { on: false, t: 0, power: 0 };
      if (has) beginKick(w, me, 'shot', power, input, style); else w.queued = { type: 'shot', power, t: 0.7, style };
    }
  }
  for (const lob of [false, true]) if ((lob ? input.lob && !w.prev.lob : input.pass && !w.prev.pass) && me.act !== 'kick' && !w.charge.on && !w.passHold.on) w.passHold = { on: true, t: 0, lob };
  if (w.passHold.on) {
    w.passHold.t += dt;
    if (!(w.passHold.lob ? input.lob : input.pass) || w.passHold.t > 0.9) {
      const long = w.passHold.lob === true || w.passHold.t > 0.22, power = clamp((w.passHold.t - 0.22) / 0.6, 0, 1);
      w.passHold = { on: false, t: 0 };
      const type: KickType = long ? 'lob' : 'pass';
      if (has) beginKick(w, me, type, power, input); else w.queued = { type, power, t: 0.5 };
    }
  }
  if (w.queued) {
    w.queued.t -= dt;
    if (has) { const q = w.queued; w.queued = null; beginKick(w, me, q.type, q.power, input, q.style); }
    else if (w.queued.t <= 0) w.queued = null;
  }
}

/** Đẩy bóng dài về phía trước rồi đuổi theo. */
export function knockOn(w: World, p: Player, fx: number, fz: number): void {
  const n = Math.hypot(fx, fz) || 1, x = (fx / n) * 0.45 + Math.sin(p.heading) * 0.55, z = (fz / n) * 0.45 + Math.cos(p.heading) * 0.55, d = Math.hypot(x, z) || 1, v = clamp(p.speed + 2.9, 7.4, 11), b = w.ball;
  b.owner = -1; b.vx = (x / d) * v; b.vz = (z / d) * v; b.vy = 0.5; b.sx = b.sy = b.sz = 0; b.live = true; p.heading = Math.atan2(x, z); p.lockout = 0.3;
}

function beginKick(w: World, p: Player, type: KickType, power: number, input: Input, style: ShotStyle = 'drive'): void {
  const foot: Foot = type === 'shot' ? p.foot : p.phase < 0.5 ? 'R' : 'L';
  p.kick = aimKick(p, w.ball, type, power, foot, input, w.rng() * 2 - 1); if (type === 'shot') styleShot(p.kick, w.ball, style, Math.sign(p.kick.aimZ) || 1);
  p.act = 'kick'; p.actT = 0;
}

/** Tổng thời gian động tác sau khi chạm bóng. */
export const FOLLOW = { shot: 0.42, pass: 0.24, lob: 0.34 };

export function stepKick(w: World, p: Player, input: Input, dt: number): void {
  const k = p.kick!;
  p.actT += dt;
  const before = p.heading;
  if (!k.done) {
    p.heading = wrap(p.heading + clamp(wrap(k.dir - p.heading), -11 * dt, 11 * dt));
    p.speed = Math.max(1.6, p.speed * Math.exp(-1.6 * dt));
  } else {
    p.speed *= Math.exp(-(k.type === 'shot' ? 3.4 : 2) * dt);
  }
  p.turn = wrap(p.heading - before) / dt; p.accel = 0;
  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  p.x = clamp(p.x, -57, 57); p.z = clamp(p.z, -37, 37);

  if (!k.done && p.actT >= k.contact) {
    k.done = true;
    if (w.ball.owner === p.id) {
      const b = w.ball, l = launchKick(b, k);
      Object.assign(b, l);
      b.owner = -1; b.live = true; b.inNet = false;
      p.lockout = k.type === 'shot' ? 0.6 : 0.4;
      if (k.type === 'shot') w.score.shots++;
      w.events.push({ type: 'kick', kick: k, speed: Math.hypot(l.vx, l.vy, l.vz) });
    } else w.events.push({ type: 'whiff' });
  }
  if (p.actT > k.contact + FOLLOW[k.type]) {
    p.act = 'move'; p.kick = null;
    // Nhập lại nhịp chạy bằng chân vừa đá.
    p.phase = k.foot === 'L' ? 0.9 : 0.4;
  } else if (k.done && p.actT > k.contact + FOLLOW[k.type] * 0.62) {
    const m = Math.hypot(input.mx, input.mz);
    if (m > 0.3) p.heading = wrap(p.heading + clamp(wrap(Math.atan2(input.mx, input.mz) - p.heading), -6 * dt, 6 * dt));
  }
}

/** Vị trí bóng so với cầu thủ khi rê: xa dần sau mỗi lần chạm rồi được đuổi kịp, theo đúng nhịp chân. */
export function touchCycle(p: Player): { tau: number; foot: Foot; stretch: number } {
  const v = p.speed;
  if (v > 6.1) return { tau: fract(p.phase - TOUCH_L), foot: 'L', stretch: lerp(0.5, 0.85, smooth(6.1, 7.4, v)) };
  const half = fract((p.phase - TOUCH_R) * 2) ;
  const foot: Foot = fract(p.phase - TOUCH_R) < 0.5 ? 'R' : 'L';
  return { tau: half, foot, stretch: 0.04 + 0.045 * v };
}

export function dribble(w: World, p: Player, dt: number): void {
  const b = w.ball, kicking = p.act === 'kick' && p.kick && !p.kick.done;
  const diff = wrap(p.heading - w.ballDir);
  w.ballDir = wrap(w.ballDir + clamp(diff, -15 * dt, 15 * dt) * (Math.abs(diff) > 0.02 ? 1 : 0.5));
  const c = touchCycle(p);
  let dist: number, side: number;
  if (kicking) {
    const f = p.kick!.foot === 'L' ? 1 : -1;
    dist = 0.52; side = 0.11 * f;
  } else if (p.speed < 0.5) {
    dist = 0.44; side = p.foot === 'L' ? 0.1 : -0.1;
  } else {
    dist = 0.47 + 0.012 * p.speed + 4 * c.stretch * c.tau * (1 - c.tau);
    side = (c.foot === 'L' ? 1 : -1) * 0.08;
    if (c.tau < w.touchTau - 0.5) w.events.push({ type: 'touch', foot: c.foot, hard: clamp(p.speed / 8, 0.2, 1) });
  }
  w.touchTau = c.tau;
  w.ballSide += (side - w.ballSide) * damp(10, dt);
  const fx = Math.sin(w.ballDir), fz = Math.cos(w.ballDir);
  const tx = p.x + fx * dist + fz * w.ballSide, tz = p.z + fz * dist - fx * w.ballSide;
  const ox = b.x, oz = b.z;
  // Mang theo vận tốc của cầu thủ rồi kéo phần lệch còn lại về đích.
  b.x += Math.sin(p.heading) * p.speed * dt; b.z += Math.cos(p.heading) * p.speed * dt;
  const k = damp(kicking ? 30 : 20, dt);
  b.x += (tx - b.x) * k; b.z += (tz - b.z) * k;
  b.vx = (b.x - ox) / dt; b.vz = (b.z - oz) / dt;
  if (b.y > BALL_R || b.vy > 0) {
    b.vy -= 14 * dt; b.y += b.vy * dt;
    if (b.y <= BALL_R) { b.y = BALL_R; b.vy = b.vy < -1.6 ? b.vy * -0.35 : 0; }
  } else b.vy = 0;
  b.sx = b.vz / BALL_R; b.sz = -b.vx / BALL_R; b.sy = 0;
}

/** Khống chế bóng tự do khi nó lọt vào tầm chân (hoặc ngực). */
export function tryControl(w: World, p: Player): void {
  const b = w.ball;
  if (p.lockout > 0 || b.inNet || (p.act === 'kick' && p.kick!.done)) return;
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  // Tâm với bóng nằm hơi về phía trước thân người.
  const dx = b.x - (p.x + fx * 0.3), dz = b.z - (p.z + fz * 0.3), d = Math.hypot(dx, dz);
  const rel = Math.hypot(b.vx - fx * p.speed, b.vz - fz * p.speed);
  if (b.y < 0.62) {
    if (d > 0.72) return;
    if (rel > 13) {
      // Bóng quá căng: đỡ bật ra một nhịp rồi mới dính chân.
      b.vx = fx * p.speed + b.vx * 0.12; b.vz = fz * p.speed + b.vz * 0.12; b.vy = 1.6;
      w.events.push({ type: 'trap', hard: rel, high: false });
      p.trapT = 0; p.lockout = 0.08;
      return;
    }
    b.owner = p.id; b.netPush = 0;
    w.ballDir = Math.atan2(b.x - p.x, b.z - p.z);
    p.trapT = 0;
    w.events.push({ type: 'trap', hard: rel, high: false });
    if (b.live === false && w.resetIn > 0) w.resetIn = 0;
    b.live = true;
  } else if (b.y < 1.75 && d < 0.55) {
    b.vx = fx * (p.speed + 0.8); b.vz = fz * (p.speed + 0.8); b.vy = -1.2;
    b.sx = b.sy = b.sz = 0;
    p.trapT = 0; p.lockout = 0.26;
    w.events.push({ type: 'trap', hard: rel, high: true });
  }
}

/** Thủ môn gỗ chạy qua lại trên vạch vôi, càng ghi nhiều bàn liên tiếp càng nhanh. */
function stepKeeper(w: World, dt: number): void {
  const k = w.keeper;
  k.hitT += dt;
  if (!k.on) return;
  const rate = 0.75 + Math.min(0.9, w.score.streak * 0.12);
  const z = Math.sin(w.t * rate * 1.7) * 2.35;
  k.vz = (z - k.z) / dt; k.z = z;
}

export const KEEPER = { hw: 0.62, h: 1.95 };

function hitKeeper(w: World, px: number): void {
  const k = w.keeper, b = w.ball;
  if (!k.on) return;
  const face = k.x - BALL_R - 0.05;
  if (px <= face + 0.02 && b.x > face && b.x < k.x + 0.3 && Math.abs(b.z - k.z) < KEEPER.hw + BALL_R * 0.6 && b.y < KEEPER.h) {
    const v = Math.abs(b.vx);
    b.x = face; b.vx = -b.vx * 0.42; b.vz = b.vz * 0.5 + (b.z - k.z) * 4 + k.vz * 0.3; b.vy = b.vy * 0.4 + 1.2;
    k.hitT = 0;
    w.events.push({ type: 'keeper', hard: v, side: 1 });
    if (b.live) { b.live = false; w.score.streak = 0; w.resetIn = 2.4; }
  }
}

function hitTargets(w: World, px: number): void {
  const b = w.ball;
  for (let i = 0; i < w.targets.length; i++) {
    const t = w.targets[i]!, gx = PITCH.hl * t.goal;
    if (t.hit) continue;
    if ((px - gx) * t.goal < 0.02 && (b.x - gx) * t.goal > -0.14 && Math.hypot(b.y - t.y, b.z - t.z) < t.r + BALL_R * 0.5) {
      t.hit = true; t.t = 0;
      w.events.push({ type: 'target', index: i, all: w.targets.every((q) => q.hit) });
    }
  }
}

/** Theo dõi kết quả: bàn thắng, sút trượt, bóng rơi xuống biển hoặc nằm im quá xa. */
function watchOut(w: World): void {
  const b = w.ball;
  for (const e of w.events) {
    if (e.type === 'goal') { w.score.goals++; w.score.streak++; w.resetIn = 2.9; }
  }
  if (b.y < SEA.y) {
    if (b.vy !== 0) w.events.push({ type: 'splash', x: b.x, z: b.z });
    b.vx = b.vy = b.vz = 0; b.y = SEA.y - 1;
    if (w.resetIn <= 0) { w.resetIn = 1.3; miss(w); }
    return;
  }
  if (w.resetIn > 0) return;
  const over = Math.abs(b.x) > PITCH.hl + GOAL.depth + 0.6 && b.live && Math.abs(b.z) < 14;
  if (over) { miss(w); w.resetIn = 1.7; }
  if (Math.abs(b.x) > 75 || Math.abs(b.z) > 60) { miss(w); w.resetIn = 1; }
}

function miss(w: World): void {
  if (!w.ball.live) return;
  w.ball.live = false;
  w.score.streak = 0;
  w.events.push({ type: 'miss' });
}
