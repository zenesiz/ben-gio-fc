import type { Sample } from './perf.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

/** Lớp chữ và nút phủ trên khung cảnh 3D. */
export class Hud {
  readonly stage = $('stage');
  private hintT = 0;
  private callT = 0;
  turned = false;

  /** Vừa khít màn hình; nếu máy cầm dọc hoặc khóa xoay thì tự xoay ngang. */
  fit(): { w: number; h: number } {
    const vw = innerWidth, vh = innerHeight; this.turned = vh > vw * 1.05;
    const w = this.turned ? vh : vw, h = this.turned ? vw : vh, s = this.stage.style;
    s.width = `${w}px`; s.height = `${h}px`; s.left = this.turned ? `${vw}px` : '0'; s.top = '0'; s.setProperty('--vh', `${h}px`); s.transform = this.turned ? 'rotate(90deg)' : '';
    this.stage.classList.toggle('turned', this.turned);
    return { w, h };
  }

  toStage = (e: { clientX: number; clientY: number }): { x: number; y: number; w: number; h: number } => {
    const r = this.stage.getBoundingClientRect();
    return this.turned ? { x: e.clientY - r.top, y: r.right - e.clientX, w: r.height, h: r.width } : { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };

  score(goals: number, marks: number): void {
    const set = (id: string, v: string) => { const e = $(id); if (e.textContent === v) return; e.textContent = v; const p = e.parentElement!; p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); };
    set('goals', String(goals)); set('marks', `${marks}/4`);
  }

  /** Chữ lớn đập vào màn hình. */
  call(text: string, tone: '' | 'gold' | 'coral' = '', small: boolean | 'mini' = false): void {
    const c = $('call'); c.className = ''; c.textContent = text; void c.offsetWidth; c.className = `on ${tone} ${small === 'mini' ? 'mini' : small ? 'small' : ''}`;
    clearTimeout(this.callT); this.callT = window.setTimeout(() => { c.className = ''; c.textContent = ''; }, 1300);
  }

  /** Cất dòng chữ lớn đi ngay, khi vừa cắt cảnh. */
  hush(): void { clearTimeout(this.callT); const c = $('call'); c.className = ''; c.textContent = ''; }

  hint(text: string, ms = 0): void { const h = $('hint'); clearTimeout(this.hintT); h.textContent = text || h.textContent; h.classList.toggle('on', text !== ''); if (ms) this.hintT = window.setTimeout(() => h.classList.remove('on'), ms); }
  cine(on: boolean): void { this.stage.classList.toggle('cine', on); }

  report(rows: Sample[], info: string): void {
    const box = $('rows'); box.textContent = '';
    const cell = (tag: string, t: string, cls = '') => { const e = document.createElement(tag); e.textContent = t; e.className = cls; box.append(e); };
    for (const t of ['Cảnh', 'FPS', 'Chậm nhất 1%', 'CPU']) cell('span', t, t === 'Cảnh' ? '' : 'n');
    for (const r of rows) { cell('div', r.label); cell('b', r.fps.toFixed(0), 'n'); cell('b', r.low.toFixed(0), 'n'); cell('b', `${r.cpu.toFixed(1)}`, 'n'); }
    const worst = Math.min(...rows.map((r) => r.fps)), low = Math.min(...rows.map((r) => r.low));
    $('verdict').textContent = worst >= 57 ? (low >= 45 ? 'Mượt: đạt mục tiêu 60 FPS ở cả ba cảnh.' : 'Trung bình đạt 60 FPS, thỉnh thoảng có khựng nhẹ.') : worst >= 45 ? 'Khá: còn thiếu một chút, cần giảm nhẹ hình.' : worst >= 28 && worst <= 32 ? 'Đang bị ghim ở 30 FPS. Nếu máy bật Chế độ nguồn điện thấp, tắt đi rồi đo lại.' : 'Chưa đạt: cần giảm hình cho máy này.';
    $<HTMLTextAreaElement>('raw').value = `${rows.map((r) => `${r.label}: ${r.fps.toFixed(1)} FPS, 1% ${r.low.toFixed(1)}, CPU ${r.cpu.toFixed(2)} ms, ${r.calls} lệnh vẽ, ${(r.tris / 1000).toFixed(0)}k tam giác`).join('\n')}\n${info}`;
  }
}
