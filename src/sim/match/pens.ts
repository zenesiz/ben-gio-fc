import { PITCH, stepLength } from '../constants.ts';
import { makeBall, stepFreeBall } from '../ball.ts';
import { atan2, clamp01, hypot } from '../math.ts';
import { stepKick } from '../world.ts';
import { gkOf, SPOT_D, startPen } from './shots.ts';
import { cheer, dirOf, drop, foe, isGk, startGag, type Match, type Pens, type Side } from './state.ts';

/** Số lượt chính thức mỗi bên, thời gian đi bộ tới chấm phạt đền và thời gian mừng hoặc ôm đầu sau mỗi quả. */
export const PENS = { rounds: 5, walk: 1.5, after: 2.1 };
const IDLE = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };

/** Còn mấy lượt chính thức chưa đá. */
export const left = (X: Pens, s: Side): number => Math.max(0, PENS.rounds - X.marks[s].length);
/** Đã đủ phân thắng bại chưa. */
export function settled(X: Pens): boolean {
  const [a, b] = X.score; if (left(X, 0) === 0 && left(X, 1) === 0) return X.marks[0].length === X.marks[1].length && a !== b; return a > b + left(X, 1) || b > a + left(X, 0);
}
/** Quả sắp đá mà vào (hoặc hỏng) thì có kết thúc luôn không. */
export function verge(X: Pens): 'win' | 'lose' | null {
  const s = X.side, after = (goal: boolean): Pens => { const marks: [boolean[], boolean[]] = [[...X.marks[0]], [...X.marks[1]]], score: [number, number] = [...X.score]; marks[s].push(goal); if (goal) score[s]++; return { ...X, marks, score }; };
  return settled(after(true)) ? 'win' : settled(after(false)) ? 'lose' : null;
}

/** Bắt đầu loạt luân lưu: chân sút tốt đá trước, thủ môn đá sau cùng, hết lượt thì quay vòng. */
export function startPens(m: Match): void {
  const list = (s: Side): number[] => m.men.filter((p) => p.side === s).sort((a, b) => (isGk(a) ? 1 : 0) - (isGk(b) ? 1 : 0) || b.cap.sht - a.cap.sht || a.id - b.id).map((p) => p.id);
  const first: Side = m.rng() < 0.5 ? 0 : 1; for (const p of m.men) p.stam = Math.min(1, p.stam + 0.4);
  m.pens = { stage: 'walk', t: 0, side: first, by: -1, order: [list(0), list(1)], marks: [[], []], score: [0, 0], last: null, kicks: [[0, 0, 0], [0, 0, 0]], dives: [[0, 0, 0], [0, 0, 0]], reads: [0, 0] };
  for (const s of [0, 1] as const) cheer(m, s, Math.max(0, 45 - m.spirit[s])); m.duel = null; m.shot = null; m.restart = null; m.dog.on = false; m.dog.gone = true; up(m);
}

/** Gọi người kế tiếp lên: những người khác đứng thành hai hàng ở giữa sân, mặt hướng về khung thành đang đá. */
function up(m: Match): void {
  const X = m.pens!, s = dirOf(X.side), n = X.marks[X.side].length, o = X.order[X.side], p = m.men[o[n % o.length]!]!, g = gkOf(m, foe(X.side)), row: [number, number] = [0, 0];
  X.by = p.id; X.stage = 'walk'; X.t = 0; X.last = null; m.phase = 'pens'; m.phaseT = 0; drop(m); m.passTo = -1;
  for (const q of m.men) {
    q.gag = null; q.act = 'move'; q.kick = null; q.trick = null; q.tackle = null; q.wind = 0; q.speed = 0; q.lockout = 0; q.heading = atan2(s, 0); if (q === p || q === g) continue;
    if (isGk(q)) { q.x = s * 34; q.z = -17 * s; continue; } const k = row[q.side]++; q.x = s * (1.4 + (k % 2) * 0.5); q.z = (q.side === X.side ? 1 : -1) * (1.6 + k * 1.05);
  }
  p.x = s * (PITCH.hl - SPOT_D - 5.4); p.z = 0.5; g.x = s * (PITCH.hl - 0.45); g.z = 0; g.heading = atan2(-s, 0);
  Object.assign(m.ball, makeBall(s * (PITCH.hl - SPOT_D), 0)); m.ball.owner = -1; m.ball.live = false; for (const P of m.pads) if (P) { P.active = P.side === X.side ? p.id : g.id; P.pick = P.tap = -1; }
  if (left(X, 0) + left(X, 1) === 0 && X.marks[0].length === X.marks[1].length && X.marks[0].length === PENS.rounds) m.ev.push({ type: 'pens', what: 'sudden', side: X.side, by: p.id }); m.ev.push({ type: 'pens', what: 'walk', side: X.side, by: p.id });
}

export function stepPens(m: Match, dt: number): void {
  const X = m.pens!, p = m.men[X.by]!; X.t += dt;
  if (X.stage === 'walk') {
    // Thong thả bước tới chấm phạt đền, trong lúc cả hai bên nghĩ câu để khịa
    const s = dirOf(X.side), x0 = PITCH.hl - SPOT_D - 5.4, x1 = PITCH.hl - SPOT_D - 0.5, k = clamp01(X.t / (PENS.walk - 0.2)), nx = s * (x0 + (x1 - x0) * k), nz = 0.5 * (1 - k), v = hypot(nx - p.x, nz - p.z) / dt; p.x = nx; p.z = nz; p.speed = v; p.phase = (p.phase + (v * dt) / (2 * stepLength(v))) % 1; p.heading = atan2(s, 0);
    if (X.t >= PENS.walk) { X.stage = 'kick'; startPen(m, p); } return;
  }
  // Bóng lăn nốt, người đá trượt theo đà, rồi mới gọi người kế tiếp
  if (p.act === 'kick') stepKick(m, p, IDLE, dt); if (m.ball.owner < 0) stepFreeBall(m.ball, dt, m.events);
  if (X.t >= PENS.after) { if (settled(X)) { m.phase = 'full'; m.phaseT = 0; m.ev.push({ type: 'whistle', why: 'full' }); return; } X.side = foe(X.side); up(m); }
}

/** Quả vừa đá xong: ghi sổ, cho hai bên phản ứng. */
export function closePen(m: Match): void {
  const X = m.pens!, S = m.shot!, goal = S.end === 'goal', s = X.side, g = m.men[S.gk]!, p = m.men[S.by]!, d = dirOf(s), at = (z: number): 0 | 1 | 2 => (z === 0 ? 1 : z === -d ? 0 : 2);
  X.marks[s].push(goal); if (goal) X.score[s]++; X.kicks[s][at(S.bz)]++; X.dives[foe(s)][at(S.gz)]++; if (S.bz === S.gz) X.reads[foe(s)]++; X.last = S.end; X.stage = 'after'; X.t = 0; m.shot = null; m.phase = 'pens'; m.phaseT = 0; m.lastBy = S.end === 'save' || S.end === 'parry' ? g.id : p.id;
  cheer(m, goal ? s : foe(s), 9); if (goal) startGag(p, 'joy', 2.4); else { if (p.act === 'kick') { p.act = 'move'; p.kick = null; } p.speed = 0; startGag(p, 'palm', 2.4); if (S.end === 'save' || S.end === 'parry') { g.gag = null; startGag(g, 'joy', 2.4); } }
  for (const q of m.men) if (q !== p && q !== g && !isGk(q)) startGag(q, (q.side === s) === goal ? 'joy' : 'palm', 1.9); m.ev.push({ type: 'pen', side: s, by: p.id, goal, done: settled(X) });
}
