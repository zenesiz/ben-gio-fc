import { BALL_R, PITCH } from '../constants.ts';
import { clamp, clamp01, cos, hypot, sin } from '../math.ts';
import { movePlayer } from '../player.ts';
import { CHARGE } from '../shot.ts';
import { stepTrick } from '../trick.ts';
import type { Input } from '../types.ts';
import { aimCross, aimPass, aimThrough, doPass, kick, nearest, reach } from './ai.ts';
import { doTrick, startSlide } from './skill.ts';
import { canShoot, gkOf, startLive } from './shots.ts';
import { dirOf, foe, goalDist, isGk, pace, type KickKey, type Man, type Match, type Pad, type Side, type Want } from './state.ts';

/** Bấm nhả dưới mức này là "chạm"; lâu hơn là đang canh lực. */
export const TAP = 0.2;
const KEYS: KickKey[] = ['pass', 'through', 'lob', 'shoot'];
const FULL: Record<KickKey, number> = { pass: 0.7, through: 0.7, lob: 0.75, shoot: CHARGE.full }, MAX: Record<KickKey, number> = { pass: 1, through: 1, lob: 1.05, shoot: CHARGE.max };
/** Lực 0..1 theo thời gian giữ nút; cú sút giữ lố thì vượt 1. */
export const powerOf = (key: KickKey, t: number): number => (key === 'shoot' ? (t > CHARGE.full * 1.18 ? 1.1 : clamp01(t / CHARGE.full)) : clamp01((t - 0.1) / (FULL[key] - 0.1)));

export function focus(m: Match, P: Pad, id: number): void { if (id < 0 || id === P.active) return; P.active = id; m.ev.push({ type: 'switch', id }); }

/** Người chơi luôn điều khiển người có bóng, hoặc người gần pha bóng nhất. */
export function sync(m: Match): void {
  const o = m.ball.owner; if (o < 0) return; const c = m.men[o]!;
  for (const P of m.pads) {
    if (!P) continue; const h = P.side, me = m.men[P.active]!;
    if (c.side === h) { if (!isGk(c)) focus(m, P, o); }
    else if (me.gag || hypot(me.x - c.x, me.z - c.z) > 13) { const g = -PITCH.hl * dirOf(h); focus(m, P, nearest(m, c.x + Math.sign(g - c.x) * 3, c.z * 0.92, h)[0].id); }
  }
}

/** Đổi vòng qua ba người gần bóng nhất. */
function next(m: Match, P: Pad): void {
  const b = m.ball, list = m.men.filter((p) => p.side === P.side && !isGk(p) && !p.gag).sort((p, q) => hypot(p.x - b.x, p.z - b.z) - hypot(q.x - b.x, q.z - b.z)).slice(0, 3); if (!list.length) return;
  const k = list.findIndex((p) => p.id === P.active); focus(m, P, list[(k + 1) % list.length]!.id);
}
/** Đổi sang người nằm về phía vừa vuốt. */
function toward(m: Match, P: Pad, x: number, z: number): void {
  const me = m.men[P.active]!, n = hypot(x, z) || 1; let best = -1, bs = 0.2;
  for (const q of m.men) { if (q.side !== P.side || q === me || isGk(q) || q.gag) continue; const dx = q.x - me.x, dz = q.z - me.z, d = hypot(dx, dz) || 1, c = (dx * x + dz * z) / (d * n); if (c < 0.45 || d > 36) continue; const k = c * 1.6 - d / 26; if (best < 0 || k > bs) { bs = k; best = q.id; } }
  focus(m, P, best);
}

/** Bấm sút khi còn quá xa: phá bóng lên phía trên, ưu tiên rơi gần đồng đội. */
function clear(m: Match, p: Man, i: Input): void {
  const o = aimPass(m, p, i.mx || dirOf(p.side), i.mz, true); if (o && o.d > 14) { doPass(m, p, o); return; }
  const s = dirOf(p.side), x = clamp(p.x + s * 32, -48, 48), z = clamp(p.z + i.mz * 14, -28, 28), d = hypot(x - p.x, z - p.z); kick(p, 'lob', x, BALL_R, z, clamp(1.09 * Math.sqrt(9.81 * d), 12, 26)); m.passTo = -1; m.ev.push({ type: 'pass', from: p.id, to: -1, lob: true, move: null });
}

/** Đích của cú chuyền nếu nhả nút ngay lúc này. */
function target(m: Match, p: Man, w: Pick<Want, 'key' | 'power' | 'tap' | 'mod'>, i: Input) {
  const x = i.mx, z = i.mz, k = w.tap ? -1 : w.power;
  if (w.key === 'through') return aimThrough(m, p, x, z, w.mod, w.tap ? 0.3 : w.power) ?? aimPass(m, p, x, z, w.mod, k);
  if (w.key === 'lob') return aimCross(m, p, z, w.tap ? 0.5 : w.power) ?? aimPass(m, p, x, z, true, k);
  return aimPass(m, p, x, z, false, k);
}

/** Thực hiện cú đá đã canh xong. */
export function strikeNow(m: Match, p: Man, w: Want, i: Input): void {
  if (w.key === 'shoot') {
    if (!canShoot(p)) { clear(m, p, i); return; }
    // Chạm nút là dừng lại chọn thẻ như thường; giữ nút là sút luôn trong nhịp chạy
    if (w.tap && !w.mod && !w.curl && m.stopMode !== 'off') { m.wantShot = p.id + 1; return; }
    const out = Math.abs(PITCH.hl * dirOf(p.side) - gkOf(m, foe(p.side)).x); startLive(m, p, { kind: w.mod ? 'chip' : w.curl ? 'curl' : w.tap && out > 5 ? 'chip' : 'drive', power: w.tap ? (m.tutor ? 0.2 : 0.6) : w.power, mz: i.mz }); return; // bài nhập môn dạy giữ nút nên chạm vội là nhẹ hều
  }
  const o = target(m, p, w, i); if (!o) return; doPass(m, p, o);
  // Chuyền rồi băng lên: tự động khi đang bứt tốc, hoặc khi người chơi chủ ý bật tường
  const give = w.key === 'pass' && w.mod; if (give || (i.sprint && w.key !== 'lob')) { p.runT = give ? 3.4 : 2.2; if (give) m.ev.push({ type: 'cry', what: 'onetwo', id: p.id }); }
}

/** Điều khiển của người chơi trong một bước. Trả về true nếu đã tự di chuyển cầu thủ đang chọn. */
export function human(m: Match, P: Pad, i: Input, dt: number): boolean {
  const h = P.side, b = m.ball, H = P.hold; let me = m.men[P.active]!;
  const own: Side | -1 = b.owner >= 0 ? m.men[b.owner]!.side : -1, coming = own < 0 && m.passTo >= 0 && m.men[m.passTo]!.side === h, theirs = own === foe(h) || (own < 0 && m.passTo >= 0 && !coming), hit = (k: 'shoot' | 'pass' | 'through' | 'lob' | 'slide' | 'swap' | 'call' | 'keeper'): boolean => !!i[k] && !P.prev[k];
  if (P.want) { P.want.t -= dt; if (P.want.t <= 0) P.want = null; }
  // Bóng tự do mà người khác gần hơn hẳn thì tự chuyển quyền điều khiển
  if (own < 0 && !coming && m.freeT > 0.2) { const c = m.plan.chase[h]; if (c >= 0 && c !== me.id && !isGk(m.men[c]!) && hypot(me.x - b.x, me.z - b.z) > 4) { focus(m, P, c); me = m.men[P.active]!; } }
  // Đang trượt dở thì vẫn giữ người đó, nằm hẳn rồi mới chuyển sang người khác
  if (me.gag && b.owner !== me.id && !(me.tackle && me.gag.t < 0.6)) { sync(m); if (m.men[P.active]!.gag) focus(m, P, nearest(m, b.x, b.z, h)[0].id); me = m.men[P.active]!; }
  const has = b.owner === me.id, flick = i.fn !== undefined && i.fn !== P.prev.fn && hypot(i.fx ?? 0, i.fz ?? 0) > 0.1;
  if (flick) { if (has) doTrick(m, me, i.fx!, i.fz!); else if (!coming) { toward(m, P, i.fx!, i.fz!); me = m.men[P.active]!; } }

  P.call = false; P.rush = false;
  if (theirs) {
    H.key = null; P.want = null; P.aim = null; if (hit('swap')) { next(m, P); me = m.men[P.active]!; } if (hit('slide') && startSlide(m, me, i.mx, i.mz)) return false;
    P.call = !!i.call; P.rush = !!i.keeper; if (hit('call')) m.ev.push({ type: 'cry', what: 'press', id: m.plan.cover[h] }); if (hit('keeper') && goalDist({ x: b.x, z: b.z, side: foe(h) }) < 38) m.ev.push({ type: 'cry', what: 'keeper', id: gkOf(m, h).id });
  } else {
    // Đang canh cú sút mà bấm chuyền: vờ sút cho đối thủ bay
    if (H.key === 'shoot' && has && hit('pass') && !me.trick) { H.key = null; P.aim = null; doTrick(m, me, sin(me.heading), cos(me.heading), 'fake'); }
    else if (!H.key) for (const k of KEYS) if (hit(k) && (k === 'pass' || m.since > 0.28)) { Object.assign(H, { key: k, t: 0, mod: false, curl: false }); break; }
    if (H.key) {
      const k = H.key, down = !!i[k]; H.t += dt; if (down) { H.mod = !!i.mod; H.curl = !!i.curl; } const long = !!i.two && k === 'pass' && H.t > 0.24, w: Want = { key: long ? 'lob' : k, power: long ? -1 : powerOf(k, H.t), tap: H.t < TAP || long, mod: H.mod, curl: H.curl, t: 0.9 };
      if (!down || H.t > (long ? 0.34 : MAX[k])) { H.key = null; P.aim = null; if (has) { if (me.act !== 'kick' && !me.trick) { strikeNow(m, me, w, i); if (m.phase !== 'play') return false; } } else P.want = w; }
      else if (has && k !== 'shoot' && H.t > 0.1) { const o = target(m, me, w, i); P.aim = o ? { id: o.to.id, x: o.x, z: o.z } : null; } else P.aim = null;
    }
  }

  if (me.gag || me.act === 'kick') return false; if (me.trick) { stepTrick(me, dt, pace(me)); return true; }
  let x = i.mx, z = i.mz, mag = Math.min(1, hypot(x, z)), fast = i.sprint;
  if (H.key === 'shoot' && has) { mag *= 0.84; fast = false; } else if (i.curl && has) { mag = Math.min(mag, 0.62); fast = false; }
  if (own < 0 && (m.plan.chase[h] === me.id || m.passTo === me.id)) {
    // Đón bóng: không đẩy cần hoặc đẩy gần đúng hướng thì máy giúp chạy tới điểm đón
    const [, tx, tz] = reach(m, me, 0), dx = tx - me.x, dz = tz - me.z, d = hypot(dx, dz); if (d > 0.3 && (mag < 0.15 || (x * dx + z * dz) / (d * mag) > 0.35)) { x = dx / d; z = dz / d; mag = 1; fast = d > 2; } else if (mag < 0.15) mag = 0;
  } else if (own === foe(h) && i.pass) {
    const c = m.men[b.owner]!, g = -PITCH.hl * dirOf(h), tx = c.x + sin(c.heading) * c.speed * 0.32 + Math.sign(g - c.x) * 0.3, tz = c.z + cos(c.heading) * c.speed * 0.32, dx = tx - me.x, dz = tz - me.z, d = hypot(dx, dz) || 1; x = dx / d + x * 0.35; z = dz / d + z * 0.35; mag = 1; fast = d > 1;
  } else if (mag < 0.12 && !has) return false;
  movePlayer(me, x, z, mag, fast && me.stam > 0.06, has, dt, pace(me)); return true;
}
