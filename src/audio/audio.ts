import { clamp01 } from '../sim/math.ts';

type Drone = 'rumble' | 'wind' | 'spray';
/** Toàn bộ âm thanh tổng hợp bằng mã, không tải tệp nào. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private crowd!: GainNode;
  private crowdTone!: BiquadFilterNode;
  private gullIn = 4; private sea!: GainNode; private cicada!: GainNode; private site = 'bengio';
  /** Tiếng kéo dài của trò quậy trên sân: tàu rầm rập, gió rít, vòi phun. */ private bed: Partial<Record<Drone, { g: GainNode; f: BiquadFilterNode; k: number }>> = {}; private clackIn = 0;
  private _on = true;

  get on(): boolean { return this._on; }
  set on(v: boolean) { this._on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? 0.85 : 0, this.ctx.currentTime, 0.05); }

  /** Phải gọi trong một cú chạm của người dùng (quy định của Safari). */
  unlock(): void {
    if (!this.ctx) {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!C) return;
      const c = (this.ctx = new C()); this.out = c.createGain(); this.out.gain.value = this._on ? 0.85 : 0;
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.16; this.out.connect(lim).connect(c.destination);
      const n = (this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.ambience();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  pause(p: boolean): void { if (this.ctx) void (p ? this.ctx.suspend() : this.ctx.resume()); }

  private loop(freq: number, q: number, type: BiquadFilterType, gain: number, rate = 1, to: AudioNode = this.out): { g: GainNode; f: BiquadFilterNode } {
    const c = this.ctx!, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = c.createGain(); g.gain.value = gain;
    s.connect(f).connect(g).connect(to); s.start(0, Math.random()); return { g, f };
  }

  /** Nền: sóng vỗ, ve sầu mùa hè, tiếng rì rầm trên khán đài. */
  private ambience(): void {
    const c = this.ctx!; this.sea = c.createGain(); this.cicada = c.createGain(); this.sea.connect(this.out); this.cicada.connect(this.out); const wave = this.loop(420, 0.4, 'lowpass', 0.05, 0.6, this.sea), l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 0.11; lg.gain.value = 0.035; l.connect(lg).connect(wave.g.gain); l.start();
    const cic = this.loop(5200, 9, 'bandpass', 0.012, 1, this.cicada), t = c.createOscillator(), tg = c.createGain(); t.type = 'sawtooth'; t.frequency.value = 23; tg.gain.value = 0.008; t.connect(tg).connect(cic.g.gain); t.start();
    const cr = this.loop(720, 0.8, 'bandpass', 0.028, 0.9); this.crowd = cr.g; this.crowdTone = cr.f; this.place(this.site);
  }
  /** Đổi tiếng nền theo sân: sóng vỗ chỉ có ở Bến Gió, ve sầu thì thêm Ga Xép. */
  place(id: string): void { this.site = id; if (!this.ctx) return; const t = this.ctx.currentTime; this.sea.gain.setTargetAtTime(id === 'bengio' ? 1 : id === 'dinhthap' ? 0.45 : 0, t, 0.3); this.cicada.gain.setTargetAtTime({ bengio: 1, gaxep: 1.25, doiche: 0.4 }[id] ?? 0, t, 0.3); this.gullIn = 3; for (const k of ['rumble', 'wind', 'spray'] as const) this.drone(k, 0); }

  private tone(f0: number, f1: number, t: number, g: number, type: OscillatorType = 'sine', at = 0): void {
    const c = this.ctx!, o = c.createOscillator(), a = c.createGain(), s = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), s + t);
    a.gain.setValueAtTime(0.0001, s); a.gain.exponentialRampToValueAtTime(g, s + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, s + t); o.connect(a).connect(this.out); o.start(s); o.stop(s + t + 0.02);
  }

  private hiss(f: number, q: number, t: number, g: number, type: BiquadFilterType = 'bandpass', at = 0, f1 = f): void {
    const c = this.ctx!, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(), n = c.currentTime + at; s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(f1, n + t);
    a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(0.0001, n + t); s.connect(b).connect(a).connect(this.out); s.start(n, Math.random() * 1.5, t + 0.05);
  }

  private get ready(): boolean { return this.ctx !== null && this.ctx.state === 'running' && this._on; }

  touch(k: number): void { if (!this.ready) return; this.tone(190 + k * 40, 90, 0.07, 0.10 + 0.08 * k); this.hiss(2400, 0.7, 0.035, 0.05 + 0.04 * k); }
  kick(k: number): void { if (!this.ready) return; this.tone(210, 52, 0.2 + k * 0.1, 0.55 + 0.35 * k); this.tone(520, 120, 0.06, 0.2 * k, 'triangle'); this.hiss(1500, 0.6, 0.07, 0.35 + 0.35 * k); if (k > 0.6) this.hiss(900, 1.2, 0.5, 0.16 * k, 'bandpass', 0.03, 260); }
  bounce(v: number): void { if (!this.ready) return; const k = clamp01(v / 12); this.tone(150, 62, 0.11, 0.12 + 0.3 * k); this.hiss(700, 0.6, 0.05, 0.05 + 0.1 * k); }
  post(v: number): void { if (!this.ready) return; const k = clamp01(v / 26); for (const [f, g, t] of [[830, 0.3, 0.9], [1245, 0.2, 0.7], [2110, 0.12, 0.45], [415, 0.22, 0.6]] as const) this.tone(f, f * 0.995, t, g * (0.4 + 0.6 * k), 'triangle'); this.tone(240, 90, 0.1, 0.4 * k); }
  net(v: number): void { if (!this.ready) return; const k = clamp01(v / 26); this.hiss(3600, 0.8, 0.34, 0.22 + 0.2 * k, 'bandpass', 0, 1200); this.hiss(1800, 0.6, 0.16, 0.16 * k); }
  board(v: number): void { if (!this.ready) return; const k = clamp01(v / 18); this.tone(170, 70, 0.16, 0.25 + 0.3 * k, 'triangle'); this.hiss(420, 1, 0.12, 0.3 * k); }
  wood(v: number): void { if (!this.ready) return; const k = clamp01(v / 26); this.tone(330, 180, 0.12, 0.5 * (0.5 + k * 0.5), 'triangle'); this.tone(620, 420, 0.07, 0.3, 'square'); this.hiss(1100, 2, 0.09, 0.4); }
  splash(): void { if (!this.ready) return; this.hiss(900, 0.5, 0.7, 0.5, 'lowpass', 0, 220); this.hiss(3000, 0.6, 0.5, 0.2, 'bandpass', 0.05, 900); this.tone(300, 80, 0.25, 0.25); }
  ding(i: number): void { if (!this.ready) return; const n = [659, 784, 988, 1319][Math.min(3, i)]!; this.tone(n, n, 0.35, 0.22, 'triangle'); this.tone(n * 2, n * 2, 0.22, 0.1, 'sine', 0.01); }
  tick(): void { if (!this.ready) return; this.tone(1400, 1100, 0.03, 0.08, 'square'); }
  whistle(n = 1): void { if (!this.ready) return; for (let i = 0; i < n; i++) { const c = this.ctx!, o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), a = c.createGain(), s = c.currentTime + i * 0.26, t = i === n - 1 ? 0.42 : 0.16; o.type = 'square'; o.frequency.value = 2350; m.frequency.value = 34; mg.gain.value = 130; m.connect(mg).connect(o.frequency); a.gain.setValueAtTime(0, s); a.gain.linearRampToValueAtTime(0.075, s + 0.012); a.gain.setValueAtTime(0.075, s + t - 0.04); a.gain.linearRampToValueAtTime(0, s + t); o.connect(a).connect(this.out); o.start(s); m.start(s); o.stop(s + t); m.stop(s + t); } }
  /** Trống trường nổi lên khi ghi bàn. */
  drums(): void { if (!this.ready) return; [0, 0.18, 0.36, 0.45, 0.54, 0.78, 0.96, 1.14].forEach((t, i) => { this.tone(120, 48, 0.24, i % 3 === 0 ? 0.6 : 0.4, 'sine', t); this.hiss(260, 0.8, 0.06, 0.2, 'bandpass', t); }); }

  /** Khán đài: k là mức phấn khích 0..1, về nền dần theo thời gian. */
  roar(k: number, hold: number): void {
    if (!this.ready) return; const t = this.ctx!.currentTime, g = this.crowd.gain, f = this.crowdTone.frequency;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.03 + 0.42 * k, t, 0.09); g.setTargetAtTime(0.028, t + hold, 0.7); f.cancelScheduledValues(t); f.setTargetAtTime(720 + 520 * k, t, 0.12); f.setTargetAtTime(720, t + hold, 0.8);
    if (k > 0.7) for (let i = 0; i < 7; i++) { const b = 190 + Math.random() * 210; this.tone(b, b * (1.25 + Math.random() * 0.3), 0.9 + Math.random() * 0.7, 0.03, 'sawtooth', Math.random() * 0.4); }
  }
  groan(): void { if (!this.ready) return; for (let i = 0; i < 6; i++) { const b = 210 + Math.random() * 90; this.tone(b, b * 0.62, 0.8, 0.028, 'sawtooth', Math.random() * 0.1); } this.roar(0.32, 0.5); }

  // ---------- tiếng hoạt hình ----------
  boing(): void { if (!this.ready) return; for (let i = 0; i < 4; i++) this.tone(190 + i * 26, 430 - i * 40, 0.13, 0.26 * Math.pow(0.7, i), 'triangle', i * 0.1); }
  bonk(): void { if (!this.ready) return; this.tone(880, 520, 0.09, 0.4, 'triangle'); this.tone(1320, 900, 0.05, 0.2, 'square'); this.tone(300, 150, 0.1, 0.35); }
  slideUp(up = true, t = 0.42): void { if (!this.ready) return; this.tone(up ? 420 : 1250, up ? 1250 : 300, t, 0.16, 'sine'); this.tone(up ? 424 : 1262, up ? 1262 : 303, t, 0.05, 'triangle'); }
  thud(): void { if (!this.ready) return; this.tone(130, 46, 0.17, 0.6); this.hiss(320, 0.7, 0.1, 0.35, 'lowpass'); }
  pop(k = 0): void { if (!this.ready) return; this.tone(480 + k * 130, 900 + k * 160, 0.055, 0.14, 'sine'); }
  card(): void { if (!this.ready) return; this.hiss(2600, 1.2, 0.05, 0.16); this.tone(620, 930, 0.07, 0.16, 'triangle', 0.015); }
  sting(good: boolean): void { if (!this.ready) return; (good ? [523, 659, 784, 1047] : [392, 370, 349, 311]).forEach((f, i) => this.tone(f, good ? f : f * 0.96, good ? 0.13 : i === 3 ? 0.6 : 0.2, 0.17, good ? 'triangle' : 'sawtooth', i * (good ? 0.07 : 0.2))); }
  tension(): void { if (!this.ready) return; for (let i = 0; i < 3; i++) this.tone(110 * Math.pow(1.06, i), 116 * Math.pow(1.06, i), 0.16, 0.24, 'sawtooth', i * 0.14); this.hiss(500, 0.6, 0.35, 0.12, 'bandpass', 0, 2400); }
  horn(): void { if (!this.ready) return; for (const [a, t] of [[0, 0.22], [0.3, 0.55]] as const) for (const f of [311, 370, 466]) this.tone(f, f * 0.99, t, 0.1, 'sawtooth', a); this.hiss(1800, 0.5, 0.8, 0.1, 'highpass', 0.1); }
  bigDrum(): void { if (!this.ready) return; this.tone(110, 42, 0.42, 0.95); this.hiss(200, 0.8, 0.1, 0.4, 'lowpass'); }
  bell(): void { if (!this.ready) return; for (let i = 0; i < 6; i++) this.tone(i % 2 ? 1480 : 1180, i % 2 ? 1470 : 1172, 0.16, 0.13, 'triangle', i * 0.11); }
  gust(): void { if (!this.ready) return; this.hiss(380, 0.9, 1.5, 0.42, 'bandpass', 0, 1500); this.hiss(900, 1.4, 1.1, 0.2, 'bandpass', 0.2, 300); }
  bark(n = 2): void { if (!this.ready) return; for (let i = 0; i < n; i++) { this.tone(520, 210, 0.11, 0.3, 'sawtooth', i * 0.19); this.hiss(1100, 1.2, 0.08, 0.26, 'bandpass', i * 0.19); } }
  clang(): void { if (!this.ready) return; this.hiss(1600, 0.7, 0.3, 0.55, 'bandpass', 0, 500); for (let i = 0; i < 6; i++) this.hiss(2400 - i * 160, 3, 0.05, 0.22, 'bandpass', i * 0.028); this.tone(150, 60, 0.24, 0.6); }
  loa(): void { if (!this.ready) return; this.hiss(2100, 3, 0.09, 0.07); this.tone(740, 740, 0.09, 0.05, 'square', 0.06); this.tone(988, 988, 0.12, 0.05, 'square', 0.16); }

  // ---------- tiếng riêng của từng sân ----------
  /** Chỉnh độ lớn của một tiếng kéo dài, 0 là tắt. Gọi mỗi khung hình được, chỉ ghi khi có đổi. */
  drone(id: Drone, k: number): void {
    if (!this.ready) return; let b = this.bed[id]; if (!b) { if (k <= 0) return; const L = { rumble: ['lowpass', 105, 0.9, 0.45], wind: ['bandpass', 480, 1.7, 0.8], spray: ['bandpass', 5400, 0.8, 1] }[id] as [BiquadFilterType, number, number, number]; b = this.bed[id] = { ...this.loop(L[1], L[2], L[0], 0, L[3]), k: 0 }; }
    const t = this.ctx!.currentTime; if (Math.abs(b.k - k) > 0.02 || (k === 0 && b.k !== 0)) { b.k = k; b.g.gain.setTargetAtTime(k * { rumble: 0.95, wind: 0.3, spray: 0.055 }[id], t, 0.14); } if (id === 'wind' && k > 0) b.f.frequency.setTargetAtTime(330 + 380 * k + 130 * Math.sin(t * 1.9) * k, t, 0.1);
    // Bánh tàu nghiến qua mối nối ray: tà tà, tà tà
    if (id === 'rumble' && k > 0.1 && t > this.clackIn) { this.clackIn = t + 0.46; for (const a of [0, 0.11]) { this.tone(150, 62, 0.08, 0.26 * k, 'triangle', a); this.hiss(1300, 1.1, 0.035, 0.12 * k, 'bandpass', a); } }
  }
  /** Trâu rống. */
  moo(): void { if (!this.ready) return; const c = this.ctx!, n = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); for (const [x, d] of [[o, 1], [o2, 1.007]] as const) { x.type = 'sawtooth'; x.frequency.setValueAtTime(104 * d, n); x.frequency.linearRampToValueAtTime(148 * d, n + 0.35); x.frequency.linearRampToValueAtTime(116 * d, n + 1.15); x.connect(f); x.start(n); x.stop(n + 1.25); } f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(260, n); f.frequency.linearRampToValueAtTime(760, n + 0.4); f.frequency.linearRampToValueAtTime(300, n + 1.15); g.gain.setValueAtTime(0.0001, n); g.gain.linearRampToValueAtTime(0.2, n + 0.16); g.gain.setValueAtTime(0.2, n + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, n + 1.2); f.connect(g).connect(this.out); }
  /** Mõ gỗ đeo cổ trâu. */
  knock(): void { if (!this.ready) return; this.tone(690, 610, 0.07, 0.1, 'triangle'); this.tone(1240, 1080, 0.04, 0.035, 'square'); }
  /** Điện tắt cái phụp, hoặc sáng lại. */
  power(on: boolean): void { if (!this.ready) return; if (on) { this.hiss(2600, 1, 0.05, 0.3); this.tone(58, 118, 0.55, 0.16, 'sawtooth'); this.tone(880, 1320, 0.14, 0.12, 'triangle', 0.34); } else { this.hiss(1900, 0.8, 0.08, 0.4); this.tone(330, 36, 0.95, 0.26, 'sawtooth'); this.tone(120, 48, 0.3, 0.45, 'sine', 0.02); } }
  /** Chuông lớn trên gác, ngân thật lâu. */
  bong(): void { if (!this.ready) return; for (const [f, g, t] of [[104, 0.34, 3.4], [209, 0.22, 2.8], [250, 0.13, 2.2], [313, 0.1, 1.8], [418, 0.07, 1.3], [562, 0.045, 0.8]] as const) this.tone(f, f * 0.997, t, g); this.hiss(500, 0.8, 0.07, 0.2); }

  /** Tiếng vặt thỉnh thoảng vọng tới: hải âu, chim sẻ, chim đồi, sắt thép, máy ảnh, chuông gió. */
  update(dt: number): void {
    if (!this.ready) return; this.gullIn -= dt; if (this.gullIn >= 0) return; const R = Math.random; this.gullIn = 9 + R() * 14;
    switch (this.site) {
      case 'gaxep': this.gullIn = 5 + R() * 9; for (let i = 0; i < 4; i++) this.tone(3300 + R() * 900, 2700 + R() * 500, 0.07, 0.014, 'sine', i * 0.13); break;
      case 'doiche': { this.gullIn = 4 + R() * 7; const b = 1900 + R() * 500; [1, 1.26, 1.12, 1.5].forEach((k, i) => this.tone(b * k, b * k * 1.06, 0.13, 0.017, 'sine', i * 0.17)); break; }
      case 'mothan': this.gullIn = 6 + R() * 9; for (const a of [0, 0.34]) { this.tone(196, 168, 0.5, 0.03, 'triangle', a); this.hiss(900, 3, 0.12, 0.03, 'bandpass', a); } break;
      case 'anhden': this.gullIn = 2 + R() * 4; for (const a of [0, 0.07]) this.hiss(4600, 2, 0.025, 0.05, 'bandpass', a); break;
      case 'dinhthap': this.gullIn = 5 + R() * 8; [1175, 1568, 1319, 1760].sort(() => R() - 0.5).slice(0, 3).forEach((f, i) => this.tone(f, f, 1.1, 0.014, 'triangle', i * 0.21)); break;
      default: for (let i = 0; i < 3; i++) this.tone(1500 + R() * 200, 900, 0.22, 0.018, 'sawtooth', i * 0.3);
    }
  }
}
