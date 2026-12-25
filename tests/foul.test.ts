import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/sim/math.ts';
import { digest, pack, unpack } from '../src/sim/match/copy.ts';
import { inBox } from '../src/sim/match/ai.ts';
import { foul, FOUL, risk, sceneOf } from '../src/sim/match/foul.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { dirOf, isGk, makeMatch, type Match } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';
import { Bot } from '../tools/bot.ts';

const dt = 1 / 60, IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
/** Trận đang đá, bóng trong chân `a` của Bến Gió ở (x, z), kẻ xoạc là số 13 của đội khách. */
const scene = (seed: number, x: number, z: number, human: 0 | -1 = -1): Match => {
  const m = makeMatch(seed, { human, level: 'mid' }); kickoff(m, 0); m.phase = 'play'; const a = m.men[9]!, d = m.men[13]!; a.x = x; a.z = z; d.x = x - 0.8; d.z = z; m.ball.owner = 9; m.ball.x = x + 0.4; m.ball.z = z; return m;
};
const run = (m: Match, sec: number, stop: (m: Match) => boolean = () => false): number => { let t = 0; while (t < sec && !stop(m)) { m.ev.length = m.events.length = 0; stepMatch(m, { ...IDLE }, dt); t += dt; } return t; };

test('xoạc từ sau lưng dễ bị thổi hơn, chạm bóng trước thì dễ được bỏ qua', () => {
  assert.ok(risk(false, true) > risk(true, true) && risk(true, true) > risk(false, false) && risk(false, false) > risk(true, false));
});

test('lỗi giữa sân: thổi nhanh, đội bị phạm lỗi được bóng đúng chỗ rồi đá tiếp', () => {
  for (let k = 0; k < 20; k++) {
    const m = scene(100 + k, -5 + k * 0.7, -14 + k); const at = { x: m.men[9]!.x, z: m.men[9]!.z }; foul(m, m.men[13]!, m.men[9]!, false);
    assert.equal(m.restart!.kind, 'free'); assert.equal(m.restart!.side, 0); assert.equal(m.restart!.foul!.card, 0); assert.equal(sceneOf(m.restart!), FOUL.quick); assert.equal(m.phase, 'dead');
    const t = run(m, 9, (q) => q.phase === 'play'); assert.equal(m.phase, 'play'); assert.ok(t < 5, `chờ ${t.toFixed(1)}s`); assert.equal(m.lastSide, 0); assert.ok(Math.hypot(m.ball.x - at.x, m.ball.z - at.z) < 3); assert.equal(m.men[13]!.gag, null);
  }
});

test('lỗi trong vòng cấm là phạt đền; gần khung thành là sút phạt có hàng rào ba người', () => {
  for (let k = 0; k < 24; k++) {
    const pen = k % 2 === 0, m = scene(300 + k, pen ? 43 : 31, pen ? 4 : (k % 4 === 1 ? 7 : -8)); foul(m, m.men[13]!, m.men[9]!, true); assert.equal(m.restart!.kind, pen ? 'pen' : 'direct'); assert.equal(m.restart!.foul!.card, 1);
    run(m, 8, (q) => q.phase === 'shot'); const S = m.shot!; assert.ok(S && S.pen); assert.equal(m.men[S.by]!.side, 0); assert.equal(S.blockers.length, pen ? 0 : 3); assert.ok(isGk(m.men[S.gk]!));
    if (!pen) { for (const id of S.blockers) { const q = m.men[id]!, d = Math.hypot(q.x - m.ball.x, q.z - m.ball.z); assert.equal(q.side, 1); assert.ok(Math.abs(d - FOUL.wall) < 0.8, `hàng rào cách ${d.toFixed(1)}`); } assert.notEqual(S.wz, 0); }
    for (const q of m.men) if (q.id !== S.by && !isGk(q) && !S.blockers.includes(q.id)) { if (pen) assert.ok(!inBox(q.x, q.z, 1), 'có người đứng trong vòng cấm'); assert.ok(Math.hypot(q.x - m.ball.x, q.z - m.ball.z) > FOUL.wall - 0.6 || q.gag, 'đứng quá gần bóng'); }
    run(m, 14, (q) => q.phase !== 'shot'); assert.notEqual(m.phase, 'shot'); run(m, 14, (q) => q.phase === 'play' || q.phase === 'full'); for (const q of m.men) assert.notEqual(q.gag?.id, 'wall');
  }
});

test('hai lần có tên trong sổ thì ra góc sân đứng khoanh tay, đủ giờ lại vào đá', () => {
  const m = scene(7, 0, 0); foul(m, m.men[13]!, m.men[9]!, true); assert.equal(m.restart!.foul!.card, 1); run(m, 12, (q) => q.phase === 'play'); const a = m.men[9]!, d = m.men[13]!; a.x = 2; a.z = 3; d.x = 1.2; d.z = 3; foul(m, d, a, true); assert.equal(m.restart!.foul!.card, 2);
  run(m, FOUL.book + 0.1); assert.equal(d.gag?.id, 'punish'); assert.equal(m.phase, 'dead'); assert.ok(d.z < -34); const at = { x: d.x, z: d.z }; run(m, 6); assert.equal(d.gag?.id, 'punish'); assert.ok(Math.hypot(d.x - at.x, d.z - at.z) < 0.5, 'đang bị phạt mà chạy mất');
  run(m, 60, () => d.gag?.id !== 'punish'); assert.notEqual(d.gag?.id, 'punish'); run(m, 10, () => Math.abs(d.z) < 33); assert.ok(Math.abs(d.z) < 34); assert.equal(d.book, 0);
});

test('chạm màn hình thì bỏ qua màn hỏi tội, đá hai người thì phải cả hai cùng chạm', () => {
  for (const human of [0, 2] as const) for (const [x, card] of [[0, 1], [0, 2], [43, 1]] as const) {
    const wait = (skip: readonly number[]): number => { const m = makeMatch(77, { human, level: 'mid' }); kickoff(m, 0); m.phase = 'play'; const a = m.men[9]!, d = m.men[13]!; a.x = x; d.x = x - 0.8; a.z = d.z = 2; d.book = card - 1; m.ball.owner = 9; foul(m, d, a, true); const T = sceneOf(m.restart!), R = m.restart!; let t = 0; while (R.foul && m.restart === R && t < 12) { if (t > 0.2) for (const s of skip) if (m.pads[s]) m.pads[s]!.skip = true; m.ev.length = m.events.length = 0; stepMatch(m, { ...IDLE }, dt); t += dt; } if (card === 2) assert.equal(d.gag?.id, 'punish'); return t - T; };
    assert.ok(Math.abs(wait([])) < 0.05); assert.ok(wait([0, 1]) < -2); if (human === 2) assert.ok(Math.abs(wait([0])) < 0.05, 'mới một người chạm mà đã bỏ qua');
  }
});

test('đang điều khiển người bị phạt đứng thì được chuyển sang người khác', () => {
  const m = scene(9, 0, 0, 0); const d = m.men[4]!, a = m.men[19]!; m.ball.owner = 19; d.x = 1; d.z = 0; a.x = 0.4; a.z = 0; d.book = 1; m.pads[0]!.active = 4; foul(m, d, a, true); assert.equal(m.restart!.foul!.card, 2); assert.notEqual(m.pads[0]!.active, 4);
  for (let t = 0; t < 12; t += dt) { m.ev.length = m.events.length = 0; stepMatch(m, { ...IDLE }, dt); assert.ok(m.pads[0]!.active !== 4 || d.gag?.id !== 'punish', 'cầm trúng người đang bị phạt'); }
});

test('chép trận giữa màn hỏi tội và giữa quả sút phạt sang máy khác: đá tiếp vẫn giống hệt', () => {
  for (const [x, z] of [[0, 0], [43, 3], [30, 9]] as const) for (const at of [0.9, 4.6]) {
    const m = scene(41, x, z); foul(m, m.men[13]!, m.men[9]!, true); run(m, at); const c = makeMatch(1, { human: -1, level: 'mid' }); unpack(c, pack(m)); assert.equal(digest(c), digest(m)); for (let i = 0; i < 900; i++) { for (const q of [m, c]) { q.ev.length = q.events.length = 0; stepMatch(q, { ...IDLE }, dt); } } assert.equal(digest(c), digest(m), `(${x}, ${z}) từ giây ${at}`);
  }
});

test('trận nào cũng đá hết dù có thổi phạt, đủ cả ba kiểu phạt, không ai văng khỏi sân', () => {
  const kinds: Record<string, number> = {}; let n = 0;
  for (let k = 0; k < 30; k++) {
    const m = makeMatch(900 + k, { human: 2, level: 'mid', halfLen: 120 }), r = makeRng(k), bots = [new Bot(0.5, r, 0.6, 0), new Bot(0.5, r, 0.6, 1)] as const; kickoff(m, 0); let t = 0;
    while (m.phase !== 'full' && t < 900) { m.ev.length = m.events.length = 0; stepMatch(m, [bots[0].step(m, dt), bots[1].step(m, dt)], dt); t += dt; for (const e of m.ev) if (e.type === 'foul') { kinds[e.kind] = (kinds[e.kind] ?? 0) + 1; n++; assert.notEqual(m.men[e.by]!.side, m.men[e.on]!.side); const s = dirOf(m.men[e.on]!.side); if (e.kind === 'pen') assert.ok(m.restart!.x * s > 30); } if (m.phase === 'half') secondHalf(m); }
    assert.equal(m.phase, 'full'); for (const p of m.men) assert.ok(Math.abs(p.x) < 58 && Math.abs(p.z) < 39);
  } assert.ok(kinds['free']! > 0 && kinds['pen']! > 0 && kinds['direct']! > 0, JSON.stringify(kinds)); assert.ok(n / 30 < 8, `mỗi trận ${(n / 30).toFixed(1)} lần thổi`);
});
