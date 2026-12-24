import { KEEP, MOVES, PERSONA, SHOTS, BEATS, type Cmd } from '../../data/squads.ts';
import { flight } from '../ball.ts';
import { BALL_R, GOAL, PITCH, stepLength } from '../constants.ts';
import { clamp, clamp01, lerp, smooth, wrap } from '../math.ts';
import { dribble, stepKick } from '../world.ts';
import { stepFreeBall } from '../ball.ts';
import { levelOf } from './ai.ts';
import { aiPick, moveOf, tellOf } from './duel.ts';
import { cheer, dirOf, foe, goalDist, isGk, rate, startGag, type Man, type Match, type ShotEnd, type Side } from './state.ts';

export const SHOT = { meet: 0.3, choose: 5, wind: 1.05, range: 33, sweet: [0.7, 0.9] as const, fine: [0.52, 0.97] as const };
const IDLE = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
export const gkOf = (m: Match, s: Side): Man => m.men[s === 0 ? 1 : 11]!;
export const canShoot = (p: Man): boolean => goalDist(p) < SHOT.range && p.x * dirOf(p.side) > 16 && Math.abs(p.x) < PITCH.hl - 0.8;

function wall(m: Match, p: Man): number[] {
  const gx = PITCH.hl * dirOf(p.side), dx = gx - p.x, dz = -p.z * 0.75, d = Math.hypot(dx, dz) || 1, out: number[] = [];
  for (const q of m.men) { if (q.side === p.side || isGk(q) || q.gag) continue; const a = ((q.x - p.x) * dx + (q.z - p.z) * dz) / d, l = Math.abs((q.x - p.x) * dz - (q.z - p.z) * dx) / d; if (a > 1 && a < d - 1 && l < 0.9 + a * 0.07) out.push(q.id); }
  return out.sort((i, j) => Math.hypot(m.men[i]!.x - p.x, m.men[i]!.z - p.z) - Math.hypot(m.men[j]!.x - p.x, m.men[j]!.z - p.z)).slice(0, 2);
}

export function startShot(m: Match, p: Man): void {
  const s = dirOf(p.side), g = gkOf(m, foe(p.side)), dist = goalDist(p), user: Side | -1 = m.human, far = dist > 23, A = PERSONA[p.cap.persona], K = PERSONA[g.cap.persona];
  const sc = user === p.side ? null : aiPick(m, p, SHOTS, [A.shot[0], A.shot[1] * (dist < 9 ? 0.4 : 1), far ? 0 : A.shot[2]], KEEP), kc = user === g.side ? null : aiPick(m, g, KEEP, [K.keep[0], K.keep[1], far ? K.keep[2] * 0.3 : K.keep[2]], SHOTS);
  const say = user === p.side ? tellOf(m, g, kc, KEEP) : tellOf(m, p, sc, far ? SHOTS.slice(0, 2) : SHOTS);
  m.shot = { by: p.id, gk: g.id, user, stage: 'choose', t: -SHOT.meet, wait: 0, sc, kc, sm: null, km: null, ...say, dist, blockers: wall(m, p), tap: -1, mark: 'none', p: 0, end: 'wide', blocker: -1, aimY: 1, aimZ: 0, eta: 9, flyT: 0, done: false, side: m.rng() < 0.5 ? 1 : -1, keepZ: clamp(p.z * 0.12, -1.4, 1.4) };
  m.phase = 'shot'; m.phaseT = 0; m.pick = -1; m.tapped = false; m.wantShot = 0; m.stats[p.side].shots++; p.act = 'move'; p.kick = null; p.gag = null; g.gag = null; g.act = 'move';
  const S = m.shot;
  if (user !== p.side) { const v = moveOf(m, p, ['shot']); if (v && m.rng() < levelOf(m, p.side).move + 0.15) { S.sc = 'move'; S.sm = v.id; } }
  if (user !== g.side) { const v = moveOf(m, g, ['save']); if (v && m.rng() < levelOf(m, g.side).move * 0.7) { S.kc = 'move'; S.km = v.id; } }
  g.x = -dirOf(g.side) * (PITCH.hl - 0.7); m.ev.push({ type: 'shot' }); void s;
}

export const markOf = (k: number): 'perfect' | 'good' | 'miss' => (k >= SHOT.sweet[0] && k <= SHOT.sweet[1] ? 'perfect' : k >= SHOT.fine[0] && k <= SHOT.fine[1] ? 'good' : 'miss');

const TIMING = { perfect: 0.15, good: 0.05, miss: -0.1, none: -0.05 };
const auto = (m: Match, s: Side): 'perfect' | 'good' | 'miss' => { const r = m.rng(), k = levelOf(m, s).sharp; return r < k ? 'perfect' : r < k + 0.45 ? 'good' : 'miss'; };

function chance(m: Match): number {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, sm = S.sm ? MOVES[S.sm] : null, km = S.km ? MOVES[S.km] : null;
  let P = 0.27 + (rate(p, 'sht') * (sm?.k ?? 1) - rate(g, 'gk')) / 100 - 0.0125 * Math.max(0, S.dist - 12) - 0.1 * (sm?.id === 'trongtruong' ? 0 : S.blockers.length) - clamp((Math.abs(p.z) / Math.max(1, PITCH.hl - Math.abs(p.x)) - 1) * 0.1, 0, 0.22);
  if (S.sc !== 'move' && S.kc !== 'move') P += BEATS[S.sc as Exclude<Cmd, 'move'>] === S.kc ? 0.24 : BEATS[S.kc as Exclude<Cmd, 'move'>] === S.sc ? -0.22 : 0;
  if (sm?.weak?.cmd === S.kc) P -= sm.weak!.by; if (sm?.id === 'giaybay' && m.rng() < 0.5) P += 0.24; if (sm?.id === 'trechuyen' && (S.kc === 'dive' || S.kc === 'rush')) P += 0.16; if (km) P -= km.k;
  // Nhịp chân của người sút cộng vào, nhịp tay của thủ môn trừ đi; bên máy thì canh chuẩn theo độ khó
  P += TIMING[S.user === g.side ? auto(m, p.side) : S.mark] - TIMING[S.user === g.side ? S.mark : auto(m, g.side)] * 0.8; return clamp(P, 0.03, 0.94);
}

function fire(m: Match): void {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, s = dirOf(p.side), gx = PITCH.hl * s, r = m.rng; S.p = chance(m);
  if (S.sm) cheer(m, p.side, -MOVES[S.sm].cost); if (S.km) cheer(m, g.side, -MOVES[S.km].cost);
  const goal = r() < S.p; let end: ShotEnd = 'goal';
  if (!goal) {
    const own = S.user === p.side && S.mark === 'miss' ? 2.4 : 1, w: [ShotEnd, number][] = [['save', S.km ? 3 : 0.85], ['parry', 0.7], ['block', S.blockers.length * 0.9], ['post', 0.28], ['wide', 0.45 * own * (S.dist > 20 ? 1.5 : 1)]]; let q = r() * w.reduce((a, b) => a + b[1], 0);
    for (const [e, k] of w) { q -= k; if (q <= 0) { end = e; break; } } if (S.sc === 'fake') end = 'save';
  }
  S.end = end; S.t = 0; S.done = false; m.ev.push({ type: 'fire' });
  if (S.sc === 'fake') { S.stage = 'walk'; return; }
  const sd = S.side, chip = S.sc === 'chip', rush = S.kc === 'rush', slow = S.sm === 'trechuyen', d = Math.hypot(gx - m.ball.x, m.ball.z);
  if (end === 'goal') { S.aimZ = sd * lerp(2.1, 3.1, r()); S.aimY = chip ? 1.7 : S.sm === 'daumay' ? 0.9 : lerp(0.35, 2, r()); }
  else if (end === 'save' || end === 'parry') { S.aimZ = clamp(S.keepZ + sd * (S.kc === 'stay' || rush ? 0.25 : lerp(1.2, 2.1, r())), -3.1, 3.1); S.aimY = S.kc === 'stay' ? 1.15 : lerp(0.5, 1.7, r()); }
  else if (end === 'post') { if (r() < 0.4) { S.aimY = GOAL.h + 0.1; S.aimZ = sd * r() * 2.6; } else { S.aimZ = sd * (GOAL.hw + 0.03); S.aimY = lerp(0.6, 1.8, r()); } }
  else if (end === 'wide') { if (r() < 0.55) { S.aimY = lerp(3.3, 5.5, r()); S.aimZ = sd * r() * 3; } else { S.aimZ = sd * lerp(4.7, 7, r()); S.aimY = lerp(0.3, 2, r()); } }
  else { S.blocker = S.blockers[0]!; const q = m.men[S.blocker]!; S.aimY = 0.9; S.aimZ = q.z; }
  const ax = end === 'block' ? m.men[S.blocker]!.x : gx, big = S.sm ? 34 : 27 + (S.mark === 'perfect' ? 4 : 0), speed = chip ? clamp(3.3 * Math.sqrt(d), 9, 19) : slow ? clamp(3.1 * Math.sqrt(d), 8.5, 17) : Math.max(big, 15 + d * 0.5);
  p.kick = { type: 'shot', power: chip || slow ? 0.42 : 0.85, foot: p.foot, contact: 0.2, done: false, aimX: ax, aimY: S.aimY, aimZ: S.aimZ, onGoal: true, perfect: S.sm !== null || S.mark === 'perfect', dir: Math.atan2(gx - p.x, S.aimZ - p.z), speed, arc: chip || slow ? 0.85 : 0.6, curl: S.sm === 'giochuong' ? -sd * 62 * Math.sign(s) : S.sm === 'daumay' ? 0 : (p.foot === 'L' ? -1 : 1) * lerp(3, 16, clamp01(d / 30)), top: chip || slow ? -12 : 6 };
  p.act = 'kick'; p.actT = 0; S.stage = 'fly'; S.eta = 9;
}

export function stepShot(m: Match, dt: number, others: (skip: number[]) => void): void {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, s = dirOf(p.side), gx = PITCH.hl * s, b = m.ball; S.t += dt;
  if (S.stage === 'choose' || S.stage === 'wind') {
    const h = Math.atan2(gx - p.x, -p.z * 0.8); p.heading = wrap(p.heading + wrap(h - p.heading) * (1 - Math.exp(-12 * dt))); p.speed *= Math.exp(-10 * dt); p.turn = p.accel = 0; dribble(m, p, dt);
    g.x += (gx - s * 0.7 - g.x) * (1 - Math.exp(-9 * dt)); g.z += (S.keepZ - g.z) * (1 - Math.exp(-9 * dt)); g.speed = 0; g.heading = Math.atan2(p.x - g.x, p.z - g.z);
  }
  if (S.stage === 'choose') {
    if (S.t < 0) return; S.wait = S.t;
    if (S.user >= 0) {
      const mine = S.user === p.side, me = mine ? p : g, list: readonly Cmd[] = mine ? SHOTS : KEEP; let c: Cmd | null = null;
      if (m.pick >= 0 && m.pick < 3) c = mine && m.pick === 2 && S.dist > 23 ? null : list[m.pick]!; else if (m.pick === 3) { const v = moveOf(m, me, mine ? ['shot'] : ['save']); if (v) { c = 'move'; if (mine) S.sm = v.id; else S.km = v.id; } }
      m.pick = -1; if (!c && S.t >= SHOT.choose) c = mine ? 'power' : 'stay'; if (!c) return;
      if (c !== 'move') m.habit[c] = (m.habit[c] ?? 0) + 1; if (mine) S.sc = c; else S.kc = c;
    }
    S.stage = 'wind'; S.t = 0; m.tapped = false; m.ev.push({ type: 'wind' }); return;
  }
  if (S.stage === 'wind') {
    // Thủ môn chọn lao ra thì rời vạch ngay khi đối thủ lấy đà
    if (S.kc === 'rush') { const k = smooth(0.2, 1, S.t / SHOT.wind); g.x = gx - s * lerp(0.7, Math.min(6.2, S.dist * 0.42), k); g.speed = 5 * k; g.phase = (g.phase + (g.speed * dt) / 3) % 1; }
    const k = S.t / SHOT.wind;
    if (S.user >= 0) { if (m.tapped && S.tap < 0) { S.tap = k; S.mark = markOf(k); } m.tapped = false; if (S.t >= SHOT.wind || (S.tap >= 0 && S.user === p.side)) fire(m); }
    else { S.mark = auto(m, p.side); fire(m); }
    return;
  }
  if (S.stage === 'walk') { walk(m, S, p, g, s, gx, dt, others); return; }

  // ---------- bóng bay ----------
  others(S.end === 'block' ? [p.id, g.id, S.blocker] : [p.id, g.id]);
  if (p.act === 'kick') stepKick(m, p, IDLE, dt);
  if (b.owner === p.id) { dribble(m, p, dt); return; }
  if (S.eta > 8) {
    const q = { ...b }, stop = S.end === 'block' ? Math.abs(m.men[S.blocker]!.x) - 0.3 : Math.abs(g.x) - 0.35; let t = 0; while (q.x * s < stop && t < 3.5) { flight(q, 1 / 120); if (q.y < BALL_R) q.y = BALL_R; t += 1 / 120; }
    S.eta = t; S.flyT = 0; b.live = true; b.inNet = false; m.lastSide = p.side; m.lastBy = p.id;
  }
  S.flyT += dt; if (!S.done || S.end === 'goal' || S.end === 'post' || S.end === 'wide') stepFreeBall(b, dt, m.events);
  keeperMove(m, S, g, s, dt);
  if (!S.done && S.flyT >= S.eta) { S.done = true; arrive(m, S, p, g, s); }
  if (S.done && m.phase === 'shot' && (S.end === 'save' ? S.flyT > S.eta + 0.7 : S.flyT > S.eta + (S.end === 'goal' ? 1.5 : 0.35))) end(m);
}

/** Thủ môn đổ người đúng lúc bóng tới; nếu thua thì đổ nhầm bên hoặc trễ nhịp. */
function keeperMove(m: Match, S: NonNullable<Match['shot']>, g: Man, s: 1 | -1, dt: number): void {
  if (g.gag) return; const left = S.eta - S.flyT; g.speed = 0;
  if (S.kc === 'rush') { if (left < 0.3) startGag(g, S.end === 'goal' ? 'bum' : 'smother', S.end === 'goal' ? 1.7 : 1.2, 0, 0, S.side); return; }
  const early = S.sm === 'trechuyen' && S.end === 'goal' ? 0.95 : 0.44;
  if (S.kc === 'stay') { if (S.end === 'goal' ? left < 0.12 : left < 0.22) startGag(g, S.end === 'goal' ? 'palm' : S.end === 'save' ? 'smother' : 'dive', S.end === 'goal' ? 1.6 : 1.1, 0, 0, S.side); return; }
  if (left < early) { const wrong = S.end === 'goal' && (S.sm !== null || m.rng() < 0.6), to = wrong ? -S.side * 1.7 : S.end === 'goal' ? S.side * 0.9 : clamp(S.aimZ - g.z, -2.2, 2.2) - Math.sign(S.aimZ - g.z) * 0.75; startGag(g, wrong ? 'early' : 'dive', 1.35, 0, to / 0.42, ((wrong ? -S.side : Math.sign(S.aimZ - g.z) || 1) * s) as 1 | -1); }
  void dt;
}

function arrive(m: Match, S: NonNullable<Match['shot']>, p: Man, g: Man, s: 1 | -1): void {
  const b = m.ball, r = m.rng;
  if (S.end === 'save') { b.owner = g.id; b.vx = b.vy = b.vz = 0; m.lastSide = g.side; m.lastBy = g.id; m.stats[g.side].saves++; }
  else if (S.end === 'parry') { const out = r() < 0.45; b.vx = s * (out ? 3.2 : -5 - r() * 5); b.vz = Math.sign(S.aimZ || 1) * (out ? 11 + r() * 3 : 6 + r() * 5); b.vy = 2 + r() * 3; b.sx = b.sy = b.sz = 0; m.lastSide = g.side; m.lastBy = g.id; m.stats[g.side].saves++; }
  else if (S.end === 'block') { const q = m.men[S.blocker]!; startGag(q, r() < 0.5 ? 'face' : 'bum', 1.8, s * 1.6, 0, S.side); b.vx = -s * (3 + r() * 6); b.vz = (r() - 0.5) * 14; b.vy = 4 + r() * 3; b.sx = b.sy = b.sz = 0; m.lastSide = q.side; m.lastBy = q.id; }
  m.ev.push({ type: 'end', end: S.end }); void p;
}

function end(m: Match): void {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!; m.shot = null; m.phase = 'play'; m.phaseT = 0; m.passTo = -1; m.freeT = 0; m.cool = Math.max(m.cool, 1.5); m.wantShot = 0;
  p.lockout = 0.5; cheer(m, S.end === 'goal' ? p.side : g.side, S.end === 'save' || S.end === 'block' ? 10 : 5);
  if (S.end === 'save') { m.gkHold = 1.25; g.gag = g.gag?.id === 'smother' ? g.gag : null; g.act = 'move'; m.ball.owner = g.id; if (p.gag === null) p.speed = 0; }
}

/** Sút giả: hoặc thủ môn bay mất và bóng được dắt vào lưới, hoặc bị lao ra ôm gọn. */
function walk(m: Match, S: NonNullable<Match['shot']>, p: Man, g: Man, s: 1 | -1, gx: number, dt: number, others: (skip: number[]) => void): void {
  const b = m.ball, t = S.t;
  if (S.end === 'goal') {
    if (!S.done) { S.done = true; if (S.dist > 10.5) { const d = Math.hypot(gx - p.x, p.z), k = 1 - 10 / d; p.x += (gx - p.x) * k; p.z += -p.z * k; } S.keepZ = p.z; S.aimZ = p.x; b.x = p.x + s * 0.5; b.z = p.z; startGag(g, 'early', 2.4, 0, -S.side * 4.2, (-S.side * s) as 1 | -1); }
    if (b.owner === p.id) {
      // Dắt bóng thong thả qua xác thủ môn rồi đẩy nhẹ vào lưới trống
      const x0 = S.aimZ, k = clamp01((t - 0.35) / 1.5), nx = lerp(x0, gx - s * 1.9, k), nz = lerp(S.keepZ, S.side * 0.9, smooth(0, 0.7, k)), vx = (nx - p.x) / dt, vz = (nz - p.z) / dt, v = Math.hypot(vx, vz);
      p.x = nx; p.z = nz; if (v > 0.5) p.heading = wrap(p.heading + clamp(wrap(Math.atan2(vx, vz) - p.heading), -8 * dt, 8 * dt)); p.speed = Math.min(v, 7); p.phase = (p.phase + (p.speed * dt) / (2 * stepLength(p.speed))) % 1; dribble(m, p, dt);
      if (k >= 1) { b.owner = -1; b.live = true; b.inNet = false; b.vx = s * 6.5; b.vz = 0; b.vy = 0; p.lockout = 3; m.lastSide = p.side; m.lastBy = p.id; }
    } else stepFreeBall(b, dt, m.events);
    if (t > 4.5) end(m); return;
  }
  others([p.id, g.id]);
  if (!S.done) {
    // Thủ môn lao tới nằm đè lên bóng, người sút vấp luôn
    const k = 1 - Math.exp(-7 * dt), tx = b.x + s * 0.25; dribble(m, p, dt); const ox = g.x, oz = g.z; g.x += (tx - g.x) * k; g.z += (b.z - g.z) * k; g.speed = Math.min(8, Math.hypot(g.x - ox, g.z - oz) / dt); g.phase = (g.phase + (g.speed * dt) / 3) % 1;
    if (Math.abs(g.x - tx) < 0.55 && Math.abs(g.z - b.z) < 0.5) { S.done = true; S.flyT = t; b.owner = g.id; startGag(g, 'smother', 1.5, 0, 0, S.side); startGag(p, 'face', 2, s * 3.2, 0, S.side); m.lastSide = g.side; m.lastBy = g.id; m.stats[g.side].saves++; m.ev.push({ type: 'end', end: 'save' }); }
    else if (t > 2.5) end(m);
  } else if (t > S.flyT + 0.9) end(m);
}
