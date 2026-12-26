import { BALL_R, DT, GOAL, PITCH, SEA, SPEED, stepLength } from '../constants.ts';
import { makeBall, stepFreeBall } from '../ball.ts';
import { atan2, clamp, cos, exp, hypot, sin, wrap } from '../math.ts';
import { movePlayer, separate } from '../player.ts';
import { stepTrick } from '../trick.ts';
import type { Input } from '../types.ts';
import { dribble, stepKick, tryControl } from '../world.ts';
import { carry, distribute, inBox, levelOf, nearest, passLine, plan, run, think, type PassOpt } from './ai.ts';
import { quickDuel, startDuel, stepDuel } from './duel.ts';
import { focus, human, strikeNow, sync } from './human.ts';
import { scold } from './foul.ts';
import { closePen, startPens, stepPens } from './pens.ts';
import { felt, nudge, settlePrank, stepPrank, sway } from './prank.ts';
import { canShoot, gkOf, startLive, startShot, stepShot } from './shots.ts';
import { stepTackles, stepWind } from './skill.ts';
import { CHEER, cheer, dirOf, drop, foe, goalDist, isGk, pace, post, solo, startGag, type FormId, type Man, type Match, type Phase, type Seat, type Side } from './state.ts';

const IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
/** Số pha dừng hình chọn thẻ tối đa mỗi hiệp: khoảng 12 giây một pha; quá ngưỡng thì giải quyết nhanh để trận không vụn. */
export const maxStops = (m: Match): number => Math.round(m.halfLen / 12);
export const minuteOf = (m: Match): number => Math.min(m.half === 1 ? 45 : m.half === 2 ? 90 : 120, Math.floor((m.half - 1) * 45 + (m.clock / m.halfLen) * (m.half === 3 ? 30 : 45)) + 1);

/** Cả hai đội về vị trí, bóng giữa sân. */
export function kickoff(m: Match, side: Side): void {
  for (const p of m.men) {
    const s = dirOf(p.side), q = post(m, p), u = Math.min(q.u * 0.86 - 4, -1.5); p.x = s * u; p.z = s * q.w * 0.9; if (hypot(p.x, p.z) < 9.4 && p.side !== side) p.x = -s * -9.6;
    p.heading = s > 0 ? Math.PI / 2 : -Math.PI / 2; p.speed = 0; p.gag = null; p.act = 'move'; p.kick = null; p.trick = null; p.tackle = null; p.wind = p.runT = 0; p.lockout = 0; p.held = 0; p.aiX = p.x; p.aiZ = p.z; p.aiIdle = true;
  }
  settlePrank(m); const s = dirOf(side), t = m.men[side * 11 + 10]!, a = m.men[side === 0 ? 0 : 19]!; t.x = -s * 0.5; t.z = 0; a.x = -s * 3.4; a.z = 4.4;
  Object.assign(m.ball, makeBall(0, 0)); m.ball.owner = -1; m.ballDir = t.heading; m.restart = { kind: 'kickoff', side, x: 0, z: 0, taker: t.id, t: 0 };
  m.phase = 'kickoff'; m.phaseT = 0; m.passTo = -1; m.wantShot = 0; drop(m); m.gkHold = 0; m.lastSide = side; m.lastBy = t.id; m.duel = null; m.shot = null; if (m.dog.on && m.dog.has) m.dog.has = false;
  for (const P of m.pads) if (P) { P.active = P.side === side ? t.id : P.side * 11 + (P.side === 0 ? 0 : 8); P.skip = false; } m.ev.push({ type: 'kickoff', side });
}

const at = (m: Match, p: Phase): boolean => m.phase === p;

/** Tiến trận đúng một bước. Đá với máy thì đưa một bộ nút; đá hai người thì đưa hai bộ, theo thứ tự hai đội. */
export function stepMatch(m: Match, input: Input | readonly [Input, Input], dt: number): void {
  const two = (Array.isArray(input) ? input : [input, input]) as readonly [Input, Input]; m.t += dt; m.phaseT += dt;
  for (const p of m.men) tick(m, p, dt); stepPrank(m, dt);
  switch (m.phase) {
    case 'intro': case 'half': case 'full': break;
    case 'kickoff': if (m.phaseT > 1.25) { const t = m.men[m.restart!.taker]!; take(m, t); t.immune = 2.2; m.phase = 'play'; m.restart = null; m.cool = 2.6; m.ev.push({ type: 'whistle', why: 'start' }); } break;
    case 'play': play(m, two, dt); break;
    case 'duel': stepDuel(m, dt); if (at(m, 'play')) { sync(m); m.plan.t = 0; } break;
    case 'pens': stepPens(m, dt); break;
    case 'shot': stepShot(m, dt, (skip) => { if (!m.pens) crowd(m, dt, skip); }); if (m.pens) { const S = m.shot; if (S?.done && S.flyT > S.eta + 0.45) closePen(m); break; } goals(m); if (at(m, 'play')) { sync(m); m.plan.t = 0; } break;
    case 'goal': celebrate(m, dt); if (m.phaseT > CHEER.end) { if (over(m) || m.half === 3) whistle(m); else kickoff(m, m.kickSide); } break;
    case 'dead': dead(m, dt); break;
  }
  if (m.phase === 'play' || m.phase === 'dead') dog(m, dt);
  for (const P of m.pads) if (P) P.prev = { ...two[P.side] };
}

function tick(m: Match, p: Man, dt: number): void {
  p.lockout = Math.max(0, p.lockout - dt); p.immune = Math.max(0, p.immune - dt); p.trapT += dt; p.trickWait = Math.max(0, p.trickWait - dt); p.runT = Math.max(0, p.runT - dt); p.held = m.ball.owner === p.id ? p.held + dt : 0;
  if (m.phase === 'play') { const t = p.stam; p.stam = clamp(p.stam + (p.speed > 6.2 ? -dt / (13 + p.cap.sta * 0.2) : p.speed < 3 ? dt / 34 : dt / 75), 0.05, 1); if (t > 0.18 && p.stam <= 0.18) m.ev.push({ type: 'tired', id: p.id }); }
  const g = p.gag; if (!g) return; g.t += dt;
  if (m.phase === 'duel' && m.duel!.stage !== 'act') return;
  if (g.id === 'wall') { p.speed = 0; if (g.t >= g.dur) p.gag = null; return; }
  const k = exp(-(g.id === 'slide' ? 1.5 : g.id === 'dream' ? 0.5 : 3.2) * dt); p.x += g.vx * dt; p.z += g.vz * dt; g.vx *= k; g.vz *= k;
  p.x = clamp(p.x, -56, 56); p.z = clamp(p.z, -36.8, 36.8);
  // "Mơ": vẫn chạy ngon lành dù bóng đã mất từ đời nào
  if (g.id === 'dream') { const v = hypot(g.vx, g.vz); p.speed = v; if (v > 0.5) p.heading = atan2(g.vx, g.vz); p.phase = (p.phase + (v * dt) / (2 * stepLength(v))) % 1; } else p.speed = 0;
  if (g.t >= g.dur) { p.gag = null; p.tackle = null; }
}

const over = (m: Match): boolean => m.clock >= m.halfLen;
function whistle(m: Match): void {
  if (m.half === 1) { m.phase = 'half'; m.phaseT = 0; m.ev.push({ type: 'whistle', why: 'half' }); for (const p of m.men) p.stam = Math.min(1, p.stam + 0.35); }
  else if (m.golden && m.tally[0] === m.tally[1]) { m.phase = 'half'; m.phaseT = 0; m.ev.push({ type: 'whistle', why: m.half === 3 ? 'pens' : 'extra' }); for (const p of m.men) p.stam = Math.min(1, p.stam + 0.25); }
  else { m.phase = 'full'; m.phaseT = 0; m.ev.push({ type: 'whistle', why: 'full' }); }
  m.ball.owner = -1; m.ball.vx = m.ball.vz = m.ball.vy = 0; m.dog.on = false; settlePrank(m);
}
/** Vào chặng kế tiếp: hiệp hai; hiệp phụ khi trận bắt buộc phân thắng bại mà đang hòa; đá phụ xong vẫn hòa thì luân lưu. */
export function secondHalf(m: Match): void { if (m.half === 3) { startPens(m); return; } const more = m.half > 1; m.half = more ? 3 : 2; m.clock = 0; settlePrank(m, true); m.formAt = 0; m.stops = 0; m.stopAt = -9; if (more) { cheer(m, 0, 30); cheer(m, 1, m.human === 2 ? 30 : 20); } kickoff(m, more ? (m.rng() < 0.5 ? 0 : 1) : 1); }

function take(m: Match, p: Man): void {
  m.ball.owner = p.id; m.ball.live = true; m.ball.inNet = false; m.ballDir = atan2(m.ball.x - p.x, m.ball.z - p.z); m.lastSide = p.side; m.lastBy = p.id; m.passTo = -1; m.freeT = 0; p.held = 0; p.lockout = 0; p.trapT = 0;
}

// ---------- đang đá ----------
function play(m: Match, two: readonly [Input, Input], dt: number): void {
  const b = m.ball; m.clock += dt; m.cool -= dt; m.slideCool -= dt; m.flair -= dt; for (const P of m.pads) if (P) P.heat = Math.max(0, P.heat - 0.028 * dt); m.since += dt; if (b.owner >= 0 && m.men[b.owner]!.side !== m.ownSide) { m.ownSide = m.men[b.owner]!.side; m.since = 0; } m.freeT = b.owner < 0 ? m.freeT + dt : 0;
  if (b.owner >= 0) m.stats[m.men[b.owner]!.side].poss += dt;
  if (over(m) && (m.clock > m.halfLen + 9 || Math.abs(b.x) < 26) && !m.wantShot) { whistle(m); return; }
  m.plan.t -= dt; if (m.plan.t <= 0) { m.plan.t = 0.12; plan(m); }
  const led: number[] = []; for (const P of m.pads) { if (!P) continue; if (human(m, P, two[P.side], dt)) led.push(P.active); if (!at(m, 'play')) return; } lift(m); reform(m);
  if (m.wantShot) { const p = m.men[m.wantShot - 1]!; m.wantShot = 0; if (b.owner === p.id && !p.gag && p.act !== 'kick') {
    // Máy sút vào khung thành của người chơi: tùy lựa chọn dừng hình mà cho bắt bằng thẻ hay để thủ môn tự lo
    if (!m.pads[p.side] && m.pads[foe(p.side)] && (m.stopMode === 'off' || (m.stopMode === 'few' && goalDist(p) > 17))) aiShot(m, p); else startShot(m, p); return;
  } }
  crowd(m, dt, led); sway(m, dt); stepTackles(m);
  if (m.phase !== 'play') return;
  if (m.dog.has) { b.owner = -1; }
  else if (b.owner >= 0) dribble(m, m.men[b.owner]!, dt);
  else { nudge(m, dt); stepFreeBall(b, dt, m.events); goals(m); if (m.phase !== 'play') return; control(m); if (at(m, 'shot')) return; }
  if (outside(m)) return;
  contact(m);
}

/** Cú sút liền mạch của máy: canh lực chuẩn tới đâu là tùy độ khó. */
function aiShot(m: Match, p: Man): void {
  const r = m.rng(), k = levelOf(m, p.side).sharp, d = goalDist(p), g = gkOf(m, foe(p.side)), out = Math.abs(-PITCH.hl * dirOf(g.side) - g.x); startLive(m, p, { kind: out > 4.5 && r < 0.6 ? 'chip' : d > 13 && d < 25 && m.rng() < 0.35 ? 'curl' : 'drive', power: r < k ? 0.8 : r < k + 0.45 ? 0.62 : 0.3 + m.rng() * 0.75, mz: m.rng() < 0.5 ? -1 : 1 });
}
/** Máy tự chỉnh thế trận: gần hết giờ mà thua thì dồn lên, đang thắng thì lùi về giữ. */
function lift(m: Match): void {
  const P = solo(m); if (!P) return; const s = foe(P.side), late = m.half === 2 && m.clock > m.halfLen * 0.55 && !m.squads[s].style.shift, gap = m.tally[s] - m.tally[P.side], v = late && m.level !== 'easy' ? (gap < 0 ? 1 : gap > 0 ? -1 : 0) : 0; if (v !== m.push[s]) { m.push[s] = v; m.ev.push({ type: 'push', side: s, v }); }
}

/** Đội biết đổi sơ đồ: thua thì dồn ba hậu vệ, dẫn thì đóng năm hậu vệ, hòa thì xoay cho đối thủ rối. */
function reform(m: Match): void {
  for (const s of [0, 1] as const) {
    if (!m.squads[s].style.shift) continue; const wait = Math.max(22, m.halfLen * 0.34); if (m.clock - m.formAt < wait) continue;
    const gap = m.tally[s] - m.tally[foe(s)], now = m.form[s], want: FormId = gap < 0 ? '343' : gap > 0 ? '541' : now === '433' ? '343' : '433'; m.formAt = m.clock; if (want === now) continue;
    m.form[s] = want; if (!m.pads[s]) m.push[s] = want === '343' ? 0.6 : want === '541' ? -0.7 : 0; m.plan.t = 0; m.ev.push({ type: 'form', side: s, form: want });
  }
}

/** Bước mọi cầu thủ do máy điều khiển. */
function crowd(m: Match, dt: number, skip: number[]): void {
  const b = m.ball;
  for (const p of m.men) {
    if (p.gag || skip.includes(p.id)) continue;
    if (p.trick) { stepTrick(p, dt, pace(p)); continue; } if (p.wind > 0) { stepWind(m, p, dt); if (p.gag) continue; movePlayer(p, 0, 0, 0, false, false, dt); continue; }
    if (p.act === 'kick') { const done = p.kick!.done; stepKick(m, p, IDLE, dt); if (!done && p.kick?.done) launched(m, p); continue; }
    if (m.tutor) { run(m, p, dt, 0.3); continue; }
    p.aiLag -= dt; const has = b.owner === p.id, P = m.pads[p.side], hot = m.plan.chase[p.side] === p.id || m.plan.press[p.side] === p.id || (P !== null && ((P.rush && isGk(p)) || (P.call && m.plan.cover[p.side] === p.id)));
    if (has && isGk(p)) { m.gkHold -= dt; p.aiX = p.x; p.aiZ = p.z; p.heading = wrap(p.heading + clamp(wrap((p.side === 0 ? Math.PI / 2 : -Math.PI / 2) - p.heading), -5 * dt, 5 * dt)); movePlayer(p, 0, 0, 0, false, true, dt); if (m.gkHold <= 0 && m.phase === 'play') distribute(m, p); continue; }
    if (p.aiLag <= 0 || hot) { if (p.aiLag <= 0) p.aiLag = (0.16 + m.rng() * 0.1) * (1 + 1.5 * felt(m, 'blackout')); else if (has) { run(m, p, dt); continue; } if (has) carry(m, p); else think(m, p); if (p.act !== 'move') continue; }
    run(m, p, dt, hot ? 0.25 : 0.7);
  }
  separate(m.men, b.owner >= 0 ? b.owner : solo(m)?.active ?? -1);
}

function launched(m: Match, p: Man): void { m.lastSide = p.side; m.lastBy = p.id; m.freeT = 0; m.plan.t = 0; m.noAir = false; const P = m.pads[p.side]; if (P && m.passTo >= 0 && !isGk(m.men[m.passTo]!)) focus(m, P, m.passTo); }

function control(m: Match): void {
  const b = m.ball; if (b.inNet) return;
  const near = m.men.filter((p) => !p.gag && p.lockout <= 0 && Math.abs(p.x - b.x) < 1.3 && Math.abs(p.z - b.z) < 1.3).sort((p, q) => hypot(p.x - b.x, p.z - b.z) - (p.id === m.passTo ? 0.4 : 0) - hypot(q.x - b.x, q.z - b.z) + (q.id === m.passTo ? 0.4 : 0)); // người được chuyền biết trước điểm rơi nên được ưu tiên
  for (const p of near) {
    // Bóng bổng tới tầm đầu hoặc tầm chân: đã bấm SÚT từ trước thì dứt điểm luôn, khỏi khống chế
    if (!isGk(p) && b.y > 0.5 && b.y < 2.35 && hypot(p.x - b.x, p.z - b.z) < 1.05 && m.lastBy !== p.id && canShoot(p) && goalDist(p) < 21) {
      const P = m.pads[p.side], w = P ? P.want : null; let go = w?.key === 'shoot'; if (!P && m.lastSide === p.side && !m.noAir && goalDist(p) < 13) { go = m.rng() < 0.5; m.noAir = true; }
      if (go) { startLive(m, p, { kind: b.y > 1.2 ? 'head' : 'volley', power: w ? (w.tap ? 0.7 : w.power) : 0.6, mz: P ? P.prev.mz : m.rng() < 0.5 ? -1 : 1 }); return; }
    }
    if (isGk(p) && inBox(b.x, b.z, p.side) && b.y < 2.3 && m.lastBy !== p.id) { b.owner = p.id; b.vx = b.vy = b.vz = 0; m.gkHold = 1.1; } else tryControl(m, p);
    if (b.owner >= 0) { gained(m, p); return; }
  }
}

function gained(m: Match, p: Man): void {
  if (m.passTo >= 0 && m.men[m.passTo]!.side === p.side) { m.stats[p.side].good++; cheer(m, p.side, 1); }
  m.ev.push({ type: 'gain', id: p.id, from: 'free' }); p.held = 0; m.lastSide = p.side; m.lastBy = p.id; m.passTo = -1; m.plan.t = 0; m.resetIn = 0; sync(m);
  const P = m.pads[p.side]; if (P && P.want && !isGk(p)) { const w = P.want; P.want = null; if (w.key !== 'shoot' || canShoot(p)) strikeNow(m, p, w, P.prev); }
}

function contact(m: Match): void {
  const o = m.ball.owner; if (o < 0 || m.tutor) return; const a = m.men[o]!; if (isGk(a) || a.immune > 0 || a.act === 'kick' || a.gag || (a.trick && a.trick.win) || m.ball.y > 0.7) return;
  const D = foe(a.side), PD = m.pads[D], mineD = PD !== null; let best: Man | null = null, bd = 9;
  for (let k = D * 11; k < D * 11 + 11; k++) {
    const d = m.men[k]!; if (d.gag || d.lockout > 0 || d.act === 'kick' || d.wind > 0) continue; const dx = d.x - a.x, dz = d.z - a.z, n = hypot(dx, dz); if (n > 1.7 || n >= bd) continue;
    if (n > ((dx * sin(a.heading) + dz * cos(a.heading)) / n > 0.1 ? 1.65 : 1.1)) continue;
    const star = PD !== null && k === PD.active; if (star || (PD && (PD.call || isGk(d))) ? m.cool > 0.5 : m.cool > 0) continue; if (PD && !star && !PD.call && !isGk(d) && goalDist(a) > 22) continue; bd = n; best = d;
  }
  // Đá hai người thì pha dừng hình nào cũng là hai người thật đấu trí với nhau
  if (!best) return; const user: Seat = m.pads[a.side] ? (mineD ? 2 : a.side) : PD && best.id === PD.active ? D : -1;
  // Hai pha dừng cách nhau ít nhất 5 giây, trừ khi đã sát khung thành. Chọn "ít" thì chỉ dừng ở pha đáng xem, "tắt" thì không dừng
  const few = m.stopMode === 'few', due = m.clock - m.stopAt > (few ? 16 : 5) || m.clock < m.stopAt || goalDist(a) < (few ? 20 : 27);
  if (user >= 0 && due && m.stops < (m.stopMode === 'off' ? 0 : few ? Math.ceil(maxStops(m) / 2) : maxStops(m))) { m.stopAt = m.clock; startDuel(m, a, best, user); } else quickDuel(m, a, best);
  if (m.phase === 'play') sync(m);
}

function goals(m: Match): void {
  for (const e of m.events) {
    if (e.type !== 'goal' || m.phase === 'goal') continue; const side: Side = e.side > 0 ? 0 : 1, by = m.men[m.lastBy]!, own = by.side !== side, hero = own ? nearest(m, m.ball.x, m.ball.z, side)[0] : by;
    m.tally[side]++; m.kickSide = foe(side); m.scorers.push({ name: own ? `${by.cap.name} (phản lưới)` : by.cap.name, side, min: minuteOf(m) }); cheer(m, foe(side), 22); cheer(m, side, 3);
    m.duel = null; m.shot = null; m.phase = 'goal'; m.phaseT = 0; for (const P of m.pads) if (P) P.skip = false; m.lastBy = hero.id; m.ev.push({ type: 'score', side, by: hero.id }); return;
  }
}

function celebrate(m: Match, dt: number): void {
  // Ai đang chơi cũng xin bỏ qua thì tua tới lúc giao bóng
  if (m.phaseT > CHEER.skip && m.phaseT < CHEER.end - 0.5 && m.human >= 0 && m.pads.every((P) => !P || P.skip)) m.phaseT = CHEER.end - 0.5;
  const h = m.men[m.lastBy]!, b = m.ball; if (b.owner >= 0) b.owner = -1; stepFreeBall(b, dt, m.events); m.events = m.events.filter((e) => e.type !== 'goal');
  for (const p of m.men) {
    if (p.act === 'kick') { stepKick(m, p, IDLE, dt); continue; } if (p.gag) continue;
    if (p.side !== h.side) { if (m.phaseT > 0.5 && hypot(p.x - h.x, p.z - h.z) < 26 && m.rng() < 0.02) startGag(p, 'palm', 2.6, 0, 0, 1); movePlayer(p, 0, 0, 0, false, false, dt); continue; }
    if (p === h) { movePlayer(p, 0, 0, 0, false, false, dt); if (m.phaseT > 0.2 && p.speed < 0.5) startGag(p, 'joy', 4.6); continue; }
    if (isGk(p)) { movePlayer(p, 0, 0, 0, false, false, dt); if (p.speed < 0.3) startGag(p, 'joy', 3); continue; }
    const a = p.id * 2.4, r = 1.9 + (p.id % 3) * 0.6; p.aiX = h.x + sin(a) * r; p.aiZ = h.z + cos(a) * r; p.aiFast = true; run(m, p, dt, 0.5); if (hypot(p.aiX - p.x, p.aiZ - p.z) < 0.8) { p.heading = atan2(h.x - p.x, h.z - p.z); startGag(p, 'joy', 4); }
  }
  separate(m.men, h.id);
}

// ---------- bóng chết ----------
function outside(m: Match): boolean {
  const b = m.ball, ox = Math.abs(b.x) > PITCH.hl + BALL_R, oz = Math.abs(b.z) > PITCH.hw + BALL_R; if ((!ox && !oz) || b.inNet || m.dog.has) return false;
  // Đang bay vào lưới thì để luật bàn thắng lo
  if (ox && Math.abs(b.z) < GOAL.hw && b.y < GOAL.h && b.owner < 0 && Math.abs(b.x) < PITCH.hl + GOAL.depth) return false;
  const sea = b.z < SEA.z || (b.y > 1.2 && b.z < -PITCH.hw && b.vz < -5); let kind: 'throw' | 'corner' | 'goalkick' = 'throw', side = foe(m.lastSide), x = clamp(b.x, -50, 50), z = Math.sign(b.z) * (PITCH.hw - 0.2);
  if (ox) { const at: Side = b.x > 0 ? 1 : 0; if (m.lastSide === at) { kind = 'corner'; side = foe(at); x = Math.sign(b.x) * (PITCH.hl - 0.5); z = Math.sign(b.z || 1) * (PITCH.hw - 0.5); } else { kind = 'goalkick'; side = at; x = Math.sign(b.x) * (PITCH.hl - 5.5); z = Math.sign(b.z || 1) * 4; } }
  b.owner = -1; m.restart = { kind, side, x, z, taker: -1, t: 0 }; m.phase = 'dead'; m.phaseT = 0; m.passTo = -1; drop(m); m.ev.push({ type: 'out', kind, side, sea }, { type: 'whistle', why: 'out' }); return true;
}

function dead(m: Match, dt: number): void {
  const R = m.restart!, b = m.ball, s = dirOf(R.side), was = R.t; R.t += dt;
  if (R.foul && scold(m, was)) return; const court = R.foul !== undefined && R.foul !== null;
  if (court) { /* thầy giám thị đang hỏi tội, bóng nằm yên chờ */ } else if (R.t < 0.75) { stepFreeBall(b, dt, m.events); m.events = m.events.filter((e) => e.type !== 'goal'); } else if (R.taker < 0) {
    if (over(m)) { whistle(m); return; }
    Object.assign(b, makeBall(R.x, R.z)); b.owner = -1; b.live = true; m.lastSide = R.side; R.taker = R.kind === 'goalkick' ? gkOf(m, R.side).id : nearest(m, R.x, R.z, R.side)[0].id; m.plan.chase = [-1, -1]; m.plan.press = [-1, -1]; m.plan.cover = [-1, -1];
    const P = m.pads[R.side]; if (P && R.kind !== 'goalkick') focus(m, P, R.taker); m.plan.path.length = 0;
  }
  for (const p of m.men) {
    if (p.gag) continue; if (p.act === 'kick') { stepKick(m, p, IDLE, dt); continue; }
    if (p.id === R.taker) { p.aiX = R.x - s * (R.kind === 'throw' ? 0 : R.kind === 'corner' ? -0.3 : 0.6); p.aiZ = R.z + Math.sign(R.z) * (R.kind === 'goalkick' ? 0 : 0.35); p.aiFast = true; run(m, p, dt, 0.2); continue; }
    p.aiLag -= dt; if (p.aiLag <= 0) { p.aiLag = 0.25 + m.rng() * 0.1; think(m, p); if (p.side !== R.side || court) { const dx = p.aiX - R.x, dz = p.aiZ - R.z, d = hypot(dx, dz) || 1; if (d < 6) { p.aiX = R.x + (dx / d) * 6; p.aiZ = R.z + (dz / d) * 6; } } }
    run(m, p, dt);
  }
  separate(m.men, R.taker);
  if (R.taker < 0 || court) return; const t = m.men[R.taker]!, d = hypot(t.x - t.aiX, t.z - t.aiZ);
  if ((d < 0.5 && R.t > 1.5) || R.t > (R.kind === 'corner' ? 3.6 : 2.7)) {
    t.x = t.aiX; t.z = clamp(t.aiZ, -34.4, 34.4); t.speed = 0; t.heading = R.kind === 'throw' ? (R.z > 0 ? Math.PI : 0) : atan2(-Math.sign(R.x) * (R.kind === 'corner' ? 0.4 : 1), R.kind === 'corner' ? -Math.sign(R.z) : 0); take(m, t); t.immune = 2.6; t.held = -0.4; m.gkHold = 0.5; m.phase = 'play'; m.phaseT = 0; m.restart = null; m.cool = Math.max(m.cool, 2.2); m.plan.t = 0;
    for (const p of m.men) if (p.side !== t.side) { const dx = p.x - t.x, dz = p.z - t.z, n = hypot(dx, dz) || 1; if (n < 4.5) { p.x = clamp(t.x + (dx / n) * 4.5, -52, 52); p.z = clamp(t.z + (dz / n) * 4.5, -33.5, 33.5); } }
  }
}

// ---------- con Vện ----------
function dog(m: Match, dt: number): void {
  const d = m.dog, b = m.ball; if (d.due < 0 || d.gone) return;
  const now = (m.half - 1) * m.halfLen + m.clock;
  if (!d.on) { if (now > d.due && m.phase === 'play' && Math.abs(b.x) < 34 && !m.wantShot) { d.on = true; d.x = b.x + (m.rng() - 0.5) * 26; d.z = 37; d.heading = Math.PI; d.speed = 9; d.t = 0; m.ev.push({ type: 'dog', what: 'enter' }); } return; }
  d.t += dt; let tx = b.x, tz = b.z, v = 11.5;
  if (d.has) { const a = d.t * 1.7; tx = d.x + sin(d.heading + sin(a) * 1.5) * 6; tz = d.z + cos(d.heading + sin(a) * 1.5) * 6; if (Math.abs(tx) > 40) tx = Math.sign(tx) * 20; if (Math.abs(tz) > 26) tz = 0; v = 8.1; } else if (d.t > 30 || d.speed === 0) { tx = d.x; tz = 60; }
  if (!d.has && d.due === 0) { tx = d.x > 0 ? d.x + 5 : d.x - 5; tz = 60; v = 10; }
  const w = wrap(atan2(tx - d.x, tz - d.z) - d.heading); d.heading = wrap(d.heading + clamp(w, -5.5 * dt, 5.5 * dt)); d.speed += (v * (Math.abs(w) > 1.2 ? 0.6 : 1) - d.speed) * Math.min(1, 4 * dt); d.x += sin(d.heading) * d.speed * dt; d.z += cos(d.heading) * d.speed * dt; d.phase = (d.phase + d.speed * dt * 0.42) % 1;
  if (d.z > 40) { d.on = false; d.gone = true; m.ev.push({ type: 'dog', what: 'leave' }); return; }
  if (m.phase !== 'play') { if (d.has) { d.has = false; d.due = 0; } return; }
  if (d.has) {
    b.owner = -1; b.x = d.x + sin(d.heading) * 0.62; b.z = d.z + cos(d.heading) * 0.62; b.y = 0.34 + Math.abs(sin(d.phase * Math.PI * 2)) * 0.08; b.vx = sin(d.heading) * d.speed; b.vz = cos(d.heading) * d.speed; b.vy = 0; b.sx = b.sy = b.sz = 0; m.passTo = -1; m.freeT = 1; m.cool = Math.max(m.cool, 1); m.clock -= dt;
    if (d.t > 9 || (d.t > 3.2 && m.men.some((p) => !isGk(p) && !p.gag && hypot(p.x - b.x, p.z - b.z) < 1.05))) { d.has = false; d.due = 0; b.vy = 4; b.vx *= 0.3; b.vz *= 0.3; b.y = 0.5; m.ev.push({ type: 'dog', what: 'lost' }); }
  } else if (d.due !== 0 && hypot(b.x - d.x, b.z - d.z) < 0.95 && b.y < 1 && !(b.owner >= 0 && isGk(m.men[b.owner]!))) { d.has = true; d.t = 0; if (b.owner >= 0) { const p = m.men[b.owner]!; startGag(p, 'spin', 1.6, 0, 0, 1); } b.owner = -1; drop(m); m.ev.push({ type: 'dog', what: 'grab' }); }
}
export { DT, SPEED, passLine, focus, startPens, type PassOpt };
