import { BALL_R as R, BOARD, GOAL, GRAVITY, PITCH, SEA } from './constants.ts';
import { clamp } from './math.ts';
import type { Ball, SimEvent } from './types.ts';

/** Lực cản không khí và lực Magnus (xoáy làm bóng cong). */
const DRAG = 0.0105;
const MAGNUS = 0.0046;

export function makeBall(x = 0, z = 0): Ball {
  return { x, y: R, z, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0, owner: -1, inNet: false, netPush: 0, live: true };
}

type Flight = Pick<Ball, 'x' | 'y' | 'z' | 'vx' | 'vy' | 'vz' | 'sx' | 'sy' | 'sz'>;

/** Một bước bay tự do: trọng lực, cản, xoáy. Dùng chung cho trận đấu và bộ tính đường sút. */
export function flight(b: Flight, dt: number): void {
  const v = Math.hypot(b.vx, b.vy, b.vz);
  const d = DRAG * v;
  const ax = -d * b.vx + MAGNUS * (b.sy * b.vz - b.sz * b.vy);
  const ay = -d * b.vy + MAGNUS * (b.sz * b.vx - b.sx * b.vz) - GRAVITY;
  const az = -d * b.vz + MAGNUS * (b.sx * b.vy - b.sy * b.vx);
  b.vx += ax * dt; b.vy += ay * dt; b.vz += az * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
}

function groundHeight(x: number, z: number): number {
  return z < SEA.z && Math.abs(x) < 400 ? -Infinity : 0;
}

function touchGround(b: Ball, dt: number, ev: SimEvent[]): void {
  if (b.y > R || groundHeight(b.x, b.z) !== 0) return;
  b.y = R;
  if (b.vy < -0.9) {
    const impact = -b.vy;
    const e = clamp(0.68 - 0.012 * impact, 0.42, 0.68);
    // Ma sát ở điểm chạm biến trượt thành lăn, bóng xoáy sẽ "ăn" cỏ.
    const slipX = b.vx + b.sz * R, slipZ = b.vz - b.sx * R;
    const slip = Math.hypot(slipX, slipZ);
    if (slip > 1e-4) {
      const dv = Math.min(0.5 * (1 + e) * impact, 0.4 * slip) / slip;
      b.vx -= slipX * dv; b.vz -= slipZ * dv;
      b.sz -= (1.5 * slipX * dv) / R; b.sx += (1.5 * slipZ * dv) / R;
    }
    b.vy = impact * e;
    ev.push({ type: 'bounce', hard: impact, x: b.x, z: b.z });
    return;
  }
  b.vy = 0;
  const v = Math.hypot(b.vx, b.vz);
  if (v > 1e-3) {
    const nv = Math.max(0, v - (0.55 + 0.3 * v) * dt) / v;
    b.vx *= nv; b.vz *= nv;
  } else { b.vx = 0; b.vz = 0; }
  const k = Math.min(1, 12 * dt);
  b.sx += (b.vz / R - b.sx) * k;
  b.sz += (-b.vx / R - b.sz) * k;
  b.sy *= 1 - Math.min(1, 3 * dt);
}

/** Va chạm với một thanh trụ tròn (cột dọc hoặc xà ngang). */
function hitBar(b: Ball, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ev: SimEvent[]): void {
  const ex = bx - ax, ey = by - ay, ez = bz - az;
  const t = clamp(((b.x - ax) * ex + (b.y - ay) * ey + (b.z - az) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  const nx = b.x - (ax + ex * t), ny = b.y - (ay + ey * t), nz = b.z - (az + ez * t);
  const d = Math.hypot(nx, ny, nz), min = R + GOAL.post;
  if (d >= min || d < 1e-6) return;
  const ux = nx / d, uy = ny / d, uz = nz / d;
  b.x += ux * (min - d); b.y += uy * (min - d); b.z += uz * (min - d);
  const vn = b.vx * ux + b.vy * uy + b.vz * uz;
  if (vn < 0) {
    b.vx -= 1.7 * vn * ux; b.vy -= 1.7 * vn * uy; b.vz -= 1.7 * vn * uz;
    b.sx *= 0.4; b.sy *= 0.4; b.sz *= 0.4;
    if (vn < -1) ev.push({ type: 'post', hard: -vn, x: b.x, y: b.y, z: b.z });
  }
}

/** Lưới mềm: đẩy ngược lại như lò xo và ghìm tốc độ, nên bóng lún vào rồi rơi xuống. */
function softPlane(b: Ball, pen: number, nx: number, ny: number, dt: number, nz = 0): void {
  if (pen <= 0) return;
  const vn = b.vx * nx + b.vy * ny + b.vz * nz;
  const push = 420 * pen * dt + (vn > 0 ? vn * Math.min(1, 24 * dt) : 0);
  b.vx -= nx * push; b.vy -= ny * push; b.vz -= nz * push;
  const k = 1 - Math.min(1, 7 * dt);
  b.vx *= k; b.vy *= k; b.vz *= k;
  b.netPush = Math.max(b.netPush, pen);
}

function collideGoal(b: Ball, s: 1 | -1, px: number, dt: number, ev: SimEvent[]): void {
  const gx = PITCH.hl * s;
  if (Math.abs(b.x - gx) > 4) return;
  const pz = GOAL.hw + GOAL.post, py = GOAL.h + GOAL.post;
  hitBar(b, gx, 0, -pz, gx, py, -pz, ev);
  hitBar(b, gx, 0, pz, gx, py, pz, ev);
  hitBar(b, gx, py, -pz, gx, py, pz, ev);

  const depth = (b.x - gx) * s, before = (px - gx) * s;
  const inMouth = Math.abs(b.z) < GOAL.hw && b.y < GOAL.h;
  if (!b.inNet && before <= R && depth > R && inMouth) {
    b.inNet = true;
    if (b.live) {
      b.live = false;
      ev.push({ type: 'goal', side: s, y: b.y, z: b.z, speed: Math.hypot(b.vx, b.vy, b.vz) });
    }
  }
  // Mặt lưới sau là mặt nghiêng từ mép trên (nông) xuống chân lưới (sâu).
  const run = GOAL.depth - GOAL.topDepth, len = Math.hypot(run, GOAL.h);
  const nx = GOAL.h / len, ny = run / len;
  const back = (depth - GOAL.depth) * nx + b.y * ny;
  if (b.inNet) {
    if (depth < -R) { b.inNet = false; return; }
    const was = b.netPush, v = Math.hypot(b.vx, b.vy, b.vz);
    b.netPush = 0;
    softPlane(b, back + R, nx * s, ny, dt);
    softPlane(b, b.y - GOAL.h + R, 0, 1, dt);
    softPlane(b, b.z - pz + R, 0, 0, dt, 1);
    softPlane(b, -b.z - pz + R, 0, 0, dt, -1);
    if (was === 0 && b.netPush > 0 && v > 2) ev.push({ type: 'net', hard: v, side: s });
  } else if (depth > R && back < R && Math.abs(b.z) < pz + R && b.y < GOAL.h + R) {
    // Bóng chạm lưới từ bên ngoài: chặn lại ở mặt gần nhất.
    const v = Math.hypot(b.vx, b.vy, b.vz);
    const dBack = R - back, dSide = pz + R - Math.abs(b.z), dTop = GOAL.h + R - b.y;
    if (dSide < dBack && dSide < dTop) {
      const sz = Math.sign(b.z); b.z = sz * (pz + R);
      if (b.vz * sz < 0) b.vz *= -0.2;
    } else if (dTop < dBack) {
      b.y = GOAL.h + R; if (b.vy < 0) b.vy *= -0.25;
      b.vx += s * 1.5 * dt;
    } else {
      b.x += nx * s * dBack; b.y += ny * dBack;
      const vn = b.vx * nx * s + b.vy * ny;
      if (vn < 0) { b.vx -= 1.2 * vn * nx * s; b.vy -= 1.2 * vn * ny; }
    }
    if (v > 3) ev.push({ type: 'net', hard: v * 0.4, side: s });
  }
}

function collideBoards(b: Ball, ev: SimEvent[]): void {
  const lx = BOARD.x - R, lz = BOARD.z - R;
  if (Math.abs(b.x) > lx && Math.abs(b.x) < lx + 1.2 && b.y < BOARD.netH) {
    const s = Math.sign(b.x), low = b.y < BOARD.h;
    b.x = s * lx;
    if (b.vx * s > 0) {
      if (b.vx * s > 1.5) ev.push({ type: 'board', hard: Math.abs(b.vx) * (low ? 1 : 0.3) });
      b.vx *= low ? -0.5 : -0.12;
      if (!low) { b.vz *= 0.5; b.vy *= 0.6; }
    }
  }
  if (Math.abs(b.z) > lz && Math.abs(b.z) < lz + 0.7 && b.y < BOARD.h) {
    const s = Math.sign(b.z);
    if (b.vz * s > 0) {
      if (b.vz * s > 1.5) ev.push({ type: 'board', hard: Math.abs(b.vz) });
      b.vz *= -0.55;
    }
    b.z = s * lz;
  }
}

/** Chuyển động của bóng khi không ai giữ. Bóng nhanh được chia nhỏ bước để không xuyên cột. */
export function stepFreeBall(b: Ball, dt: number, ev: SimEvent[]): void {
  const v = Math.hypot(b.vx, b.vy, b.vz);
  const n = v > 9 ? Math.min(6, Math.ceil((v * dt) / 0.11)) : 1;
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const px = b.x;
    const wasAir = b.y > R + 1e-4 || b.vy > 0.01;
    if (wasAir) flight(b, h);
    else {
      b.x += b.vx * h; b.z += b.vz * h;
      if (groundHeight(b.x, b.z) !== 0) b.vy = -0.01;
    }
    touchGround(b, h, ev);
    if (!b.inNet) b.netPush = 0;
    collideGoal(b, 1, px, h, ev);
    collideGoal(b, -1, px, h, ev);
    collideBoards(b, ev);
  }
  const k = Math.exp(-0.55 * dt);
  b.sx *= k; b.sy *= k; b.sz *= k;
}
