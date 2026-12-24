import { BOARD, GOAL, PITCH, SPEED, stepLength } from './constants.ts';
import { clamp, lerp, wrap } from './math.ts';
import type { Foot, Player } from './types.ts';

export function makePlayer(id: number, team: 0 | 1, x: number, z: number, heading: number, foot: Foot = 'R'): Player {
  return {
    id, team, x, z, heading, speed: 0, turn: 0, accel: 0, phase: 0, foot,
    act: 'move', actT: 0, kick: null, lockout: 0, trapT: 9, trick: null, trickWait: 0, aiX: x, aiZ: z, aiIdle: true, aiLag: 0,
  };
}

/**
 * Di chuyển theo ý cần điều khiển: xoay người có giới hạn theo tốc độ, ngoặt gấp thì phải hãm lại.
 * Vận tốc luôn theo hướng thân người nên bước chân khớp với đường chạy.
 */
export function movePlayer(p: Player, dirX: number, dirZ: number, mag: number, sprint: boolean, hasBall: boolean, dt: number, k = 1): void {
  const before = p.speed;
  let want = 0, turn = 0;
  if (mag > 0.08) {
    want = sprint ? (hasBall ? SPEED.sprintBall : SPEED.sprint) : lerp(SPEED.walk, SPEED.jog, clamp((mag - 0.08) / 0.8, 0, 1));
    want *= k;
    const diff = wrap(Math.atan2(dirX, dirZ) - p.heading);
    const rate = p.speed < 2.6 ? 13.5 : lerp(11, 4.8, clamp((p.speed - 2.6) / 5.4, 0, 1));
    turn = clamp(diff, -rate * dt, rate * dt);
    const c = Math.cos(diff);
    want *= c > 0 ? lerp(0.5, 1, c) : 0.22;
    if (Math.abs(diff) > 1.9 && p.speed > 3) turn *= 0.35;
  }
  p.heading = wrap(p.heading + turn);
  p.turn = turn / dt;
  if (want > p.speed) {
    const a = p.speed < 3 ? 17 : lerp(13, 4.5, clamp((p.speed - 3) / 5, 0, 1));
    p.speed = Math.min(want, p.speed + a * dt);
  } else {
    p.speed = Math.max(want, p.speed - (want < 0.1 ? 17 : 24) * dt);
  }
  p.accel = (p.speed - before) / dt;
  advance(p, dt);
}

/** Đẩy vị trí và pha sải chân theo tốc độ hiện tại. */
export function advance(p: Player, dt: number): void {
  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  if (p.speed > 0.15) p.phase = (p.phase + (p.speed * dt) / (2 * stepLength(p.speed))) % 1;
  keepInside(p);
}

function keepInside(p: Player): void {
  const mx = BOARD.x - 0.6, mz = BOARD.z - 0.6;
  p.x = clamp(p.x, -mx, mx);
  p.z = clamp(p.z, -mz, mz);
  // Không chạy xuyên lưới: từ bên hông hoặc phía sau khung thành thì bị đẩy ra.
  const s = Math.sign(p.x) || 1, depth = (p.x - PITCH.hl * s) * s, w = GOAL.hw + 0.35;
  if (depth > -0.1 && depth < GOAL.depth + 0.4 && Math.abs(p.z) < w) {
    const inside = Math.abs(p.z) < GOAL.hw - 0.2 && depth < GOAL.depth - 0.6;
    if (inside) return;
    const dz = w - Math.abs(p.z), dx = GOAL.depth + 0.4 - depth;
    if (Math.abs(p.z) < GOAL.hw - 0.2 && depth < GOAL.depth) p.x = PITCH.hl * s + s * (GOAL.depth - 0.6);
    else if (dz < dx) p.z += Math.sign(p.z || 1) * dz;
    else p.x += s * dx;
  }
}

/** Đẩy các cầu thủ ra khỏi nhau để không chồng hình. */
export function separate(players: Player[], star = 0): void {
  for (let i = 0; i < players.length; i++) {
    const a = players[i]!;
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j]!;
      const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz;
      if (d2 > 0.64 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = (0.8 - d) * 0.5;
      // Người đang được điều khiển được ưu tiên đường chạy.
      const ka = i === star ? 0.2 : j === star ? 1.8 : 1, kb = 2 - ka;
      a.x -= (dx / d) * push * ka; a.z -= (dz / d) * push * ka;
      b.x += (dx / d) * push * kb; b.z += (dz / d) * push * kb;
    }
  }
}
