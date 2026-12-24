import type { KeyLayout } from '../input/input.ts';
import { $ } from './hud.ts';

export type GuideDev = 'touch' | 'keys' | 'pad';
type Row = [name: string, touch: string, keys: string, pad: string];
/** Trong cột bàn phím, {x} được thay bằng phím của sơ đồ đang chọn. */
const BALL: Row[] = [
  ['Chạy, bứt tốc', 'Cần bên trái, đẩy hết cỡ là bứt tốc', '{di}, giữ {r1}', 'Cần trái, giữ R1 / RB'],
  ['Chuyền sệt', 'CHUYỀN: chạm là gần, giữ là xa', '{pass}', '✕ / A'],
  ['Chọc khe', 'CHỌC KHE: giữ lâu thì bóng sâu hơn', '{through}', '△ / Y'],
  ['Chuyền bổng, tạt', 'BỔNG', '{lob}', '○ / B'],
  ['Sút, dừng chọn thẻ', 'Chạm SÚT', 'Chạm {shoot}', 'Chạm □ / X'],
  ['Sút luôn, tự canh lực', 'Giữ SÚT tới vùng xanh rồi thả', 'Giữ {shoot}', 'Giữ □ / X'],
  ['Cứa lòng', 'Giữ SÚT, kéo ngang', 'Giữ {shoot} + {r2}', 'R2 + □ / RT + X'],
  ['Lốp bóng', 'Giữ SÚT, kéo lên', 'Giữ {shoot} + {l1}', 'L1 + □ / LB + X'],
  ['Đánh đầu, vô lê', 'Bấm SÚT khi bóng bổng đang tới', '{shoot} khi bóng tới', '□ / X khi bóng tới'],
  ['Bật tường', 'Giữ CHUYỀN, kéo lên', '{l1} + {pass}', 'L1 + ✕ / LB + A'],
  ['Chọc khe bổng', 'Giữ CHỌC KHE, kéo lên', '{l1} + {through}', 'L1 + △ / LB + Y'],
  ['Qua người', 'Vuốt ở nửa phải màn hình: ngang là lách, tới là đẩy dài, lui là kéo bóng', 'Phím cách + hướng', 'Hất cần phải'],
  ['Vờ sút', 'Đang giữ SÚT thì chạm CHUYỀN', 'Giữ {shoot}, bấm {pass}', 'Giữ □, bấm ✕'],
  ['Rê sát chân', 'Đẩy cần nhẹ tay', 'Giữ {r2}', 'Giữ R2 / RT'],
];
const NOBALL: Row[] = [
  ['Áp sát', 'Giữ ÁP SÁT', 'Giữ {pass}', 'Giữ ✕ / A'],
  ['Xoạc', 'XOẠC', '{lob}', '○ / B'],
  ['Gọi đồng đội áp sát', 'Giữ GỌI KÈM', 'Giữ {shoot}', 'Giữ □ / X'],
  ['Thủ môn lao ra', 'Giữ THỦ MÔN, hiện khi bóng gần khung thành', 'Giữ {through}', 'Giữ △ / Y'],
  ['Đổi người', 'ĐỔI, hoặc vuốt về phía người muốn chọn', '{l1}', 'L1 / LB, hoặc hất cần phải'],
];
const BOTH: Row[] = [
  ['Thế trận', 'Nút CÂN BẰNG ở góc trái: dâng cao, lùi sâu', 'X dâng, Z lùi', 'Phím lên, xuống'],
  ['Chọn thẻ', 'Chạm thẻ', '1, 2, 3, 4', '□ ✕ ○ △ / X A B Y theo thứ tự thẻ'],
  ['Tạm dừng', 'Nút hai gạch', 'Esc hoặc P', 'Options / Start'],
];
const SIMPLE: Row[] = [['Chuyền sệt', 'Chạm CHUYỀN', '', ''], ['Chuyền bổng', 'Giữ CHUYỀN', '', '']];
const NAMES: Record<KeyLayout, Record<string, string>> = {
  wasd: { di: 'WASD', r1: 'Shift', pass: 'J', shoot: 'K', lob: 'L', through: 'I', l1: 'Q', r2: 'E' },
  arrows: { di: 'Mũi tên', r1: 'E', pass: 'S', shoot: 'D', lob: 'A', through: 'W', l1: 'Q', r2: 'C' },
};

/** Vẽ bảng nút cho đúng thiết bị đang xem. */
export function guide(dev: GuideDev, layout: KeyLayout, two: boolean, blocked: boolean): void {
  const col = dev === 'touch' ? 1 : dev === 'keys' ? 2 : 3, box = $('glist'), N = NAMES[layout]; box.textContent = '';
  const lean = dev === 'touch' && two, drop = new Set(['Chuyền sệt', 'Chọc khe', 'Chuyền bổng, tạt', 'Chọc khe bổng', 'Xoạc', 'Gọi đồng đội áp sát', 'Thủ môn lao ra']);
  for (const [title, rows] of [['Khi có bóng', lean ? [BALL[0]!, ...SIMPLE, ...BALL.slice(1).filter((r) => !drop.has(r[0]))] : BALL], ['Khi mất bóng', lean ? NOBALL.filter((r) => !drop.has(r[0])) : NOBALL], ['Lúc nào cũng được', BOTH]] as const) {
    const h = document.createElement('h3'); h.textContent = title; box.append(h);
    for (const r of rows) { const a = document.createElement('b'), b = document.createElement('span'); a.textContent = r[0]; b.textContent = r[col]!.replace(/\{(\w+)\}/g, (_, k: string) => N[k] ?? k); box.append(a, b); }
  }
  $('klay').classList.toggle('hide', dev !== 'keys');
  $('gnote').textContent = dev === 'pad' ? (blocked ? 'Trình duyệt đang chặn tay cầm trong trang nhúng này. Mở game ở trang riêng thì dùng được.' : 'Nối tay cầm qua Bluetooth hoặc dây, rồi bấm một nút bất kỳ để máy nhận.') : lean ? 'Đang dùng bố cục gọn hai nút. Đổi sang đủ bốn nút trong phần tạm dừng để có chọc khe, xoạc và gọi kèm.' : '';
}
