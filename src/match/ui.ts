import { BEATS, CMD_NAME, type Cmd, type Move } from '../data/squads.ts';
import { SHOT } from '../sim/match/shots.ts';
import type { Match } from '../sim/match/state.ts';
import { PITCH } from '../sim/constants.ts';
import { $ } from '../ui/hud.ts';

type Real = Exclude<Cmd, 'move'>;
/** Hình vẽ của từng lệnh, nét đơn trong khung 40 x 40. */
const ICON: Record<Real | 'move', string> = {
  dribble: 'M6 33c10 0 8-9 15-9s5-11 14-13M28 7l8 4-5 8M20 14a3 3 0 1 0 .1 0', meg: 'M12 5v30M28 5v30M4 28h30M29 22l7 6-7 6M12 5h16', flick: 'M5 30C8 4 30 4 34 24M28 20l6 6 4-8M20 27a5 5 0 1 0 .1 0',
  slide: 'M4 29h26l6-6M4 21h12M4 13h8M20 12a4 4 0 1 0 .1 0M20 20l6 9', clamp: 'M8 5c10 8 10 22 0 30M32 5c-10 8-10 22 0 30M20 16a4 4 0 1 0 .1 0', stand: 'M20 12v14M6 18h28M20 26l-9 10M20 26l9 10M20 4a4 4 0 1 0 .1 0',
  power: 'M4 28L32 12M22 9l11 2-4 11M4 18l8-4M10 34l9-5', chip: 'M5 31C10 3 27 5 32 25M26 20l6 7 5-8M5 35h30', fake: 'M5 20h7M16 20h5M25 20h3M27 12l8 8-8 8M10 8l6 6M16 8l-6 6',
  dive: 'M5 33L26 14M26 14l8-1M26 14l1-9M10 34l3-8M31 27a4 4 0 1 0 .1 0', stay: 'M15 9v22M25 9v22', rush: 'M6 10l10 10L6 30M20 10l10 10-10 10', move: 'M20 4l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z',
};
export interface CardSpec { cmd: Cmd; move?: Move | null; ready?: boolean; lock?: string }
interface Bubble { el: HTMLElement; at: () => { x: number; y: number; on: boolean }; left: number; id: number; w: number; h: number }

/** Toàn bộ lớp chữ và nút của trận đấu, tách khỏi phần dựng hình. */
export class MatchUi {
  private readonly stage = $('stage'); private readonly bubbles: Bubble[] = [];
  private readonly radar = $<HTMLCanvasElement>('radar').getContext('2d')!; private loaT = 0; private radarT = 0; private shown = { sc: '', clock: '', att: 2, sp: -1, tag: '' };
  onPick: (i: number) => void = () => {};
  constructor() {
    const L = 2 * Math.PI * 78, arc = (q: string, a: readonly [number, number]) => { const e = document.querySelector<SVGCircleElement>(`#gauge ${q}`)!; e.style.strokeDasharray = `${(a[1] - a[0]) * L} ${L}`; e.style.strokeDashoffset = String(-a[0] * L); };
    arc('.fine', SHOT.fine); arc('.sweet', SHOT.sweet);
    $('rules').innerHTML = (['dribble', 'meg', 'flick', 'slide', 'clamp', 'stand'] as Real[]).map((c) => `<li><b>${CMD_NAME[c]}</b><i>thắng</i>${CMD_NAME[BEATS[c]]}</li>`).join('');
  }
  open(on: boolean): void { this.stage.classList.toggle('match', on); this.stage.classList.remove('duel'); this.hideCards(); this.gauge(null); this.quiet(); this.shown = { sc: '', clock: '', att: 2, sp: -1, tag: '' }; $('loa').classList.remove('on'); $('foe').classList.remove('on'); $('tag').classList.remove('on'); if (!on) { $('pass').firstElementChild!.textContent = 'CHUYỀN'; $('shoot').firstElementChild!.textContent = 'SÚT'; } }
  score(a: number, b: number, min: number): void { const s = `${a} – ${b}`, c = `${min}'`; if (s !== this.shown.sc) { this.shown.sc = s; $('sc').textContent = s; } if (c !== this.shown.clock) { this.shown.clock = c; $('clock').textContent = c; } }
  spirit(v: number, need: number): void { const k = Math.round(v); if (k === this.shown.sp) return; this.shown.sp = k; const e = $('spirit'); (e.querySelector('i') as HTMLElement).style.transform = `scaleX(${k / 100})`; e.classList.toggle('full', k >= need); }
  /** Hai nút bên phải đổi chức năng theo việc đội mình có bóng hay không. */
  role(att: boolean): void { const k = att ? 1 : 0; if (k === this.shown.att) return; this.shown.att = k; $('pass').firstElementChild!.textContent = att ? 'CHUYỀN' : 'ÁP SÁT'; $('shoot').firstElementChild!.textContent = att ? 'SÚT' : 'ĐỔI'; }
  tag(text: string, x: number, y: number, on: boolean): void { const e = $('tag'); if (text !== this.shown.tag) { this.shown.tag = text; e.textContent = text; } e.classList.toggle('on', on); if (on) e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`; }

  loa(text: string, s = 4.6): void { $('loa').querySelector('span')!.textContent = text; $('loa').classList.add('on'); this.loaT = s; }
  get loaBusy(): boolean { return this.loaT > 0; }
  wipe(): void { const w = $('wipe'); w.classList.remove('on'); void w.offsetWidth; w.classList.add('on'); }
  duel(on: boolean, goal = false): void { this.stage.classList.toggle('duel', on); this.stage.classList.toggle('scored', goal); if (!on) { $('foe').classList.remove('on'); } }
  foe(name: string, tag: string, says: string): void { const f = $('foe'); f.querySelector('b')!.textContent = name; f.querySelector('em')!.textContent = tag; f.querySelector('p')!.innerHTML = says; f.classList.add('on'); }

  cards(list: CardSpec[]): void {
    const row = $('cards').querySelector('.row')!, born = performance.now(); row.textContent = '';
    list.forEach((c, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'pick' + (c.cmd === 'move' ? ' move' : ''); const real = c.cmd as Real, m = c.move, off = c.cmd === 'move' ? !m || !c.ready : !!c.lock;
      const name = c.cmd === 'move' ? (m?.name ?? 'Chưa có chiêu') : CMD_NAME[real], up = c.cmd === 'move' ? (m ? m.note : 'Cầu thủ này đá hiền') : c.lock ?? `Ăn ${CMD_NAME[BEATS[real]]}`, lo = c.cmd === 'move' ? (m ? (c.ready ? `Tốn ${m.cost} khí thế` : `Cần ${m.cost} khí thế`) : '') : c.lock ? '' : `Kỵ ${CMD_NAME[(Object.keys(BEATS) as Real[]).find((k) => BEATS[k] === real)!]}`;
      b.innerHTML = `<svg viewBox="0 0 40 40"><path d="${ICON[c.cmd]}"/></svg><b>${name}</b><small>${up}</small><small>${lo}</small>`; b.disabled = off;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.disabled || performance.now() - born < 380) return; // ngón cái còn đang giữ nút cũ thì chưa tính
         b.classList.add('hit'); this.onPick(i); }); row.append(b);
    });
    $('cards').classList.add('on'); this.time(1);
  }
  time(k: number): void { const i = $('cards').querySelector('.time i') as HTMLElement; i.style.transform = `scaleX(${Math.max(0, k)})`; i.style.background = k < 0.3 ? 'var(--coral)' : ''; }
  hideCards(): void { $('cards').classList.remove('on'); }
  versus(l: string, r: string, win: -1 | 0 | 1): void { const v = $('versus'), a = v.querySelector('.l')!, b = v.querySelector('.r')!; a.textContent = l; b.textContent = r; a.className = 'l' + (win > 0 ? ' won' : win < 0 ? ' lost' : ''); b.className = 'r' + (win < 0 ? ' won' : win > 0 ? ' lost' : ''); v.classList.remove('on'); void v.offsetWidth; v.classList.add('on'); }
  /** Vòng canh nhịp khi sút hoặc bắt bóng; null là ẩn. */
  gauge(k: number | null, label = 'CHẠM!', note = ''): void { const g = $('gauge'); g.classList.toggle('on', k !== null); if (k === null) { g.classList.remove('hit'); return; } $('hand').style.transform = `rotate(${(k * 360).toFixed(1)}deg)`; const b = g.querySelector('b')!, s = g.querySelector('span')!; if (b.textContent !== label) b.textContent = label; if (s.textContent !== note) s.textContent = note; }
  gaugeHit(): void { $('gauge').classList.add('hit'); }

  /** Bong bóng thoại bám theo đầu nhân vật. Mỗi người chỉ có một bong bóng. */
  say(id: number, text: string, s: number, at: Bubble['at'], kind: '' | 'yell' | 'tiny' = ''): void {
    if (!text) return; for (const b of this.bubbles) if (b.id === id) this.drop(b); while (this.bubbles.length > 3) this.drop(this.bubbles[0]!);
    const el = document.createElement('div'); el.className = `say ${kind}`; const box = document.createElement('div'), p = document.createElement('p'); p.textContent = text; box.append(p); el.append(box); $('talk').append(el); this.bubbles.push({ el, at, left: s, id, w: el.offsetWidth, h: el.offsetHeight });
  }
  private drop(b: Bubble): void { const i = this.bubbles.indexOf(b); if (i >= 0) this.bubbles.splice(i, 1); b.el.classList.add('out'); setTimeout(() => b.el.remove(), 200); }
  quiet(): void { for (const b of [...this.bubbles]) this.drop(b); }

  update(real: number, w: number, h: number): void {
    if (this.loaT > 0 && !this.stage.classList.contains('duel')) { this.loaT -= real; if (this.loaT <= 0) $('loa').classList.remove('on'); }
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const b of [...this.bubbles]) {
      b.left -= real; if (b.left <= 0) { this.drop(b); continue; } const p = b.at(); b.el.style.visibility = p.on ? '' : 'hidden'; if (!p.on) continue;
      const side = p.y - b.h - 12 < -6; b.el.classList.toggle('side', side); // sát mép trên thì nép sang bên, không che mặt
      let x = side ? Math.min(w - b.w - 10, p.x + h * 0.13) : Math.min(w - b.w - 10, Math.max(10, p.x - b.w / 2)), y = side ? Math.max(8, p.y + 4) : Math.min(h - b.h - 120, Math.max(8, p.y - b.h - 12)); for (const q of placed) if (x < q.x + q.w + 6 && x + b.w + 6 > q.x && y < q.y + q.h + 4 && y + b.h + 4 > q.y) y = Math.max(4, q.y - b.h - 6);
      placed.push({ x, y, w: b.w, h: b.h }); b.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.el.style.setProperty('--tail', `${Math.max(-b.w / 2 + 22, Math.min(b.w / 2 - 22, p.x - x - b.w / 2)).toFixed(0)}px`);
    }
  }

  /** Bản đồ nhỏ: chấm cam là đội mình, chấm xanh là đối thủ. */
  map(m: Match, real: number): void {
    this.radarT -= real; if (this.radarT > 0) return; this.radarT = 0.1; const g = this.radar, W = 264, H = 172, X = (x: number) => W / 2 + (x / PITCH.hl) * (W / 2 - 10), Y = (z: number) => H / 2 + (z / PITCH.hw) * (H / 2 - 10);
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(30,62,48,.72)'; g.strokeStyle = 'rgba(255,243,223,.8)'; g.lineWidth = 3; g.beginPath(); g.roundRect(5, 5, W - 10, H - 10, 10); g.fill(); g.stroke(); g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, 6); g.lineTo(W / 2, H - 6); g.moveTo(W / 2 + 18, H / 2); g.arc(W / 2, H / 2, 18, 0, 7); g.rect(5, H / 2 - 32, 28, 64); g.rect(W - 33, H / 2 - 32, 28, 64); g.stroke();
    for (const p of m.men) { const me = p.id === m.active; g.fillStyle = p.side === 0 ? '#ff7a55' : '#8f9bff'; g.beginPath(); g.arc(X(p.x), Y(p.z), me ? 9 : 6, 0, 7); g.fill(); if (me) { g.strokeStyle = '#ffd23f'; g.lineWidth = 4; g.stroke(); } }
    g.fillStyle = '#fff'; g.strokeStyle = '#22182c'; g.lineWidth = 2.5; g.beginPath(); g.arc(X(m.ball.x), Y(m.ball.z), 5.5, 0, 7); g.fill(); g.stroke();
  }

  rest(title: string, go: string, m: Match, back: boolean): void {
    $('restT').textContent = title; $('restGo').textContent = go; $('restS').textContent = `${m.tally[0]} – ${m.tally[1]}`; $('restBack').classList.toggle('hide', !back);
    $('restG').textContent = m.scorers.map((s) => `${s.name} ${s.min}'`).join(' · ') || 'Chưa có bàn nào. Lưới còn mới nguyên.'; const [a, b] = m.stats, pc = Math.round((a.poss / Math.max(1, a.poss + b.poss)) * 100), box = $('restN'); box.textContent = '';
    for (const [x, n, y] of [[a.shots, 'Cú sút', b.shots], [a.won, 'Thắng chạm trán', b.won], [a.saves, 'Cản phá', b.saves], [`${pc}%`, 'Giữ bóng', `${100 - pc}%`]] as const) for (const t of [x, n, y]) { const e = document.createElement('span'); e.textContent = String(t); box.append(e); }
    $('rest').classList.remove('hide');
  }
}
