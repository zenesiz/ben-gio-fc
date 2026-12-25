import { paintFace, type Faces } from '../character/portrait.ts';
import { LADDER, MOVES, RIVALS, type RivalId, type TeamId } from '../data/squads.ts';
import type { Wrap } from '../match/show.ts';
import { VOICE } from '../match/voices.ts';
import { winner, type Level, type Match } from '../sim/match/state.ts';
import { crest, TEAM } from '../ui/crest.ts';
import { $ } from '../ui/hud.ts';
import { canLearn, decode, DRILLS, encode, hasLesson, homeSquad, learn, LESSON_PRICE, LESSONS, LOCKED, MAXLV, moveName, nameOf, newCup, nextSeason, priceOf, revive, rivalSquad, settle, train, type Cup } from './cup.ts';
import type { SkitId } from './skits.ts';

interface Host {
  read: () => string | null; write: (s: string) => void;
  /** Diễn tiểu phẩm ở nền khi vừa tập xong. */ act: (id: SkitId, say: string) => void;
  /** Chân dung một cầu thủ. */ snap: (team: TeamId, i: number) => Promise<Faces | null>;
  sound: (what: 'ok' | 'no' | 'tap') => void; play: () => void; home: () => void; /** Buổi tập mở thì máy quay chừa chỗ cho Hải diễn. */ stage: (on: boolean) => void;
}
const el = (tag: string, cls = '', html = ''): HTMLElement => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const show = (id: string, on: boolean): void => { $(id).classList.toggle('hide', !on); $('title').classList.toggle('under', !$('cup').classList.contains('hide') || !$('train').classList.contains('hide')); };

/** Màn Giải Mùa Hè: thang năm vòng, buổi tập, mã lưu. Luật nằm ở cup.ts, ở đây chỉ vẽ và nhận nút. */
export class CupScreen {
  cup: Cup; private readonly h: Host; private log = ''; private armed = 0;
  constructor(h: Host, level: Level) {
    this.h = h; this.cup = revive(h.read()) ?? newCup(level);
    $('cupGo').addEventListener('click', () => { if (this.cup.round >= 5) { nextSeason(this.cup); this.save(); h.sound('ok'); this.draw(); } else h.play(); });
    $('cupBack').addEventListener('click', () => { this.close(); h.home(); });
    $('toTrain').addEventListener('click', () => { h.sound('tap'); this.log = ''; show('train', true); show('cup', false); h.stage(true); this.drawTrain(); }); $('trainDone').addEventListener('click', () => { show('cup', true); show('train', false); h.stage(false); this.draw(); });
    $('toCode').addEventListener('click', () => { h.sound('tap'); this.drawCode(''); ($('codeIn') as HTMLInputElement).value = ''; show('code', true); }); $('codeDone').addEventListener('click', () => { show('code', false); this.draw(); });
    $('codeCopy').addEventListener('click', () => { const t = encode(this.cup), done = () => this.say('Đã chép mã. Dán vào ô Nạp mã ở máy kia.'); navigator.clipboard?.writeText(t).then(done).catch(() => this.pickText()); if (!navigator.clipboard) this.pickText(); });
    $('codeLoad').addEventListener('click', () => { const c = decode(($('codeIn') as HTMLInputElement).value); if (!c) { h.sound('no'); this.say('Mã chưa đúng. Kiểm tra lại từng nhóm bốn ký tự giúp mình.', true); return; } this.cup = c; this.save(); h.sound('ok'); this.drawCode('Đã nạp xong. Chơi tiếp thôi!'); this.draw(); });
    $('codeReset').addEventListener('click', () => { if (performance.now() - this.armed > 4000) { this.armed = performance.now(); $('codeReset').textContent = 'Bấm lần nữa để xóa hết tiến trình'; return; } this.armed = 0; this.cup = newCup(this.cup.level); this.save(); this.drawCode('Đã về vạch xuất phát.'); this.draw(); });
    const box = $('cupLevel'); for (const b of box.querySelectorAll<HTMLElement>('button')) b.addEventListener('click', () => { this.cup.level = b.dataset.v as Level; this.save(); this.draw(); });
  }
  get rival(): RivalId { return LADDER[Math.min(4, this.cup.round)]!; }
  get squads() { return { home: homeSquad(this.cup), away: rivalSquad(this.cup) }; }
  save(): void { this.h.write(JSON.stringify(this.cup)); }
  open(): void { show('cup', true); this.draw(); }
  close(): void { for (const id of ['cup', 'train', 'code']) show(id, false); this.h.stage(false); }

  /** Trận của giải vừa xong: ghi sổ, lưu, và soạn lời cho bảng kết quả. */
  finish(m: Match): Wrap {
    const c = this.cup, at = c.round, foe = RIVALS[LADDER[at]!].name, p = settle(c, m.tally[0], m.tally[1], winner(m) === 0); this.save();
    const notes: [string, string][] = [[`+${p.points} điểm tập`, p.parts.map(([a, b]) => `${a} +${b}`).join(', ')]];
    if (p.move) notes.push([`Mở chiêu ${moveName(p.move.move)}`, `${nameOf(p.move.who)}. ${p.move.why}`]); if (p.lesson >= 0) notes.push([`Có thể học lỏm ${moveName(LESSONS[p.lesson]!.move)}`, `${nameOf(LESSONS[p.lesson]!.who)} xin học, vào Buổi tập để dạy.`]);
    if (p.champion) return { title: 'Vô địch Giải Mùa Hè!', go: 'XEM LẠI GIẢI', notes: [['Cúp Trái Dừa Vàng', c.cups > 1 ? `Chiếc thứ ${c.cups}. Tủ trường sắp chật.` : 'Chiếc đầu tiên của trường Bến Gió.'], ...notes], champion: true };
    return p.win ? { title: `Thắng ${foe}! Vào vòng ${at + 2}`, go: 'TIẾP TỤC', notes } : { title: `Thua ${foe}, đá lại vòng ${at + 1}`, go: 'ĐÁ LẠI NGAY', back: 'Về giải đấu, đi tập thêm', notes };
  }

  private shown = '';
  /** Đội trưởng của trường sắp gặp; vô địch rồi thì là Hải đang cười. */
  private async mug(id: TeamId, i: number): Promise<void> {
    if (this.shown === id) return; this.shown = id; $('nextC').innerHTML = crest(id, 52); const f = await this.h.snap(id, i); if (!f || this.shown !== id) return;
    const c = document.createElement('canvas'); c.width = c.height = 144; c.className = 'face'; c.style.setProperty('--tone', TEAM[id].color); paintFace(c, id === 'bengio' ? f.win : f.plain); $('nextC').replaceChildren(c);
  }
  private draw(): void {
    const c = this.cup, over = c.round >= 5, id = this.rival, V = VOICE[id], R = RIVALS[id]; $('cupT').textContent = c.season ? `Giải Mùa Hè, mùa ${c.season + 1}` : 'Giải Mùa Hè';
    $('cupS').textContent = over ? `Đã nâng ${c.cups} chiếc Cúp Trái Dừa Vàng` : `Thắng ${c.won}, thua ${c.lost}. Tranh Cúp Trái Dừa Vàng`; $('cupGo').textContent = over ? 'MÙA MỚI' : 'VÀO TRẬN';
    const list = $('ladder'); list.textContent = ''; LADDER.forEach((r, i) => { const st = i < c.round ? 'done' : i === c.round ? 'now' : 'wait', log = c.log[i], e = el('li', st, `${crest(r, 30)}<b>${RIVALS[r].name}</b><span>${st === 'done' ? (log ? `Thắng ${log[0]} – ${log[1]}` : 'Đã thắng') : st === 'now' ? `Vòng ${i + 1}` : i === 4 ? 'Chung kết' : ''}</span>`); list.append(e); });
    if (over) { void this.mug('bengio', 0); $('nextT').textContent = 'Bến Gió vô địch!'; $('nextA').textContent = 'Cúp đang để ở quán chè bà Bảy. Đạt xin canh cúp mỗi đêm.'; $('nextH').textContent = 'Mùa mới: năm trường kia tập cả hè, khá hơn hẳn. Bạn giữ nguyên chỉ số và chiêu.'; }
    else { void this.mug(id, 8); $('nextT').textContent = `Vòng ${c.round + 1}: ${R.name}`; $('nextA').textContent = V.about; $('nextH').textContent = V.hint; }
    for (const b of $('cupLevel').querySelectorAll<HTMLElement>('button')) b.classList.toggle('on', b.dataset.v === c.level);
    const can = DRILLS.some((_, i) => (priceOf(c, i) ?? 999) <= c.points) || LESSONS.some((_, i) => canLearn(c, i) && c.points >= LESSON_PRICE); $('toTrain').textContent = `Buổi tập (${c.points} điểm)`; $('toTrain').classList.toggle('hot', can);
  }

  private drawTrain(): void {
    const c = this.cup; $('pts').textContent = String(c.points); $('trainLog').textContent = this.log || (c.points ? 'Chọn bài tập. Mỗi bậc cả đội khá lên một chút.' : 'Hết điểm rồi. Đá thêm trận nữa, thua cũng có điểm.');
    const box = $('drills'); box.textContent = ''; DRILLS.forEach((d, i) => {
      const p = priceOf(c, i), b = el('button', 'drillcard', `<span class="pips">${Array.from({ length: MAXLV }, (_, k) => `<i${k < c.lv[i]! ? ' class="on"' : ''}></i>`).join('')}</span><b>${d.name}</b><small>${d.note}</small><em>${d.what}</em><u>${p === null ? 'Đỉnh' : `${p} điểm`}</u>`) as HTMLButtonElement; b.type = 'button'; b.disabled = p === null || c.points < p;
      b.addEventListener('click', () => { const line = train(c, i); if (!line) { this.h.sound('no'); return; } this.save(); this.log = `${d.name}: ${line}`; this.h.act(d.id, d.say); this.drawTrain(); }); box.append(b);
    });
    const les = $('lessons'); les.textContent = ''; const rows: HTMLElement[] = [];
    LESSONS.forEach((l, i) => { const has = hasLesson(c, i), can = canLearn(c, i); if (!has && !can) return; const b = el('button', 'drillcard lesson', `<b>${nameOf(l.who)} học ${moveName(l.move)}</b><small>${l.note}</small><em>${MOVES[l.move].note}</em><u>${has ? 'Đã học' : `${LESSON_PRICE} điểm`}</u>`) as HTMLButtonElement; b.type = 'button'; b.disabled = has || c.points < LESSON_PRICE; b.style.setProperty('--tone', TEAM[l.from].color); b.addEventListener('click', () => { if (!learn(c, i)) { this.h.sound('no'); return; } this.save(); this.log = `${nameOf(l.who)} đã học xong ${moveName(l.move)}.`; this.h.act('learn', `${moveName(l.move)}! Dễ ợt!`); this.drawTrain(); }); rows.push(b); });
    if (rows.length) les.append(el('h3', '', 'Học lỏm trường bạn'), ...rows); const shut = LOCKED.filter((l) => c.season === 0 && c.round < l.round); if (shut.length) les.append(el('p', 'soon', `Sắp mở: ${shut.map((l) => `${moveName(l.move)} của ${nameOf(l.who)} (thắng vòng ${l.round})`).join(', ')}.`));
  }

  private drawCode(msg: string): void { $('codeNow').textContent = encode(this.cup); $('codeReset').textContent = 'Chơi lại từ đầu'; this.say(msg); }
  private say(t: string, bad = false): void { $('codeMsg').textContent = t; $('codeMsg').classList.toggle('bad', bad); }
  private pickText(): void { const r = document.createRange(); r.selectNodeContents($('codeNow')); const s = getSelection(); s?.removeAllRanges(); s?.addRange(r); this.say(document.execCommand('copy') ? 'Đã chép mã. Dán vào ô Nạp mã ở máy kia.' : 'Giữ vào dòng mã để chép.'); }
}
