import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Lesson, type LessonKit, type Names } from '../src/match/lesson.ts';
import { DT } from '../src/sim/constants.ts';
import { stepMatch } from '../src/sim/match/match.ts';
import { makeMatch, type Match } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';

const NAMES: Names = { touch: true, run: 'Kéo cần', sprint: 'Kéo hết cỡ', pass: 'chạm CHUYỀN', through: 'Chạm CHỌC KHE', press: 'Giữ ÁP SÁT', slide: 'bấm XOẠC', shoot: 'Giữ SÚT', trick: 'Vuốt nhanh' };
const IDLE = (): Input => ({ mx: 0, mz: 0, sprint: false, shoot: false, pass: false, through: false, lob: false, mod: false, curl: false, slide: false, swap: false, call: false, keeper: false, fx: 0, fz: 0, fn: 0, two: false });
interface Run { m: Match; L: Lesson; log: string[]; done: () => boolean; secs: () => number; go: (sec: number, play?: (i: Input) => void) => void }

/** Dựng lớp học không cần hình: ghi lại lời người dạy theo từng chiêu. */
function school(two = false, seed = 5): Run {
  const m = makeMatch(seed, { level: 'easy', stops: 'full' }); m.phase = 'play'; const log: string[] = []; let over = false, t = 0, fn = 0;
  const kit: LessonKit = { names: () => NAMES, two: () => two, coach: (text, mood, at) => { log.push(`${at}${mood} ${text}`); }, cue: () => {}, mark: () => {}, say: () => {}, wipe: () => {}, hush: () => {}, ding: () => {}, end: () => { over = true; } };
  const L = new Lesson(m, kit); L.start();
  return { m, L, log, done: () => over, secs: () => t, go: (sec, play) => { for (let n = Math.round(sec / DT); n > 0 && !over; n--) { const i = IDLE(); i.fn = fn; play?.(i); fn = i.fn ?? fn; stepMatch(m, L.before(i), DT); const ev = m.ev.splice(0); m.events.length = 0; L.after(ev); t += DT; } } };
}
/** Một người học làm đúng lời: đẩy cần về phía mốc và bấm đúng nút của chiêu đang học. */
function pupil(R: Run, off: Partial<Record<number, boolean>> = {}): (i: Input) => void {
  let at = -1, t = 0, hold = 0, last = -9;
  return (i) => {
    const { m, L } = R, k = two(R) && L.step >= 3 ? L.step + 1 : L.step, me = m.men[m.pads[0]!.active]!, to = (x: number, z: number, s = false) => { const d = Math.hypot(x - me.x, z - me.z) || 1; i.mx = (x - me.x) / d; i.mz = (z - me.z) / d; i.sprint = s; }, near = (id: number) => Math.hypot(m.men[id]!.x - me.x, m.men[id]!.z - me.z), P = L as unknown as { spot: { x: number; z: number }; at: string; t: number };
    if (P.at !== 'do') { hold = 0; last = -9; return; } if (k !== at) { at = k; t = 0; } t += DT; const wrong = off[k] === true;
    if (k <= 1) to(P.spot.x, P.spot.z, k === 1 && !wrong); if (k === 2) { if (wrong) { i.mx = -1; i.mz = 1; } else to(m.men[8]!.x, m.men[8]!.z); i.pass = P.t > 0.7 && P.t < 0.8; } if (k === 3) { to(m.men[9]!.x + 6, m.men[9]!.z); i.through = P.t > 0.7 && P.t < 0.95; }
    if (k === 4) { to(m.men[14]!.x, m.men[14]!.z); if ((wrong ? P.t > 0.4 : near(14) < 2.3) && P.t - last > 0.6) { i.fx = 0.3; i.fz = 1; i.fn = (i.fn ?? 0) + 1; last = P.t; off[k] = false; } } if (k === 5) { to(m.men[14]!.x, m.men[14]!.z); i.pass = true; i.slide = near(14) < 2.1 && Math.floor(P.t * 4) % 2 === 0; }
    if ((k === 6 || k === 7) && m.duel?.stage === 'choose' && m.duel.t > 0.3 && !m.duel.ac) { m.pads[0]!.pick = wrong ? 2 : k === 6 ? 1 : 0; off[k] = false; }
    if (k === 8) { i.mx = 1; if (P.t > 0.5) { hold += DT; const until = wrong ? 0.1 : 0.62; i.shoot = hold < until; if (wrong && hold > until) off[k] = false; } }
  };
}
const two = (R: Run): boolean => R.L.count === 8;
const kept = new Map<Run, (i: Input) => void>(), pupilOf = (R: Run): ((i: Input) => void) => { if (!kept.has(R)) kept.set(R, pupil(R)); return kept.get(R)!; };

test('làm đúng lời thì học xong cả chín chiêu, chưa tới 90 giây', () => {
  const R = school(); R.go(90, pupil(R)); assert.ok(R.done(), R.log.join('\n')); assert.equal(R.L.count, 9); assert.ok(R.secs() < 60, `${R.secs()}`); assert.ok(!R.log.some((l) => /^\d+bad/.test(l)), R.log.join('\n'));
});
test('bố cục gọn hai nút không có chọc khe và xoạc thì không dạy hai món đó', () => { const R = school(true); R.go(90, pupil(R)); assert.equal(R.L.count, 8); assert.ok(R.done(), R.log.join('\n')); assert.ok(!R.log.some((l) => /CHỌC KHE|XOẠC/i.test(l)), R.log.join('\n')); });
test('làm sai thì được nói vì sao rồi cho làm lại', () => {
  const R = school(); R.go(160, pupil(R, { 4: true, 6: true, 7: true, 8: true })); assert.ok(R.done(), R.log.join('\n')); const bad = R.log.filter((l) => /^\d+bad/.test(l));
  for (const s of ['Sớm quá', 'Chưa đúng thẻ', 'Chưa đúng. Tìm', 'Nhẹ quá']) assert.ok(bad.some((l) => l.includes(s)), `${s}\n${bad.join('\n')}`);
});
test('đứng im thì bài cứ đợi, không tự trôi và không ai cướp bóng', () => {
  const R = school(); R.go(75); assert.equal(R.L.step, 0); assert.equal(R.m.ball.owner, 0); assert.ok(R.m.clock <= DT + 1e-9, 'đồng hồ phải đứng yên'); assert.ok(!R.done());
});
test('hạt giống nào cũng qua được: chiêu đúng là chắc ăn', () => { for (let s = 1; s <= 25; s++) { const R = school(false, s * 7919); R.go(90, pupil(R)); assert.ok(R.done(), `hạt ${s}\n${R.log.join('\n')}`); } });
test('nút chưa học tới thì bấm cũng như không', () => {
  const R = school(); R.go(20, (i) => { i.shoot = i.pass = i.slide = i.through = true; i.lob = i.keeper = i.swap = true; }); assert.equal(R.L.step, 0); assert.equal(R.m.ball.owner, 0); assert.equal(R.m.shot, null);
});
test('bấm nút chưa học tới thì được trả lời, rồi lời dặn cũ quay lại', () => {
  const R = school(); R.go(1.2); const said = R.log.length; R.go(0.3, (i) => { i.shoot = i.swap = true; }); assert.match(R.log.at(-1)!, /^0bad Nút đó học sau/); assert.equal(R.log.length, said + 1, 'giữ nút thì chỉ nhắc một lần'); R.go(2.4); assert.match(R.log.at(-1)!, /^0do /); assert.equal(R.L.step, 0);
});
test('nút có hai việc thì việc nào đang học cũng không bị nhắc', () => { const R = school(); R.go(60, (i) => { pupilOf(R)(i); if (i.slide) i.lob = true; }); assert.ok(!R.log.some((l) => l.includes('học sau')), R.log.join('\n')); });
test('trận thường không dính luật của bài nhập môn', () => { assert.equal(makeMatch(3).tutor, false); });
