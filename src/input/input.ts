import { clamp01 } from '../sim/math.ts';
import type { Input } from '../sim/types.ts';

export interface Pads { zone: HTMLElement; base: HTMLElement; knob: HTMLElement; shoot: HTMLElement; pass: HTMLElement }
/** Đổi tọa độ con trỏ sang hệ trục sân khấu (sân khấu có thể đang xoay 90 độ). */
export type ToStage = (e: { clientX: number; clientY: number }) => { x: number; y: number; w: number; h: number };

const RADIUS = 54, DEAD = 0.13;

/** Gom cần ảo, bàn phím và tay cầm thành một trạng thái nhập duy nhất. */
export class InputHub {
  private stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, run: false };
  private readonly held = { shoot: -1, pass: -1 };
  private readonly keys = new Set<string>();
  private readonly pads: Pads;
  private readonly toStage: ToStage;
  enabled = false;
  /** Bất kỳ cú chạm hay phím nào, dùng để bỏ qua cảnh quay. */
  onTap: (() => void) | null = null;
  onKey: ((code: string) => void) | null = null;
  touch = false;

  constructor(pads: Pads, toStage: ToStage) {
    this.pads = pads; this.toStage = toStage;
    const z = pads.zone;
    z.addEventListener('pointerdown', (e) => {
      e.preventDefault(); this.onTap?.(); this.touch = e.pointerType !== 'mouse';
      if (!this.enabled || this.stick.id >= 0) return;
      const p = toStage(e); z.setPointerCapture?.(e.pointerId);
      this.stick = { id: e.pointerId, x0: Math.max(p.x, RADIUS + 14), y0: Math.min(p.y, p.h - RADIUS - 10), x: 0, y: 0, run: false };
      this.drag(e); this.draw();
    });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick.id) { e.preventDefault(); this.drag(e); this.draw(); } });
    const end = (e: PointerEvent) => { if (e.pointerId === this.stick.id) { this.stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, run: false }; this.draw(); } };
    z.addEventListener('pointerup', end); z.addEventListener('pointercancel', end); z.addEventListener('lostpointercapture', end);
    for (const k of ['shoot', 'pass'] as const) {
      const b = pads[k];
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onTap?.(); if (!this.enabled) return; b.setPointerCapture?.(e.pointerId); this.held[k] = e.pointerId; b.classList.add('down'); });
      const up = (e: PointerEvent) => { if (this.held[k] === e.pointerId) { this.held[k] = -1; b.classList.remove('down'); } };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    }
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
      this.keys.add(e.code); this.onKey?.(e.code); if (e.code === 'Space') this.onTap?.();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.release());
    this.draw();
  }

  release(): void {
    this.keys.clear(); this.stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0, run: false }; this.held.shoot = this.held.pass = -1;
    this.pads.shoot.classList.remove('down'); this.pads.pass.classList.remove('down'); this.draw();
  }

  private drag(e: PointerEvent): void {
    const s = this.stick, p = this.toStage(e); let x = p.x - s.x0, y = p.y - s.y0; const d = Math.hypot(x, y);
    // Kéo quá vòng thì tâm cần trôi theo ngón tay, đổi hướng ngược lại phản hồi ngay
    if (d > RADIUS) { const k = (d - RADIUS) / d; s.x0 += x * k; s.y0 += y * k; x -= x * k; y -= y * k; }
    s.x = x / RADIUS; s.y = y / RADIUS;
    const m = Math.hypot(s.x, s.y); s.run = m > (s.run ? 0.8 : 0.95);
  }

  private draw(): void {
    const { base, knob } = this.pads, s = this.stick, on = s.id >= 0;
    base.classList.toggle('on', on); base.classList.toggle('run', s.run);
    if (on) { base.style.transform = `translate(${s.x0}px, ${s.y0}px)`; knob.style.transform = `translate(${s.x * RADIUS}px, ${s.y * RADIUS}px)`; }
    else { base.style.transform = ''; knob.style.transform = ''; }
  }

  /** Đọc trạng thái hiện tại. `yaw` là góc camera, để đẩy cần lên luôn là đi sâu vào màn hình. */
  read(yaw: number): Input {
    let sx = 0, sy = 0, run = false, shoot = this.held.shoot >= 0, pass = this.held.pass >= 0;
    if (this.stick.id >= 0) {
      const m = Math.hypot(this.stick.x, this.stick.y), k = m > DEAD ? clamp01((m - DEAD) / (1 - DEAD)) / m : 0;
      sx = this.stick.x * k; sy = this.stick.y * k; run = this.stick.run;
    }
    const K = this.keys, kx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), ky = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); sx = (kx / l) * 0.9; sy = (ky / l) * 0.9; run = K.has('ShiftLeft') || K.has('ShiftRight'); }
    shoot ||= K.has('KeyK'); pass ||= K.has('KeyJ');
    for (const g of navigator.getGamepads?.() ?? []) {
      if (!g || !g.connected) continue;
      const ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0, m = Math.hypot(ax, ay);
      if (m > 0.2) { const k = clamp01((m - 0.2) / 0.75) / m; sx = ax * k; sy = ay * k; }
      if (g.buttons[7]?.pressed || g.buttons[5]?.pressed) run = true;
      if (g.buttons[2]?.pressed) shoot = true; if (g.buttons[0]?.pressed) pass = true;
      if (g.buttons[1]?.pressed) this.onTap?.();
    }
    if (!this.enabled) return { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
    const c = Math.cos(yaw), s = Math.sin(yaw);
    return { mx: sx * c - sy * s, mz: sy * c + sx * s, sprint: run, shoot, pass };
  }
}
