import { PITCH } from '../constants.ts';
import { makeBall } from '../ball.ts';
import { atan2, clamp, hypot } from '../math.ts';
import { inBox, nearest } from './ai.ts';
import { focus } from './human.ts';
import { SPOT_D, startPen } from './shots.ts';
import { cheer, dirOf, drop, foe, goalDist, isGk, startGag, type Man, type Match, type Restart } from './state.ts';

/**
 * Phạm lỗi. Thầy giám thị thổi còi, gọi thủ phạm lên hỏi tội, rồi mới cho đá phạt.
 * Lỗi nhẹ thì thổi nhanh cho trận khỏi đứt; lỗi đáng ghi sổ hoặc gần khung thành thì có màn hỏi tội.
 */
export const FOUL = { quick: 1.2, call: 1, book: 4.5, show: 2.1, wall: 9.15, range: 29, stand: 20, rest: 40 };
/** Có màn hỏi tội hay chỉ thổi rồi đá tiếp. */
export const tried = (R: Restart | null): boolean => !!R?.foul?.long;
/** Từ tiếng còi tới lúc bóng được đá lại: xem cú ngã, nghe thầy mắng, và nếu bị phạt đứng thì nhìn cảnh đứng khoanh tay. */
export const sceneOf = (R: Restart): number => (tried(R) ? FOUL.book + (R.foul!.card === 2 ? FOUL.show : 0) : FOUL.quick);
/** Chỗ thầy gọi thủ phạm lên đứng, lùi vào trong sân cho máy quay có chỗ. */
export const dock = (R: Restart): { x: number; z: number } => ({ x: clamp(R.x, -45, 45), z: clamp(R.z, -31, 25) + 1.2 });

/** Một cú xoạc trúng người có bị thổi không: xoạc từ sau lưng thì khó thoát, chạm được bóng trước thì dễ được bỏ qua. */
export const risk = (win: boolean, behind: boolean): number => (win ? (behind ? 0.36 : 0.08) : behind ? 0.62 : 0.3);

/** Thổi phạt cầu thủ `d` vì lỗi với `a`. */
export function foul(m: Match, d: Man, a: Man, behind: boolean): void {
  const s = dirOf(a.side), x = clamp(a.x, -51, 51), z = clamp(a.z, -32.5, 32.5), near = goalDist({ x, z, side: a.side }), kind = inBox(x, z, d.side) ? 'pen' : near < FOUL.range && x * s > 24 ? 'direct' : 'free', b = m.ball;
  // Ghi sổ: xoạc sau lưng, hoặc phá một pha đang ngon ăn. Hai lần có tên trong sổ là ra góc sân đứng khoanh tay
  const serious = behind || kind === 'pen' || near < 24; if (serious) d.book++; const card = !serious ? 0 : d.book >= 2 ? 2 : 1; if (card === 2) d.book = 0;
  // Xoạc loạn cả trận thì thầy chỉ ghi sổ cho nhanh, khỏi bắt cả sân ngồi nghe mãi
  const now = (m.half - 1) * m.halfLen + m.clock, long = kind === 'pen' || card === 2 || (card === 1 && now - m.scoldAt > FOUL.rest); if (long) m.scoldAt = now;
  Object.assign(b, makeBall(x, z)); b.owner = -1; b.live = true; m.phase = 'dead'; m.phaseT = 0; m.passTo = -1; m.duel = null; m.shot = null; m.wantShot = 0; drop(m); m.restart = { kind, side: a.side, x, z, taker: -1, t: 0, foul: { by: d.id, on: a.id, card, long } };
  a.tackle = null; d.tackle = null; startGag(a, 'flip', tried(m.restart) ? sceneOf(m.restart) + 0.2 : FOUL.quick, 0, 0, 1); d.speed = 0; startGag(d, 'stand', tried(m.restart) ? FOUL.call : FOUL.quick);
  cheer(m, a.side, 9); cheer(m, d.side, -4); for (const P of m.pads) if (P) { P.skip = false; if (P.active === d.id) focus(m, P, nearest(m, d.x, d.z, d.side, d.id)[0].id); }
  m.ev.push({ type: 'whistle', why: 'out' }, { type: 'foul', by: d.id, on: a.id, kind, card, behind });
}

/** Một nhịp chờ sau tiếng còi, `was` là đồng hồ của nhịp trước. Trả về true nếu đã sang pha sút phạt. */
export function scold(m: Match, was: number): boolean {
  const R = m.restart!, F = R.foul!, T = sceneOf(R), d = m.men[F.by]!, a = m.men[F.on]!; if (!tried(R)) return R.t >= T && resume(m);
  // Ai cũng chạm màn hình thì thôi, khỏi nghe thầy giảng tiếp
  if (m.human >= 0 && R.t > FOUL.call + 0.5 && R.t < T - 0.5 && m.pads.every((P) => !P || P.skip)) R.t = T - 0.5;
  if (was < FOUL.call && R.t >= FOUL.call) {
    const c = dock(R); d.x = c.x - 1; d.z = c.z; d.heading = Math.PI / 2; startGag(d, 'bow', FOUL.book - FOUL.call + 0.5); a.x = c.x - 0.2; a.z = c.z - 2.2; a.heading = 0.5;
    for (const p of m.men) if (p !== d && p !== a && !p.gag) { const dx = p.x - c.x, dz = p.z - c.z, n = hypot(dx, dz) || 1; if (n < 4.6) { p.x = clamp(c.x + (dx / n) * 4.6, -51, 51); p.z = clamp(c.z + (dz / n) * 4.6, -33, 33); } }
  }
  // Úp mặt vào bảng quảng cáo bên đường biên xa, hết giờ thì tự chạy vào
  if (F.card === 2 && was < FOUL.book && R.t >= FOUL.book) { d.x = clamp(R.x, -38, 38); d.z = -(PITCH.hw + 1.3); d.speed = 0; d.heading = Math.PI; startGag(d, 'punish', FOUL.stand); }
  return R.t >= T && resume(m);
}

/** Hỏi tội xong: lỗi thường thì trả bóng cho đội bị phạm lỗi; đá phạt gần thì bày trận rồi vào pha sút. */
function resume(m: Match): boolean {
  const R = m.restart!, F = R.foul!, d = m.men[F.by]!, s = dirOf(R.side); m.men[F.on]!.gag = null; if (d.gag?.id !== 'punish') d.gag = null;
  if (R.kind !== 'pen' && R.kind !== 'direct') { R.t = 0.75; R.foul = null; return false; }
  const taker = m.men.filter((p) => p.side === R.side && !isGk(p) && !p.gag).sort((p, q) => q.cap.sht - p.cap.sht || p.id - q.id)[0]!, other = foe(R.side), wall: number[] = [];
  const free = m.men.filter((p) => p !== taker && !isGk(p) && !p.gag); for (const p of free) { p.act = 'move'; p.kick = null; p.trick = null; p.speed = 0; p.wind = 0; }
  if (R.kind === 'direct') {
    // Hàng rào ba người đứng chắn góc gần
    const near = Math.sign(R.z) || (m.rng() < 0.5 ? 1 : -1), tx = s * PITCH.hl - R.x, tz = near * 2.3 - R.z, n = hypot(tx, tz) || 1, ux = tx / n, uz = tz / n, cx = R.x + ux * FOUL.wall, cz = R.z + uz * FOUL.wall;
    const men = free.filter((p) => p.side === other).sort((p, q) => hypot(p.x - cx, p.z - cz) - hypot(q.x - cx, q.z - cz) || p.id - q.id).slice(0, 3); men.forEach((p, i) => { p.x = cx - uz * (i - 1) * 0.62; p.z = cz + ux * (i - 1) * 0.62; p.heading = atan2(-ux, -uz); startGag(p, 'wall', 14); wall.push(p.id); });
  }
  // Những người còn lại đứng ngoài vòng cấm hoặc chờ bóng bật ra, không ai được đứng gần bóng
  const bx = R.kind === 'pen' ? s * (PITCH.hl - SPOT_D) : R.x, bz = R.kind === 'pen' ? 0 : R.z, rest = free.filter((p) => !wall.includes(p.id)); rest.forEach((p, i) => {
    if (i < 11) { const k = Math.floor(i / 2), back = R.kind === 'pen' ? 34 : Math.min(41, Math.abs(R.x) + 5); p.x = s * (back - (i % 3) * 1.4 + (p.side === other ? 1.1 : 0)); p.z = (i % 2 ? 1 : -1) * (3.5 + k * 3); } else { p.x = s * (4 + (i % 4) * 4); p.z = -21 + (i - 11) * 6; }
    // Sút phạt thì chừa một hành lang từ bóng tới khung thành, chỉ hàng rào được đứng trong đó
    if (R.kind === 'direct') { const gx = s * PITCH.hl - bx, gz = -bz, n = hypot(gx, gz) || 1, lat = ((p.x - bx) * -gz + (p.z - bz) * gx) / n, need = 5 - Math.abs(lat); if (need > 0) { const k = (lat < 0 ? -need : need) / n; p.x = clamp(p.x - gz * k, -50, 50); p.z = clamp(p.z + gx * k, -33, 33); } }
    const dx = p.x - bx, dz = p.z - bz, n = hypot(dx, dz) || 1; if (n < FOUL.wall) { p.x = clamp(bx + (dx / n) * FOUL.wall, -51, 51); p.z = clamp(bz + (dz / n) * FOUL.wall, -33, 33); } p.heading = atan2(bx - p.x, bz - p.z);
  });
  m.restart = null; m.cool = Math.max(m.cool, 2); m.lastSide = R.side; m.lastBy = taker.id; startPen(m, taker, R.kind === 'pen' ? null : { x: R.x, z: R.z, wall }); return true;
}
