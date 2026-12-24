import { paintFace, type Faces } from '../character/portrait.ts';
import { MOVES, PERSONA, RIVALS, SQUAD_BENGIO, type Duty, type TeamId } from '../data/squads.ts';
import { YEARBOOK } from '../data/yearbook.ts';
import { crest, TEAM } from './crest.ts';
import { $ } from './hud.ts';

const DUTY: Record<Duty, string> = { GK: 'Thủ môn', DF: 'Hậu vệ', MF: 'Tiền vệ', WG: 'Tiền đạo cánh', FW: 'Tiền đạo' };
const IDS: TeamId[] = ['bengio', 'gaxep', 'doiche', 'mothan', 'anhden', 'dinhthap'];
export interface AlbumHost { /** Chụp chân dung một người; đội khách thì dựng tạm rồi bỏ. */ snap: (team: TeamId, i: number) => Promise<Faces | null>; tap: () => void }

/** Trang Kỷ yếu: sáu trường, mỗi trường mười một khung ảnh, chạm vào ai thì hiện lời giới thiệu của người đó. */
export class Album {
  private readonly h: AlbumHost; private team: TeamId = 'bengio'; private at = 0; private run = 0; private readonly shots = new Map<string, Faces | null>(); private wink = 0;
  constructor(h: AlbumHost) {
    this.h = h; const tabs = $('albTabs'); for (const id of IDS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = id; b.setAttribute('aria-label', id === 'bengio' ? 'Bến Gió' : RIVALS[id].name); b.innerHTML = crest(id, 26); b.addEventListener('click', () => { h.tap(); this.show(id); }); tabs.append(b); }
    $('albDone').addEventListener('click', () => this.close()); $('album').addEventListener('click', (e) => { if (e.target === e.currentTarget) this.close(); });
  }
  open(): void { $('title').classList.add('under'); $('album').classList.remove('hide'); this.show(this.team); }
  close(): void { this.run++; clearInterval(this.wink); $('album').classList.add('hide'); $('title').classList.remove('under'); }

  private show(id: TeamId): void {
    this.team = id; const S = id === 'bengio' ? SQUAD_BENGIO : RIVALS[id], me = ++this.run; $('albT').textContent = `Kỷ yếu ${S.name}`; $('album').style.setProperty('--tone', TEAM[id].color); for (const b of $('albTabs').querySelectorAll<HTMLElement>('button')) { const on = b.dataset.v === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    const grid = $('albGrid'); grid.textContent = ''; S.men.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mug'; b.innerHTML = `<canvas class="face" width="144" height="144"></canvas><b>${c.name}</b><i>${c.num}</i>`; b.addEventListener('click', () => { this.h.tap(); this.pick(i); }); grid.append(b); }); grid.scrollTop = 0; this.pick(id === 'bengio' ? 0 : 8); void this.fill(me);
  }
  /** Chụp lần lượt, người đang xem được chụp trước. */
  private async fill(me: number): Promise<void> {
    const id = this.team, order = [this.at, ...Array.from({ length: 11 }, (_, i) => i).filter((i) => i !== this.at)];
    for (const i of order) { const k = `${id}${i}`; if (!this.shots.has(k)) { const f = await this.h.snap(id, i); this.shots.set(k, f); } if (me !== this.run) return; const c = $('albGrid').querySelectorAll('canvas')[i]; if (c) { paintFace(c, this.shots.get(k)?.plain); c.classList.add('in'); } if (i === this.at) this.portrait('plain'); }
  }
  private portrait(m: keyof Faces): void { const f = this.shots.get(`${this.team}${this.at}`); paintFace($<HTMLCanvasElement>('albFace'), f?.[m]); }
  private pick(i: number): void {
    this.at = i; const c = (this.team === 'bengio' ? SQUAD_BENGIO : RIVALS[this.team]).men[i]!, [bio, say] = YEARBOOK[this.team][i]!, P = PERSONA[c.persona]; $('albGrid').querySelectorAll('.mug').forEach((e, k) => e.classList.toggle('on', k === i));
    $('albName').textContent = `${c.name} ${c.num}`; $('albDuty').textContent = `${DUTY[c.duty]}${c.num === 10 ? ', đội trưởng' : ''}`; $('albTag').textContent = P.tag; $('albBio').textContent = bio; $('albSay').textContent = say; $('albMoves').textContent = c.moves.length ? `Chiêu: ${c.moves.map((m) => MOVES[m].name).join(', ')}` : 'Chưa có chiêu, chỉ có lòng nhiệt tình.';
    // Đổi nét mặt qua lại cho khung ảnh có hồn
    this.portrait('plain'); clearInterval(this.wink); let n = 0; this.wink = window.setInterval(() => { n++; this.portrait(n % 4 === 2 ? 'win' : n % 8 === 5 ? 'lose' : 'plain'); }, 900);
  }
}
