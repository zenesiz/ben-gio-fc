import { PITCH, SPEED } from './constants.ts';
import { clamp, wrap, type makeRng } from './math.ts';
import { movePlayer, makePlayer } from './player.ts';
import type { Ball, Player } from './types.ts';

/** Sơ đồ 4-2-3-1 cho đội tấn công hướng +X: [x, z] so với tâm sân. Vị trí 0 là người chơi. */
const SHAPE: [number, number][] = [
  [14, 0], [-49, 0], [-27, 21], [-31, 7], [-31, -7], [-27, -21], [-13, 7], [-13, -8], [8, 22], [9, -22], [24, 2],
];
const RIVAL: [number, number][] = [
  [-49, 0], [-28, 20], [-32, 6], [-32, -6], [-28, -20], [-12, 14], [-15, 0], [-12, -14], [6, 9], [6, -9], [20, 0],
];

export function spawnCrowd(players: Player[], rng: ReturnType<typeof makeRng>): void {
  const me = players[0]!;
  players.length = 1;
  for (let i = 1; i < 11; i++) {
    const [x, z] = SHAPE[i]!;
    players.push(makePlayer(i, 0, x + me.x * 0.3, z, Math.PI / 2, rng() < 0.25 ? 'L' : 'R'));
  }
  for (let i = 0; i < 11; i++) {
    const [x, z] = RIVAL[i]!;
    players.push(makePlayer(11 + i, 1, -x, -z, -Math.PI / 2, rng() < 0.25 ? 'L' : 'R'));
  }
  for (const p of players) { p.aiLag = rng() * 0.5; p.phase = rng(); }
}

/**
 * Chạy mẫu để đo tải máy: cả khối dâng, lùi theo bóng, hai đối thủ gần nhất áp sát.
 * Chưa phải AI thi đấu: không ai tranh hay chuyền bóng.
 */
export function stepCrowd(players: Player[], ball: Ball, dt: number, rng: () => number): void {
  let near1 = -1, near2 = -1, d1 = 1e9, d2 = 1e9;
  for (const p of players) {
    if (p.team !== 1 || p.id === 11) continue;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (d < d1) { d2 = d1; near2 = near1; d1 = d; near1 = p.id; } else if (d < d2) { d2 = d; near2 = p.id; }
  }
  for (let i = 1; i < players.length; i++) {
    const p = players[i]!;
    const s = p.team === 0 ? 1 : -1;
    p.aiLag -= dt;
    if (p.aiLag <= 0) {
      p.aiLag = 0.2 + rng() * 0.25;
      const [bx, bz] = p.team === 0 ? SHAPE[p.id]! : RIVAL[p.id - 11]!;
      const keeper = p.team === 0 ? p.id === 1 : p.id === 11;
      if (keeper) {
        p.aiX = s * -50.5; p.aiZ = clamp(ball.z * 0.16, -2.6, 2.6);
      } else if (p.id === near1 || p.id === near2) {
        const a = Math.atan2(s * -PITCH.hl - ball.x, -ball.z), r = p.id === near1 ? 2.4 : 5;
        p.aiX = ball.x + Math.sin(a) * r; p.aiZ = ball.z + Math.cos(a) * r;
      } else {
        p.aiX = clamp(s * bx * 0.62 + ball.x * 0.6, -47, 47) + (rng() - 0.5) * 2;
        p.aiZ = clamp(bz * 0.8 + ball.z * 0.32, -31, 31) + (rng() - 0.5) * 2;
      }
    }
    const dx = p.aiX - p.x, dz = p.aiZ - p.z, d = Math.hypot(dx, dz);
    if (p.aiIdle ? d > 2.2 : d > 0.7) {
      p.aiIdle = false;
      const sprint = d > 11;
      movePlayer(p, dx / d, dz / d, clamp(d / 5, 0.25, 0.95), sprint, false, dt);
    } else {
      p.aiIdle = true;
      const face = wrap(Math.atan2(ball.x - p.x, ball.z - p.z) - p.heading);
      movePlayer(p, 0, 0, 0, false, false, dt);
      if (p.speed < SPEED.walk && Math.abs(face) > 0.12) p.heading = wrap(p.heading + clamp(face, -4 * dt, 4 * dt));
    }
  }
}
