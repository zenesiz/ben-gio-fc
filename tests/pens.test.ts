import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATCH, GUESS, LADDER, MIRROR, PERSONA, RIVALS, SPOT } from '../src/data/squads.ts';
import { makeRng } from '../src/sim/math.ts';
import { digest, pack, unpack } from '../src/sim/match/copy.ts';
import { kickoff, startPens, stepMatch } from '../src/sim/match/match.ts';
import { left, settled, verge } from '../src/sim/match/pens.ts';
import { makeMatch, winner, type Match, type Pens } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';
import { Bot } from '../tools/bot.ts';

const dt = 1 / 60, IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
const open = (seed: number, human: -1 | 0 | 2 = 2): Match => { const m = makeMatch(seed, { human, away: RIVALS[LADDER[seed % 5]!] }); kickoff(m, 0); startPens(m); return m; };
const sheet = (a: string, b: string, side: 0 | 1 = 0): Pens => { const f = (s: string) => [...s].map((c) => c === '1'), n = (s: string) => [...s].filter((c) => c === '1').length; return { stage: 'walk', t: 0, side, by: 0, order: [[], []], marks: [f(a), f(b)], score: [n(a), n(b)], last: null, kicks: [[0, 0, 0], [0, 0, 0]], dives: [[0, 0, 0], [0, 0, 0]], reads: [0, 0] }; };

test('luật tính luân lưu: dừng đúng lúc không gỡ nổi nữa, hết năm lượt thì đá từng cặp', () => {
  assert.equal(settled(sheet('', '')), false); assert.equal(settled(sheet('111', '00')), false, '3 – 0, đội kia còn ba lượt'); assert.equal(settled(sheet('111', '000')), true, '3 – 0, đội kia còn hai lượt'); assert.equal(settled(sheet('1110', '1100')), false);
  assert.equal(settled(sheet('11111', '1111')), false); assert.equal(settled(sheet('11111', '11110')), true); assert.equal(settled(sheet('11111', '11111')), false); assert.equal(settled(sheet('111111', '11111')), false, 'cái chết bất ngờ phải đủ cặp'); assert.equal(settled(sheet('111111', '111110')), true);
  assert.equal(left(sheet('110', ''), 0), 2); assert.equal(verge(sheet('11', '00')), null); assert.equal(verge(sheet('11', '000')), 'win'); assert.equal(verge(sheet('1111', '0111')), 'win'); assert.equal(verge(sheet('1111', '1111')), null); assert.equal(verge(sheet('11111', '1111', 1)), 'lose'); assert.equal(verge(sheet('11110', '1111', 1)), 'win');
});

test('hướng: trái phải đối nhau, thủ môn bay bên nào chặn đúng góc bên đó', () => {
  for (const c of [...SPOT, ...GUESS]) assert.equal(MIRROR[MIRROR[c]], c); for (const g of GUESS) assert.equal(CATCH[g], MIRROR[SPOT[GUESS.indexOf(g)]!]); for (const p of Object.values(PERSONA)) assert.ok(p.spot.length === 3 && p.leap.length === 3);
});

/** Ép hai bên chọn sẵn hướng và nhịp rồi xem kết quả một quả. */
const one = (seed: number, sc: number, kc: number, tap: [number, number]) => {
  const m = open(seed), s = m.pens!.side, k = s === 0 ? 1 : 0; let t = 0; while (m.pens!.marks[s].length === 0 && t < 20) { const S = m.shot; if (S?.stage === 'choose' && S.t > 0.1) { m.pads[s]!.pick = sc; m.pads[k]!.pick = kc; } if (S?.stage === 'wind' && S.t > 0.3) { m.pads[s]!.tap = tap[0]; m.pads[k]!.tap = tap[1]; } m.ev.length = m.events.length = 0; stepMatch(m, IDLE, dt); t += dt; } return { goal: m.pens!.marks[s][0]!, end: m.pens!.last!, m };
};
test('đoán trật hướng thì gần như chắc vào, đoán trúng thì hơn nhau ở nhịp canh', () => {
  const rate = (sc: number, kc: number, tap: [number, number]): number => { let n = 0; for (let k = 0; k < 120; k++) n += one(200 + k, sc, kc, tap).goal ? 1 : 0; return n / 120; };
  const open1 = rate(0, 0, [0.8, 0.8]), shut = rate(0, 2, [0.8, 0.8]), slow = rate(0, 2, [0.8, 0.1]), sloppy = rate(0, 0, [0.1, 0.8]), mid = rate(1, 1, [0.8, 0.8]);
  assert.ok(open1 > 0.93, `trật hướng ${open1}`); assert.ok(shut > 0.15 && shut < 0.5, `trúng hướng ${shut}`); assert.ok(slow > shut + 0.15, `thủ môn trễ nhịp ${slow}`); assert.ok(sloppy < 0.75, `sút hụt nhịp ${sloppy}`); assert.ok(mid < shut + 0.02, `giữa ${mid}`);
});
test('trật hướng thì không bao giờ có chuyện thủ môn bắt được', () => { for (let k = 0; k < 90; k++) { const r = one(600 + k, k % 3, [0, 0, 2][k % 3]!, [0.1, 0.8]); assert.ok(['goal', 'wide', 'post'].includes(r.end), r.end); } });

test('loạt luân lưu nào cũng có người thắng, bóng và người luôn ở đúng chỗ', () => {
  for (let k = 0; k < 24; k++) {
    const human = ([-1, 0, 2] as const)[k % 3]!, m = open(900 + k, human), r = makeRng(k), bots = [new Bot(0.5, r, 0, 0), new Bot(0.5, r, 0, 1)]; let t = 0, kicks = 0, last = -1;
    while (m.phase !== 'full' && t < 500) { m.ev.length = m.events.length = 0; stepMatch(m, human === 2 ? [bots[0]!.step(m, dt), bots[1]!.step(m, dt)] : human === 0 ? bots[0]!.step(m, dt) : IDLE, dt); t += dt; for (const e of m.ev) if (e.type === 'pen') { kicks++; assert.notEqual(e.side, last, 'hai bên phải đá xen kẽ'); last = e.side; } for (const p of m.men) assert.ok(Number.isFinite(p.x + p.z + p.heading) && Math.abs(p.x) < 58); }
    const X = m.pens!; assert.equal(m.phase, 'full'); assert.notEqual(winner(m), -1); assert.equal(kicks, X.marks[0].length + X.marks[1].length); assert.equal(X.score[0], X.marks[0].filter(Boolean).length); assert.deepEqual(m.tally, [0, 0], 'bàn luân lưu không tính vào tỉ số trận'); assert.ok(settled(X));
  }
});

test('chép loạt luân lưu giữa chừng sang máy khác: đá tiếp vẫn giống hệt', () => {
  const a = open(31), r = makeRng(5), bots = [new Bot(0.5, r, 0, 0), new Bot(0.5, r, 0, 1)], both = (): [Input, Input] => [{ ...bots[0]!.step(a, dt) }, { ...bots[1]!.step(a, dt) }], run = (m: Match, i: readonly [Input, Input]) => { m.ev.length = m.events.length = 0; stepMatch(m, i, dt); };
  for (let t = 0; t < 1300; t++) run(a, both()); const b = open(31); unpack(b, pack(a)); assert.equal(digest(b), digest(a)); for (let t = 0; t < 3000 && a.phase !== 'full'; t++) { const i = both(); for (const s of [0, 1] as const) { b.pads[s]!.pick = a.pads[s]!.pick; b.pads[s]!.tap = a.pads[s]!.tap; } run(a, i); run(b, i); assert.equal(digest(b), digest(a), `lệch sau ${t} bước`); }
});
