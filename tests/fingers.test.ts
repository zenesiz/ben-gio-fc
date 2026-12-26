import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Fingers, type Finger } from '../src/input/fingers.ts';

interface T { identifier: number; clientX: number; clientY: number }
const T = (identifier: number, clientX = 100, clientY = 200): T => ({ identifier, clientX, clientY });
class Pane extends EventTarget { setPointerCapture(): void {} }

/** Tấm kính giả: bắn từng sự kiện như trình duyệt, ghi lại ngón nào xuống, trượt, nhấc. */
function glass(adopt = true) {
  const pane = new Pane(), log: string[] = []; let clock = 0; const names = new Map<Finger, number>(), nm = (f: Finger): number => { if (!names.has(f)) names.set(f, names.size + 1); return names.get(f)!; };
  const F = new Fingers({ down: (f) => log.push(`xuống${nm(f)}`), move: (f) => log.push(`trượt${nm(f)}@${f.clientX}`), up: (f) => log.push(`nhấc${nm(f)}`) }, () => clock); F.watch(pane as unknown as HTMLElement, adopt);
  const fire = (type: string, props: object): Event => { const e = Object.assign(new Event(type, { cancelable: true }), props); pane.dispatchEvent(e); return e; };
  return { F, log, wait: (ms: number) => { clock += ms; }, p: (type: string, pointerId: number, clientX = 100, clientY = 200, more: object = {}) => fire(`pointer${type}`, { pointerId, clientX, clientY, pointerType: 'touch', buttons: 1, ...more }), t: (type: string, changed: T[], touches: T[]) => fire(`touch${type}`, { changedTouches: { ...changed, length: changed.length }, touches: { ...touches, length: touches.length } }) };
}

test('hai luồng cùng báo một ngón thì chỉ tính là một', () => {
  const g = glass(); g.p('down', 7); g.t('start', [T(1)], [T(1)]); g.p('move', 7, 130); g.t('move', [T(1, 130)], [T(1, 130)]); g.p('up', 7, 130); g.t('end', [T(1, 130)], []);
  assert.deepEqual(g.log, ['xuống1', 'trượt1@130', 'nhấc1']); assert.equal(g.F.live.length, 0); assert.equal(g.F.rescued, 0);
});
test('Safari bỏ rơi luồng pointer: luồng touch lái tiếp rồi nhấc đàng hoàng', () => {
  const g = glass(); g.p('down', 7); g.t('start', [T(1)], [T(1)]); g.t('move', [T(1, 140)], [T(1, 140)]); g.t('end', [T(1, 140)], []); g.p('down', 8); g.t('start', [T(2)], [T(2)]);
  assert.deepEqual(g.log, ['xuống1', 'trượt1@140', 'nhấc1', 'xuống2']); assert.equal(g.F.live.length, 1);
});
test('mất cả tin nhấc tay lẫn hủy: cú chạm sau dọn cú cũ', () => {
  const g = glass(); g.p('down', 7); g.t('start', [T(1)], [T(1)]); g.wait(900); g.p('down', 8, 300); g.t('start', [T(2, 300)], [T(2, 300)]);
  assert.deepEqual(g.log, ['xuống1', 'xuống2', 'nhấc1']); assert.equal(g.F.live.length, 1); assert.equal(g.F.rescued, 1);
});
test('luồng pointer bị hủy giữa chừng thì ngón tay vẫn còn việc', () => {
  const g = glass(); g.p('down', 7); g.t('start', [T(1)], [T(1)]); g.p('cancel', 7); g.t('move', [T(1, 150)], [T(1, 150)]); g.t('cancel', [T(1, 150)], []);
  assert.deepEqual(g.log, ['xuống1', 'trượt1@150', 'nhấc1']);
});
test('chế độ trang cho máy tính chỉ có luồng pointer: vẫn chạy đủ', () => { const g = glass(); g.p('down', 7); g.p('move', 7, 160); g.p('up', 7, 160); g.p('down', 8); g.p('cancel', 8); assert.deepEqual(g.log, ['xuống1', 'trượt1@160', 'nhấc1', 'xuống2', 'nhấc2']); });
test('trình duyệt chỉ có luồng touch: vẫn chạy đủ', () => { const g = glass(); g.t('start', [T(4)], [T(4)]); g.t('move', [T(4, 170)], [T(4, 170)]); g.t('end', [T(4, 170)], []); assert.deepEqual(g.log, ['xuống1', 'trượt1@170', 'nhấc1']); });
test('hai ngón cùng lúc không giẫm lên nhau', () => {
  const g = glass(); g.p('down', 7, 100); g.t('start', [T(1, 100)], [T(1, 100)]); g.wait(400); g.p('down', 8, 600); g.t('start', [T(2, 600)], [T(1, 100), T(2, 600)]); g.p('up', 8, 600); g.t('end', [T(2, 600)], [T(1, 100)]); g.t('move', [T(1, 90)], [T(1, 90)]);
  assert.deepEqual(g.log, ['xuống1', 'xuống2', 'nhấc2', 'trượt1@90']); assert.equal(g.F.rescued, 0);
});
test('quên hết rồi mà ngón còn trượt: vùng cần nhận lại, nút thì không', () => {
  const a = glass(true); a.p('down', 7); a.t('start', [T(1)], [T(1)]); a.F.clear(); a.p('move', 7, 130); a.t('move', [T(1, 130)], [T(1, 130)]); assert.deepEqual(a.log, ['xuống1', 'xuống2']); assert.equal(a.F.live.length, 1);
  const b = glass(false); b.p('down', 7); b.t('start', [T(1)], [T(1)]); b.F.clear(); b.p('move', 7, 130); b.t('move', [T(1, 130)], [T(1, 130)]); assert.deepEqual(b.log, ['xuống1']); assert.equal(b.F.live.length, 0);
});
test('chuột thả ngoài cửa sổ rồi quay lại thì coi như đã nhấc', () => { const g = glass(), m = { pointerType: 'mouse' }; g.p('down', 1, 100, 200, m); g.p('move', 1, 120, 200, m); g.p('move', 1, 140, 200, { ...m, buttons: 0 }); g.p('move', 1, 150, 200, { ...m, buttons: 0 }); assert.deepEqual(g.log, ['xuống1', 'trượt1@120', 'nhấc1']); });
test('mọi cú chạm đều chặn cử chỉ riêng của trình duyệt', () => { const g = glass(); assert.ok(g.p('down', 7).defaultPrevented); assert.ok(g.t('start', [T(1)], [T(1)]).defaultPrevented); assert.ok(g.t('move', [T(1, 101)], [T(1, 101)]).defaultPrevented); });
