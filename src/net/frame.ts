import { clamp, cos, sin, TAU } from '../sim/math.ts';
import type { Match, Side } from '../sim/match/state.ts';
import type { Input } from '../sim/types.ts';

/** Số byte của một khung: nút bấm và lệnh của một người trong đúng một bước mô phỏng. */
export const SIZE = 8;
const KEYS = ['sprint', 'shoot', 'pass', 'through', 'lob', 'mod', 'curl', 'slide', 'swap', 'call', 'keeper', 'two'] as const;
const READY = 1 << 12, SKIP = 1 << 13, UP = 1 << 14, DOWN = 1 << 15;
/** Lệnh đi kèm nút bấm. Mọi thứ người chơi làm mà đổi được trận đấu đều phải nằm trong khung, để hai máy áp cùng một lúc. */
export interface Order { /** Thẻ vừa chọn 0..3, -1 là không. */ pick: number; /** Nhịp vừa chạm 0..1, -1 là không. */ tap: number; /** Xin bỏ qua màn ăn mừng. */ skip: boolean; /** Đặt thế trận: lùi, cân bằng, dâng; null là giữ nguyên. */ push: -1 | 0 | 1 | null; /** Đã xem xong màn chờ, sẵn sàng đi tiếp. */ ready: boolean }
export const none = (): Order => ({ pick: -1, tap: -1, skip: false, push: null, ready: false });

const s8 = (v: number): number => Math.round(clamp(v, -1, 1) * 127) & 255, back = (b: number): number => (b > 127 ? b - 256 : b) / 127;
/** Hướng vuốt chia 256 nấc; bảng dựng bằng hàm tất định nên máy nào cũng ra đúng một số. */
const DIR = Array.from({ length: 256 }, (_, i): [number, number] => [sin((i / 256) * TAU), cos((i / 256) * TAU)]);

export function write(out: Uint8Array, at: number, i: Input, o: Order): void {
  let bits = 0; KEYS.forEach((k, n) => { if (i[k]) bits |= 1 << n; }); if (o.ready) bits |= READY; if (o.skip) bits |= SKIP; if (o.push === 1 || o.push === 0) bits |= UP; if (o.push === -1 || o.push === 0) bits |= DOWN;
  out[at] = s8(i.mx); out[at + 1] = s8(i.mz); out[at + 2] = bits & 255; out[at + 3] = bits >> 8;
  out[at + 4] = Math.round((Math.atan2(i.fx ?? 0, i.fz ?? 1) / TAU) * 256) & 255; out[at + 5] = (i.fn ?? 0) & 255; out[at + 6] = o.pick + 1; out[at + 7] = o.tap < 0 ? 0 : 1 + Math.round(clamp(o.tap, 0, 1) * 254);
}
export function read(b: Uint8Array, at: number): [Input, Order] {
  const bits = b[at + 2]! | (b[at + 3]! << 8), d = DIR[b[at + 4]!]!, i: Input = { mx: back(b[at]!), mz: back(b[at + 1]!), sprint: false, shoot: false, pass: false, fx: d[0], fz: d[1], fn: b[at + 5]! };
  KEYS.forEach((k, n) => { i[k] = (bits & (1 << n)) !== 0; });
  return [i, { pick: b[at + 6]! - 1, tap: b[at + 7] ? (b[at + 7]! - 1) / 254 : -1, skip: (bits & SKIP) !== 0, push: bits & UP ? (bits & DOWN ? 0 : 1) : bits & DOWN ? -1 : null, ready: (bits & READY) !== 0 }];
}

/** Áp lệnh của một người vào trận, ngay trước bước mô phỏng của khung đó. */
export function obey(m: Match, side: Side, o: Order): void {
  const P = m.pads[side]; if (!P) return; if (o.pick >= 0) P.pick = o.pick; if (o.tap >= 0) P.tap = o.tap; if (o.skip && (m.phase === 'goal' || m.restart?.foul)) P.skip = true;
  if (o.push !== null && o.push !== m.push[side]) { m.push[side] = o.push; m.ev.push({ type: 'push', side, v: o.push }); }
}
