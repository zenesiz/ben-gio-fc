import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LADDER, RIVALS, type TeamId } from '../src/data/squads.ts';
import { BALL_R, DT } from '../src/sim/constants.ts';
import { makeRng } from '../src/sim/math.ts';
import { digest, pack, unpack } from '../src/sim/match/copy.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { PRANK, PRANK_OF, type PrankId } from '../src/sim/match/prank.ts';
import { makeMatch, type Match } from '../src/sim/match/state.ts';
import { Bot } from '../tools/bot.ts';

const IDLE = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false }, open = (venue: TeamId, seed = 5): Match => { const m = makeMatch(seed, { venue, away: RIVALS[venue === 'bengio' ? 'gaxep' : venue], halfLen: 150, stops: 'off' }); kickoff(m, 0); return m; };
const home = (id: PrankId): TeamId => (Object.keys(PRANK_OF) as TeamId[]).find((k) => PRANK_OF[k] === id)!;
/** Đá tới khi trò quậy bày ra, rồi thêm một lúc cho nó lên hết cỡ. */
const until = (id: PrankId, k = 0.9, seed = 5): Match => { const m = open(home(id), seed); m.prank!.due = 0; for (let i = 0; i < 6000 && !(m.prank!.on && m.prank!.k >= k && m.phase === 'play'); i++) { m.ev.length = m.events.length = 0; stepMatch(m, IDLE, DT); } assert.ok(m.prank!.on, `${id} không chịu bắt đầu`); return m; };
/** Đuổi hết mọi người ra xa, để quả bóng một mình với trò quậy. */
const alone = (m: Match, x: number, y: number, z: number, vx: number, vy = 0, vz = 0): void => { m.phase = 'play'; m.duel = m.shot = m.restart = null; m.passTo = -1; for (const p of m.men) { p.x = -50 + (p.id % 11) * 0.7; p.z = 32.5; p.lockout = 9; p.gag = null; p.act = 'move'; p.speed = 0; } Object.assign(m.ball, { x, y, z, vx, vy, vz, sx: 0, sy: 0, sz: 0, owner: -1, live: true, inNet: false }); };

test('sân nhà không có trò quậy, sân khách nào cũng có đúng một trò riêng', () => {
  assert.equal(open('bengio').prank, null); const ids = LADDER.map((id) => open(id).prank!.id); assert.equal(new Set(ids).size, 5); for (const id of LADDER) assert.equal(open(id).prank!.on, false);
});

test('mỗi hiệp có vài lần quậy, lần nào cũng tự kết thúc, và hết hiệp là dẹp', () => {
  for (const venue of LADDER) {
    const m = open(venue, 11), r = makeRng(4), b = new Bot(0.5, r, 0.5, 0); let on = 0, off = 0, long = 0, now = 0;
    for (let i = 0; i < 60000 && m.phase !== 'full'; i++) { m.ev.length = m.events.length = 0; stepMatch(m, b.step(m, DT), DT); for (const e of m.ev) if (e.type === 'prank') { if (e.what === 'start') { on++; now = 0; } if (e.what === 'end') off++; } if (m.prank!.on && m.phase === 'play') { now += DT; long = Math.max(long, now); } if (m.phase === 'half') { assert.equal(m.prank!.on, false); secondHalf(m); } }
    assert.equal(m.phase, 'full'); assert.equal(on, off, venue); assert.ok(on >= 2 && on <= 8, `${venue}: ${on} lần`); assert.ok(long < 45, `${venue}: có lần kéo dài ${long.toFixed(0)} giây`);
  }
});

test('hai máy cùng hạt giống thấy cùng một trò, chép trận giữa chừng vẫn chạy tiếp y hệt', () => {
  for (const venue of LADDER) {
    const a = open(venue, 21), b = open(venue, 21); a.prank!.due = b.prank!.due = 3; for (let i = 0; i < 900; i++) { stepMatch(a, IDLE, DT); stepMatch(b, IDLE, DT); a.ev.length = b.ev.length = a.events.length = b.events.length = 0; } assert.equal(digest(a), digest(b), venue);
    const c = open(venue, 99); unpack(c, pack(a)); assert.equal(c.prank!.id, a.prank!.id); assert.equal(digest(c), digest(a)); for (let i = 0; i < 1500; i++) { stepMatch(a, IDLE, DT); stepMatch(c, IDLE, DT); a.ev.length = c.ev.length = a.events.length = c.events.length = 0; } assert.equal(digest(c), digest(a), `${venue}: chép xong chạy lệch`);
  }
});

test('tàu chạy qua thì bóng đang lăn nảy lên khỏi mặt cỏ', () => {
  const m = until('train', 0.9); alone(m, -10, BALL_R, -6, 6); let top = 0; for (let i = 0; i < 90; i++) { stepMatch(m, IDLE, DT); top = Math.max(top, m.ball.y); } assert.ok(top > BALL_R + 0.03, `nảy cao nhất ${top.toFixed(2)}`);
});

test('gió giật đẩy bóng bổng đi xa hơn hẳn bóng sệt, theo đúng hướng gió', () => {
  const m = until('gust', 0.9), d = m.prank!.dir; alone(m, 0, 3, -6, 0, 7); for (let i = 0; i < 60; i++) stepMatch(m, IDLE, DT); const high = m.ball.x * d;
  const n = until('gust', 0.9); alone(n, 0, BALL_R, -6, 0); for (let i = 0; i < 60; i++) stepMatch(n, IDLE, DT); const low = n.ball.x * n.prank!.dir; assert.ok(high > 1.5, `bóng bổng chỉ bị đẩy ${high.toFixed(2)} m`); assert.ok(high > low * 2, `bổng ${high.toFixed(2)}, sệt ${low.toFixed(2)}`);
});

test('cỏ ướt thì bóng lăn xa hơn cỏ khô', () => {
  const roll = (wet: boolean): number => { const m = wet ? until('spray', 0.95) : open('bengio'); alone(m, -20, BALL_R, -6, 11); if (!wet) m.cool = 9; for (let i = 0; i < 180; i++) stepMatch(m, IDLE, DT); return m.ball.x + 20; }; const a = roll(true), b = roll(false); assert.ok(a > b + 1.2, `ướt ${a.toFixed(1)} m, khô ${b.toFixed(1)} m`);
});

test('bóng đập trúng trâu thì bật lại, trâu giật mình chạy nhanh hơn', () => {
  const m = until('buffalo', 1); for (let i = 0; i < 4000 && Math.abs(m.prank!.z) > 24; i++) stepMatch(m, IDLE, DT); const q = m.prank!; alone(m, q.x - 5, 0.6, q.z, 19, 1); let back = false, hit = false; const v = q.speed;
  for (let i = 0; i < 40; i++) { stepMatch(m, IDLE, DT); if (m.ball.vx < 0) back = true; if (m.ev.some((e) => e.type === 'prank' && e.what === 'hit')) hit = true; m.ev.length = 0; } assert.ok(back, 'bóng xuyên qua trâu'); assert.ok(hit); for (let i = 0; i < 90; i++) stepMatch(m, IDLE, DT); assert.ok(q.speed > v + 0.8, `trâu vẫn đi ${q.speed.toFixed(1)}`);
});

test('đang bứt tốc mà đâm vào trâu thì choáng, đi bộ chạm vào thì chỉ bị đẩy ra', () => {
  for (const fast of [true, false]) {
    const m = until('buffalo', 1); for (let i = 0; i < 4000 && Math.abs(m.prank!.z) > 24; i++) stepMatch(m, IDLE, DT); const q = m.prank!; alone(m, 40, BALL_R, -20, 0); const p = m.men[5]!; p.x = q.x - 1.4; p.z = q.z; p.heading = Math.PI / 2; p.speed = fast ? 7.6 : 2; p.immune = 0; p.aiX = q.x + 9; p.aiZ = q.z; p.aiFast = fast; p.aiLag = 9;
    stepMatch(m, IDLE, DT); for (let i = 0; i < 14 && !p.gag; i++) { p.speed = fast ? 7.6 : 2; p.heading = Math.PI / 2; stepMatch(m, IDLE, DT); } assert.equal(p.gag?.id ?? null, fast ? 'bonk' : null); assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 0.9, 'người chui vào bụng trâu');
  }
});

test('đang chờ chọn thẻ thì trò quậy cũng đứng yên', () => {
  const m = until('gust', 0.5), t = m.prank!.t; m.phase = 'duel'; m.duel = { a: 10, d: 13, user: 0, stage: 'choose', t: 0 } as unknown as Match['duel']; for (let i = 0; i < 30; i++) { m.duel!.stage = 'choose'; m.duel!.t = 0; stepMatch(m, IDLE, DT); m.phase = 'duel'; } assert.equal(m.prank!.t, t); assert.ok(PRANK.gust > 0);
});
