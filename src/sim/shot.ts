import { BALL_R, GOAL, PITCH } from './constants.ts';
import { flight } from './ball.ts';
import { clamp, lerp, wrap } from './math.ts';
import type { Ball, Foot, KickAction, KickType, Player } from './types.ts';

/** Vùng lực "đẹp": sút căng mà vẫn dưới xà. */
export const SWEET = { from: 0.72, to: 0.9 };
/** Thời gian giữ nút để đầy lực, và mốc tự bung chân nếu giữ quá lâu. */
export const CHARGE = { full: 0.85, max: 1.2 };

export interface Launch { vx: number; vy: number; vz: number; sx: number; sy: number; sz: number }

interface AimInput { mx: number; mz: number }

/** Chọn khung thành mà cầu thủ đang hướng về; trả về 0 nếu đang quay lưng với cả hai. */
export function facingGoal(p: Player, dirX: number, dirZ: number): 1 | -1 | 0 {
  let best: 1 | -1 | 0 = 0, bestDot = 0.2;
  for (const s of [1, -1] as const) {
    const gx = PITCH.hl * s - p.x, gz = -p.z, d = Math.hypot(gx, gz) || 1;
    const dot = (gx * dirX + gz * dirZ) / d;
    if (dot > bestDot) { bestDot = dot; best = s; }
  }
  return best;
}

/** Biến hướng cần và lực thành điểm nhắm. Hướng cần lệch khỏi cột một chút vẫn được kéo vào trong. */
export function aimKick(p: Player, ball: Ball, type: KickType, power: number, foot: Foot, stick: AimInput, noise: number): KickAction {
  const m = Math.hypot(stick.mx, stick.mz);
  const dirX = m > 0.25 ? stick.mx / m : Math.sin(p.heading);
  const dirZ = m > 0.25 ? stick.mz / m : Math.cos(p.heading);
  const contact = type === 'shot' ? (power > 0.45 ? 0.2 : 0.16) : 0.12;
  const base = { type, power, foot, contact, done: false, perfect: false };

  if (type === 'shot') {
    const side = facingGoal(p, dirX, dirZ);
    const gx = PITCH.hl * side;
    const run = (gx - ball.x) * side;
    if (side !== 0 && run > 1 && run < 62) {
      const safe = GOAL.hw - 0.42;
      // Tia theo hướng cần cắt vạch vôi ở đâu.
      const hit = dirX * side > 0.05 ? ball.z + (dirZ / (dirX * side)) * run : Math.sign(dirZ) * 99;
      const post = Math.atan2(clamp(hit, -safe, safe) - ball.z, run);
      const want = Math.atan2(dirZ, dirX * side);
      if (Math.abs(wrap(want - post)) < 0.62) {
        const perfect = power >= SWEET.from && power <= SWEET.to;
        const aimZ = clamp(hit, -safe, safe) + (perfect ? 0 : noise * lerp(0.15, 0.9, power));
        const aimY = 0.24 + 2.22 * Math.pow(power, 1.35);
        return {
          ...base, perfect, onGoal: true,
          aimX: gx, aimY, aimZ,
          dir: Math.atan2(gx - p.x, aimZ - p.z),
        };
      }
    }
  }
  const reach = type === 'pass' ? 16 : type === 'lob' ? lerp(20, 42, power) : lerp(14, 48, power);
  return {
    ...base, onGoal: false,
    aimX: ball.x + dirX * reach, aimY: BALL_R, aimZ: ball.z + dirZ * reach,
    dir: Math.atan2(dirX, dirZ),
  };
}

export type ShotStyle = 'drive' | 'curl' | 'chip';
/** Nắn một cú sút đã nhắm khung thành theo kiểu: cứa lòng đi vòng từ ngoài vào góc xa, lốp thì bổng và chậm. `sd` là bên khung thành được nhắm. */
export function styleShot(k: KickAction, ball: { x: number; z: number }, style: ShotStyle, sd: number): void {
  if (!k.onGoal || style === 'drive') return;
  const s = Math.sign(k.aimX - ball.x) || 1, d = Math.hypot(k.aimX - ball.x, k.aimZ - ball.z);
  if (style === 'curl') { k.speed = lerp(18, 25, k.power); k.curl = (sd || 1) * s * lerp(26, 44, clamp(d / 28, 0, 1)); k.arc = 0.5; k.top = 4; k.aimY = clamp(k.aimY, 0.5, 2); }
  else { k.speed = clamp(3.3 * Math.sqrt(d), 9, 19); k.curl = 0; k.arc = 0.85; k.top = -12; k.aimY = k.power > 0.95 ? 3.2 : 1.7; }
}

const probe = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0 };

/**
 * Tìm góc bắn để bóng, sau khi chịu cản và xoáy, đi qua đúng điểm nhắm.
 * Bắn thử trong đầu vài lần rồi chỉnh góc theo sai số.
 */
export function solveLaunch(b: Ball, tx: number, ty: number, tz: number, speed: number, side: number, top: number, maxPitch: number, high = false): Launch {
  const dx = tx - b.x, dz = tz - b.z, dist = Math.hypot(dx, dz) || 1;
  const fx = dx / dist, fz = dz / dist;
  // Mỗi tốc độ có hai góc cùng tới đích: góc thấp đi thẳng, góc cao vọt lên trời rồi rơi xuống
  let yaw = 0, pitch = high ? maxPitch - 0.02 : clamp(Math.atan2(ty - b.y, dist) + (4.9 * dist) / (speed * speed), 0, maxPitch);
  const out: Launch = { vx: 0, vy: 0, vz: 0, sx: 0, sy: 0, sz: 0 };
  for (let i = 0; i < 9; i++) {
    const c = Math.cos(pitch) * speed, cy = Math.cos(yaw), sy = Math.sin(yaw);
    // yaw dương lệch sang trái của hướng bắn
    const hx = fx * cy + fz * sy, hz = fz * cy - fx * sy;
    out.vx = hx * c; out.vz = hz * c; out.vy = Math.sin(pitch) * speed;
    // xoáy ngang quanh trục đứng, xoáy tới quanh trục trái
    out.sy = side; out.sx = hz * top; out.sz = -hx * top;
    if (i === 8) break;
    Object.assign(probe, out); probe.x = b.x; probe.y = b.y; probe.z = b.z;
    let along = 0, t = 0;
    while (along < dist && t < 4) {
      flight(probe, 1 / 90); t += 1 / 90;
      along = (probe.x - b.x) * fx + (probe.z - b.z) * fz;
    }
    const lateral = (probe.x - b.x) * fz - (probe.z - b.z) * fx;
    yaw = clamp(yaw - lateral / dist, -0.6, 0.6);
    pitch = high ? clamp(pitch - ((ty - probe.y) / dist) * 0.42, 0.8, maxPitch) : clamp(pitch + ((ty - probe.y) / dist) * 0.9, 0.005, maxPitch);
  }
  return out;
}

/** Quy một cú đá đã nhắm thành vận tốc và độ xoáy của bóng. */
export function launchKick(b: Ball, k: KickAction): Launch {
  const curl = k.foot === 'L' ? -1 : 1;
  if (k.type === 'shot') {
    const speed = k.speed ?? 15 + 17 * k.power + (k.perfect ? 2.5 : 0);
    if (k.onGoal) {
      const dist = Math.hypot(k.aimX - b.x, k.aimZ - b.z);
      const side = curl * lerp(6, 24, clamp(dist / 30, 0, 1)) * (k.perfect ? 1.4 : 1);
      return solveLaunch(b, k.aimX, k.aimY, k.aimZ, speed, k.curl ?? side, k.top ?? (k.power > 0.6 ? 10 : -6), k.arc ?? lerp(0.03, 0.5, k.power), k.high ?? false);
    }
    return solveLaunch(b, k.aimX, BALL_R, k.aimZ, speed * 0.85, curl * 8, -10, lerp(0.05, 0.62, k.power));
  }
  if (k.type === 'lob') return solveLaunch(b, k.aimX, BALL_R, k.aimZ, k.speed ?? lerp(16, 23, k.power), curl * 5, -14, 0.72);
  const dx = k.aimX - b.x, dz = k.aimZ - b.z, d = Math.hypot(dx, dz) || 1, v = k.speed ?? 13.5;
  return { vx: (dx / d) * v, vy: 0.4, vz: (dz / d) * v, sx: 0, sy: curl * 2, sz: 0 };
}
