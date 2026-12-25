import { DT } from '../sim/constants.ts';
import { clamp } from '../sim/math.ts';
import { digest, pack, unpack } from '../sim/match/copy.ts';
import { stepMatch } from '../sim/match/match.ts';
import type { Match, Side } from '../sim/match/state.ts';
import type { Input } from '../sim/types.ts';
import { none, obey, read, SIZE, write, type Order } from './frame.ts';

/** Nhớ bấy nhiêu khung gần nhất, chừng 34 giây, đủ để gửi lại và đá đuổi sau khi nối lại. */
const KEEP = 2048, HEAD = 21, MOST = 120;
export const MIN = 2, MAX = 16;
/** Cứ bấy nhiêu bước thì so dấu vân tay hai trận một lần. */
const MARK = 120;
/** Những nút mà bấm rồi nhả thật nhanh cũng không được bỏ sót. */
const TAPS = ['shoot', 'pass', 'through', 'lob', 'slide', 'swap', 'call', 'keeper'] as const;
const LIVE = new Set(['kickoff', 'play', 'duel', 'shot', 'goal', 'dead', 'pens']);

/**
 * Hai máy cùng đá một trận: mỗi máy tự mô phỏng trọn trận và chỉ gửi nhau nút bấm. Bước nào có đủ khung của cả hai người thì mới chạy,
 * nên hai trận luôn giống hệt. Nút bấm được dời trễ vài bước (`delay`) để kịp bay sang máy kia; mạng tốt thì dời ít, mạng xấu thì tự dời thêm.
 */
export class Lockstep {
  readonly side: Side; tick = 0; delay: number;
  private readonly foe: Side; private readonly ring = [new Uint8Array(KEEP * SIZE), new Uint8Array(KEEP * SIZE)] as const;
  /** Đã biết khung của từng đội tới bước nào. */ private readonly end: [number, number] = [0, 0];
  private acked = 0; private order: Order = none(); private last: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false }; private sticky: Partial<Record<(typeof TAPS)[number], boolean>> = {};
  private readonly id: number; private readonly out: (b: Uint8Array) => void; private readonly now: () => number;
  /** Lần nhận gói gần nhất: dấu giờ của máy kia, lúc nhận, bước máy kia đang chạy. */ private got = { stamp: 0, at: -1e9, tick: 0 };
  private low = 99; private lowWas = 2; private lowThem = 2; private calm = 0; private bad = 0; private since = 0; private readonly marks = new Map<number, number>(); private readonly theirs = new Map<number, number>();
  /** Chốt "cả hai cùng sẵn sàng": đã nhả nút từ lần trước chưa, và đã bấm chưa. */ private gate = { armed: [true, true], on: [false, false] };
  /** Độ trễ khứ hồi đã làm mượt, tính bằng mili giây; -1 là chưa đo được. */ rtt = -1; jitter = 0;
  /** Số lần phải đứng chờ máy kia, để hiện và để chỉnh. */ stalls = 0; private waiting = false;
  onGate: () => void = () => {}; onMark: (tick: number, sum: number) => void = () => {}; onDrift: () => void = () => {};

  constructor(side: Side, id: number, delay: number, out: (b: Uint8Array) => void, now: () => number = () => performance.now()) {
    this.side = side; this.foe = side === 0 ? 1 : 0; this.id = id & 255; this.delay = clamp(Math.round(delay), MIN, MAX); this.out = out; this.now = now; for (let k = 0; k < this.delay; k++) this.add(this.last, none());
  }

  // ---------- nút bấm của máy này ----------
  private add(i: Input, o: Order): void { write(this.ring[this.side], (this.end[this.side] % KEEP) * SIZE, i, o); this.end[this.side]++; }
  /** Gọi mỗi khung hình: nhớ cả những nút vừa bấm vừa nhả trong lúc đứng chờ. */
  watch(i: Input): void { this.last = i; for (const k of TAPS) if (i[k]) this.sticky[k] = true; }
  /** Xếp một lệnh vào khung kế tiếp. */
  give(o: Partial<Order>): void { Object.assign(this.order, o); }
  private feed(): void {
    const goal = this.tick + this.delay; if (this.end[this.side] >= goal) return; const i = { ...this.last, ...this.sticky }; this.sticky = {};
    while (this.end[this.side] < goal) { this.add(i, this.order); this.order = { ...none(), ready: this.order.ready }; }
  }

  // ---------- chạy ----------
  get ready(): boolean { const ok = this.end[0] > this.tick && this.end[1] > this.tick; if (!ok && !this.waiting) { this.waiting = true; this.stalls++; this.low = 0; } if (ok) this.waiting = false; return ok; }
  /** Đã đứng chờ bao lâu, và bao lâu rồi không nghe gì từ máy kia, tính bằng giây. */
  get stuck(): number { return this.waiting ? (this.now() - this.since) / 1000 : 0; }
  get silent(): number { return (this.now() - this.got.at) / 1000; }
  step(m: Match): void {
    const at = (this.tick % KEEP) * SIZE, [i, a] = read(this.ring[0], at), [j, b] = read(this.ring[1], at), G = this.gate; this.since = this.now();
    obey(m, 0, a); obey(m, 1, b); [a.ready, b.ready].forEach((v, s) => { if (!v) G.armed[s] = true; else if (G.armed[s]) G.on[s] = true; });
    if (G.on[0] && G.on[1]) { this.gate = { armed: [false, false], on: [false, false] }; this.onGate(); }
    stepMatch(m, [i, j], DT); this.tick++; this.low = Math.min(this.low, this.end[this.foe] - this.tick);
    if (this.tick % 60 === 0) this.tune(); if (this.tick % MARK === 0 && LIVE.has(m.phase)) { const d = digest(m); this.marks.set(this.tick, d); this.marks.delete(this.tick - MARK * 8); this.onMark(this.tick, d); this.compare(this.tick); }
    this.feed();
  }
  /** Máy kia hay hết khung thì dời nút bấm trễ thêm một nấc; lâu lâu khựng một cái thì bỏ qua, dư khung mãi thì rút lại. */
  private tune(): void {
    this.lowWas = this.low; this.low = 99; const s = this.lowThem;
    if (s <= 0) { this.calm = 0; if (++this.bad >= 2) { this.delay = Math.min(MAX, this.delay + (s < 0 ? 2 : 1)); this.bad = 0.6; } } else { this.bad = Math.max(0, this.bad - 0.3); if (s < 2) this.calm = 0; else if (++this.calm >= 3 && this.delay > MIN) { this.delay--; this.calm = 0; } }
  }
  /** Máy nào chạy trước thì hãm lại một chút, máy chạy sau thì nhanh lên một chút, để hai bên luôn sát nhau. */
  pace(rate: number, part = 0): number {
    const age = this.now() - this.got.at; if (age > 400) return 1; const theirs = this.got.tick + ((Math.max(0, this.rtt) / 2 + age) / 1000) * 60 * rate, lead = this.tick + part - theirs; return 1 - clamp(lead * 0.012, -0.05, 0.05);
  }

  // ---------- đường truyền ----------
  /** Gửi mọi khung máy kia chưa báo nhận. Gói nào rớt thì gói sau mang bù luôn. */
  flush(): void {
    const from = Math.max(this.acked, this.end[this.side] - KEEP + 8), n = Math.min(MOST, this.end[this.side] - from), b = new Uint8Array(HEAD + n * SIZE), v = new DataView(b.buffer), t = this.now();
    b[0] = 1; b[1] = this.id; v.setUint16(2, Math.round(t) & 0xffff); v.setUint16(4, this.got.stamp); b[6] = Math.min(255, Math.round(t - this.got.at)); v.setInt8(7, clamp(this.lowWas, -1, 99)); v.setUint32(8, this.tick); v.setUint32(12, this.end[this.foe]); v.setUint32(16, from); b[20] = n;
    for (let k = 0; k < n; k++) { const at = ((from + k) % KEEP) * SIZE; b.set(this.ring[this.side].subarray(at, at + SIZE), HEAD + k * SIZE); } this.out(b);
  }
  receive(b: Uint8Array): void {
    if (b[0] !== 1 || b[1] !== this.id || b.length < HEAD) return; const v = new DataView(b.buffer, b.byteOffset, b.byteLength), t = this.now(), tick = v.getUint32(8), from = v.getUint32(16), n = b[20]!, held = b[6]!;
    if (held < 255 && v.getUint16(4)) { const r = ((Math.round(t) & 0xffff) - v.getUint16(4) - held) & 0xffff; if (r < 5000) { if (this.rtt < 0) this.rtt = r; else { this.jitter += (Math.abs(r - this.rtt) - this.jitter) * 0.1; this.rtt += (r - this.rtt) * 0.1; } } }
    if (tick >= this.got.tick || t - this.got.at > 1000) this.got = { stamp: v.getUint16(2) || 1, at: t, tick }; this.lowThem = v.getInt8(7); this.acked = Math.max(this.acked, Math.min(v.getUint32(12), this.end[this.side]));
    for (let k = 0; k < n; k++) if (from + k === this.end[this.foe]) { this.ring[this.foe].set(b.subarray(HEAD + k * SIZE, HEAD + (k + 1) * SIZE), (this.end[this.foe] % KEEP) * SIZE); this.end[this.foe]++; }
  }

  // ---------- phòng khi hai trận lệch nhau ----------
  mark(tick: number, sum: number): void { this.theirs.set(tick, sum); this.theirs.delete(tick - MARK * 8); this.compare(tick); }
  private compare(tick: number): void { const a = this.marks.get(tick), b = this.theirs.get(tick); if (a !== undefined && b !== undefined && a !== b) { this.marks.clear(); this.theirs.clear(); this.onDrift(); } }
  save(m: Match): string { return JSON.stringify({ tick: this.tick, gate: this.gate, match: pack(m) }); }
  /** Lấy trận của máy chủ phòng đè lên trận máy này, rồi đá đuổi bằng các khung đã có. Trả về số bước phải đá đuổi. */
  load(m: Match, text: string): number {
    const o = JSON.parse(text) as { tick: number; gate: { armed: boolean[]; on: boolean[] }; match: string }, was = this.tick; if (o.tick < Math.max(this.end[0], this.end[1]) - KEEP + 8 || o.tick > Math.min(this.end[0], this.end[1])) return -1;
    unpack(m, o.match); this.tick = o.tick; this.gate = o.gate; this.marks.clear(); this.theirs.clear(); return Math.max(0, was - o.tick);
  }
}
