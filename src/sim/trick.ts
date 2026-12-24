import { SPEED } from './constants.ts';
import { clamp, wrap } from './math.ts';
import { advance } from './player.ts';
import type { Player, TrickId } from './types.ts';

/** Thời lượng từng động tác qua người, tính bằng giây. */
export const TRICK: Record<TrickId, number> = { step: 0.32, roul: 0.54, drag: 0.36, knock: 0.18, fake: 0.32 };

/** Hướng vuốt so với hướng chạy quyết định động tác: tới trước là đẩy bóng dài, sang ngang là lách, về sau là kéo bóng. */
export function trickOf(p: Player, fx: number, fz: number, crowded: boolean): TrickId {
  const a = Math.abs(wrap(Math.atan2(fx, fz) - p.heading));
  return a < 0.75 ? 'knock' : a > 2.3 ? 'drag' : crowded && p.speed > 4.4 ? 'roul' : 'step';
}

export function beginTrick(p: Player, id: TrickId, fx: number, fz: number): void {
  const side = wrap(Math.atan2(fx, fz) - p.heading) >= 0 ? 1 : -1, h = p.heading + (side * Math.PI) / 2;
  p.trick = { id, t: 0, dur: TRICK[id], ux: Math.sin(h), uz: Math.cos(h), side, win: false }; p.trickWait = TRICK[id] + 0.45;
}

/** Bước động tác đang làm. Bóng vẫn đi theo chân vì phần rê bóng chạy ngay sau đó. */
export function stepTrick(p: Player, dt: number, k = 1): void {
  const T = p.trick!, was = T.t / T.dur; T.t += dt; const q = clamp(T.t / T.dur, 0, 1), hump = Math.sin(Math.PI * Math.min(1, was)); p.accel = 0;
  switch (T.id) {
    case 'step': case 'roul': {
      // Dạt ngang theo hình chuông để hai đầu động tác nối êm vào nhịp chạy
      const wide = T.id === 'step' ? 1.75 : 1.2, v = ((wide / T.dur) * Math.PI) / 2; p.speed = Math.max(T.id === 'step' ? 4 : 4.8, p.speed * Math.exp(-0.5 * dt)); p.x += T.ux * v * hump * dt; p.z += T.uz * v * hump * dt; p.turn = T.side * 5 * hump; break;
    }
    case 'drag': p.speed += ((q < 0.6 ? 0.5 : 3.4) - p.speed) * Math.min(1, 16 * dt); p.heading = wrap(p.heading + ((T.side * Math.PI) / T.dur) * dt); p.turn = 0; break;
    case 'fake': p.speed += (2.2 - p.speed) * Math.min(1, 9 * dt); p.turn = 0; break;
    case 'knock': p.speed = Math.min(SPEED.sprint * k, p.speed + 14 * dt); p.turn = 0; break;
  }
  advance(p, dt); if (T.t >= T.dur) p.trick = null;
}
