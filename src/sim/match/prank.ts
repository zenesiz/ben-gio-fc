import type { TeamId } from '../../data/squads.ts';
import { BALL_R, BOARD } from '../constants.ts';
import { atan2, clamp, clamp01, cos, hypot, sin, smooth, wrap } from '../math.ts';
import { isGk, startGag, type Man, type Match } from './state.ts';

/**
 * Trò quậy của sân. Sân khách nào cũng có một trò riêng, lâu lâu lại bày ra; hai đội cùng chịu như nhau.
 * Nằm trong lõi trận và chỉ dùng số ngẫu nhiên của trận, nên hai máy luôn thấy cùng một chuyện vào cùng một lúc.
 */
export type PrankId = 'train' | 'buffalo' | 'blackout' | 'spray' | 'gust';
export interface Prank {
  id: PrankId; on: boolean; /** Giây kể từ lúc bắt đầu. */ t: number; /** Đồng hồ hiệp đấu chạm mốc này thì tới lượt. */ due: number;
  /** Mạnh yếu lúc này, 0..1. */ k: number; dir: 1 | -1;
  /** Con tàu hoặc con trâu đang ở đâu. */ x: number; z: number; y: number; heading: number; speed: number; phase: number;
  /** Làn đi, chỗ dừng gặm cỏ, số lần bị bóng đập trúng, và nhịp chờ. */ lane: number; stop: number; hits: number; wait: number;
}
export const PRANK_OF: Record<TeamId, PrankId | null> = { bengio: null, gaxep: 'train', doiche: 'buffalo', mothan: 'blackout', anhden: 'spray', dinhthap: 'gust' };
/** Mỗi trò kéo dài bao lâu; tàu và trâu thì tới khi đi khuất. */
export const PRANK = { train: { bell: 2.2, v: 26, from: 178 }, blackout: 6.6, spray: 9, gust: 8.5, graze: 2, gate: BOARD.z };

export function makePrank(venue: TeamId, rng: () => number, half: number): Prank | null { const id = PRANK_OF[venue]; return id ? { id, on: false, t: 0, due: half * (0.16 + rng() * 0.16), k: 0, dir: 1, x: -400, z: 0, y: 0, heading: 0, speed: 0, phase: 0, lane: 0, stop: 0, hits: 0, wait: 0 } : null; }
/** Trò này đang mạnh tới đâu; không có trò đó thì là 0. */
export const felt = (m: Match, id: PrankId): number => (m.prank && m.prank.on && m.prank.id === id ? m.prank.k : 0);
/** Sang hiệp mới hoặc giao bóng lại: dẹp trò đang dở. */
export function settlePrank(m: Match, fresh = false): void { const q = m.prank; if (!q) return; if (q.on) { q.on = false; q.k = 0; q.due = m.clock + m.halfLen * (0.3 + m.rng() * 0.2); m.ev.push({ type: 'prank', id: q.id, what: 'end' }); } if (fresh) q.due = m.halfLen * (0.12 + m.rng() * 0.2); }

function begin(m: Match, q: Prank): void {
  q.on = true; q.t = 0; q.k = 0; q.hits = 0; q.wait = 0; q.dir = m.rng() < 0.5 ? 1 : -1;
  if (q.id === 'train') q.x = -q.dir * PRANK.train.from; if (q.id === 'buffalo') { q.lane = (m.rng() - 0.5) * 56; q.stop = (m.rng() - 0.5) * 22; q.z = -q.dir * 43.5; q.x = q.lane; q.y = 0; q.speed = 3.2; q.heading = q.dir > 0 ? 0 : Math.PI; q.phase = 0; } m.ev.push({ type: 'prank', id: q.id, what: 'start' });
}

/** Tiến trò quậy một bước. Lúc cả trận đứng hình chờ chọn thẻ thì nó cũng đứng. */
export function stepPrank(m: Match, dt: number): void {
  const q = m.prank; if (!q) return; const live = m.phase === 'play';
  if (!q.on) { if (live && m.clock > q.due && m.clock < m.halfLen - 7 && !m.wantShot && !m.dog.on) begin(m, q); return; }
  if ((m.duel && m.duel.stage !== 'act') || (m.shot && !m.shot.live && m.shot.stage === 'choose') || m.phase === 'half' || m.phase === 'full' || m.phase === 'pens') return;
  q.t += dt; let over = false;
  switch (q.id) {
    case 'train': { const T = PRANK.train; if (q.t > T.bell) q.x += q.dir * T.v * dt; const nose = q.dir * q.x + 34, tail = q.dir * q.x - 43, on = Math.min(nose, 50) - Math.max(tail, -50); q.k = clamp01(on / 34); over = q.dir * q.x > T.from; break; }
    case 'buffalo': over = roam(m, q, dt); q.k = 1; break;
    case 'blackout': q.k = q.t < 0.55 ? (sin(q.t * 47) > 0.1 ? 1 : 0.1) : q.t > PRANK.blackout - 0.6 ? (sin(q.t * 39) > 0 ? 0.9 : 0) : 1; over = q.t > PRANK.blackout; break;
    case 'spray': q.k = smooth(0, 0.8, q.t) * smooth(PRANK.spray, PRANK.spray - 1, q.t); over = q.t > PRANK.spray; if (live) slip(m, q, dt); break;
    case 'gust': q.k = smooth(0, 1.1, q.t) * smooth(PRANK.gust, PRANK.gust - 1.2, q.t) * (0.76 + 0.24 * sin(q.t * 2.3)); over = q.t > PRANK.gust; break;
  }
  // Ghi bàn thì phải có đèn mà ăn mừng
  if (m.phase === 'goal' && (q.id === 'blackout' || q.id === 'spray' || q.id === 'gust')) over = true;
  if (over) { q.on = false; q.k = 0; q.due = m.clock + m.halfLen * ((q.id === 'buffalo' ? 0.6 : 0.46) + m.rng() * 0.28); m.ev.push({ type: 'prank', id: q.id, what: 'end' }); }
}

/** Gió, đất rung và cỏ ướt tác động lên bóng tự do. Gọi ngay trước khi bóng bay một bước. */
export function nudge(m: Match, dt: number): void {
  const q = m.prank, b = m.ball; if (!q || !q.on || b.owner >= 0 || !b.live || b.inNet || m.phase !== 'play') return; const low = b.y < BALL_R + 0.06, v = hypot(b.vx, b.vz);
  if (q.id === 'gust') { b.vx += q.dir * (low ? 1.5 : 6.2) * q.k * dt; if (!low) b.vz += 0.9 * sin(q.t * 3.1) * q.k * dt; }
  if (q.id === 'train' && q.k > 0.15) { if (!low) b.vx += q.dir * 1.8 * q.k * dt; else { q.wait -= dt; if (q.wait <= 0) { q.wait = 0.2 + m.rng() * 0.14; b.vy += (1.2 + m.rng() * 1.5) * q.k; b.vx += (m.rng() - 0.5) * 2.4 * q.k; b.vz += (m.rng() - 0.5) * 2.4 * q.k; } } }
  if (q.id === 'spray' && low && v > 0.4) { const f = 1 + ((0.3 + 0.17 * v) * q.k * dt) / v; b.vx *= f; b.vz *= f; }
  if (q.id === 'buffalo') bump(m, q);
}
/** Gió đẩy người, đất rung làm ai cũng chạy chậm đi một chút. */
export function sway(m: Match, dt: number): void {
  const g = felt(m, 'gust'), r = felt(m, 'train'), q = m.prank; if (!q || (!g && !r)) return;
  for (const p of m.men) { if (p.gag || p.speed < 2) continue; if (g) p.x += q.dir * 0.75 * g * dt; if (r) { p.x -= sin(p.heading) * p.speed * 0.09 * r * dt; p.z -= cos(p.heading) * p.speed * 0.09 * r * dt; } }
}

/** Cỏ ướt: đang chạy nhanh mà ngoặt gấp là trượt chân. Người chơi tự quyết có dám ngoặt hay không, máy thì lâu lâu trượt một đứa. */
function slip(m: Match, q: Prank, dt: number): void {
  for (const p of m.men) {
    if (p.gag || isGk(p) || p.speed < 5.8 || p.act === 'kick' || p.trick) continue; const led = m.pads.some((P) => P && P.active === p.id), sharp = Math.abs(p.turn) > 3.1, risk = (led ? (sharp ? 1.4 : 0) : sharp ? 0.26 : 0.014) * q.k;
    if (m.rng() < risk * dt) { startGag(p, 'slip', 1.25, sin(p.heading) * p.speed * 0.7, cos(p.heading) * p.speed * 0.7, m.rng() < 0.5 ? 1 : -1); if (m.ball.owner === p.id) { m.ball.owner = -1; m.ball.vx = sin(p.heading) * 5; m.ball.vz = cos(p.heading) * 5; m.ball.vy = 0.6; } m.ev.push({ type: 'prank', id: 'spray', what: 'slip', who: p.id }); }
  }
}

// ---------- con trâu ----------
/** Hai vòng tròn dọc thân trâu: phía đầu và phía mông. */
const flank = (q: Prank, s: 1 | -1): [number, number] => [q.x + sin(q.heading) * 0.72 * s, q.z + cos(q.heading) * 0.72 * s];
/** Đi ngang sân, giữa đường đứng lại gặm cỏ, tới bảng quảng cáo thì nhảy qua. Bị bóng đập thì nó chạy. */
function roam(m: Match, q: Prank, dt: number): boolean {
  const far = q.dir * (q.z - q.stop), grazing = q.hits === 0 && q.wait < PRANK.graze && far > 0; if (grazing) q.wait += dt; const want = grazing ? 0 : Math.min(7.6, 3.6 + q.hits * 1.7); q.speed += (want - q.speed) * Math.min(1, 4 * dt);
  const lane = q.lane + 4.6 * sin(q.z * 0.085 + q.lane), h = atan2((lane - q.x) * 0.7, q.dir * 5); q.heading = wrap(q.heading + clamp(wrap(h - q.heading), -2.6 * dt, 2.6 * dt)); q.x += sin(q.heading) * q.speed * dt; q.z += cos(q.heading) * q.speed * dt; q.phase = (q.phase + q.speed * dt * 0.36) % 1;
  const u = (Math.abs(q.z) - (PRANK.gate - 1.9)) / 3.8; q.y = u > 0 && u < 1 ? 1.35 * sin(Math.PI * u) : 0;
  // Ai đâm sầm vào thì bật ra; đang bứt tốc thì xoay mòng mòng
  if (m.phase === 'play' || m.phase === 'dead') for (const p of m.men) for (const s of [1, -1] as const) {
    const [cx, cz] = flank(q, s), dx = p.x - cx, dz = p.z - cz, d = hypot(dx, dz) || 1; if (d >= 1.08) continue; const run = p.speed, into = -(sin(p.heading) * dx + cos(p.heading) * dz) / d; p.x = cx + (dx / d) * 1.08; p.z = cz + (dz / d) * 1.08;
    if (m.phase === 'play' && run > 6.3 && into > 0.55 && !p.gag && p.immune <= 0 && !isGk(p)) { p.immune = 3; startGag(p, 'bonk', 1.5, (dx / d) * 2.4, (dz / d) * 2.4, 1); if (m.ball.owner === p.id) { m.ball.owner = -1; m.ball.vx = (dx / d) * 5; m.ball.vz = (dz / d) * 5; m.ball.vy = 2.4; } m.ev.push({ type: 'prank', id: 'buffalo', what: 'bump', who: p.id }); }
  }
  return q.dir * q.z > 43.6;
}
/** Bóng đập trúng trâu thì bật ra, trâu giật mình chạy nhanh hơn. */
function bump(m: Match, q: Prank): void {
  const b = m.ball; if (b.y > 1.75 + q.y) return; for (const s of [1, -1] as const) {
    const [cx, cz] = flank(q, s), dx = b.x - cx, dz = b.z - cz, d = hypot(dx, dz) || 1; if (d >= 0.86) continue; const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x = cx + nx * 0.86; b.z = cz + nz * 0.86;
    if (vn < 0) { const hard = -vn; b.vx -= 1.55 * vn * nx; b.vz -= 1.55 * vn * nz; b.vy = Math.max(b.vy, Math.min(4, 0.6 + hard * 0.16)); if (hard > 4) { q.hits = Math.min(3, q.hits + 1); m.ev.push({ type: 'prank', id: 'buffalo', what: 'hit' }); } } else { b.vx += nx * 1.5; b.vz += nz * 1.5; } return;
  }
}
/** Đường chạy của máy né con trâu: trả về độ lệch ngang cần cộng vào hướng chạy (đã chuẩn hóa). */
export function dodge(m: Match, p: Man, ux: number, uz: number): number {
  const q = m.prank; if (!q || !q.on || q.id !== 'buffalo') return 0; const dx = q.x + sin(q.heading) * 0.6 - p.x, dz = q.z + cos(q.heading) * 0.6 - p.z, a = dx * ux + dz * uz; if (a < 0.2 || a > 6.5) return 0; const side = dx * -uz + dz * ux, w = 2.1 - Math.abs(side); return w <= 0 ? 0 : (side > 0 ? -1 : 1) * clamp(w / 2.1, 0, 1) * (a < 3 ? 1.3 : 0.7);
}
