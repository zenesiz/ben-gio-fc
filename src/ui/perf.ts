export interface Sample { label: string; fps: number; low: number; cpu: number; calls: number; tris: number; frames: number }

/** Đồng hồ khung hình: trung bình, 1% chậm nhất, và thời gian CPU của mã game. */
export class Perf {
  private readonly gaps: number[] = [];
  private readonly cpu: number[] = [];
  private last = 0;
  fps = 60;
  private shown = 0;

  frame(now: number): void {
    if (this.last > 0) { const d = now - this.last; if (d < 400) { this.gaps.push(d); if (this.gaps.length > 2400) this.gaps.shift(); } }
    this.last = now;
    if (now - this.shown > 500 && this.gaps.length > 8) { this.shown = now; const g = this.gaps.slice(-45); this.fps = 1000 / (g.reduce((a, b) => a + b, 0) / g.length); }
  }
  work(ms: number): void { this.cpu.push(ms); if (this.cpu.length > 2400) this.cpu.shift(); }
  gap(): void { this.last = 0; }
  reset(): void { this.gaps.length = 0; this.cpu.length = 0; }
  get cpuNow(): number { const c = this.cpu.slice(-45); return c.length ? c.reduce((a, b) => a + b, 0) / c.length : 0; }

  read(label: string, calls: number, tris: number): Sample {
    const g = [...this.gaps].sort((a, b) => b - a), mean = g.reduce((a, b) => a + b, 0) / Math.max(1, g.length), n = Math.max(1, Math.round(g.length * 0.01)), worst = g.slice(0, n).reduce((a, b) => a + b, 0) / n;
    const c = this.cpu.reduce((a, b) => a + b, 0) / Math.max(1, this.cpu.length);
    return { label, fps: 1000 / mean, low: 1000 / worst, cpu: c, calls, tris, frames: g.length };
  }
}
