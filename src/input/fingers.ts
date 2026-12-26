/**
 * Theo dõi từng ngón tay trên kính.
 *
 * Trình duyệt báo mỗi cú chạm bằng hai luồng: pointer và touch. Safari trên iPhone đôi khi tắt ngang một luồng
 * mà không báo nhấc tay (iOS 27 khi nó tưởng là cử chỉ của hệ thống; các bản cũ khi vuốt từ mép màn hình), còn chế độ
 * "trang web cho máy tính" thì chỉ có luồng pointer. Vì vậy ở đây ghép hai luồng làm một: luồng nào còn sống thì theo
 * luồng đó, và ngón nào không còn trong danh sách chạm của trình duyệt thì coi như đã nhấc.
 */
export interface Finger {
  /** Ô mà ngón tay đặt xuống. */ readonly at: HTMLElement;
  /** Mã bên luồng pointer, -1 là luồng đó không có hoặc đã tắt. */ pid: number;
  /** Mã bên luồng touch, -1 là chưa thấy. */ tid: number;
  readonly mouse: boolean; readonly born: number; clientX: number; clientY: number;
  /** Vừa đặt xuống thật, không phải ngón có sẵn trên kính được nhận lại. */ readonly fresh: boolean;
}
export interface Grip { down: (f: Finger) => void; move: (f: Finger) => void; up: (f: Finger) => void }
interface Spot { clientX: number; clientY: number }

/** Hai luồng báo cùng một ngón thì tọa độ trùng nhau, chênh vài điểm ảnh là cùng. */
const SAME = 14, LATE = 160;

export class Fingers {
  readonly live: Finger[] = [];
  /** Số lần phải tự gỡ một ngón tay mà trình duyệt quên báo nhấc. */
  rescued = 0;
  private readonly grip: Grip; private readonly now: () => number;
  constructor(grip: Grip, now: () => number = () => performance.now()) { this.grip = grip; this.now = now; }

  /** `adopt`: ngón đang trượt mà chưa có tên trong sổ thì nhận luôn (cần chạy), hay phải nhấc lên bấm lại (nút). */
  watch(el: HTMLElement, adopt: boolean): void {
    const on = <E extends Event>(k: string, fn: (e: E) => void): void => el.addEventListener(k, (e) => fn(e as E), { passive: false });
    const stop = (e: Event): void => { if (e.cancelable) e.preventDefault(); };
    on<PointerEvent>('pointerdown', (e) => {
      stop(e); try { el.setPointerCapture?.(e.pointerId); } catch { /* cú chạm quá nhanh, đã nhấc rồi */ }
      const old = this.live.find((f) => f.pid === e.pointerId); if (old) this.lift(old, true); this.land(el, e.pointerId, -1, e, e.pointerType === 'mouse');
    });
    on<PointerEvent>('pointermove', (e) => {
      const f = this.live.find((o) => o.pid === e.pointerId); if (f?.mouse && e.buttons === 0) { this.lift(f, true); return; }
      if (f) { stop(e); this.move(f, e); } else if (adopt && e.pointerType === 'touch' && !this.live.some((o) => o.at === el && near(o, e))) this.land(el, e.pointerId, -1, e, false, false);
    });
    on<PointerEvent>('pointerup', (e) => { const f = this.live.find((o) => o.pid === e.pointerId); if (f) this.lift(f); });
    // Luồng pointer bị cắt nhưng ngón tay vẫn còn trên kính thì theo tiếp bằng luồng touch
    const cut = (e: PointerEvent): void => { const f = this.live.find((o) => o.pid === e.pointerId); if (!f) return; if (f.tid >= 0) f.pid = -1; else this.lift(f); };
    on<PointerEvent>('pointercancel', cut); on<PointerEvent>('lostpointercapture', cut);
    on<TouchEvent>('touchstart', (e) => { stop(e); for (const t of Array.from(e.changedTouches)) if (!this.pair(el, t)) this.land(el, -1, t.identifier, t, false); this.sweep(e.touches); });
    on<TouchEvent>('touchmove', (e) => { stop(e); for (const t of Array.from(e.changedTouches)) { const f = this.pair(el, t); if (f) this.move(f, t); else if (adopt) this.land(el, -1, t.identifier, t, false, false); } this.sweep(e.touches); });
    const gone = (e: TouchEvent): void => { for (const t of Array.from(e.changedTouches)) { const f = this.live.find((o) => o.tid === t.identifier); if (f) this.lift(f); } this.sweep(e.touches); };
    on<TouchEvent>('touchend', gone); on<TouchEvent>('touchcancel', gone);
  }

  /** Quên hết các ngón đang giữ, khi tạm dừng hay chuyển màn. Ngón còn trên kính mà trượt tiếp thì được nhận lại. */
  clear(): void { this.live.length = 0; }

  /** Tìm ngón ứng với một cú chạm bên luồng touch; ngón mới chỉ thấy bên pointer thì ghép mã cho nó. */
  private pair(el: HTMLElement, t: Touch): Finger | undefined {
    const f = this.live.find((o) => o.tid === t.identifier); if (f) return f;
    const g = [...this.live].reverse().find((o) => o.tid < 0 && !o.mouse && o.at === el && near(o, t)); if (g) g.tid = t.identifier; return g;
  }
  private land(at: HTMLElement, pid: number, tid: number, p: Spot, mouse: boolean, fresh = true): void { const f: Finger = { at, pid, tid, mouse, fresh, born: this.now(), clientX: p.clientX, clientY: p.clientY }; this.live.push(f); this.grip.down(f); }
  private move(f: Finger, p: Spot): void { if (f.clientX === p.clientX && f.clientY === p.clientY) return; f.clientX = p.clientX; f.clientY = p.clientY; this.grip.move(f); }
  private lift(f: Finger, lost = false): void { const i = this.live.indexOf(f); if (i < 0) return; this.live.splice(i, 1); if (lost) this.rescued++; this.grip.up(f); }
  /** Đối chiếu với danh sách ngón còn trên kính. */
  private sweep(on: TouchList): void {
    const ids = new Set(Array.from(on, (t) => t.identifier)), now = this.now();
    for (const f of [...this.live]) if (!f.mouse && (f.tid >= 0 ? !ids.has(f.tid) : ids.size === 0 || now - f.born > LATE)) this.lift(f, true);
  }
}
const near = (f: Spot, p: Spot): boolean => Math.abs(f.clientX - p.clientX) + Math.abs(f.clientY - p.clientY) < SAME;
