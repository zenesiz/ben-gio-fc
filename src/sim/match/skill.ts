import { BALL_R } from '../constants.ts';
import { atan2, clamp, cos, hypot, sin, wrap } from '../math.ts';
import { beginTrick, trickOf } from '../trick.ts';
import type { TrickId } from '../types.ts';
import { knockOn } from '../world.ts';
import { levelOf } from './ai.ts';
import { foul, risk } from './foul.ts';
import { cheer, foe, isGk, rate, startGag, type Man, type Match } from './state.ts';

/** Đối thủ gần nhất ở nửa trước mặt, trong tầm có thể bị động tác qua người đánh lừa. */
export function facing(m: Match, p: Man, reach = 3.3): Man | null {
  let best: Man | null = null, bd = reach;
  for (const q of m.men) {
    if (q.side === p.side || (q.gag && !q.tackle)) continue; const dx = q.x - p.x, dz = q.z - p.z, n = hypot(dx, dz);
    if (n < bd && dx * sin(p.heading) + dz * cos(p.heading) > -0.25 * n) { bd = n; best = q; }
  }
  return best;
}

/**
 * Qua người trong nhịp chạy. Làm lúc đối thủ đã áp vào khoảng 1 tới 3 mét thì mới ăn; né một cú xoạc thì dễ hơn hẳn.
 * Lạm dụng liên tục thì đối thủ nhờn.
 */
export function doTrick(m: Match, p: Man, fx: number, fz: number, force: TrickId | null = null): void {
  if (p.trick || p.trickWait > 0 || p.act === 'kick' || p.gag || m.ball.owner !== p.id) return;
  const q = facing(m, p), id = force ?? trickOf(p, fx, fz, q !== null); beginTrick(p, id, fx, fz); p.stam = Math.max(0.05, p.stam - 0.025);
  let win = false;
  if (q) {
    const P = m.pads[p.side], slide = q.tackle !== null || q.wind > 0, edge = P ? -levelOf(m, q.side).edge * 0.8 : m.pads[q.side] ? levelOf(m, p.side).edge : 0;
    const k = 0.52 + (rate(p, 'dri') - rate(q, 'def')) / 100 + (slide ? 0.32 : 0) + (q.speed > 5 ? 0.07 : 0) + (id === 'knock' ? -0.08 : id === 'drag' ? -0.03 : id === 'fake' ? 0.04 : 0) + edge - (P?.heat ?? 0);
    win = m.tutor || m.rng() < clamp(k, 0.12, 0.93); if (P) P.heat = Math.min(0.4, P.heat + 0.11); m.stats[p.side].duels++; m.stats[q.side].duels++;
    if (win) {
      p.trick!.win = true; p.immune = Math.max(p.immune, 1.5); m.cool = Math.max(m.cool, levelOf(m, q.side).rest * 0.42); m.stats[p.side].won++; cheer(m, p.side, 6); cheer(m, q.side, 1);
      if (q.tackle) { q.tackle.hit = true; if (q.gag) q.gag.dur += 0.55; } else if (id === 'fake') { const h = q.heading; startGag(q, 'slide', 1.25, sin(h) * 6, cos(h) * 6, p.trick!.side); } else startGag(q, m.rng() < 0.55 ? 'spin' : 'bum', 1.3, 0, 0, p.trick!.side);
    } else { p.immune = 0; m.cool = Math.min(m.cool, 0.1); }
  }
  if (id === 'knock') { knockOn(m, p, fx, fz); m.passTo = p.id; m.lastSide = p.side; m.lastBy = p.id; m.freeT = 0; m.plan.t = 0; }
  m.ev.push({ type: 'trick', id: p.id, trick: id, foe: q?.id ?? -1, win });
}

/** Xoạc theo hướng cần, được hút nhẹ về phía bóng nếu bóng ở trước mặt. */
export function startSlide(m: Match, d: Man, mx: number, mz: number): boolean {
  if (d.gag || d.act === 'kick' || d.trick || isGk(d) || m.ball.owner === d.id) return false; const b = m.ball, o = b.owner >= 0 ? m.men[b.owner]! : null, n = hypot(mx, mz);
  let ux = n > 0.3 ? mx / n : sin(d.heading), uz = n > 0.3 ? mz / n : cos(d.heading); const vx = o ? sin(o.heading) * o.speed : b.vx, vz = o ? cos(o.heading) * o.speed : b.vz, dx = b.x + vx * 0.24 - d.x, dz = b.z + vz * 0.24 - d.z, r = hypot(dx, dz) || 1;
  if (r < 6.5 && (dx * ux + dz * uz) / r > (n > 0.3 ? 0.3 : -0.2)) { ux = dx / r; uz = dz / r; }
  const v = Math.max(7.6, d.speed + 2); d.heading = atan2(ux, uz); startGag(d, 'slide', 1.15, ux * v, uz * v, m.rng() < 0.5 ? 1 : -1); d.tackle = { ux, uz, hit: false }; d.stam = Math.max(0.05, d.stam - 0.045); m.ev.push({ type: 'slide', id: d.id }); return true;
}

/** Mỗi bước: chân người đang xoạc quét trúng bóng hay trúng người nào. */
export function stepTackles(m: Match): void {
  const b = m.ball;
  for (const d of m.men) {
    const T = d.tackle; if (!T) continue; if (!d.gag || d.gag.id !== 'slide') { d.tackle = null; continue; } if (T.hit || d.gag.t > 0.62) continue;
    const fx = d.x + T.ux * 0.8, fz = d.z + T.uz * 0.8, near = hypot(b.x - fx, b.z - fz); if (b.y > 0.8) continue;
    if (b.owner < 0) { if (near < 0.8 && m.lastBy !== d.id && !b.inNet) { T.hit = true; loose(m, d, T.ux, T.uz, 4.2); m.ev.push({ type: 'tackle', id: d.id, on: -1, win: true, behind: false }); } continue; }
    const a = m.men[b.owner]!; if (a.side === d.side || isGk(a) || (near > 0.85 && hypot(a.x - fx, a.z - fz) > 0.8)) continue; T.hit = true;
    const behind = T.ux * sin(a.heading) + T.uz * cos(a.heading) > 0.62, edge = m.pads[d.side] ? -levelOf(m, a.side).edge * 0.6 : m.pads[a.side] ? levelOf(m, d.side).edge * 0.8 : 0;
    const win = m.tutor || m.rng() < clamp(0.64 + (rate(d, 'def') - rate(a, 'dri')) / 110 - (behind ? 0.16 : 0) - (a.trick ? 0.4 : 0) - (a.immune > 0 ? 0.3 : 0) + edge, 0.08, 0.9); m.stats[a.side].duels++; m.stats[d.side].duels++;
    // Đang làm động tác qua người thì chân nó quét vào không khí, khó mà thổi được
    if (!m.tutor && m.rng() < risk(win, behind) * (a.trick ? 0.4 : 1)) { m.stats[a.side].won++; foul(m, d, a, behind); return; }
    m.ev.push({ type: 'tackle', id: d.id, on: a.id, win, behind });
    if (win) { startGag(a, 'flip', 1.5, sin(a.heading) * 2.6, cos(a.heading) * 2.6, d.gag.side); loose(m, d, T.ux, T.uz, 2.6); m.stats[d.side].won++; cheer(m, d.side, 7); cheer(m, a.side, 2); d.gag.dur = Math.min(d.gag.dur, d.gag.t + 0.42); }
    else { a.immune = Math.max(a.immune, 1.2); m.stats[a.side].won++; cheer(m, a.side, 3); d.gag.dur += 0.3; }
  }
}
function loose(m: Match, d: Man, ux: number, uz: number, v: number): void {
  const b = m.ball; b.owner = -1; b.y = Math.max(b.y, BALL_R); b.vx = ux * v + (m.rng() - 0.5) * 1.6; b.vz = uz * v + (m.rng() - 0.5) * 1.6; b.vy = 1.1; b.sx = b.sy = b.sz = 0; b.live = true; m.passTo = -1; m.lastSide = d.side; m.lastBy = d.id; m.freeT = 0; m.plan.t = 0; for (const P of m.pads) if (P) { P.hold.key = null; P.aim = null; }
}

/** Máy lấy đà rồi mới xoạc: có báo trước để người chơi kịp vuốt né. */
export function maybeWind(m: Match, p: Man, c: Man, dt: number): void {
  if (!m.pads[c.side] || m.pads[p.side] || m.slideCool > 0 || p.wind > 0 || p.gag || c.immune > 0 || c.trick || p.stam < 0.2) return; const d = hypot(p.x - c.x, p.z - c.z); if (d < 1.9 || d > 3.6) return;
  const hot = p.cap.persona === 'nong' ? 1 : p.cap.persona === 'nhat' ? 0.15 : 0.45, pace = m.level === 'hard' ? 1.5 : m.level === 'mid' ? 1.1 : 0.7, mode = m.stopMode === 'off' ? 2 : m.stopMode === 'few' ? 1.5 : 1;
  if (m.rng() < hot * pace * mode * m.squads[p.side].style.slide * dt) { p.wind = m.level === 'hard' ? 0.34 : m.level === 'mid' ? 0.42 : 0.5; m.slideCool = 5 + m.rng() * 5; m.ev.push({ type: 'windup', id: p.id }); }
}
export function stepWind(m: Match, p: Man, dt: number): void {
  if (p.wind <= 0) return; const b = m.ball, c = b.owner >= 0 ? m.men[b.owner]! : null; if (!c || c.side !== foe(p.side)) { p.wind = 0; return; }
  p.wind -= dt; p.heading = wrap(p.heading + clamp(wrap(atan2(c.x - p.x, c.z - p.z) - p.heading), -7 * dt, 7 * dt)); if (p.wind <= 0) { p.wind = 0; startSlide(m, p, c.x + sin(c.heading) * c.speed * 0.3 - p.x, c.z + cos(c.heading) * c.speed * 0.3 - p.z); }
}
