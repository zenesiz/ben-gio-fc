import { BEATS, CMD_NAME, type Cmd, type Move, type RingCmd, type Squad } from '../data/squads.ts';
import { TEAM } from '../ui/crest.ts';
import { SHOT } from '../sim/match/shots.ts';
import type { KickKey, Match, Pens, Side } from '../sim/match/state.ts';
import type { Device } from '../input/input.ts';
import { SWEET } from '../sim/shot.ts';
import { PITCH } from '../sim/constants.ts';
import { paintFace } from '../character/portrait.ts';
import { $ } from '../ui/hud.ts';

type Real = Exclude<Cmd, 'move'>;
/** Hình vẽ của từng lệnh, nét đơn trong khung 40 x 40. */
const ICON: Record<Real | 'move', string> = {
  dribble: 'M6 33c10 0 8-9 15-9s5-11 14-13M28 7l8 4-5 8M20 14a3 3 0 1 0 .1 0', meg: 'M12 5v30M28 5v30M4 28h30M29 22l7 6-7 6M12 5h16', flick: 'M5 30C8 4 30 4 34 24M28 20l6 6 4-8M20 27a5 5 0 1 0 .1 0',
  slide: 'M4 29h26l6-6M4 21h12M4 13h8M20 12a4 4 0 1 0 .1 0M20 20l6 9', clamp: 'M8 5c10 8 10 22 0 30M32 5c-10 8-10 22 0 30M20 16a4 4 0 1 0 .1 0', stand: 'M20 12v14M6 18h28M20 26l-9 10M20 26l9 10M20 4a4 4 0 1 0 .1 0',
  power: 'M4 28L32 12M22 9l11 2-4 11M4 18l8-4M10 34l9-5', chip: 'M5 31C10 3 27 5 32 25M26 20l6 7 5-8M5 35h30', fake: 'M5 20h7M16 20h5M25 20h3M27 12l8 8-8 8M10 8l6 6M16 8l-6 6',
  dive: 'M5 33L26 14M26 14l8-1M26 14l1-9M10 34l3-8M31 27a4 4 0 1 0 .1 0', stay: 'M15 9v22M25 9v22', rush: 'M6 10l10 10L6 30M20 10l10 10-10 10',
  left: 'M34 34V8H6v26M12 21h16M12 21l6-6M12 21l6 6', mid: 'M34 34V8H6v26M20 32V17M20 17l-6 6M20 17l6 6', right: 'M34 34V8H6v26M28 21H12M28 21l-6-6M28 21l-6 6',
  gleft: 'M36 30L14 17M14 17l3 9M14 17l9-1M6 8v24M31 20a4 4 0 1 0 .1 0', gmid: 'M20 14v14M8 12l12 5 12-5M20 28l-7 8M20 28l7 8M20 4a4 4 0 1 0 .1 0', gright: 'M4 30l22-13M26 17l-3 9M26 17l-9-1M34 8v24M9 20a4 4 0 1 0 .1 0', move: 'M20 4l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z',
};
type Btn = 'pass' | 'shoot' | 'through' | 'lob' | 'keeper';
/** Nhãn nút theo tình huống. Chạm và bàn phím, tay cầm chia việc khác nhau một chút khi mất bóng. */
const LABEL: Record<'att' | 'touch' | 'keys', Record<Btn, string>> = {
  att: { pass: 'CHUYỀN', shoot: 'SÚT', through: 'CHỌC\nKHE', lob: 'BỔNG', keeper: '' },
  touch: { pass: 'ÁP SÁT', shoot: 'ĐỔI', through: 'GỌI\nKÈM', lob: 'XOẠC', keeper: 'THỦ\nMÔN' },
  keys: { pass: 'ÁP SÁT', shoot: 'GỌI\nKÈM', through: 'THỦ\nMÔN', lob: 'XOẠC', keeper: 'ĐỔI' },
};
export const GLYPH: Record<Exclude<Device, 'touch'>, Record<Btn | 'l1' | 'r2', string>> = {
  keys: { pass: 'J', shoot: 'K', through: 'I', lob: 'L', keeper: 'Q', l1: 'Q', r2: 'E' },
  xbox: { pass: 'A', shoot: 'X', through: 'Y', lob: 'B', keeper: 'LB', l1: 'LB', r2: 'RT' },
  ps: { pass: '✕', shoot: '□', through: '△', lob: '○', keeper: 'L1', l1: 'L1', r2: 'R2' },
};
/** Bốn thẻ xếp từ trái sang phải ứng với bốn nút mặt của tay cầm. */
export const CARD_PAD = [2, 0, 1, 3] as const;
export interface CardSpec { cmd: Cmd; move?: Move | null; ready?: boolean; lock?: string; /** Hai dòng chú thích riêng, thay cho dòng khắc chế. */ note?: [string, string] }
interface Bubble { el: HTMLElement; at: () => { x: number; y: number; on: boolean }; left: number; id: number; w: number; h: number }

/** Toàn bộ lớp chữ và nút của trận đấu, tách khỏi phần dựng hình. */
export class MatchUi {
  private readonly stage = $('stage'); private readonly bubbles: Bubble[] = [];
  private readonly radar = $<HTMLCanvasElement>('radar').getContext('2d')!; private loaT = 0; private radarT = 0; private shown = { sc: '', clock: '', role: '', sp: -1, tag: '', push: 9 }; private load: Btn | null = null; private device: Device = 'touch'; private glyph = GLYPH.keys;
  onPick: (i: number) => void = () => {};
  /** Lúc chia thẻ, để không nhận nhầm cú bấm còn dở của nút cũ. */
  dealt = 0;
  constructor() {
    const L = 2 * Math.PI * 78, arc = (q: string, a: readonly [number, number]) => { const e = document.querySelector<SVGCircleElement>(`#gauge ${q}`)!; e.style.strokeDasharray = `${(a[1] - a[0]) * L} ${L}`; e.style.strokeDashoffset = String(-a[0] * L); };
    arc('.fine', SHOT.fine); arc('.sweet', SHOT.sweet);
    $('rules').innerHTML = (['dribble', 'meg', 'flick', 'slide', 'clamp', 'stand'] as RingCmd[]).map((c) => `<li><b>${CMD_NAME[c]}</b><i>thắng</i>${CMD_NAME[BEATS[c]]}</li>`).join('');
  }
  open(on: boolean): void { this.stage.classList.toggle('match', on); this.stage.classList.remove('duel'); this.hideCards(); this.gauge(null); this.quiet(); this.shown = { sc: '', clock: '', role: '', sp: -1, tag: '', push: 9 }; this.power(null); if (on) this.push(0); $('loa').classList.remove('on'); $('foe').classList.remove('on'); $('tag').classList.remove('on'); $('tag2').classList.remove('on'); this.wait(null); if (!on) this.role(true, false); }
  private dots: [string, string] = [TEAM.bengio.dot, TEAM.gaxep.dot]; private me: Side = 0;
  /** Tên và màu hai đội trên bảng tỉ số, bảng kết quả và bản đồ nhỏ; đội của người cầm máy luôn đứng trước. */
  team(us: Squad, them: Squad, me: Side): void {
    this.me = me; this.dots = me === 0 ? [TEAM[us.id].dot, TEAM[them.id].dot] : [TEAM[them.id].dot, TEAM[us.id].dot];
    for (const [c, s] of [['.us', us], ['.them', them]] as const) for (const e of document.querySelectorAll<HTMLElement>(c)) { e.textContent = s.short; e.style.setProperty('--them', TEAM[s.id].color); } this.stage.style.setProperty('--foe', TEAM[them.id].color);
  }
  /** Dòng nhắc nhỏ khi phải đợi máy kia; null là cất đi. */
  wait(text: string | null): void { const e = $('wait'); if (text !== null && e.textContent !== text) e.textContent = text; e.classList.toggle('on', text !== null); }
  /** Bật lớp chữ của bài nhập môn, cất bảng tỉ số và bản đồ nhỏ. */
  school(on: boolean): void { this.stage.classList.toggle('lesson', on); this.stage.classList.remove('taught'); this.cue([]); if (!on) $('coach').classList.remove('on'); }
  /** Nút nào đang được chỉ tới thì sáng lên. */
  cue(list: readonly string[]): void { this.stage.dataset.cue = list.join(' '); }
  /** Bảng của người dạy: lời hướng dẫn, nét mặt, và đang ở chiêu thứ mấy. */
  coach(text: string, mood: 'do' | 'good' | 'bad', at: number, of: number, face: HTMLCanvasElement | null): void {
    const e = $('coach'); e.className = text ? `on ${mood}` : ''; this.stage.classList.toggle('taught', !text); if (!text) return; e.querySelector('p')!.textContent = text; const c = e.querySelector('canvas')!; paintFace(c, face); c.classList.toggle('hide', !face);
    const row = $('pips'); while (row.children.length < of) row.append(document.createElement('i')); while (row.children.length > of) row.lastChild!.remove(); [...row.children].forEach((p, i) => { p.className = i < at || (i === at && mood === 'good') ? 'done' : i === at ? 'now' : ''; }); this.loaBox = { x: e.offsetLeft, w: e.offsetWidth, foot: e.offsetTop + e.offsetHeight };
  }
  /** Đổi lời trong khung đối thủ đang hiện. */
  says(html: string): void { $('foe').querySelector('p')!.innerHTML = html; }
  score(a: number, b: number, min: number): void { const s = `${a} – ${b}`, c = `${min}'`; if (s !== this.shown.sc) { this.shown.sc = s; $('sc').textContent = s; } if (c !== this.shown.clock) { this.shown.clock = c; $('clock').textContent = c; } }
  spirit(v: number, need: number): void { const k = Math.round(v); if (k === this.shown.sp) return; this.shown.sp = k; const e = $('spirit'); (e.querySelector('i') as HTMLElement).style.transform = `scaleX(${k / 100})`; e.classList.toggle('full', k >= need); }
  /** Các nút bên phải đổi chức năng theo việc đội mình có bóng hay không; nút gọi thủ môn chỉ hiện khi khung thành nhà bị uy hiếp. */
  role(att: boolean, danger: boolean): void {
    const touch = this.device === 'touch', key = `${att}${danger}${this.device}`; if (key === this.shown.role) return; this.shown.role = key; const L = att ? LABEL.att : LABEL[touch ? 'touch' : 'keys'];
    for (const b of ['pass', 'shoot', 'through', 'lob', 'keeper'] as const) { const e = $(b), s = e.querySelector('span')!; if (s.textContent !== L[b]) s.textContent = L[b]; e.querySelector('kbd')!.textContent = touch ? '' : this.glyph[b]; }
    $('hud').classList.toggle('def', !att); $('keeper').classList.toggle('show', !att && (touch ? danger : true));
  }
  /** Tên người sẽ nhận bóng, đặt cạnh dấu trên cỏ. */
  aim(name: string | null, p: { x: number; y: number; on: boolean } | null, w = 0, h = 0): void {
    const e = $('aim'); e.classList.toggle('on', name !== null); if (name === null || !p) return; if (e.textContent !== name) e.textContent = name;
    // Vùng an toàn: chừa bảng tỉ số ở trên, chừa cụm nút ở góc phải dưới
    const T = 58, B = h - 34, right = p.y > h * 0.42 && this.device === 'touch' ? w - 262 : w - 52, x = Math.min(right, Math.max(52, p.x)), y = Math.min(B, Math.max(T, p.y + 24)), edge = Math.abs(x - p.x) > 26 || Math.abs(y - p.y - 24) > 26; e.classList.toggle('edge', edge);
    e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`; if (edge) { e.style.setProperty('--a', `${Math.atan2(p.y - y, p.x - x).toFixed(3)}rad`); e.style.setProperty('--r', `${(e.offsetWidth / 2 + 9).toFixed(0)}px`); }
  }
  get keys(): typeof GLYPH.keys { return this.glyph; }
  /** Đổi thiết bị thì nhãn nút, phím ghi trên thẻ và lời nhắc đổi theo. */
  use(d: Device, glyph: typeof GLYPH.keys): void { this.device = d; this.glyph = glyph; this.shown.role = ''; $('hud').dataset.dev = d === 'touch' ? 'touch' : d === 'keys' ? 'keys' : 'pad'; }
  /** Vòng lực quanh nút đang giữ, kèm lời nhắc kéo nút để đổi kiểu. */
  power(b: KickKey | null, k = 0, mod = false, curl = false): void {
    if (b !== this.load) { if (this.load) $(this.load).classList.remove('load', 'sweet', 'over'); this.load = b; if (b) $(b).classList.add('load'); $('mods').classList.remove('on'); } if (!b) return;
    const e = $(b); e.style.setProperty('--p', String(Math.min(1, k))); if (b === 'shoot') { e.classList.toggle('sweet', k >= SWEET.from && k <= SWEET.to); e.classList.toggle('over', k > 1); }
    const T = this.device === 'touch', up = T ? 'Kéo lên' : this.glyph.l1, side = T ? 'Kéo ngang' : this.glyph.r2, text = b === 'shoot' ? `<i class="${mod ? 'hit' : ''}">${up}: lốp</i><i class="${!mod && curl ? 'hit' : ''}">${side}: cứa lòng</i>` : b === 'through' ? `<i class="${mod ? 'hit' : ''}">${up}: chọc bổng</i>` : b === 'pass' ? `<i class="${mod ? 'hit' : ''}">${up}: bật tường</i>` : '', m = $('mods'); if (m.innerHTML !== text) m.innerHTML = text; m.classList.toggle('on', k > 0.08 && text !== '');
  }
  push(v: number): void { if (v === this.shown.push) return; this.shown.push = v; const e = $('push'); e.className = v > 0 ? 'up' : v < 0 ? 'down' : ''; e.querySelector('span')!.textContent = v > 0 ? 'DÂNG CAO' : v < 0 ? 'LÙI SÂU' : 'CÂN BẰNG'; e.querySelector('path')!.setAttribute('d', v > 0 ? 'M5 12l7-7 7 7M5 19l7-7 7 7' : v < 0 ? 'M5 5l7 7 7-7M5 12l7 7 7-7' : 'M4 9h16M4 15h16'); }
  tag(text: string, x: number, y: number, on: boolean): void { const e = $('tag'); if (text !== this.shown.tag) { this.shown.tag = text; e.textContent = text; } e.classList.toggle('on', on); if (on) e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`; }

  tag2(text: string, x: number, y: number, on: boolean): void { const e = $('tag2'); if (e.textContent !== text) e.textContent = text; e.classList.toggle('on', on); if (on) e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`; }

  loa(text: string, s = 4.6): void { $('loa').querySelector('span')!.textContent = text; $('loa').classList.add('on'); this.loaT = s; const e = $('loa'), a = e.getBoundingClientRect(), k = this.stage.getBoundingClientRect(), up = this.stage.offsetWidth > this.stage.offsetHeight !== k.width > k.height; /* cầm dọc máy thì cả sân khấu xoay ngang */ this.loaBox = { x: (up ? a.top - k.top : a.left - k.left) * (e.offsetWidth / Math.max(1, up ? a.height : a.width)), w: e.offsetWidth, foot: e.offsetTop + e.offsetHeight }; }
  /** Khung loa phường (hoặc bảng người dạy) đang chiếm chỗ nào ở mép trên, để bong bóng thoại né ra. */ private loaBox = { x: 0, w: 0, foot: 0 };
  get loaBusy(): boolean { return this.loaT > 0; }
  wipe(): void { const w = $('wipe'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); }
  duel(on: boolean, goal = false): void { this.stage.classList.toggle('duel', on); this.stage.classList.toggle('scored', goal); if (!on) { $('foe').classList.remove('on'); } }
  foe(name: string, tag: string, says: string, face: HTMLCanvasElement | null = null): void { const f = $('foe'), c = f.querySelector('canvas')!; paintFace(c, face); c.classList.toggle('hide', !face); f.querySelector('b')!.textContent = name; f.querySelector('em')!.textContent = tag; f.querySelector('p')!.innerHTML = says; f.classList.add('on'); }

  cards(list: CardSpec[]): void {
    $('versus').classList.remove('on');
    const row = $('cards').querySelector('.row')!, born = (this.dealt = performance.now()); row.textContent = ''; row.classList.remove('tease');
    list.forEach((c, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pick' + (c.cmd === 'move' ? ' move' : ''); const real = c.cmd as Real, m = c.move, off = c.cmd === 'move' ? !m || !c.ready : !!c.lock;
      const name = c.cmd === 'move' ? (m?.name ?? 'Chưa có chiêu') : CMD_NAME[real], up = c.cmd === 'move' ? (m ? m.note : 'Cầu thủ này đá hiền') : c.lock ?? c.note?.[0] ?? `Ăn ${CMD_NAME[BEATS[real as RingCmd]]}`, lo = c.cmd === 'move' ? (m ? (c.ready ? `Tốn ${m.cost} khí thế` : `Cần ${m.cost} khí thế`) : '') : c.lock ? '' : c.note?.[1] ?? `Kỵ ${CMD_NAME[(Object.keys(BEATS) as RingCmd[]).find((k) => BEATS[k] === real)!]}`;
      const mark = this.device === 'touch' ? '' : this.device === 'keys' ? String(i + 1) : [this.glyph.shoot, this.glyph.pass, this.glyph.lob, this.glyph.through][i]!;
      b.innerHTML = `<svg viewBox="0 0 40 40"><path d="${ICON[c.cmd]}"/></svg><b>${name}</b><small>${up}</small><small>${lo}</small>${mark ? `<kbd>${mark}</kbd>` : ''}`; b.disabled = off;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.disabled || performance.now() - born < 380) return; // ngón cái còn đang giữ nút cũ thì chưa tính
         b.classList.add('hit'); this.onPick(i); }); row.append(b);
    });
    $('cards').classList.add('on'); this.time(1);
    // Tên chiêu dài hai dòng thì mô tả rút còn một dòng cho vừa thẻ
    for (const mv of row.querySelectorAll<HTMLElement>('.move')) if (mv.scrollHeight > mv.clientHeight + 1) mv.classList.add('tight');
  }
  /** Đã chốt thẻ, đang chờ máy kia: đổi bài thành ba câu khịa. Mỗi pha chỉ được buông một câu. */
  tease(list: { cmd: Real; name: string; text: string; pick: () => void }[]): void {
    const row = $('cards').querySelector('.row')!; row.textContent = ''; row.classList.add('tease'); const head = document.createElement('p'), a = document.createElement('b'), c = document.createElement('span'); a.textContent = 'ĐÃ CHỐT!'; c.textContent = 'Khịa nó một câu trong lúc chờ. Thật hay xạo tùy bạn.'; head.append(a, c); row.append(head);
    for (const t of list) {
      const b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('small'); b.type = 'button'; b.className = 'pick jibe'; n.textContent = `Dọa ${t.name.toLowerCase()}`; s.textContent = t.text; b.append(n, s);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.disabled) return; for (const x of row.querySelectorAll('button')) x.disabled = x !== b; b.classList.add('hit'); if (row.classList.contains('said')) return; row.classList.add('said'); t.pick(); }); row.append(b);
    } row.classList.remove('said');
  }
  time(k: number): void { const i = $('cards').querySelector('.time i') as HTMLElement; i.style.transform = `scaleX(${Math.max(0, k)})`; i.style.background = k < 0.3 ? 'var(--coral)' : ''; }
  hideCards(): void { $('cards').classList.remove('on'); }
  hideVersus(): void { $('versus').classList.remove('on'); }
  versus(l: string, r: string, win: -1 | 0 | 1, fl: HTMLCanvasElement | null = null, fr: HTMLCanvasElement | null = null): void { const v = $('versus'), [cl, cr] = v.querySelectorAll('canvas'); for (const [c, f, w] of [[cl!, fl, win], [cr!, fr, -win]] as const) { paintFace(c, f); c.className = `face ${w > 0 ? 'won' : w < 0 ? 'lost' : ''}${f ? '' : ' hide'}`; } const a = v.querySelector('.l')!, b = v.querySelector('.r')!; a.textContent = l; b.textContent = r; a.className = 'l' + (win > 0 ? ' won' : win < 0 ? ' lost' : ''); b.className = 'r' + (win < 0 ? ' won' : win > 0 ? ' lost' : ''); v.classList.remove('on'); void v.offsetWidth; v.classList.add('on'); }
  /** Vòng canh nhịp khi sút hoặc bắt bóng; null là ẩn. */
  gauge(k: number | null, label = 'CHẠM!', note = ''): void { const g = $('gauge'); g.classList.toggle('on', k !== null); if (k === null) { g.classList.remove('hit'); return; } $('hand').style.transform = `rotate(${(k * 360).toFixed(1)}deg)`; const b = g.querySelector('b')!, s = g.querySelector('span')!; if (b.textContent !== label) b.textContent = label; if (s.textContent !== note) s.textContent = note; }
  gaugeHit(): void { $('gauge').classList.add('hit'); }

  /** Bong bóng thoại bám theo đầu nhân vật. Mỗi người chỉ có một bong bóng. */
  say(id: number, text: string, s: number, at: Bubble['at'], kind: '' | 'yell' | 'tiny' = ''): void {
    if (!text) return; for (const b of this.bubbles) if (b.id === id) this.drop(b); while (this.bubbles.length > 3) this.drop(this.bubbles[0]!);
    const el = document.createElement('div'); el.className = `say ${kind}`; const box = document.createElement('div'), p = document.createElement('p'); p.textContent = text; box.append(p); el.append(box); $('talk').append(el); this.bubbles.push({ el, at, left: s, id, w: el.offsetWidth, h: el.offsetHeight });
  }
  private drop(b: Bubble): void { const i = this.bubbles.indexOf(b); if (i >= 0) this.bubbles.splice(i, 1); b.el.classList.add('out'); setTimeout(() => b.el.remove(), 200); }
  /** Khung chiếu lại bàn thắng: tên người ghi bàn và thông số cú sút; null là tắt. */
  reel(name: string | null, info = '', say = ''): void { const e = $('reel'); e.classList.toggle('on', name !== null); if (name === null) return; e.querySelector('b')!.textContent = name; e.querySelector('span')!.textContent = info; const i = e.querySelector('i')!; i.textContent = say; i.classList.toggle('hide', !say); }
  quiet(): void { for (const b of [...this.bubbles]) this.drop(b); }

  update(real: number, w: number, h: number): void {
    if (this.loaT > 0 && !this.stage.classList.contains('duel')) { this.loaT -= real; if (this.loaT <= 0) $('loa').classList.remove('on'); }
    // Đang luân lưu thì chừa dải trên cùng cho bảng chấm và khung đối thủ
    const board = $('pens'), taught = $('coach').classList.contains('on'), open = !$('foe').classList.contains('on'), roof = this.pensKey ? board.offsetTop + board.offsetHeight + 7 : -6, placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const b of [...this.bubbles]) {
      b.left -= real; if (b.left <= 0) { this.drop(b); continue; } const p = b.at(); b.el.style.visibility = p.on ? '' : 'hidden'; if (!p.on) continue;
      const L = this.loaBox, under = (this.loaT > 0 || taught) && !this.pensKey && p.x + b.w / 2 > L.x && p.x - b.w / 2 < L.x + L.w ? L.foot + 5 : roof, side = p.y - b.h - 12 < under; const west = side && open && p.x < w * 0.45 && p.x - h * 0.08 - b.w > 4; b.el.classList.toggle('side', side); b.el.classList.toggle('west', west); // sát mép trên thì nép sang bên, không che mặt; người đứng bên trái thì nép về bên trái
      let x = west ? p.x - h * 0.08 - b.w : side ? Math.min(w - b.w - 10, p.x + h * 0.13) : Math.min(w - b.w - 10, Math.max(10, p.x - b.w / 2)), y = side ? Math.max(8, under, p.y + 4) : Math.min(h - b.h - 120, Math.max(8, p.y - b.h - 12)); // Hai bong bóng đè nhau: nhường lên trên, hết chỗ thì dạt sang bên của người nói
      for (const q of placed) if (x < q.x + q.w + 6 && x + b.w + 6 > q.x && y < q.y + q.h + 4 && y + b.h + 4 > q.y) { const up = q.y - b.h - 6; if (up >= Math.max(4, under)) y = up; else x = Math.min(w - b.w - 10, Math.max(10, p.x < q.x + q.w / 2 ? q.x - b.w - 8 : q.x + q.w + 8)); }
      placed.push({ x, y, w: b.w, h: b.h }); b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.el.style.setProperty('--tail', `${Math.max(-b.w / 2 + 22, Math.min(b.w / 2 - 22, p.x - x - b.w / 2)).toFixed(0)}px`);
    }
  }

  /** Bản đồ nhỏ: chấm cam là đội mình, chấm xanh là đối thủ. */
  map(m: Match, real: number): void {
    this.radarT -= real; if (this.radarT > 0) return; this.radarT = 0.1; const flip = this.me === 0 ? 1 : -1, g = this.radar, W = 264, H = 172, X = (x: number) => W / 2 + ((flip * x) / PITCH.hl) * (W / 2 - 10), Y = (z: number) => H / 2 + ((flip * z) / PITCH.hw) * (H / 2 - 10), star = m.pads[this.me]?.active ?? -1, other = m.pads[this.me === 0 ? 1 : 0]?.active ?? -1;
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(30,62,48,.72)'; g.strokeStyle = 'rgba(255,243,223,.8)'; g.lineWidth = 3; g.beginPath(); g.roundRect(5, 5, W - 10, H - 10, 10); g.fill(); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, 6); g.lineTo(W / 2, H - 6); g.moveTo(W / 2 + 18, H / 2); g.arc(W / 2, H / 2, 18, 0, 7); g.rect(5, H / 2 - 32, 28, 64); g.rect(W - 33, H / 2 - 32, 28, 64); g.stroke();
    for (const p of m.men) { const me = p.id === star, it = p.id === other; g.fillStyle = this.dots[p.side]; g.beginPath(); g.arc(X(p.x), Y(p.z), me ? 9 : it ? 8 : 6, 0, 7); g.fill(); if (me || it) { g.strokeStyle = me ? '#ffd23f' : '#fff3df'; g.lineWidth = me ? 4 : 3; g.stroke(); } }
    g.fillStyle = '#fff'; g.strokeStyle = '#22182c'; g.lineWidth = 2.5; g.beginPath(); g.arc(X(m.ball.x), Y(m.ball.z), 5.5, 0, 7); g.fill(); g.stroke();
  }

  private pensKey = '';
  /** Bảng chấm luân lưu: mỗi bên một hàng năm ô, đội của người cầm máy ở trên. Quá năm lượt thì trượt sang các lượt mới nhất. */
  pens(X: Pens | null, m: Match | null, us: Side): void {
    this.stage.classList.toggle('pens', X !== null); const key = X && m ? `${X.marks.map((a) => a.map(Number).join('')).join('|')}/${X.side}${X.stage === 'after' ? 1 : 0}${us}` : ''; if (key === this.pensKey) return; this.pensKey = key; const box = $('pens'); if (!X || !m) return; box.textContent = '';
    const n = Math.max(X.marks[0].length, X.marks[1].length, X.stage === 'after' ? 0 : X.marks[X.side].length + 1), from = Math.max(0, n - 5);
    for (const s of [us, us === 0 ? 1 : 0] as const) {
      const row = document.createElement('div'), name = document.createElement('b'), score = document.createElement('strong'); name.textContent = m.squads[s].short; name.style.background = TEAM[m.squads[s].id].color; score.textContent = String(X.score[s]); row.append(name);
      for (let i = from; i < from + 5; i++) { const e = document.createElement('i'), v = X.marks[s][i]; e.className = v === undefined ? (X.stage !== 'after' && s === X.side && i === X.marks[s].length ? 'now' : '') : v ? 'in' : 'out'; e.textContent = v === undefined ? '' : v ? '✓' : '✕'; row.append(e); } row.append(score); box.append(row);
    }
  }

  rest(title: string, go: string, m: Match, back: string | null, notes: [string, string][], us: Side = 0): void {
    const it: Side = us === 0 ? 1 : 0; $('restT').textContent = title; $('restGo').textContent = go; const X = m.pens, only = X !== null && m.half === 1 && m.clock === 0; $('restS').textContent = only ? `${X.score[us]} – ${X.score[it]}` : `${m.tally[us]} – ${m.tally[it]}`; $('restBack').classList.toggle('hide', !back); if (back) $('restBack').textContent = back; const list = $('restX'); list.textContent = ''; for (const [a, b] of notes) { const e = document.createElement('div'), x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; e.append(x, y); list.append(e); } list.classList.toggle('hide', !notes.length);
    const goals = m.scorers.map((s) => `${s.name} ${s.min}'`).join(' · '); $('restG').textContent = only ? 'Luân lưu' : X ? `Luân lưu ${X.score[us]} – ${X.score[it]}${goals ? ` · ${goals}` : ''}` : goals || 'Chưa có bàn nào. Lưới còn mới nguyên.'; const a = m.stats[us], b = m.stats[it], pc = Math.round((a.poss / Math.max(1, a.poss + b.poss)) * 100), box = $('restN'); box.textContent = ''; box.style.gridTemplateColumns = `repeat(${only ? 3 : 4}, 1fr)`;
    const took = (s: Side) => X!.marks[s].length, read = (s: Side) => X!.reads[s];
    for (const [n, t] of only ? ([['Đá vào', `${X.score[us]}/${took(us)} – ${X.score[it]}/${took(it)}`], ['Thủ môn cản', `${a.saves} – ${b.saves}`], ['Đoán đúng hướng', `${read(us)} – ${read(it)}`]] as const) : ([['Cú sút', `${a.shots} – ${b.shots}`], ['Thắng chạm trán', `${a.won} – ${b.won}`], ['Cản phá', `${a.saves} – ${b.saves}`], ['Giữ bóng', `${pc}% – ${100 - pc}%`]] as const)) { const e = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = n; y.textContent = t; e.append(x, y); box.append(e); }
    $('rest').classList.remove('hide');
  }
}
