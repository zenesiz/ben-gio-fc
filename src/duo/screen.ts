import { paintFace } from '../character/portrait.ts';
import { even } from '../data/even.ts';
import { LADDER, RIVALS, SQUAD_BENGIO, type RivalId, type TeamId } from '../data/squads.ts';
import type { Game } from '../game.ts';
import { Link, type LinkState, type Via } from '../net/link.ts';
import { Lockstep } from '../net/lockstep.ts';
import type { Side, StopMode } from '../sim/match/state.ts';
import { crest, TEAM } from '../ui/crest.ts';
import { $ } from '../ui/hud.ts';
import { drawCode, readCode } from './qr.ts';

/** Trang nhúng không cho hai máy nối nhau nên chế độ này chạy ở trang riêng. */
export const SITE = 'https://ben-gio-fc.vercel.app/';
const AWAY = /claude/i.test(location.hostname) || typeof RTCPeerConnection === 'undefined';
interface Deal { /** Đội mà chủ phòng cầm: 0 là Bến Gió, 1 là trường khách. */ host: Side; foe: RivalId; half: number; stops: StopMode; /** Đá ở sân của trường khách, hay ở Bến Gió. */ out: boolean; /** Lần sửa thứ mấy, để lời "sẵn sàng" cho bản cũ không bị tính cho bản mới. */ n: number }
interface Start { t: 'start'; id: number; seed: number; delay: number; deal: Deal }
export interface DuoHost { game: Game; build: string; read: (k: string) => string | null; write: (k: string, v: string) => void; tap: () => void; /** Trận bắt đầu: cất các bảng, rời màn chính. */ enter: () => void; /** Rời trận về màn chính. */ leave: () => void }
type View = 'pick' | 'wait' | 'room' | 'away';

/** Phòng chờ hai người và mọi chuyện giữa hai máy: gặp nhau, chọn đội, vào trận, tạm dừng, rớt mạng, đá lại. */
export class DuoScreen {
  private readonly h: DuoHost; private link: Link | null = null; private view: View = 'pick'; private deal: Deal; private mine = false; private theirs = false; private greeted = false;
  private net: Lockstep | null = null; private round = 0; private loaded = -1; private live = false; private held = false; private lock: { release: () => Promise<void> } | null = null; private stopScan: (() => void) | null = null; private run = 0;

  constructor(h: DuoHost) {
    this.h = h; this.deal = { n: 0, host: 0, foe: (h.read('duoFoe') as RivalId | null) ?? 'gaxep', half: Number(h.read('duoHalf') ?? 90), stops: (h.read('duoStops') as StopMode | null) ?? 'full', out: h.read('duoOut') !== '0' }; if (!LADDER.includes(this.deal.foe)) this.deal.foe = 'gaxep'; if (![0, 90, 150, 180].includes(this.deal.half)) this.deal.half = 90; if (!['full', 'few', 'off'].includes(this.deal.stops)) this.deal.stops = 'full';
    const click = (id: string, f: () => void) => $(id).addEventListener('click', () => { h.tap(); f(); });
    click('duoMake', () => this.make()); click('duoScan', () => void this.scan()); click('duoBack', () => this.back()); click('duoGo', () => this.setReady(!this.mine)); click('duoSwap', () => this.wish({ host: this.deal.host === 0 ? 1 : 0 })); click('duoStraight', () => void this.straight()); click('lostQuit', () => { this.leaveMatch(false); this.back(); });
    // Bàn số riêng của game: bàn phím của điện thoại cầm ngang sẽ che gần hết màn hình
    for (const k of '12345x67890') { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = k === 'x' ? '⌫' : k; if (k === 'x') b.setAttribute('aria-label', 'Xóa một số'); b.addEventListener('click', () => { h.tap(); this.press(k); }); $('duoKeys').append(b); }
    addEventListener('keydown', (e) => { if (this.view !== 'pick' || this.stopScan || $('duo').classList.contains('hide')) return; if (/^\d$/.test(e.key)) this.press(e.key); else if (e.key === 'Backspace') this.press('x'); }); $<HTMLAnchorElement>('duoSite').href = SITE; $('duoAt').textContent = location.host || 'trang này';
    for (const id of LADDER) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = id; b.innerHTML = `${crest(id, 26)}<b>${RIVALS[id].name}</b>`; b.addEventListener('click', () => { h.tap(); this.wish({ foe: id }); }); $('duoFoes').append(b); }
    for (const [id, key] of [['duoLen', 'half'], ['duoStops', 'stops']] as const) for (const b of document.querySelectorAll<HTMLElement>(`#${id} button`)) b.addEventListener('click', () => { h.tap(); this.wish(key === 'half' ? { half: Number(b.dataset.v) } : { stops: b.dataset.v as StopMode }); });
    for (const b of document.querySelectorAll<HTMLElement>('#duoWhere button')) b.addEventListener('click', () => { h.tap(); this.wish({ out: b.dataset.v === '1' }); });
    addEventListener('pagehide', () => this.link?.tell({ t: 'bye' }));
  }
  /** Đang có trận hai người hay không. */
  get on(): boolean { return this.live; }
  private get side(): Side { return this.link?.host ? this.deal.host : this.deal.host === 0 ? 1 : 0; }

  // ---------- vào phòng ----------
  open(): void { this.typed = ''; this.slots(); $('duo').classList.remove('hide'); $('title').classList.add('under'); this.show(AWAY ? 'away' : this.link ? this.view : 'pick'); }
  private show(v: View): void { this.view = v; for (const k of ['pick', 'wait', 'room', 'away'] as const) $(`duo-${k}`).classList.toggle('hide', k !== v); $('duoGo').classList.toggle('hide', v !== 'room'); $('duoBack').textContent = v === 'pick' || v === 'away' ? 'Màn chính' : 'Rời phòng'; if (v !== 'pick') this.endScan(); if (v === 'pick') this.say(''); this.draw(); }
  private say(text: string, bad = false): void { const e = $('duoS'); e.textContent = text; e.classList.toggle('bad', bad); }
  private dial(): Link {
    this.link?.close(); this.greeted = false; this.mine = this.theirs = false; const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/ws`;
    return (this.link = new Link(url, { state: (s, why) => this.linked(s, why), word: (o) => this.word(o), packet: (b) => this.net?.receive(b), via: (v) => this.road(v) }));
  }
  make(): void { this.show('wait'); this.code('····'); this.say('Đang mở phòng…'); this.dial().create(); }
  private typed = '';
  /** Bấm một phím trên bàn số: đủ bốn số là vào phòng luôn, xóa giữa chừng là thôi không vào nữa. */
  private press(k: string): void { if (k === 'x') { if (this.link) { this.link.close(); this.link = null; } this.typed = this.typed.slice(0, -1); this.say(''); } else if (this.typed.length < 4) { this.typed += k; if (this.typed.length === 4) this.join(this.typed); else this.say(''); } this.slots(); }
  private slots(): void { $('duoIn').querySelectorAll('i').forEach((e, n) => { e.textContent = this.typed[n] ?? ''; e.className = n === this.typed.length ? 'next' : ''; }); }
  join(text: string): void { const c = text.replace(/\D/g, ''); if (c.length !== 4) { this.say('Mã phòng gồm bốn số.', true); return; } this.typed = c; this.slots(); this.show('pick'); this.say(`Đang vào phòng ${c}…`); this.dial().join(c); }
  private back(): void { if (this.view === 'pick' || this.view === 'away') { this.endScan(); this.link?.close(); this.link = null; $('duo').classList.add('hide'); $('title').classList.remove('under'); return; } this.link?.tell({ t: 'bye' }); this.drop(''); }
  /** Bỏ đường nối, về lại bước đầu với một lời giải thích. */
  private drop(text: string, bad = true): void { const l = this.link; this.link = null; if (l) setTimeout(() => l.close(), 150); if (location.hash) history.replaceState(null, '', location.pathname + location.search); $('lost').classList.add('hide'); if (this.live) this.leaveMatch(false); $('duo').classList.remove('hide'); $('title').classList.add('under'); this.typed = ''; this.slots(); this.show('pick'); this.say(text, bad); }
  private linked(s: LinkState, why?: string): void {
    const l = this.link; if (!l) return;
    if (s === 'waiting') { this.show('wait'); this.code(l.code); this.say('Đang chờ máy kia vào…'); drawCode($<HTMLCanvasElement>('duoQr'), `${location.origin}${location.pathname}#${l.code}`); void this.awake(true); }
    else if (s === 'on') { $('lost').classList.add('hide'); if (!this.greeted) { this.greeted = true; l.tell({ t: 'hello', build: this.h.build }); if (l.host) this.send(); } if (!this.live) { this.show('room'); void this.awake(true); } }
    else if (s === 'lost') { if (why === 'gone') { if (this.live) { $('lost').classList.remove('hide'); return; } this.say('Mất kết nối với máy kia, đang nối lại…', true); return; } this.drop(why === 'none' ? 'Không thấy phòng này. Xem lại bốn số trên máy kia.' : why === 'full' ? 'Phòng này đã đủ hai người.' : 'Chưa nối được với máy chủ phòng. Kiểm tra mạng rồi thử lại.'); }
  }
  private code(c: string): void { $('duoCode').textContent = c; }

  // ---------- phòng chờ ----------
  /** Chủ phòng giữ bản chính của các lựa chọn; máy kia chỉ xin đổi. */
  private wish(d: Partial<Deal>): void { if (!this.link || this.live) return; if (!this.link.host) { this.link.tell({ t: 'wish', d }); return; } Object.assign(this.deal, d); this.deal.n++; this.h.write('duoFoe', this.deal.foe); this.h.write('duoHalf', String(this.deal.half)); this.h.write('duoStops', this.deal.stops); this.h.write('duoOut', this.deal.out ? '1' : '0'); this.mine = this.theirs = false; this.send(); this.draw(); }
  private send(): void { this.link?.tell({ t: 'deal', d: this.deal }); }
  private setReady(on: boolean): void { this.mine = on; this.link?.tell({ t: 'ready', on, n: this.deal.n }); this.draw(); this.maybe(); }
  /** Hai bên cùng sẵn sàng thì chủ phòng phát lệnh vào trận. */
  private maybe(): void {
    const l = this.link; if (!l?.host || !this.mine || !this.theirs || this.live) return; const id = (this.round = (this.round + 1) & 255), rtt = l.rtt < 0 ? 40 : l.rtt;
    const s: Start = { t: 'start', id, seed: 1 + Math.floor(Math.random() * 1e6), delay: Math.ceil((rtt / 2 + l.jitter * 2 + 10) / 16.7) + 1, deal: { ...this.deal } }; l.tell(s); void this.begin(s);
  }
  private word(o: Record<string, unknown>): void {
    const l = this.link; if (!l) return;
    switch (o.t) {
      case 'hello': if (o.build !== this.h.build) this.drop('Hai máy đang mở hai bản khác nhau. Tải lại trang ở cả hai máy rồi vào lại.'); break;
      case 'deal': if (!l.host) { const was = this.deal; this.deal = o.d as Deal; if (JSON.stringify(was) !== JSON.stringify(this.deal)) this.mine = this.theirs = false; this.draw(); } break;
      case 'wish': if (l.host) this.wish(o.d as Partial<Deal>); break;
      case 'ready': if (l.host && !this.live && o.n !== this.deal.n) { this.send(); break; } this.theirs = o.on === true; this.draw(); this.maybe(); if (this.live) this.again(); break;
      case 'start': if (!l.host) { this.round = Number(o.id); this.deal = (o as unknown as Start).deal; void this.begin(o as unknown as Start); } break;
      case 'loaded': this.loaded = Number(o.id); break;
      case 'mark': if (o.id === this.round) this.net?.mark(Number(o.n), Number(o.d)); break;
      case 'need': if (l.host && this.net && this.h.game.match) l.tell({ t: 'state', id: this.round, s: this.net.save(this.h.game.match) }); break;
      case 'state': if (!l.host && this.net && this.h.game.match && o.id === this.round) { const k = this.net.load(this.h.game.match, String(o.s)); if (k < 0) l.tell({ t: 'need' }); else this.h.game.chase = k; } break;
      case 'tease': if (this.live) this.h.game.show.teased(this.side === 0 ? 1 : 0, o.c as never, Number(o.n)); break;
      case 'pause': this.held = o.on === true; break;
      case 'lobby': if (this.live) this.leaveMatch(true); this.theirs = false; this.draw(); this.say('Máy kia đã rời trận. Đổi đội hoặc đá trận khác nhé.'); break;
      case 'bye': this.drop('Máy kia đã rời phòng.', false); break;
    }
  }
  private road(v: Via | null): void { void v; this.wire(); }
  private wire(): void {
    const l = this.link, v = l?.via ?? null, e = $('duoNet'), ms = l && l.rtt >= 0 ? `, trễ ${Math.max(1, Math.round(l.rtt))} ms` : '…'; e.dataset.via = v ?? ''; e.querySelector('span')!.textContent = v === 'lan' ? `Nối thẳng hai máy${ms}` : v === 'net' ? `Nối thẳng qua Internet${ms}` : v === 'relay' ? `Đang đi vòng qua máy chủ${ms}` : 'Đang nối lại…';
    $('duoStraight').classList.toggle('hide', v !== 'relay');
  }
  /** Xin quyền camera rồi nối lại: có quyền này trình duyệt mới chịu cho máy kia biết địa chỉ thật trong mạng nhà. */
  private async straight(): Promise<void> { const b = $<HTMLButtonElement>('duoStraight'); b.disabled = true; try { const s = await navigator.mediaDevices.getUserMedia({ video: true }); for (const t of s.getTracks()) t.stop(); } catch { /* không cho thì vẫn thử lại */ } this.link?.retry(); setTimeout(() => { b.disabled = false; }, 4000); }

  private draw(): void {
    this.wire(); if (this.view !== 'room') return; const me = this.side, team = (s: Side): TeamId => (s === 0 ? 'bengio' : this.deal.foe);
    for (const [id, s, ok] of [['duoMe', me, this.mine], ['duoIt', me === 0 ? 1 : 0, this.theirs]] as const) { const t = team(s as Side), e = $(id); e.style.setProperty('--tone', TEAM[t].color); e.classList.toggle('ok', ok); e.querySelector('b')!.textContent = t === 'bengio' ? 'Bến Gió' : RIVALS[t].name; e.querySelector('em')!.textContent = `${id === 'duoMe' ? 'Bạn' : 'Máy kia'}${ok ? ': sẵn sàng!' : ''}`; if (e.dataset.team !== t) { e.dataset.team = t; void this.mug(e, t); } }
    for (const b of document.querySelectorAll<HTMLElement>('#duoFoes button')) b.classList.toggle('on', b.dataset.v === this.deal.foe); for (const b of document.querySelectorAll<HTMLElement>('#duoLen button')) b.classList.toggle('on', Number(b.dataset.v) === this.deal.half); $('duoStops').classList.toggle('idle', this.deal.half === 0); for (const b of document.querySelectorAll<HTMLElement>('#duoStops button')) b.classList.toggle('on', b.dataset.v === this.deal.stops);
    for (const b of document.querySelectorAll<HTMLElement>('#duoWhere button')) { const out = b.dataset.v === '1'; b.classList.toggle('on', out === this.deal.out); if (out) b.textContent = `Sân ${RIVALS[this.deal.foe].name}`; }
    $('duoGo').textContent = this.mine ? 'ĐỢI MÁY KIA…' : 'SẴN SÀNG'; $('duoGo').classList.toggle('plain', this.mine); this.say(this.mine && !this.theirs ? 'Bạn đã sẵn sàng. Đợi máy kia bấm nữa là vào trận.' : this.theirs && !this.mine ? 'Máy kia sẵn sàng rồi, tới lượt bạn.' : `Phòng ${this.link?.code ?? ''}. Chọn đội, rồi cả hai cùng bấm SẴN SÀNG.`);
  }
  private async mug(e: HTMLElement, t: TeamId): Promise<void> { const c = e.querySelector('canvas')!; paintFace(c, null); const f = await this.h.game.snap(t, t === 'bengio' ? 0 : 8); if (e.dataset.team === t && f) paintFace(c, f.win); }

  // ---------- trận đấu ----------
  private async begin(s: Start): Promise<void> {
    const l = this.link!, { game } = this.h, me = this.side, run = ++this.run; this.live = true; this.held = false; this.mine = this.theirs = false; const go = $<HTMLButtonElement>('duoGo'), rest = $<HTMLButtonElement>('restGo'); go.disabled = rest.disabled = true;
    const net = (this.net = new Lockstep(me, s.id, s.delay, (b) => this.link?.send(b))); net.onGate = () => game.show.open(); net.onMark = (n, d) => this.link?.tell({ t: 'mark', id: s.id, n, d }); net.onDrift = () => { if (!l.host) l.tell({ t: 'need' }); };
    const [home, away] = even(SQUAD_BENGIO, RIVALS[s.deal.foe]), step = (k: number) => { go.textContent = rest.textContent = `GỌI ĐỦ NGƯỜI ${Math.round(k * 100)}%`; };
    await game.startMatch({ level: 'mid', half: s.deal.half || 90, pens: s.deal.half === 0, stops: s.deal.stops, rival: s.deal.foe, venue: s.deal.out ? s.deal.foe : 'bengio', home, away, golden: true, seed: s.seed, duo: { side: me, give: (o) => net.give(o), tease: (c, n) => this.link?.tell({ t: 'tease', c, n }) } }, step, net, async () => {
      l.tell({ t: 'loaded', id: s.id }); go.textContent = rest.textContent = 'ĐỢI MÁY KIA…'; while (this.loaded !== s.id && this.live && run === this.run) await new Promise((r) => setTimeout(r, 30));
    });
    go.disabled = rest.disabled = false; if (!this.live || run !== this.run) { game.leaveMatch(); return; } $('duo').classList.add('hide'); this.h.enter(); void this.awake(true);
  }
  /** Bấm ĐÁ LẠI trên bảng kết quả: đợi máy kia cũng bấm. */
  rematch(): void { this.mine = true; $('restGo').textContent = this.theirs ? 'ĐÁ LẠI' : 'ĐỢI MÁY KIA…'; this.link?.tell({ t: 'ready', on: true, n: this.deal.n }); this.again(); }
  private again(): void {
    if (!this.h.game.show.finished) return; if (this.theirs && !this.mine) $('restT').textContent = 'Máy kia muốn đá lại!'; if (!this.mine || !this.theirs) return;
    const keep = this.live; this.live = false; if (this.link?.host) this.maybe(); else this.live = keep;
  }
  /** Tạm dừng ở máy này thì máy kia cũng đứng lại và được báo. */
  pause(on: boolean): void { if (this.live) this.link?.tell({ t: 'pause', on }); }
  /** Về phòng chờ, vẫn giữ kết nối để đá trận khác. */
  toLobby(): void { this.link?.tell({ t: 'lobby' }); this.leaveMatch(true); }
  private leaveMatch(room: boolean): void { this.live = false; this.run++; this.net = null; this.mine = this.theirs = false; this.hold(null); $('lost').classList.add('hide'); this.h.leave(); $('duo').classList.remove('hide'); $('title').classList.add('under'); if (room) this.show('room'); }

  private hold(text: string | null): void { const e = $('hold'); if (text && e.textContent !== text) e.textContent = text; e.classList.toggle('on', text !== null); }
  private clock = 0;
  /** Gọi mỗi khung hình: báo khi phải chờ, và cập nhật độ trễ. */
  frame(now: number): void {
    const l = this.link; if (!l) return; const n = this.net; if (this.live && n && this.h.game.net === n) { const over = this.h.game.show.finished; if (over && this.theirs && !this.mine) $('restT').textContent = 'Máy kia muốn đá lại!'; this.hold(over ? null : this.held ? 'Máy kia đang tạm dừng' : n.stuck > 0.7 ? 'Đang đợi máy kia…' : null); }
    if (now - this.clock < 500) return; this.clock = now; if (this.view === 'room' && !this.live) this.wire(); const p = $('ping'); p.classList.toggle('hide', !this.live); if (this.live) { const ms = Math.max(1, Math.round(l.rtt >= 0 ? l.rtt : n?.rtt ?? 0)); p.textContent = l.via === 'relay' ? `vòng ${ms} ms` : `${ms} ms`; p.className = ms < 45 ? 'good' : ms < 120 ? 'fair' : 'poor'; }
  }
  /** Giữ màn hình sáng khi đang chờ hoặc đang đá. */
  async awake(on: boolean): Promise<void> { try { const w = (navigator as unknown as { wakeLock?: { request: (k: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock; if (on) { if (w && !document.hidden) this.lock = await w.request('screen'); } else { await this.lock?.release(); this.lock = null; } } catch { /* máy không hỗ trợ */ } }

  // ---------- quét mã trong trang ----------
  private async scan(): Promise<void> {
    const box = $('duoCam'), v = $<HTMLVideoElement>('duoVideo'); if (this.stopScan) { this.endScan(); return; } this.say('Đưa camera vào mã QR trên máy kia.');
    try { this.stopScan = await readCode(v, (text) => { const c = /#?(\d{4})$/.exec(text.trim())?.[1]; if (!c) return false; this.endScan(); this.join(c); return true; }); box.classList.remove('hide'); $('duo-pick').classList.add('scan'); $('duoScan').textContent = 'Đóng camera'; } catch { this.say('Chưa mở được camera. Bạn gõ bốn số cũng vào được.', true); }
  }
  private endScan(): void { this.stopScan?.(); this.stopScan = null; $('duoCam').classList.add('hide'); $('duo-pick').classList.remove('scan'); $('duoScan').textContent = 'Quét mã QR'; }
}
