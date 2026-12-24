import { clamp01 } from '../sim/math.ts';
import type { Input } from '../sim/types.ts';

export type PadKey = 'shoot' | 'pass' | 'through' | 'lob' | 'keeper';
export interface Pads extends Record<PadKey, HTMLElement> { zone: HTMLElement; base: HTMLElement; knob: HTMLElement }
/** Đổi tọa độ con trỏ sang hệ trục sân khấu (sân khấu có thể đang xoay 90 độ). */
export type ToStage = (e: { clientX: number; clientY: number }) => { x: number; y: number; w: number; h: number };
/** Thiết bị đang dùng, để nhãn nút đổi theo: chạm, bàn phím, tay cầm Xbox, tay cầm PlayStation. */
export type Device = 'touch' | 'keys' | 'xbox' | 'ps';
export type KeyLayout = 'wasd' | 'arrows';

const RADIUS = 54, DEAD = 0.13, DRAG = 24, FLICK = 30;
const KEYS: PadKey[] = ['shoot', 'pass', 'through', 'lob', 'keeper'];
/** Hai sơ đồ phím: chạy bằng WASD thì đá bằng cụm IJKL; chạy bằng mũi tên thì đá bằng cụm WASD. */
const MAP: Record<KeyLayout, { move: [string[], string[], string[], string[]]; pass: string; shoot: string; lob: string; through: string; l1: string; r1: string[]; r2: string }> = {
  wasd: { move: [['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight'], ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']], pass: 'KeyJ', shoot: 'KeyK', lob: 'KeyL', through: 'KeyI', l1: 'KeyQ', r1: ['ShiftLeft', 'ShiftRight'], r2: 'KeyE' },
  arrows: { move: [['ArrowLeft'], ['ArrowRight'], ['ArrowUp'], ['ArrowDown']], pass: 'KeyS', shoot: 'KeyD', lob: 'KeyA', through: 'KeyW', l1: 'KeyQ', r1: ['KeyE', 'ShiftLeft', 'ShiftRight'], r2: 'KeyC' },
};
interface Hold { id: number; x: number; y: number; dx: number; dy: number }
const off = (): Hold => ({ id: -1, x: 0, y: 0, dx: 0, dy: 0 });

/** Gom cần ảo, nút chạm, cú vuốt, bàn phím và tay cầm thành một trạng thái nhập duy nhất. */
export class InputHub {
  private stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, run: false };
  private readonly held: Record<PadKey, Hold> = { shoot: off(), pass: off(), through: off(), lob: off(), keeper: off() };
  private swipe = { id: -1, x: 0, y: 0, t: 0 };
  /** Cú vuốt gần nhất, theo hệ trục màn hình; n tăng thêm một mỗi khi có cú mới. */
  private flick = { x: 0, y: 0, n: 0 };
  private readonly keys = new Set<string>();
  private readonly pads: Pads; private readonly toStage: ToStage;
  private lastDir = { x: 1, y: 0 }; private padWas: boolean[] = []; private armed = true; private pad: Gamepad | null = null; private padDead = false;
  enabled = false; touch = false; two = false; layout: KeyLayout = 'wasd'; device: Device = 'touch';
  /** Bất kỳ cú chạm hay phím nào, dùng để bỏ qua cảnh quay. */
  onTap: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;
  /** Nút tay cầm vừa bấm, theo số thứ tự chuẩn. */
  onPad: ((button: number) => void) | null = null;
  onDevice: ((d: Device) => void) | null = null;

  constructor(pads: Pads, toStage: ToStage) {
    this.pads = pads; this.toStage = toStage; const z = pads.zone;
    z.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this.onTap?.(); this.touch = e.pointerType !== 'mouse'; this.use('touch'); if (!this.enabled) return; const p = toStage(e);
      // Nửa phải, ngoài các nút: chỗ để vuốt. Nửa trái: cần điều khiển
      if (p.x > p.w * 0.5) { if (this.swipe.id < 0) { this.swipe = { id: e.pointerId, x: p.x, y: p.y, t: performance.now() }; z.setPointerCapture?.(e.pointerId); } return; }
      if (this.stick.id >= 0) return; z.setPointerCapture?.(e.pointerId);
      this.stick = { id: e.pointerId, x0: Math.max(p.x, RADIUS + 14), y0: Math.min(p.y, p.h - RADIUS - 10), x: 0, y: 0, run: false }; this.drag(e); this.draw();
    });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick.id) { e.preventDefault(); this.drag(e); this.draw(); } else if (e.pointerId === this.swipe.id) { e.preventDefault(); this.swiping(e); } });
    const end = (e: PointerEvent) => { if (e.pointerId === this.stick.id) { this.stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, run: false }; this.draw(); } if (e.pointerId === this.swipe.id) this.swipe.id = -1; };
    z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end); z.addEventListener('lostpointercapture', end);
    for (const k of KEYS) {
      const b = pads[k], H = this.held[k];
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onTap?.(); this.touch = e.pointerType !== 'mouse'; this.use('touch'); if (!this.enabled) return; b.setPointerCapture?.(e.pointerId); const p = toStage(e); Object.assign(H, { id: e.pointerId, x: p.x, y: p.y, dx: 0, dy: 0 }); b.classList.add('down'); });
      b.addEventListener('pointermove', (e) => { if (H.id !== e.pointerId) return; const p = toStage(e); H.dx = p.x - H.x; H.dy = p.y - H.y; });
      const up = (e: PointerEvent) => { if (H.id === e.pointerId) { H.id = -1; b.classList.remove('down'); } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    }
    addEventListener('keydown', (e) => {
      const own = e.code.startsWith('Arrow') || e.code === 'Space'; if (own) e.preventDefault(); if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      this.use('keys'); this.keys.add(e.code); this.onKey?.(e.code); if (e.code === 'Space') { this.onTap?.(); if (this.enabled) this.trick(); }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.release()); this.draw();
  }

  private use(d: Device): void { if (d === this.device) return; this.device = d; this.onDevice?.(d); }
  release(): void {
    this.keys.clear(); this.stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, run: false }; this.swipe.id = -1; for (const k of KEYS) { this.held[k].id = -1; this.pads[k].classList.remove('down'); } this.draw();
  }

  private drag(e: PointerEvent): void {
    const s = this.stick, p = this.toStage(e); let x = p.x - s.x0, y = p.y - s.y0; const d = Math.hypot(x, y);
    // Kéo quá vòng thì tâm cần trôi theo ngón tay, đổi hướng ngược lại phản hồi ngay
    if (d > RADIUS) { const k = (d - RADIUS) / d; s.x0 += x * k; s.y0 += y * k; x -= x * k; y -= y * k; }
    s.x = x / RADIUS; s.y = y / RADIUS;
    const m = Math.hypot(s.x, s.y); s.run = m > (s.run ? 0.8 : 0.95);
  }
  /** Vuốt nhanh một đoạn ngắn là đủ, không cần nhấc tay; muốn vuốt tiếp thì đổi hướng hoặc nhấc rồi vuốt lại. */
  private swiping(e: PointerEvent): void {
    const s = this.swipe, p = this.toStage(e), now = performance.now(), dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    if (now - s.t > 260 && d < FLICK) { s.x = p.x; s.y = p.y; s.t = now; return; } if (d < FLICK) return;
    this.flick = { x: dx / d, y: dy / d, n: this.flick.n + 1 }; s.x = p.x; s.y = p.y; s.t = now + 200;
  }
  /** Phím cách: làm động tác theo hướng đang đẩy; đứng yên thì lách ngang. */
  private trick(): void { const [x, y] = this.move(); if (x || y) this.flick = { x, y, n: this.flick.n + 1 }; else this.flick = { x: -this.lastDir.y, y: this.lastDir.x, n: this.flick.n + 1 }; }
  private move(): [number, number] { const K = this.keys, M = MAP[this.layout].move, on = (i: number) => (M[i]!.some((c) => K.has(c)) ? 1 : 0); return [on(1) - on(0), on(3) - on(2)]; }

  private draw(): void {
    const { base, knob } = this.pads, s = this.stick, on = s.id >= 0;
    base.classList.toggle('on', on); base.classList.toggle('run', s.run);
    if (on) { base.style.transform = `translate(${s.x0}px, ${s.y0}px)`; knob.style.transform = `translate(${s.x * RADIUS}px, ${s.y * RADIUS}px)`; }
    else { base.style.transform = ''; knob.style.transform = ''; }
  }

  /** Tay cầm đầu tiên đang nối. Trang nhúng có thể bị trình duyệt chặn tay cầm, khi đó bỏ qua luôn. */
  private gamepad(): Gamepad | null {
    if (this.padDead) return null;
    try { for (const g of navigator.getGamepads?.() ?? []) if (g?.connected && g.buttons.length > 9) return g; } catch { this.padDead = true; } return null;
  }
  get padBlocked(): boolean { return this.padDead; }
  /** Đọc nút tay cầm, kể cả khi đang ở menu. Gọi mỗi khung hình. */
  poll(): void {
    const g = (this.pad = this.gamepad()); if (!g) return; const now = g.buttons.map((b) => b.pressed || b.value > 0.5), stick = Math.hypot(g.axes[0] ?? 0, g.axes[1] ?? 0) > 0.5;
    if (stick || now.some((v, i) => v && !this.padWas[i])) this.use(/054c|dualsense|dualshock|playstation|sony|wireless controller/i.test(g.id) ? 'ps' : 'xbox');
    now.forEach((v, i) => { if (v && !this.padWas[i]) { this.onPad?.(i); if (i < 4) this.onTap?.(); } }); this.padWas = now;
    const rx = g.axes[2] ?? 0, ry = g.axes[3] ?? 0, r = Math.hypot(rx, ry); if (r < 0.35) this.armed = true; else if (r > 0.7 && this.armed) { this.armed = false; if (this.enabled) this.flick = { x: rx / r, y: ry / r, n: this.flick.n + 1 }; }
  }
  rumble(k: number, ms: number): void { const a = (this.pad as unknown as { vibrationActuator?: { playEffect?: (t: string, o: object) => Promise<unknown> } } | null)?.vibrationActuator; if (this.device === 'xbox' || this.device === 'ps') void a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.7 })?.catch?.(() => undefined); }

  /** Đọc trạng thái hiện tại. `yaw` là góc camera, để đẩy cần lên luôn là đi sâu vào màn hình. */
  read(yaw: number): Input {
    const H = this.held, on = (k: PadKey) => H[k].id >= 0, up = KEYS.some((k) => on(k) && H[k].dy < -DRAG && -H[k].dy > Math.abs(H[k].dx)), across = KEYS.some((k) => on(k) && Math.abs(H[k].dx) > DRAG && Math.abs(H[k].dx) >= -H[k].dy);
    let sx = 0, sy = 0, run = false, shoot = on('shoot'), pass = on('pass'), through = on('through'), lob = on('lob'), mod = up, curl = across, slide = lob, swap = shoot, call = through, keeper = on('keeper');
    if (this.stick.id >= 0) { const m = Math.hypot(this.stick.x, this.stick.y), k = m > DEAD ? clamp01((m - DEAD) / (1 - DEAD)) / m : 0; sx = this.stick.x * k; sy = this.stick.y * k; run = this.stick.run; }
    const K = this.keys, M = MAP[this.layout], [kx, ky] = this.move();
    if (kx || ky) { const l = Math.hypot(kx, ky); sx = (kx / l) * 0.9; sy = (ky / l) * 0.9; run = M.r1.some((c) => K.has(c)); }
    if (K.has(M.pass)) pass = true; if (K.has(M.shoot)) shoot = call = true; if (K.has(M.lob)) lob = slide = true; if (K.has(M.through)) through = keeper = true; if (K.has(M.l1)) mod = swap = true; if (K.has(M.r2)) curl = true;
    const g = this.pad;
    if (g) {
      const ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0, m = Math.hypot(ax, ay), b = (i: number) => g.buttons[i]?.pressed || (g.buttons[i]?.value ?? 0) > 0.5; if (m > 0.2) { const k = clamp01((m - 0.2) / 0.75) / m; sx = ax * k; sy = ay * k; }
      if (b(5)) run = true; if (b(0)) pass = true; if (b(2)) shoot = call = true; if (b(1)) lob = slide = true; if (b(3)) through = keeper = true; if (b(4)) mod = swap = true; if (b(7) || b(6)) curl = true;
    }
    if (Math.hypot(sx, sy) > 0.3) this.lastDir = { x: sx, y: sy };
    if (!this.enabled) return { mx: 0, mz: 0, sprint: false, shoot: false, pass: false, fn: this.flick.n };
    const c = Math.cos(yaw), s = Math.sin(yaw), f = this.flick;
    return { mx: sx * c - sy * s, mz: sy * c + sx * s, sprint: run, shoot, pass, through, lob, mod, curl, slide, swap, call, keeper, fx: f.x * c - f.y * s, fz: f.y * c + f.x * s, fn: f.n, two: this.two };
  }
}
