/** Đường nối giữa hai điện thoại. Gặp nhau qua phòng bốn số, rồi nối thẳng; nối thẳng không được thì mọi thứ đi vòng qua máy chủ phòng. */
export type Via = 'lan' | 'net' | 'relay';
export type LinkState = 'off' | 'calling' | 'waiting' | 'on' | 'lost';
export interface LinkHooks { state: (s: LinkState, why?: 'none' | 'full' | 'gone' | 'server') => void; /** Gói nhanh, được phép rớt. */ packet: (b: Uint8Array) => void; /** Lời nhắn chắc chắn tới, đúng thứ tự. */ word: (o: Record<string, unknown>) => void; via?: (v: Via | null) => void }

const ICE: RTCConfiguration = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], bundlePolicy: 'max-bundle' };
const PART = 9000, now = (): number => performance.now();

export class Link {
  code = ''; /** Tên bản máy chủ phòng đang nói chuyện, để biết hai máy có rơi vào hai bản khác nhau không. */ here = ''; host = false; state: LinkState = 'off'; via: Via | null = null; rtt = -1; jitter = 0;
  private readonly url: string; private readonly on: LinkHooks; private readonly key = Math.random().toString(36).slice(2) + Date.now().toString(36);
  private ws: WebSocket | null = null; private peer = false; private pc: RTCPeerConnection | null = null; private fast: RTCDataChannel | null = null; private sure: RTCDataChannel | null = null; private gen = 0; private ice: RTCIceCandidateInit[] = []; private seen = 0;
  private outId = 0; private inId = 0; private readonly pending = new Map<number, { text: string; at: number }>(); private readonly early = new Map<number, string>(); private parts = '';
  private timer = 0; private tries = 0; private redial = 0; /** Lần gần nhất máy chủ phòng lên tiếng, và lần gần nhất nhịp canh chừng chạy. */ private phone = 0; private ticked = 0; private asked = 0; private heard = -1e9; private direct = -1e9; private open = 0; private dead = 0; private everOn = false;

  constructor(url: string, on: LinkHooks) { this.url = url; this.on = on; }

  create(): void { this.host = true; this.begin(); }
  join(code: string): void { this.host = false; this.code = code; this.begin(); }
  private begin(): void { this.set('calling'); this.tries = 0; this.dial(); this.timer = window.setInterval(() => this.tick(), 100); }
  close(): void {
    clearInterval(this.timer); clearTimeout(this.redial); this.hang(); const w = this.ws; this.ws = null; if (w) { w.onclose = null; w.close(); } this.peer = false; this.state = 'off'; this.pending.clear();
  }
  private set(s: LinkState, why?: 'none' | 'full' | 'gone' | 'server'): void { if (s === this.state && !why) return; this.state = s; if (s === 'on') this.everOn = true; this.on.state(s, why); }

  // ---------- phòng ----------
  private dial(): void {
    if (this.state === 'off') return; const w = (this.ws = new WebSocket(this.url)); w.binaryType = 'arraybuffer'; this.open = now();
    w.onopen = () => { this.phone = now(); w.send(JSON.stringify(this.host ? { t: 'open', key: this.key, ...(this.code ? { room: this.code } : {}) } : { t: 'join', key: this.key, room: this.code })); };
    w.onmessage = (e) => { if (w !== this.ws) return; this.phone = now(); if (typeof e.data !== 'string') { this.hear(new Uint8Array(e.data as ArrayBuffer), false); return; } let m: Record<string, unknown>; try { m = JSON.parse(e.data) as Record<string, unknown>; } catch { return; } this.server(m); };
    w.onclose = () => { if (w !== this.ws) return; this.ws = null; this.peer = false; if (this.state === 'off') return; if (!this.everOn && ++this.tries > 6) { this.set('lost', 'server'); return; } this.redial = window.setTimeout(() => this.dial(), Math.min(4000, 300 * 1.6 ** this.tries)); };
  }
  private server(m: Record<string, unknown>): void {
    switch (m.t) {
      case 'room': { const was = this.code; this.code = String(m.room); this.here = String(m.here ?? ''); this.tries = 0; if (this.host && (this.state === 'calling' || (this.state === 'waiting' && was !== this.code))) { this.state = 'calling'; this.set('waiting'); } break; }
      case 'none': // Phòng có thể nằm ở một bản khác của máy chủ: gọi lại vài lần trước khi bỏ cuộc
        if (this.host) { this.code = ''; this.ws?.close(); } else if (this.everOn || ++this.tries < 8) { const w = this.ws; this.ws = null; if (w) { w.onclose = null; w.close(); } this.redial = window.setTimeout(() => this.dial(), this.everOn ? 1000 : 500); } else this.set('lost', 'none'); break;
      case 'full': this.set('lost', 'full'); break;
      case 'peer': this.peer = m.on === true; if (this.peer) { this.heard = now(); this.set('on'); if (this.host && !this.alive) this.offer(); this.resend(true); } break;
      case 'sig': void this.signal(m); break;
      case 'say': this.words(String(m.d)); break;
    }
  }
  private sig(o: object): void { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'sig', ...o })); }

  // ---------- nối thẳng ----------
  private get alive(): boolean { return this.fast?.readyState === 'open' && now() - this.direct < 1500; }
  private hang(): void { const p = this.pc; this.pc = this.fast = this.sure = null; if (p) { p.onicecandidate = p.onconnectionstatechange = null; p.close(); } this.ice = []; }
  private make(gen: number): RTCPeerConnection {
    this.hang(); this.gen = gen; const p = (this.pc = new RTCPeerConnection(ICE)); this.dead = 0;
    const f = (this.fast = p.createDataChannel('nhanh', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 })), s = (this.sure = p.createDataChannel('chắc', { negotiated: true, id: 1 })); f.binaryType = s.binaryType = 'arraybuffer';
    f.onmessage = (e) => { if (f === this.fast) { this.direct = now(); this.hear(new Uint8Array(e.data as ArrayBuffer), true); } }; s.onmessage = (e) => { if (s === this.sure) { this.direct = now(); this.words(String(e.data)); } }; f.onopen = () => { this.direct = now(); this.resend(true); void this.look(); };
    p.onicecandidate = (e) => { if (e.candidate) this.sig({ g: gen, ice: e.candidate.toJSON() }); }; return p;
  }
  /** Chủ phòng luôn là bên mời; máy kia chỉ trả lời, nên không bao giờ mời chéo nhau. */
  private offer(): void { if (typeof RTCPeerConnection === 'undefined') return; const g = this.gen + 1, p = this.make(g); this.seen = now(); void p.createOffer().then((d) => p.setLocalDescription(d)).then(() => { if (p === this.pc) this.sig({ g, sdp: p.localDescription!.sdp }); }).catch(() => undefined); }
  private async signal(m: Record<string, unknown>): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return; const g = Number(m.g); if (m.again && this.host) { this.offer(); return; }
    try {
      if (typeof m.sdp === 'string') {
        if (this.host) { if (g !== this.gen || !this.pc) return; await this.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); }
        else { const p = this.make(g); await p.setRemoteDescription({ type: 'offer', sdp: m.sdp }); const a = await p.createAnswer(); await p.setLocalDescription(a); if (p === this.pc) this.sig({ g, sdp: p.localDescription!.sdp }); }
        for (const c of this.ice.splice(0)) await this.pc?.addIceCandidate(c).catch(() => undefined);
      } else if (m.ice && g === this.gen && this.pc) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.ice as RTCIceCandidateInit); else this.ice.push(m.ice as RTCIceCandidateInit); } else if (m.ice) this.ice.push(m.ice as RTCIceCandidateInit);
    } catch (e) { console.warn('nối thẳng chưa được', e); }
  }
  /** Mời nối thẳng lại từ đầu, ví dụ sau khi người chơi vừa cho phép camera nên máy chịu lộ địa chỉ thật trong mạng nhà. */
  retry(): void { if (this.host) this.offer(); else this.sig({ again: true }); }
  /** Xem hai máy đang nối bằng đường nào: chung một mạng, hay thẳng qua Internet. */
  private async look(): Promise<void> {
    const p = this.pc; if (!p) return; try {
      const s = await p.getStats(), all = new Map<string, Record<string, unknown>>(); s.forEach((r: Record<string, unknown>) => all.set(String(r.id), r)); let pair: Record<string, unknown> | undefined;
      for (const r of all.values()) { if (r.type === 'transport' && r.selectedCandidatePairId) pair = all.get(String(r.selectedCandidatePairId)); if (!pair && r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)) pair = r; }
      const a = all.get(String(pair?.localCandidateId))?.candidateType, b = all.get(String(pair?.remoteCandidateId))?.candidateType; this.kind = (a === 'host' || a === 'prflx') && (b === 'host' || b === 'prflx') ? 'lan' : 'net';
    } catch { /* trình duyệt không cho xem thì đoán theo độ trễ */ }
  }
  private kind: 'lan' | 'net' | null = null;

  // ---------- gửi, nhận ----------
  /** Gói nhanh: nối thẳng thì đi thẳng; vừa mất tiếng thì gửi cả hai đường cho chắc. */
  send(b: Uint8Array): void {
    const f = this.fast, ok = f?.readyState === 'open'; if (ok && f!.bufferedAmount < 32768) { try { f!.send(b as Uint8Array<ArrayBuffer>); } catch { /* kênh vừa đóng */ } } if (!(ok && now() - this.direct < 600) && this.peer && this.ws?.readyState === 1 && this.ws.bufferedAmount < 65536) this.ws.send(b as Uint8Array<ArrayBuffer>);
  }
  private hear(b: Uint8Array, straight: boolean): void {
    this.heard = now(); if (b[0] === 2) { const r = b.slice(); r[0] = 3; if (straight) { try { this.fast?.send(r); } catch { /* kênh vừa đóng */ } } else if (this.ws?.readyState === 1) this.ws.send(r); return; }
    if (b[0] === 3) { const v = new DataView(b.buffer, b.byteOffset), r = (Math.round(now()) - v.getUint32(1)) >>> 0; if (r < 8000 && (b[5] === 1) === straight) { this.jitter = this.rtt < 0 ? 0 : this.jitter + (Math.abs(r - this.rtt) - this.jitter) * 0.15; this.rtt = this.rtt < 0 ? r : this.rtt + (r - this.rtt) * 0.2; } return; } this.on.packet(b);
  }
  tell(o: object): void { let s = JSON.stringify(o); const cut: string[] = []; while (s.length > PART) { cut.push(s.slice(0, PART)); s = s.slice(PART); } for (const c of cut) this.queue(`-${c}`); this.queue(`+${s}`); }
  private queue(text: string): void { const id = ++this.outId; this.pending.set(id, { text, at: -1e9 }); this.resend(); }
  private raw(s: string): void { if (this.sure?.readyState === 'open' && now() - this.direct < 1500) { try { this.sure.send(s); return; } catch { /* rơi xuống đường vòng */ } } if (this.peer && this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'say', d: s })); }
  private resend(all = false): void { const t = now(); let n = 0; for (const [id, p] of this.pending) { if (++n > 12) break; if (!all && t - p.at < 500) continue; p.at = t; this.raw(`${id} ${p.text}`); } }
  private words(s: string): void {
    this.heard = now(); if (s[0] === '!') { this.pending.delete(Number(s.slice(1))); return; } const at = s.indexOf(' '), id = Number(s.slice(0, at)); this.raw(`!${id}`); if (id <= this.inId) return; this.early.set(id, s.slice(at + 1));
    for (let t = this.early.get(this.inId + 1); t !== undefined; t = this.early.get(this.inId + 1)) { this.early.delete(++this.inId); this.parts += t.slice(1); if (t[0] === '+') { const whole = this.parts; this.parts = ''; this.on.word(JSON.parse(whole) as Record<string, unknown>); } }
  }

  // ---------- nhịp canh chừng ----------
  private beat = 0;
  private tick(): void {
    const t = now(); this.resend(); const straight = this.alive;
    const v: Via | null = straight ? this.kind ?? (this.rtt >= 0 && this.rtt < 25 ? 'lan' : 'net') : this.peer && this.ws?.readyState === 1 ? 'relay' : null; if (v !== this.via) { if ((v === 'relay') !== (this.via === 'relay')) { this.rtt = -1; this.jitter = 0; } this.via = v; this.on.via?.(v); }
    if (++this.beat % 3 === 0 && this.state === 'on') { const b = new Uint8Array(6), d = new DataView(b.buffer); b[0] = 2; d.setUint32(1, Math.round(t)); if (this.fast?.readyState === 'open') { b[5] = 1; try { this.fast.send(b); } catch { /* kênh vừa đóng */ } } if (!straight && this.peer && this.ws?.readyState === 1) { const c = b.slice(); c[5] = 0; this.ws.send(c); } }
    if (straight && this.state === 'lost') this.set('on'); if (straight || this.peer) { this.dead = 0; if (this.state === 'lost' && this.everOn) this.set('on'); } else if (this.state === 'on') { this.dead ||= t; if (t - this.dead > 2500) this.set('lost', 'gone'); }
    // Đường thẳng mất tiếng quá lâu mà phòng còn đó: chủ phòng mời lại
    if (this.host && this.peer && !straight && t - this.seen > 9000) this.offer(); if (this.ws && this.ws.readyState === 0 && t - this.open > 9000) this.ws.close();
    // Điện thoại vừa ngủ dậy thì dây tới máy chủ hay "chết mà vẫn còn mở": hỏi thăm ngay, vài giây không ai đáp thì gọi lại
    const w = this.ws; if (w?.readyState === 1) { if (t - this.ticked > 2500) { this.phone = t - 5500; this.asked = 0; } if (t - this.asked > 3000) { this.asked = t; w.send('{"t":"ping"}'); } if (t - this.phone > 9000) { this.ws = null; this.peer = false; w.onclose = null; w.close(); this.dial(); } } this.ticked = t;
  }
  /** Bao lâu rồi không nghe gì từ máy kia, tính bằng giây. */
  get silent(): number { return (now() - this.heard) / 1000; }
}
