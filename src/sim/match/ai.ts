import { PITCH, SPEED } from '../constants.ts';
import { stepFreeBall } from '../ball.ts';
import { clamp, lerp, wrap } from '../math.ts';
import { movePlayer } from '../player.ts';
import type { KickType, SimEvent } from '../types.ts';
import type { MoveId } from '../../data/squads.ts';
import { doTrick, maybeWind } from './skill.ts';
import { cheer, dirOf, foe, goalDist, isGk, pace, post, type Level, type Man, type Match, type Side } from './state.ts';

/**
 * edge: ở pha tranh nhanh không dừng hình, máy chọn lệnh khéo hơn tới đâu.
 * Độ khó chỉ đổi cách máy đọc trận: phản xạ, độ chuẩn đường chuyền, mức gian xảo, canh nhịp chuẩn tới đâu. Không cộng chỉ số ngầm.
 */
export const LEVEL: Record<Level, { react: number; err: number; move: number; honest: number; rest: number; sharp: number; edge: number }> = {
  easy: { react: 0.56, err: 1.6, move: 0.28, honest: 0.14, rest: 5.6, sharp: 0.1, edge: -0.06 },
  mid: { react: 0.36, err: 1, move: 0.5, honest: 0, rest: 4.4, sharp: 0.3, edge: 0.05 },
  hard: { react: 0.2, err: 0.6, move: 0.75, honest: -0.14, rest: 3.3, sharp: 0.6, edge: 0.16 },
};
const EVEN = { ...LEVEL.mid, sharp: 0.2, rest: 5, edge: 0 };
export const levelOf = (m: Match, s: Side) => (m.human < 0 || m.human === s ? EVEN : LEVEL[m.level]);
export const nearest = (m: Match, x: number, z: number, side: Side, skip = -1, gk = false): [Man, number] => {
  let best = m.men[side * 11 + 1 - side]!, bd = 1e9;
  for (const p of m.men) { if (p.side !== side || p.id === skip || (!gk && isGk(p)) || p.gag) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  return [best, bd];
};
export const inBox = (x: number, z: number, own: Side): boolean => { const u = x * dirOf(own); return u < -(PITCH.hl - 16.5) && Math.abs(z) < 20.2; };

const sink: SimEvent[] = [];
/** Vài lần mỗi giây: đoán đường bóng, chọn ai đuổi, ai áp sát, ai bọc lót. */
export function plan(m: Match): void {
  const b = m.ball, P = m.plan; P.path.length = 0; P.chase = [-1, -1]; P.press = [-1, -1]; P.cover = [-1, -1];
  for (const s of [0, 1] as const) { let u = 0; for (const p of m.men) if (p.side === s && post(m, p).duty === 'DF') u = Math.min(u, p.x * dirOf(s)); P.line[s] = u; }
  if (b.owner < 0) {
    const q = { ...b, live: false };
    for (let i = 0; i < 28; i++) { for (let k = 0; k < 3; k++) stepFreeBall(q, 1 / 30, sink); P.path.push({ x: q.x, y: q.y, z: q.z }); }
    sink.length = 0;
    for (const s of [0, 1] as const) {
      const wait = m.lastSide === s ? 0.05 : Math.max(0, levelOf(m, s).react - m.freeT); let bt = 1e9, to = 1e9;
      for (const p of m.men) {
        if (p.side !== s || p.gag) continue;
        const [t, x, z] = reach(m, p, wait); if (isGk(p) && (!inBox(x, z, s) || t > 2.2)) continue;
        if (p.id === m.passTo) to = t; if (t < bt) { bt = t; P.chase[s] = p.id; }
      }
      if (m.passTo >= 0 && m.men[m.passTo]!.side === s && to < bt + 0.4) P.chase[s] = m.passTo;
    }
    return;
  }
  const c = m.men[b.owner]!, s = foe(c.side), g = -PITCH.hl * dirOf(s); let d1 = 1e9, d2 = 1e9;
  // Đứng giữa bóng và khung thành nhà thì được tính gần hơn
  for (const p of m.men) {
    if (p.side !== s || isGk(p) || p.gag) continue;
    const d = Math.hypot(p.x - c.x, p.z - c.z) + (Math.abs(p.x - g) > Math.abs(c.x - g) + 0.5 ? 3.5 : 0);
    if (d < d1) { d2 = d1; P.cover[s] = P.press[s]; d1 = d; P.press[s] = p.id; } else if (d < d2) { d2 = d; P.cover[s] = p.id; }
  }
}

/** Sớm nhất bao lâu thì tới được đường bóng, và tới ở đâu. */
export function reach(m: Match, p: Man, wait: number): [number, number, number] {
  const v = SPEED.sprint * pace(p) * 0.9, path = m.plan.path;
  for (let i = 0; i < path.length; i++) { const q = path[i]!, t = (i + 1) * 0.1; if (q.y > 1.65) continue; if (Math.hypot(q.x - p.x, q.z - p.z) < 0.7 + v * Math.max(0, t - wait - 0.12)) return [t, q.x, q.z]; }
  const e = path[path.length - 1] ?? m.ball; return [2.8 + Math.hypot(e.x - p.x, e.z - p.z) / v, e.x, e.z];
}

/** Tốc độ đầu của đường chuyền sệt theo khoảng cách. */
const pace0 = (d: number): number => clamp(7.4 + 0.45 * d, 10, 22);
export interface PassOpt { to: Man; x: number; z: number; d: number; lob: boolean; open: number; v: number }
/** Tính một đường chuyền: đón trước hướng chạy, và độ "thoáng" tính bằng mét so với đối thủ gần đường bóng nhất. */
export function passLine(m: Match, p: Man, to: Man, lob: boolean): PassOpt {
  const s = dirOf(p.side), d0 = Math.hypot(to.x - p.x, to.z - p.z), v0 = lob ? clamp(1.09 * Math.sqrt(9.81 * d0), 10, 27) : pace0(d0), t = d0 / (v0 * (lob ? 0.72 : 0.8));
  const x = clamp(to.x + Math.sin(to.heading) * to.speed * t * 0.7 + s * 0.8, -51, 51), z = clamp(to.z + Math.cos(to.heading) * to.speed * t * 0.7, -32.8, 32.8);
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, react = levelOf(m, foe(p.side)).react; let open = 6;
  const v = lob ? clamp(1.09 * Math.sqrt(9.81 * d), 10, 27) : pace0(d);
  for (const q of m.men) {
    if (q.side === p.side || q.gag) continue;
    if (lob) { open = Math.min(open, Math.hypot(q.x - x, q.z - z) - 1.4); continue; }
    const a = (q.x - p.x) * ux + (q.z - p.z) * uz; if (a < 0.8) continue;
    const k = Math.min(a, d), l = Math.hypot(q.x - p.x - ux * k, q.z - p.z - uz * k); open = Math.min(open, l - 0.8 - Math.max(0, k / (v * 0.82) - react) * 6.6);
  }
  return { to, x, z, d, lob, open, v };
}

export function kick(p: Man, type: KickType, x: number, y: number, z: number, speed: number, power = 0.5): void {
  p.kick = { type, power, foot: p.phase < 0.5 ? 'R' : 'L', contact: 0.12, done: false, aimX: x, aimY: y, aimZ: z, onGoal: false, perfect: false, dir: Math.atan2(x - p.x, z - p.z), speed };
  p.act = 'kick'; p.actT = 0;
}

export function doPass(m: Match, p: Man, o: PassOpt, move: MoveId | null = null): void {
  const l = levelOf(m, p.side), bad = move ? 0 : ((100 - p.cap.pas * (0.75 + 0.25 * p.stam)) / 100) * l.err * o.d * 0.13, g = () => (m.rng() + m.rng() - 1) * bad;
  kick(p, o.lob ? 'lob' : 'pass', o.x + g(), 0.135, o.z + g(), o.v, 0.5);
  m.passTo = o.to.id; m.stats[p.side].pass++; m.ev.push({ type: 'pass', from: p.id, to: o.to.id, lob: o.lob, move });
}

/** Người chơi chuyền: ưu tiên hướng cần đang đẩy, sau đó mới tới độ thoáng. Có lực (0..1) thì lực chọn người gần hay xa. */
export function aimPass(m: Match, p: Man, dx: number, dz: number, lob: boolean, power = -1): PassOpt | null {
  const want = power < 0 ? (lob ? 26 : 14) : lob ? lerp(13, 46, power) : lerp(7, 33, power), pull = power < 0 ? 0.035 : 0.085;
  const n = Math.hypot(dx, dz), hx = n > 0.25 ? dx / n : Math.sin(p.heading), hz = n > 0.25 ? dz / n : Math.cos(p.heading); let best: PassOpt | null = null, bs = -1e9;
  // Lượt đầu tìm trong hướng đẩy cần; không có ai thì nới ra cả sân, để bấm chuyền là luôn có đường chuyền
  for (const cone of [0.2, -1.1]) { if (best) break; for (const q of m.men) {
    if (q.side !== p.side || q === p || q.gag) continue;
    const d = Math.hypot(q.x - p.x, q.z - p.z), c = ((q.x - p.x) * hx + (q.z - p.z) * hz) / (d || 1); if (d < 2.5 || d > (lob ? 52 : 38) || c < cone || (isGk(q) && c < 0.9)) continue;
    const o = passLine(m, p, q, lob), k = c * 5.2 + clamp(o.open, -2, 3) * 0.32 - Math.abs(d - want) * pull + (q.runT > 0 ? 1.1 : 0); if (k > bs) { bs = k; best = o; }
  } }
  return best;
}

/** Tốc độ đầu để bóng lăn đi được d mét trong t giây, tính cả ma sát cỏ. */
const roll = (d: number, t: number): number => ((d + 1.833 * t) * 0.3) / (1 - Math.exp(-0.3 * t)) - 1.833;

/** Chọc khe: bóng tới khoảng trống phía trước đồng đội, vừa lúc anh ta chạy tới. Lực là độ sâu của khoảng trống. */
export function aimThrough(m: Match, p: Man, dx: number, dz: number, lob: boolean, power = 0.35): PassOpt | null {
  const s = dirOf(p.side), n = Math.hypot(dx, dz), hx = n > 0.25 ? dx / n : Math.sin(p.heading), hz = n > 0.25 ? dz / n : Math.cos(p.heading), L = lerp(6.5, 16, power), react = levelOf(m, foe(p.side)).react; let best: PassOpt | null = null, bs = -1e9;
  for (const q of m.men) {
    if (q.side !== p.side || q === p || q.gag || isGk(q)) continue; const ahead = (q.x - p.x) * s; if (ahead < -7) continue;
    // Người ở biên thì băng dọc biên, người ở giữa thì băng thẳng vào khung thành
    const gx = PITCH.hl * s - q.x, gz = -q.z * (Math.abs(q.z) > 16 ? 0.22 : 0.55), g = Math.hypot(gx, gz) || 1, x = clamp(q.x + (gx / g) * L, -48.5, 48.5), z = clamp(q.z + (gz / g) * L, -31, 31), ex = x - p.x, ez = z - p.z, d = Math.hypot(ex, ez), c = (ex * hx + ez * hz) / (d || 1); if (d < 5 || d > 48 || c < 0.3) continue;
    const t = Math.hypot(x - q.x, z - q.z) / (SPEED.sprint * pace(q) * 0.94) + 0.3 - Math.min(0.2, q.speed * 0.025), v = lob ? clamp(1.09 * Math.sqrt(9.81 * d), 11, 27) : clamp(roll(d, Math.max(t, d / 19)), 8.5, 23); let open = 6;
    for (const e of m.men) {
      if (e.side === p.side || e.gag) continue; const run = Math.hypot(e.x - x, e.z - z) / (SPEED.sprint * 0.95) + react * 0.6; open = Math.min(open, (run - t) * 5);
      if (!lob) { const a = ((e.x - p.x) * ex + (e.z - p.z) * ez) / d; if (a > 0.8) { const k = Math.min(a, d); open = Math.min(open, Math.hypot(e.x - p.x - (ex / d) * k, e.z - p.z - (ez / d) * k) - 0.8 - Math.max(0, k / (v * 0.8) - react) * 6.2); } }
    }
    const k = c * 4.8 + clamp(open, -2, 3) * 0.42 + clamp(ahead / 20, -0.4, 1) * 0.9 + ((x * s) / PITCH.hl) * 0.6 + (q.runT > 0 ? 1.2 : 0) - Math.abs(d - 20) * 0.02; if (k > bs) { bs = k; best = { to: q, x, z, d, lob, open, v }; }
  }
  return best;
}

/** Tạt từ biên vào vòng cấm: chọn người đang ở trước khung thành, bóng rơi hơi quá đầu để anh ta lao tới. */
export function aimCross(m: Match, p: Man, dz: number, power = 0.5): PassOpt | null {
  const s = dirOf(p.side); if (p.x * s < 24 || Math.abs(p.z) < 9) return null; let best: PassOpt | null = null, bs = -1e9;
  for (const q of m.men) {
    if (q.side !== p.side || q === p || q.gag || isGk(q) || q.x * s < 31 || Math.abs(q.z) > 15) continue; const far = Math.sign(q.z || -p.z) !== Math.sign(p.z) ? 1 : 0;
    const x = clamp(q.x + s * 1.4 + Math.sin(q.heading) * q.speed * 0.5, -48, 48), z = clamp(q.z + Math.cos(q.heading) * q.speed * 0.5, -14, 14), d = Math.hypot(x - p.x, z - p.z); if (d < 7) continue; let open = 6; for (const e of m.men) if (e.side !== p.side && !e.gag) open = Math.min(open, Math.hypot(e.x - x, e.z - z) - 1.2);
    const k = clamp(open, -1, 4) * 0.4 - goalDist({ x, z, side: p.side }) * 0.06 + (power > 0.55 ? far : 1 - far) * 0.8 + (Math.abs(dz) > 0.3 && Math.sign(dz) === Math.sign(z - p.z) ? 0.4 : 0) + (q.cap.duty === 'FW' ? 0.4 : 0); if (k > bs) { bs = k; best = { to: q, x, z, d, lob: true, open, v: clamp(1.09 * Math.sqrt(9.81 * d), 11, 25) }; }
  }
  return best;
}

/** Vừa cướp được bóng: vài giây đầu là lúc đội phản công bứt lên. */
const breaking = (m: Match, side: Side): boolean => m.ownSide === side && m.since < 4.5;

function choosePass(m: Match, p: Man): [PassOpt | null, number] {
  const s = dirOf(p.side), st = m.squads[p.side].style, near = 15 - 4 * st.pass, go = 0.74 * (1 + (breaking(m, p.side) ? 0.6 * st.counter : 0)); let best: PassOpt | null = null, bs = -1e9;
  for (const q of m.men) {
    if (q.side !== p.side || q === p || isGk(q) || q.gag) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 4 || d > 42) continue;
    for (const lob of d > 17 ? [false, true] : [false]) {
      const o = passLine(m, p, q, lob), gd = goalDist({ x: o.x, z: o.z, side: p.side });
      const k = clamp(o.open, -3, 2.2) * (lob ? 0.3 : 0.56) + clamp(((o.x - p.x) * s) / 22, -0.9, 1.1) * go + (gd < 21 ? 0.45 : 0) - Math.abs(d - near) * 0.014 - (lob ? 0.28 + 0.2 * Math.max(0, st.pass) : 0) + m.rng() * 0.3;
      if (k > bs) { bs = k; best = o; }
    }
  }
  return [best, bs];
}

/** AI giữ bóng. Trả về hướng chạy; có thể tự chuyền, hoặc báo muốn sút qua m.wantShot. */
export function carry(m: Match, p: Man): void {
  const s = dirOf(p.side), dg = goalDist(p), [q, near] = nearest(m, p.x, p.z, foe(p.side)), per = p.cap.persona, st = m.squads[p.side].style;
  const ahead = (q.x - p.x) * Math.sin(p.heading) + (q.z - p.z) * Math.cos(p.heading) > 0.3;
  if (p.act === 'kick') return;
  // Đường sút: gần và chính diện thì ham, xa thì thỉnh thoảng cầu may
  const face = Math.abs(p.z) / Math.max(1, PITCH.hl - p.x * s), want = (dg < 11 ? 0.95 : dg < 16 ? 0.75 : dg < 21 ? 0.42 * (1 + 0.4 * st.far) : dg < 27 ? 0.15 * (1 + 1.4 * st.far) : dg < 30.5 ? 0.12 * Math.max(0, st.far) : 0) * (p.cap.sht / 70) * (per === 'nong' ? 1.35 : 1) * (face > 1.5 ? 0.15 : 1);
  if (p.held > 0.25 && m.rng() < want) { m.wantShot = p.id + 1; return; }
  // Đội thích biểu diễn thì tự làm động tác qua người khi bị áp sát
  if (st.dribble > 0.5 && m.human >= 0 && p.side !== m.human && m.flair <= 0 && near > 1.2 && near < 2.9 && ahead && p.cap.dri > 73 && m.rng() < 0.4 * st.dribble) { const d = m.rng() < 0.5 ? 1 : -1; m.flair = (m.level === 'hard' ? 6.5 : m.level === 'mid' ? 8 : 11) + m.rng() * 5; doTrick(m, p, Math.cos(p.heading) * d, -Math.sin(p.heading) * d); return; }
  const tight = near < 3.4 && ahead ? 0.42 : near < 5 ? 0.16 : 0, love = (per === 'nhat' ? 0.16 : p.cap.dri > 74 ? -0.14 : 0) + 0.2 * st.pass - 0.16 * st.dribble;
  if (p.held > (tight > 0.3 ? 0.35 : 0.8) * (1 - 0.45 * Math.max(0, st.pass))) { const [o, k] = choosePass(m, p); if (o && k > 1.02 - tight - love - Math.min(0.3, p.held * 0.05) && m.rng() < 0.6) { doPass(m, p, o); return; } }
  // Chạy: biên thì bám dọc rồi cắt vào, trung lộ thì nhắm khung thành, né người trước mặt
  const wide = Math.abs(p.z) > 13 && dg > 24; let x = s, z = wide ? -p.z * 0.008 : (-p.z / Math.max(8, dg)) * 1.3;
  if (near < 6.5 && ahead) z -= (Math.sign(q.z - p.z) || (p.id % 2 ? 1 : -1)) * (1 - near / 6.5) * 1.15;
  if (Math.abs(p.z) > 31) z = -Math.sign(p.z) * 0.7;
  const n = Math.hypot(x, z); p.aiX = p.x + (x / n) * 12; p.aiZ = p.z + (z / n) * 12; p.aiFast = p.stam > 0.35 && (near > 5 || m.rng() < 0.4);
}

function shape(m: Match, p: Man): void {
  const s = dirOf(p.side), b = m.ball, bu = b.x * s, bw = b.z * s, own = b.owner >= 0 ? m.men[b.owner]!.side : m.passTo >= 0 ? m.men[m.passTo]!.side : m.lastSide, ours = own === p.side, c = post(m, p), st = m.squads[p.side].style;
  const lift = clamp(m.push[p.side] + st.lift, -1.5, 1.5); let u = c.u * 0.62 + bu * 0.56 + (ours ? 8 : -4) + lift * (c.duty === 'DF' ? 5 : 6.5), w = c.w * (ours ? 1 : 0.7 + lift * 0.08) + bw * (ours ? 0.18 : 0.32);
  if (c.duty === 'DF') u = ours ? Math.min(u, 20 + lift * 7, bu - 3) : Math.min(u, bu - (lift > 0 ? 5 - 2 * lift : 5 - 3 * lift));
  const burst = ours && st.counter > 0 && (c.duty === 'WG' || c.duty === 'FW') && breaking(m, p.side); if (burst) u += 9 * st.counter;
  if (ours) {
    const last = -m.plan.line[foe(p.side)] - 1.2;
    if (c.duty === 'FW' || c.duty === 'WG') u = clamp(Math.max(u, Math.min(last, bu + (c.u > 20 ? 17 : 9))), -20, 45.5);
    if (bu > 27) {
      // Tạt vào vòng cấm: trung phong cắm giữa, cánh xa băng cột xa, hộ công chờ tuyến hai
      if (c.u > 20) { u = 43; w = -Math.sign(bw || 1) * 2.4; } else if (c.duty === 'WG' && Math.sign(c.w) !== Math.sign(bw)) { u = 42; w = Math.sign(c.w) * 7; } else if (c.duty === 'FW') { u = 35; w = bw * 0.2; } else if (c.duty === 'MF') u = Math.max(u, 24);
    }
    if (c.duty !== 'DF' && m.men[b.owner]?.side === p.side) {
      // Nhích quanh chỗ đứng để tìm khoảng trống cho đường chuyền
      let bs = -1e9, bx = u, bz = w;
      for (const [du, dw] of FREE) { const x = (u + du) * s, z = (w + dw) * s; let n = 9; for (const q of m.men) if (q.side !== p.side) n = Math.min(n, Math.hypot(q.x - x, q.z - z)); const k = Math.min(n, 6) - (Math.abs(du) + Math.abs(dw)) * 0.18; if (k > bs) { bs = k; bx = u + du; bz = w + dw; } }
      u = bx; w = bz;
    }
  } else if (c.duty === 'DF' || c.duty === 'MF') {
    // Kèm người gần chỗ đứng nhất, đứng về phía khung thành nhà
    let bd = 10, t: Man | null = null; for (const q of m.men) { if (q.side === p.side || isGk(q) || q.id === b.owner) continue; const d = Math.hypot(q.x * s - u, q.z * s - w) + (q.x * s > u + 6 ? 5 : 0); if (d < bd) { bd = d; t = q; } }
    if (t) { u = lerp(u, t.x * s - 1.7, 0.66); w = lerp(w, t.z * s * 0.96, 0.66); }
  }
  p.aiX = clamp(u, -47, 47) * s; p.aiZ = clamp(w, -32, 32) * s; p.aiFast = Math.hypot(p.aiX - p.x, p.aiZ - p.z) > (burst ? 4 : ours ? 13 : 9) && p.stam > 0.25;
}
const FREE = [[0, 0], [4, 0], [-4, 0], [0, 5], [0, -5], [4, 4], [4, -4]] as const;

function keeper(m: Match, p: Man): void {
  const s = dirOf(p.side), b = m.ball, gx = -PITCH.hl * s, dx = b.x - gx, d = Math.hypot(dx, b.z) || 1, out = clamp(0.5 + d * 0.085, 0.7, 5.5);
  p.aiX = gx + (dx / d) * out; p.aiZ = clamp((b.z / d) * out, -3, 3); p.aiFast = false;
}

/** Thủ môn bỏ vạch lao tới bóng, chỉ trong phần sân gần khung thành nhà. */
function charging(m: Match, p: Man): boolean {
  const b = m.ball, gx = -PITCH.hl * dirOf(p.side); if (Math.hypot(b.x - gx, b.z) > 34 || (b.owner >= 0 && m.men[b.owner]!.side === p.side)) return false;
  const c = b.owner >= 0 ? m.men[b.owner]! : null, vx = c ? Math.sin(c.heading) * c.speed : b.vx, vz = c ? Math.cos(c.heading) * c.speed : b.vz; p.aiX = b.x + vx * 0.22; p.aiZ = b.z + vz * 0.22; p.aiFast = true; p.aiIdle = false; return true;
}

/** Đặt đích chạy cho một cầu thủ không cầm bóng. */
export function think(m: Match, p: Man): void {
  const b = m.ball, P = m.plan, s = p.side;
  if (P.chase[s] === p.id) {
    // Đối phương vừa chuyền: phải mất một nhịp nhận ra rồi mới bật chạy đi cắt
    if (m.lastSide !== s && m.freeT < levelOf(m, s).react && !isGk(p)) { p.aiFast = false; return; }
    const [, x, z] = reach(m, p, 0); p.aiX = x; p.aiZ = z; p.aiFast = true; return;
  }
  if (isGk(p)) { if (m.rush && s === m.human && charging(m, p)) return; keeper(m, p); return; }
  // Vừa chuyền xong mà băng lên: chạy vào khoảng trống trước mặt để nhận bóng trả lại
  if (p.runT > 0 && b.owner !== p.id && (b.owner < 0 ? m.lastSide === s : m.men[b.owner]!.side === s)) { const k = dirOf(s), gx = PITCH.hl * k - p.x, gz = -p.z * (Math.abs(p.z) > 16 ? 0.15 : 0.45), g = Math.hypot(gx, gz) || 1; p.aiX = clamp(p.x + (gx / g) * 12, -47, 47); p.aiZ = clamp(p.z + (gz / g) * 12, -31, 31); p.aiFast = true; return; }
  if (P.press[s] === p.id && b.owner >= 0) {
    const c = m.men[b.owner]!, g = -PITCH.hl * dirOf(s), dx = g - c.x, dz = -c.z, d = Math.hypot(dx, dz) || 1;
    // Chưa tới lượt đối đầu thì kèm ở xa, hết giờ nghỉ mới xông vào
    const calm = (m.cool > 0 && !(m.call && s === m.human)) || c.immune > 0 || isGk(c); if (!calm) maybeWind(m, p, c, 1 / 60); const far = isGk(c) ? 14 : calm ? m.squads[s].style.press : 0.2, lead = calm ? 0.2 : 0.35;
    p.aiX = c.x + (dx / d) * far + Math.sin(c.heading) * c.speed * lead; p.aiZ = c.z + (dz / d) * far + Math.cos(c.heading) * c.speed * lead; p.aiFast = Math.hypot(p.aiX - p.x, p.aiZ - p.z) > (calm ? 5 : 2) && p.stam > 0.15; return;
  }
  // Người chơi đang gọi: người bọc lót bỏ vị trí, cùng lao vào
  if (P.cover[s] === p.id && b.owner >= 0 && m.call && s === m.human && !isGk(m.men[b.owner]!)) { const c = m.men[b.owner]!; p.aiX = c.x + Math.sin(c.heading) * c.speed * 0.4; p.aiZ = c.z + Math.cos(c.heading) * c.speed * 0.4; p.aiFast = true; return; }
  if (P.cover[s] === p.id && b.owner >= 0) { const c = m.men[b.owner]!, g = -PITCH.hl * dirOf(s), dx = g - c.x, dz = -c.z, d = Math.hypot(dx, dz) || 1, far = isGk(c) ? 20 : 7.5; p.aiX = c.x + (dx / d) * far; p.aiZ = c.z + (dz / d) * far; p.aiFast = Math.hypot(p.aiX - p.x, p.aiZ - p.z) > 6; return; }
  shape(m, p);
}

/** Chạy tới đích đã đặt; tới nơi thì đứng nhìn bóng. */
export function run(m: Match, p: Man, dt: number, near = 0.7): void {
  const dx = p.aiX - p.x, dz = p.aiZ - p.z, d = Math.hypot(dx, dz), has = m.ball.owner === p.id;
  if (p.aiIdle ? d > near + 1.2 : d > near) { p.aiIdle = false; const fast = p.aiFast && p.stam > 0.05; movePlayer(p, dx / d, dz / d, clamp(d / 4.5, 0.3, 0.95), fast, has, dt, pace(p)); return; }
  p.aiIdle = true; const f = wrap(Math.atan2(m.ball.x - p.x, m.ball.z - p.z) - p.heading);
  movePlayer(p, 0, 0, 0, false, false, dt); if (p.speed < SPEED.walk && Math.abs(f) > 0.12) p.heading = wrap(p.heading + clamp(f, -4.5 * dt, 4.5 * dt));
}

/** Thủ môn đang ôm bóng: chờ một nhịp rồi phát cho người trống nhất. */
export function distribute(m: Match, p: Man): void {
  let best: PassOpt | null = null, bs = -1e9;
  for (const q of m.men) { if (q.side !== p.side || q === p || q.gag) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); for (const lob of d > 24 ? [true] : [false]) { const o = passLine(m, p, q, lob), k = clamp(o.open, -3, 4) * (lob ? 0.5 : 0.8) + (lob ? 0.4 : 0) - Math.abs(d - 22) * 0.02 + m.rng() * 0.8; if (k > bs) { bs = k; best = o; } } }
  if (best) doPass(m, p, best); cheer(m, p.side, 0);
}
