import { BEATS, CATCH, GUESS, KEEP, MOVES, PERSONA, SHOTS, SPOT, type Cmd, type GuessCmd, type RingCmd, type SpotCmd } from '../../data/squads.ts';
import { flight } from '../ball.ts';
import { BALL_R, GOAL, PITCH, stepLength } from '../constants.ts';
import { atan2, clamp, clamp01, cos, exp, hypot, lerp, sin, smooth, wrap } from '../math.ts';
import { launchKick } from '../shot.ts';
import { dribble, stepKick } from '../world.ts';
import { stepFreeBall } from '../ball.ts';
import { levelOf, run } from './ai.ts';
import { aiPick, choice, draw, habits, moveOf, tellOf } from './duel.ts';
import { cheer, dirOf, drop, foe, goalDist, isGk, rate, sits, startGag, type LiveKind, type Man, type Mark, type Match, type Seat, type ShotEnd, type Side } from './state.ts';

export const SHOT = { meet: 0.3, choose: 5, wind: 1.05, late: 0.2, range: 33, sweet: [0.7, 0.9] as const, fine: [0.52, 0.97] as const };
const IDLE = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
export const gkOf = (m: Match, s: Side): Man => m.men[s === 0 ? 1 : 11]!;
export const canShoot = (p: Man): boolean => goalDist(p) < SHOT.range && p.x * dirOf(p.side) > 16 && Math.abs(p.x) < PITCH.hl - 0.8;

function wall(m: Match, p: Man): number[] {
  const gx = PITCH.hl * dirOf(p.side), dx = gx - p.x, dz = -p.z * 0.75, d = hypot(dx, dz) || 1, out: number[] = [];
  for (const q of m.men) { if (q.side === p.side || isGk(q) || q.gag) continue; const a = ((q.x - p.x) * dx + (q.z - p.z) * dz) / d, l = Math.abs((q.x - p.x) * dz - (q.z - p.z) * dx) / d; if (a > 1 && a < d - 1 && l < 0.9 + a * 0.07) out.push(q.id); }
  return out.sort((i, j) => hypot(m.men[i]!.x - p.x, m.men[i]!.z - p.z) - hypot(m.men[j]!.x - p.x, m.men[j]!.z - p.z)).slice(0, 2);
}

export function startShot(m: Match, p: Man): void {
  const s = dirOf(p.side), g = gkOf(m, foe(p.side)), dist = goalDist(p), user: Seat = m.human, far = dist > 23, A = PERSONA[p.cap.persona], K = PERSONA[g.cap.persona];
  const sc = sits(user, p.side) ? null : aiPick(m, p, SHOTS, [A.shot[0], A.shot[1] * (dist < 9 ? 0.4 : 1), far ? 0 : A.shot[2]], KEEP), kc = sits(user, g.side) ? null : aiPick(m, g, KEEP, [K.keep[0], K.keep[1], far ? K.keep[2] * 0.3 : K.keep[2]], SHOTS);
  const say = user === 2 ? { tell: SHOTS[0]!, honest: false } : user === p.side ? tellOf(m, g, kc, KEEP) : tellOf(m, p, sc, far ? SHOTS.slice(0, 2) : SHOTS);
  m.shot = { by: p.id, gk: g.id, user, stage: 'choose', t: -SHOT.meet, wait: 0, sc, kc, sm: null, km: null, ...say, dist, blockers: wall(m, p), tap: [-1, -1], mark: ['none', 'none'], p: 0, end: 'wide', blocker: -1, aimY: 1, aimZ: 0, eta: 9, flyT: 0, done: false, side: m.rng() < 0.5 ? 1 : -1, keepZ: clamp(p.z * 0.12, -1.4, 1.4), live: null, open: false, pw: 0, pen: false, bz: 0, gz: 0, wz: 0 };
  m.phase = 'shot'; m.phaseT = 0; for (const P of m.pads) if (P) P.pick = P.tap = -1; m.wantShot = 0; m.stats[p.side].shots++; p.act = 'move'; p.kick = null; p.gag = null; g.gag = null; g.act = 'move';
  const S = m.shot; drop(m);
  if (!sits(user, p.side)) { const v = moveOf(m, p, ['shot']); if (v && m.rng() < levelOf(m, p.side).move + 0.15) { S.sc = 'move'; S.sm = v.id; } }
  if (!sits(user, g.side)) { const v = moveOf(m, g, ['save']); if (v && m.rng() < levelOf(m, g.side).move * 0.7) { S.kc = 'move'; S.km = v.id; } }
  g.x = -dirOf(g.side) * (PITCH.hl - 0.7); m.ev.push({ type: 'shot' }); void s;
}

export const markOf = (k: number): 'perfect' | 'good' | 'miss' => (k >= SHOT.sweet[0] && k <= SHOT.sweet[1] ? 'perfect' : k >= SHOT.fine[0] && k <= SHOT.fine[1] ? 'good' : 'miss');

const TIMING = { perfect: 0.15, good: 0.05, miss: -0.1, none: -0.05 };
const auto = (m: Match, s: Side): Mark => { const r = m.rng(), k = levelOf(m, s).sharp; return r < k ? 'perfect' : r < k + 0.45 ? 'good' : 'miss'; };

// ---------- quả phạt đền ----------
/** Chấm phạt đền cách khung thành bao xa. */
export const SPOT_D = 11;
/** Phía ngang sân (dấu của z) ứng với một hướng, tùy người chọn đang quay mặt về đâu. */
const zone = (c: Cmd | null, s: 1 | -1): number => (c === 'left' || c === 'gright' ? -s : c === 'right' || c === 'gleft' ? s : 0);
/** Máy chọn góc sút: theo tính cách; đọc được thói quen bay người của bên kia thì né ra. */
function spotPick(m: Match, p: Man): SpotCmd {
  const w = [...PERSONA[p.cap.persona].spot], H = habits(m, p); if (H) GUESS.forEach((c) => { w[SPOT.indexOf(CATCH[c])]! *= 1 / (1 + (H[c] ?? 0)); }); return draw(m, SPOT, w);
}
/** Máy đoán hướng bay: đọc được thói quen sút của bên kia thì canh sẵn góc quen. */
function guessPick(m: Match, g: Man): GuessCmd {
  const w = [...PERSONA[g.cap.persona].leap], H = habits(m, g); if (H) GUESS.forEach((c, i) => { w[i]! *= 1 + (H[CATCH[c]] ?? 0) * 1.4; }); return draw(m, GUESS, w);
}
/** Quả phạt đền, hoặc sút phạt nếu cho biết chỗ đặt bóng và hàng rào. Hai bên đoán hướng nhau, rồi cùng canh nhịp. */
export function startPen(m: Match, p: Man, spot: { x: number; z: number; wall: number[] } | null = null): void {
  const s = dirOf(p.side), g = gkOf(m, foe(p.side)), user: Seat = m.human, sc = sits(user, p.side) ? null : spotPick(m, p), kc = sits(user, g.side) ? null : guessPick(m, g);
  const say = user === p.side ? tellOf(m, g, kc, GUESS) : user === g.side ? tellOf(m, p, sc, SPOT) : { tell: SPOT[0]!, honest: false };
  const x = spot ? spot.x : s * (PITCH.hl - SPOT_D), z = spot ? spot.z : 0, h = atan2(PITCH.hl * s - x, -z * 0.8), first = spot ? m.men[spot.wall[0] ?? -1] : undefined;
  p.x = x - sin(h) * 0.5; p.z = z - cos(h) * 0.5; p.heading = h; g.x = s * (PITCH.hl - 0.45); g.z = 0; g.heading = atan2(-s, 0); for (const q of [p, g]) { q.act = 'move'; q.kick = null; q.gag = null; q.trick = null; q.tackle = null; q.wind = 0; q.speed = 0; }
  const b = m.ball; b.x = x; b.z = z; b.y = BALL_R; b.vx = b.vy = b.vz = b.sx = b.sy = b.sz = 0; b.owner = p.id; b.live = true; b.inNet = false; m.ballDir = p.heading;
  m.shot = { by: p.id, gk: g.id, user, stage: 'choose', t: -SHOT.meet, wait: 0, sc, kc, sm: null, km: null, ...say, dist: spot ? goalDist({ x, z, side: p.side }) : SPOT_D, blockers: spot ? spot.wall : [], tap: [-1, -1], mark: ['none', 'none'], p: 0, end: 'wide', blocker: -1, aimY: 1, aimZ: 0, eta: 9, flyT: 0, done: false, side: m.rng() < 0.5 ? 1 : -1, keepZ: 0, live: null, open: false, pw: 0, pen: true, bz: 0, gz: 0, wz: first ? Math.sign(first.z) || 1 : 0 };
  m.phase = 'shot'; m.phaseT = 0; for (const P of m.pads) if (P) P.pick = P.tap = -1; m.wantShot = 0; m.stats[p.side].shots++; drop(m); const S = m.shot;
  // Tuyệt chiêu thì khỏi đoán hướng: bóng đi đâu không ai biết, còn thủ môn thì che kín cả khung thành
  if (!sits(user, p.side)) { const v = moveOf(m, p, ['shot']); if (v && m.rng() < levelOf(m, p.side).move * 0.7) { S.sc = 'move'; S.sm = v.id; } }
  if (!sits(user, g.side)) { const v = moveOf(m, g, ['save']); if (v && m.rng() < levelOf(m, g.side).move * 0.55) { S.kc = 'move'; S.km = v.id; } }
  m.ev.push({ type: 'shot' });
}
const FREE = { perfect: 0.62, good: 0.5, miss: 0.2, none: 0.34 }, HIT = { perfect: 0.98, good: 0.93, miss: 0.6, none: 0.8 }, AIM = { perfect: 0.2, good: 0.02, miss: -0.2, none: -0.1 }, HAND = { perfect: 0.2, good: 0.06, miss: -0.14, none: -0.08 };
/** Trật hướng thì gần như chắc vào, trừ khi người sút hụt nhịp; đúng hướng thì hơn nhau ở nhịp canh. */
function penChance(m: Match): number {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, [hit, got] = S.mark, edge = (rate(p, 'sht') - rate(g, 'gk')) / 250, km = S.km ? MOVES[S.km] : null;
  if (S.blockers.length) {
    // Sút phạt: xa hơn, có hàng rào che góc gần. Vòng qua đầu hàng rào thì khó, mà góc còn lại thì thủ môn hay đứng chờ
    const far = 0.014 * Math.max(0, S.dist - 18), over = S.bz === S.wz ? 0.1 : 0, base = S.sm ? 0.66 : FREE[hit]; if (km) return clamp(base * 0.5 - km.k * 0.6 - far + edge, 0.03, 0.6);
    return !S.sm && S.bz === S.gz ? clamp(0.12 + AIM[hit] * 0.6 - HAND[got] * 0.4 - far * 0.5 + edge, 0.02, 0.4) : clamp(base - far - over + edge, 0.08, 0.8);
  }
  if (S.sm) return clamp(0.94 - (hit === 'miss' ? 0.2 : 0) - (km ? km.k + 0.1 : 0) - (got === 'perfect' ? 0.08 : 0), 0.05, 0.97); if (km) return clamp(HIT[hit] - km.k * 1.6 - HAND[got] * 0.6 + edge, 0.05, 0.9);
  return S.bz === S.gz ? clamp((S.bz === 0 ? 0.14 : 0.32) + AIM[hit] - HAND[got] + edge, 0.03, 0.75) : clamp(HIT[hit] + edge * 0.4, 0.5, 0.985);
}

function chance(m: Match): number {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, sm = S.sm ? MOVES[S.sm] : null, km = S.km ? MOVES[S.km] : null;
  let P = 0.27 + (rate(p, 'sht') * (sm?.k ?? 1) - rate(g, 'gk')) / 100 - 0.0125 * Math.max(0, S.dist - 12) - 0.1 * (sm?.id === 'trongtruong' ? 0 : S.blockers.length) - clamp((Math.abs(p.z) / Math.max(1, PITCH.hl - Math.abs(p.x)) - 1) * 0.1, 0, 0.22);
  if (S.sc !== 'move' && S.kc !== 'move') P += BEATS[S.sc as RingCmd] === S.kc ? 0.24 : BEATS[S.kc as RingCmd] === S.sc ? -0.22 : 0;
  if (sm?.weak?.cmd === S.kc) P -= sm.weak!.by; if (sm?.id === 'giaybay' && m.rng() < 0.5) P += 0.24; if (sm?.id === 'trechuyen' && (S.kc === 'dive' || S.kc === 'rush')) P += 0.16; if (km) P -= km.k;
  // Nhịp chân của người sút cộng vào, nhịp tay của thủ môn trừ đi; bên máy thì canh chuẩn theo độ khó
  P += TIMING[S.mark[0]] - TIMING[S.mark[1]] * 0.8; return clamp(P, 0.03, 0.94);
}

function fire(m: Match): void {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!; if (!sits(S.user, p.side)) S.mark[0] = auto(m, p.side); if (!sits(S.user, g.side)) S.mark[1] = auto(m, g.side);
  if (S.pen) { const s = dirOf(p.side); S.bz = S.sm ? [-1, 0, 1][Math.floor(m.rng() * 3)]! : zone(S.sc, s); S.gz = S.km ? S.bz : zone(S.kc, s); if (S.bz) S.side = S.bz as 1 | -1; } S.p = S.pen ? penChance(m) : chance(m);
  if (S.sm) cheer(m, p.side, -MOVES[S.sm].cost); if (S.km) cheer(m, g.side, -MOVES[S.km].cost);
  decide(m, sits(S.user, p.side) && S.mark[0] === 'miss' ? 2.4 : 1);
}

/** Bốc kết quả theo xác suất S.p, rồi tung cú sút bay đúng tới kết quả đó. `own` là mức dễ sút trật. */
function decide(m: Match, own: number): void {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, s = dirOf(p.side), gx = PITCH.hl * s, r = m.rng;
  // Bài nhập môn: thả đúng tầm là vào, nhẹ quá hay lố quá thì trật ra ngoài
  const taught = m.tutor && S.live !== null, goal = taught ? S.pw >= 0.45 && S.pw <= 1 : r() < S.p; let end: ShotEnd = 'goal';
  if (taught) end = goal ? 'goal' : 'wide';
  else if (!goal) {
    const near = !S.pen || S.bz === S.gz, fence = S.pen && S.blockers.length > 0 && S.bz === S.wz ? 1 : 0, w: [ShotEnd, number][] = !near ? [['post', 0.3], ['wide', 0.7], ['block', fence]] : [['save', S.km ? 3 : 0.85], ['parry', 0.7], ['block', S.pen ? fence : S.blockers.length * 0.9], ['post', 0.28], ['wide', 0.45 * own * (S.dist > 20 ? 1.5 : 1)]]; let q = r() * w.reduce((a, b) => a + b[1], 0);
    for (const [e, k] of w) { q -= k; if (q <= 0) { end = e; break; } } if (S.sc === 'fake') end = 'save';
  }
  S.end = end; S.t = 0; S.done = false; m.ev.push({ type: 'fire' });
  // Bóng vừa rời chân là hàng rào nhảy lên rồi tan
  for (const q of m.men) if (q.gag?.id === 'wall') { q.gag.dur = q.gag.t + 0.9; q.gag.vx = 1; }
  if (S.sc === 'fake') { S.stage = 'walk'; return; }
  const sd = S.side, mid = S.pen && S.bz === 0, chip = S.sc === 'chip', rush = S.kc === 'rush', slow = S.sm === 'trechuyen', drop = S.sm === 'roitudo', low = S.sm === 'daumay' || S.sm === 'khoanda', d = hypot(gx - m.ball.x, m.ball.z);
  if (end === 'goal') { S.aimZ = mid ? sd * r() * 0.6 : sd * lerp(2.1, 3.1, r()); S.aimY = chip ? 1.7 : drop ? 1.2 : low ? 0.9 : lerp(0.35, 2, r()); }
  else if (end === 'save' || end === 'parry') { S.aimZ = clamp(S.keepZ + sd * (S.kc === 'stay' || rush || mid ? 0.25 : lerp(1.2, 2.1, r())), -3.1, 3.1); S.aimY = S.kc === 'stay' || mid ? 1.15 : lerp(0.5, 1.7, r()); }
  else if (end === 'post') { if (r() < 0.4) { S.aimY = GOAL.h + 0.1; S.aimZ = sd * r() * 2.6; } else { S.aimZ = sd * (GOAL.hw + 0.03); S.aimY = lerp(0.6, 1.8, r()); } }
  else if (end === 'wide') { if (r() < 0.55) { S.aimY = lerp(3.3, 5.5, r()); S.aimZ = sd * r() * 3; } else { S.aimZ = sd * lerp(4.7, 7, r()); S.aimY = lerp(0.3, 2, r()); } }
  else { S.blocker = S.blockers[0]!; const q = m.men[S.blocker]!; S.aimY = 0.9; S.aimZ = q.z; }
  if (S.live) { strike(m, S, p, g, end, d); return; }
  const kick2 = S.pen && S.blockers.length > 0 && !S.sm, ax = end === 'block' ? m.men[S.blocker]!.x : gx, big = S.sm ? 34 : 27 + (S.mark[0] === 'perfect' ? 4 : 0), speed = drop ? clamp(3.95 * Math.sqrt(d), 13, 23) : chip ? clamp(3.3 * Math.sqrt(d), 9, 19) : slow ? clamp(3.1 * Math.sqrt(d), 8.5, 17) : kick2 ? 22 + d * 0.12 : Math.max(big, 15 + d * 0.5);
  p.kick = { type: 'shot', power: chip || slow || drop ? 0.42 : 0.85, foot: p.foot, contact: 0.2, done: false, aimX: ax, aimY: S.aimY, aimZ: S.aimZ, onGoal: true, perfect: S.sm !== null || S.mark[0] === 'perfect', dir: atan2(gx - p.x, S.aimZ - p.z), speed, arc: drop ? 1.2 : kick2 ? 0.95 : chip || slow ? 0.85 : 0.6, curl: kick2 && !mid && end !== 'block' ? sd * s * lerp(24, 40, clamp01(d / 28)) : S.sm === 'giochuong' ? -sd * 62 * Math.sign(s) : low || drop ? 0 : S.sm === 'tradac' ? -sd * 30 * Math.sign(s) : (p.foot === 'L' ? -1 : 1) * lerp(3, 16, clamp01(d / 30)), top: drop ? 0 : chip || slow ? -12 : 6, ...(drop ? { high: true } : {}) };
  p.act = 'kick'; p.actT = 0; S.stage = 'fly'; S.eta = 9;
}

// ---------- cú sút liền mạch ----------
export interface LiveOpt { kind: LiveKind; /** Lực đã canh; vùng đẹp 0,72 tới 0,9, quá 1 là giữ lố tay. */ power: number; /** Cần đẩy lên hay xuống: chọn góc. */ mz: number }
/** Sút ngay trong nhịp chạy, không dừng hình: ăn thua ở lực, góc, kiểu sút và chỗ đứng của thủ môn. */
export function startLive(m: Match, p: Man, o: LiveOpt): void {
  const s = dirOf(p.side), g = gkOf(m, foe(p.side)), gx = PITCH.hl * s, dist = goalDist(p), out = Math.abs(gx - g.x), wallMen = o.kind === 'chip' || o.kind === 'head' ? [] : wall(m, p);
  const sd: 1 | -1 = Math.abs(o.mz) > 0.3 ? (o.mz > 0 ? 1 : -1) : g.z > 0.15 ? -1 : g.z < -0.15 ? 1 : m.rng() < 0.5 ? 1 : -1;
  // Bóng cắt ngang mặt thủ môn cách anh ta bao xa; đã qua mặt thủ môn hoặc thủ môn đang nằm thì coi như lưới trống
  const past = (g.x - p.x) * s < 0.8, k = past ? 1 : (g.x - p.x) / (gx - p.x), miss = Math.abs(lerp(p.z, sd * 2.6, k) - g.z), open = past || (g.gag !== null && g.gag.t < g.gag.dur - 0.25);
  const pw = o.power, tone = o.kind === 'chip' ? (pw > 1 ? -0.14 : pw > 0.25 ? 0.05 : -0.06) : pw > 1 ? -0.16 : pw > 0.9 ? -0.05 : pw >= 0.72 ? 0.13 : pw >= 0.45 ? 0.05 : pw >= 0.25 ? -0.05 : -0.14;
  let near = 9; for (const q of m.men) if (q.side !== p.side && !isGk(q) && !q.gag) near = Math.min(near, hypot(q.x - p.x, q.z - p.z));
  let P = 0.23 + (rate(p, 'sht') - rate(g, 'gk')) / 100 - 0.0125 * Math.max(0, dist - 12) - 0.1 * wallMen.length - clamp((Math.abs(p.z) / Math.max(1, PITCH.hl - Math.abs(p.x)) - 1) * 0.1, 0, 0.22) + tone + clamp((miss - 1.6) * 0.11, -0.12, 0.26) - (near < 1.7 ? 0.07 : 0);
  // Mỗi kiểu có đất dụng võ riêng: cứa lòng ở rìa vòng cấm, lốp khi thủ môn bỏ vạch, đánh đầu khi thật gần
  if (o.kind === 'curl') P += dist > 12 && dist < 26 ? 0.08 : -0.06; else if (o.kind === 'chip') P += out > 5 ? 0.34 : out > 2.6 ? 0.2 : -0.17; else if (o.kind === 'head') P += dist < 9 ? 0.02 : -0.12; else if (o.kind === 'volley') P += 0.05; else P -= out > 5 && !past ? 0.06 : 0;
  if (open) P = Math.max(P, 0.86 - 0.008 * dist);
  m.shot = { by: p.id, gk: g.id, user: -1, stage: 'fly', t: 0, wait: 0, sc: o.kind === 'chip' ? 'chip' : 'power', kc: !open && dist < 10 && out > 2 ? 'rush' : 'dive', sm: null, km: null, tell: 'power', honest: true, dist, blockers: wallMen, tap: [-1, -1], mark: ['none', 'none'], p: clamp(P, 0.03, 0.95), end: 'wide', blocker: -1, aimY: 1, aimZ: 0, eta: 9, flyT: 0, done: false, side: sd, keepZ: g.z, live: o.kind, open, pw, pen: false, bz: 0, gz: 0, wz: 0 };
  m.phase = 'shot'; m.phaseT = 0; m.wantShot = 0; m.stats[p.side].shots++; p.act = 'move'; p.kick = null; p.trick = null; drop(m); m.ev.push({ type: 'live', id: p.id, kind: o.kind });
  decide(m, pw > 1 ? 4 : pw > 0.9 ? 2.2 : pw < 0.45 ? 0.5 : 1);
}

/** Vẽ đường bóng cho cú sút liền mạch: kiểu nào ra tốc độ, độ xoáy, độ bổng của kiểu đó. */
function strike(m: Match, S: NonNullable<Match['shot']>, p: Man, g: Man, end: ShotEnd, d: number): void {
  const s = dirOf(p.side), gx = PITCH.hl * s, b = m.ball, kind = S.live!, pw = Math.min(1, S.pw), stopAt = (end === 'save' || end === 'parry') && !S.open ? g.x : end === 'block' ? m.men[S.blocker]!.x : gx;
  if (end === 'goal' && kind === 'drive') S.aimY = lerp(0.3, 2.05, m.rng() * lerp(0.4, 1, pw)); if (end === 'goal' && kind === 'curl') S.aimY = lerp(0.6, 1.95, m.rng());
  const speed = kind === 'chip' ? clamp(3.3 * Math.sqrt(d), 9, 19) : kind === 'curl' ? lerp(18, 25, pw) : kind === 'head' ? lerp(11, 16, pw) : kind === 'volley' ? lerp(24, 31, pw) : lerp(18, 33, pw), curl = kind === 'curl' ? S.side * s * lerp(26, 44, clamp01(d / 28)) : kind === 'drive' ? (p.foot === 'L' ? -1 : 1) * lerp(3, 14, clamp01(d / 30)) : 0;
  const air = kind === 'head' || kind === 'volley', K = { type: 'shot' as const, power: kind === 'chip' ? 0.42 : lerp(0.4, 0.9, pw), foot: p.foot, contact: air ? 0.02 : kind === 'chip' ? 0.16 : 0.2, done: air, aimX: stopAt, aimY: S.aimY, aimZ: S.aimZ, onGoal: true, perfect: false, dir: atan2(gx - p.x, S.aimZ - p.z), speed, arc: kind === 'chip' ? 0.85 : 0.6, curl, top: kind === 'chip' ? -12 : 5 };
  S.stage = 'fly'; S.eta = 9;
  if (!air) { p.kick = K; p.act = 'kick'; p.actT = 0; return; }
  // Bóng đang ở trên không: chạm là đi luôn, không có nhịp lấy đà
  p.heading = K.dir; Object.assign(b, launchKick(b, K)); b.owner = -1; b.live = true; b.inNet = false; p.lockout = 0.6; m.lastSide = p.side; m.lastBy = p.id; m.events.push({ type: 'kick', kick: K, speed });
  if (kind === 'head') startGag(p, 'nod', 0.62, sin(p.heading) * 1.6, cos(p.heading) * 1.6, S.side); else { p.kick = K; p.act = 'kick'; p.actT = K.contact; }
}

export function stepShot(m: Match, dt: number, others: (skip: number[]) => void): void {
  const S = m.shot!, p = m.men[S.by]!, g = m.men[S.gk]!, s = dirOf(p.side), gx = PITCH.hl * s, b = m.ball; S.t += dt;
  if (S.stage === 'choose' || S.stage === 'wind') {
    const h = atan2(gx - p.x, -p.z * 0.8); p.heading = wrap(p.heading + wrap(h - p.heading) * (1 - exp(-12 * dt))); p.speed *= exp(-10 * dt); p.turn = p.accel = 0; dribble(m, p, dt);
    g.x += (gx - s * (S.pen ? 0.45 : 0.7) - g.x) * (1 - exp(-9 * dt)); g.z += (S.keepZ - g.z) * (1 - exp(-9 * dt)); g.speed = 0; g.heading = atan2(p.x - g.x, p.z - g.z);
  }
  if (S.stage === 'choose') {
    if (S.t < 0) return; S.wait = S.t;
    if (S.user >= 0) {
      for (const [me, mine] of [[p, true], [g, false]] as const) {
        const P = m.pads[me.side]; if (!P || !sits(S.user, me.side) || (mine ? S.sc : S.kc)) continue;
        const c = choice(m, P, me, S.pen ? (mine ? SPOT : GUESS) : mine ? SHOTS : KEEP, mine ? ['shot'] : ['save'], S.t >= SHOT.choose ? (S.pen ? [1, 1, 1] : mine ? [1, 0, 0] : [0, 1, 0]) : null, mine && S.dist > 23 ? 2 : -1); if (!c) continue;
        if (mine) { S.sc = c.cmd; S.sm = c.move; } else { S.kc = c.cmd; S.km = c.move; }
      }
      if (!S.sc || !S.kc) return;
    }
    S.stage = 'wind'; S.t = 0; for (const P of m.pads) if (P) P.tap = -1; m.ev.push({ type: 'wind' }); return;
  }
  if (S.stage === 'wind') {
    // Thủ môn chọn lao ra thì rời vạch ngay khi đối thủ lấy đà
    if (S.kc === 'rush') { const k = smooth(0.2, 1, S.t / SHOT.wind); g.x = gx - s * lerp(0.7, Math.min(6.2, S.dist * 0.42), k); g.speed = 5 * k; g.phase = (g.phase + (g.speed * dt) / 3) % 1; }
    if (S.user >= 0) {
      let all = true; for (const [i, me] of [p, g].entries()) { const P = m.pads[me.side]; if (!P || !sits(S.user, me.side)) continue; if (P.tap >= 0 && S.tap[i as 0 | 1] < 0) { S.tap[i as 0 | 1] = P.tap; S.mark[i as 0 | 1] = markOf(P.tap); } P.tap = -1; if (S.tap[i as 0 | 1] < 0) all = false; }
      // Người sút chạm là bóng đi ngay. Hai người cùng canh thì đợi đủ cả hai, và nán thêm một chút cho cú chạm từ máy kia kịp tới
      if (S.t >= SHOT.wind + (S.user === 2 ? SHOT.late : 0) || (all && S.user !== g.side)) fire(m);
    } else fire(m);
    return;
  }
  if (S.stage === 'walk') { walk(m, S, p, g, s, gx, dt, others); return; }

  // ---------- bóng bay ----------
  // Cú sút liền mạch: đá xong thì người sút chạy tiếp như mọi người
  others(S.end === 'block' ? [p.id, g.id, S.blocker] : [p.id, g.id]);
  if (p.act === 'kick') stepKick(m, p, IDLE, dt); else if (S.live && !p.gag) { p.aiX = p.x + s * 6; p.aiZ = p.z * 0.9; run(m, p, dt); }
  if (b.owner === p.id) { dribble(m, p, dt); return; }
  if (S.eta > 8) {
    const q = { ...b }, stop = S.end === 'block' ? m.men[S.blocker]!.x * s - 0.3 : S.open || g.x * s - 0.35 < b.x * s + 0.6 ? PITCH.hl - 0.2 : g.x * s - 0.35; let t = 0; while (q.x * s < stop && t < 3.5) { flight(q, 1 / 120); if (q.y < BALL_R) q.y = BALL_R; t += 1 / 120; }
    S.eta = t; S.flyT = 0; b.live = true; b.inNet = false; m.lastSide = p.side; m.lastBy = p.id;
  }
  S.flyT += dt; if (!S.done || S.end === 'goal' || S.end === 'post' || S.end === 'wide') stepFreeBall(b, dt, m.events);
  keeperMove(m, S, g, s, dt);
  if (!S.done && S.flyT >= S.eta) { S.done = true; arrive(m, S, p, g, s); }
  // Trong loạt luân lưu thì người giữ nhịp là `pens.ts`, không có bóng bật ra đá tiếp
  if (S.done && !m.pens && m.phase === 'shot' && (S.end === 'save' ? S.flyT > S.eta + 0.7 : S.flyT > S.eta + (S.end === 'goal' ? 1.5 : 0.35))) end(m);
}

/** Thủ môn đổ người đúng lúc bóng tới; nếu thua thì đổ nhầm bên hoặc trễ nhịp. */
function keeperMove(m: Match, S: NonNullable<Match['shot']>, g: Man, s: 1 | -1, dt: number): void {
  if (g.gag) return; const left = S.eta - S.flyT; g.speed = 0; if (S.open) return;
  if (S.live) g.z += clamp(S.aimZ * 0.4 - g.z, -1.5 * dt, 1.5 * dt); // nhích theo bóng trước khi đổ người
  if (S.pen) {
    // Phạt đền thì phải bay ngay lúc bóng rời chân: đoán sai là nằm nhìn bóng vào góc kia
    const to = S.km && S.end !== 'goal' ? Math.sign(S.aimZ) * Math.max(0, Math.abs(S.aimZ) - 0.75) : S.gz * (S.end === 'goal' && S.gz === S.bz ? 1.05 : S.gz === S.bz ? Math.max(0.2, Math.abs(S.aimZ) - 0.75) : 1.75);
    if (S.gz === 0 && !S.km) { if (left < (S.end === 'goal' ? 0.14 : 0.24)) startGag(g, S.end === 'save' ? 'smother' : S.end === 'parry' ? 'dive' : 'palm', S.end === 'save' ? 1.2 : 1.6, 0, 0, S.side); }
    else if (left < 0.46) startGag(g, 'dive', 1.4, 0, to / 0.42, ((Math.sign(to) || S.side) * s) as 1 | -1); return;
  }
  if (S.kc === 'rush') { if (left < 0.3) startGag(g, S.end === 'goal' ? 'bum' : 'smother', S.end === 'goal' ? 1.7 : 1.2, 0, 0, S.side); return; }
  const early = (S.sm === 'trechuyen' || S.sm === 'roitudo') && S.end === 'goal' ? 0.95 : 0.44;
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
    if (!S.done) { S.done = true; if (S.dist > 10.5) { const d = hypot(gx - p.x, p.z), k = 1 - 10 / d; p.x += (gx - p.x) * k; p.z += -p.z * k; } S.keepZ = p.z; S.aimZ = p.x; b.x = p.x + s * 0.5; b.z = p.z; startGag(g, 'early', 2.4, 0, -S.side * 4.2, (-S.side * s) as 1 | -1); }
    if (b.owner === p.id) {
      // Dắt bóng thong thả qua xác thủ môn rồi đẩy nhẹ vào lưới trống
      const x0 = S.aimZ, k = clamp01((t - 0.35) / 1.5), nx = lerp(x0, gx - s * 1.9, k), nz = lerp(S.keepZ, S.side * 0.9, smooth(0, 0.7, k)), vx = (nx - p.x) / dt, vz = (nz - p.z) / dt, v = hypot(vx, vz);
      p.x = nx; p.z = nz; if (v > 0.5) p.heading = wrap(p.heading + clamp(wrap(atan2(vx, vz) - p.heading), -8 * dt, 8 * dt)); p.speed = Math.min(v, 7); p.phase = (p.phase + (p.speed * dt) / (2 * stepLength(p.speed))) % 1; dribble(m, p, dt);
      if (k >= 1) { b.owner = -1; b.live = true; b.inNet = false; b.vx = s * 6.5; b.vz = 0; b.vy = 0; p.lockout = 3; m.lastSide = p.side; m.lastBy = p.id; }
    } else stepFreeBall(b, dt, m.events);
    if (t > 4.5) end(m); return;
  }
  others([p.id, g.id]);
  if (!S.done) {
    // Thủ môn lao tới nằm đè lên bóng, người sút vấp luôn
    const k = 1 - exp(-7 * dt), tx = b.x + s * 0.25; dribble(m, p, dt); const ox = g.x, oz = g.z; g.x += (tx - g.x) * k; g.z += (b.z - g.z) * k; g.speed = Math.min(8, hypot(g.x - ox, g.z - oz) / dt); g.phase = (g.phase + (g.speed * dt) / 3) % 1;
    if (Math.abs(g.x - tx) < 0.55 && Math.abs(g.z - b.z) < 0.5) { S.done = true; S.flyT = t; b.owner = g.id; startGag(g, 'smother', 1.5, 0, 0, S.side); startGag(p, 'face', 2, s * 3.2, 0, S.side); m.lastSide = g.side; m.lastBy = g.id; m.stats[g.side].saves++; m.ev.push({ type: 'end', end: 'save' }); }
    else if (t > 2.5) end(m);
  } else if (t > S.flyT + 0.9) end(m);
}
