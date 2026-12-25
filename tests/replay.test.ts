import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/sim/math.ts';
import { Tape, type Cell } from '../src/match/replay.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { CHEER, makeMatch, type Match } from '../src/sim/match/state.ts';
import { Bot } from '../tools/bot.ts';

const dt = 1 / 60;
/** Đá một trận bằng người chơi giả, ghi băng y như game làm; mỗi bàn thắng thì gọi `f` lúc tới giờ chiếu lại. */
const film = (seed: number, half: number, f: (m: Match, tape: Tape) => void): Match => {
  const m = makeMatch(seed, { human: 0, level: 'mid', halfLen: half }), bot = new Bot(0.7, makeRng(seed), 0.6), tape = new Tape(22); kickoff(m, 0); let shown = false;
  for (let t = 0; m.phase !== 'full' && t < 900; t += dt) { m.ev.length = m.events.length = 0; stepMatch(m, bot.step(m, dt), dt); const hits = m.events.splice(0); tape.push(m, hits, () => null, () => 'neutral'); if (m.phase !== 'goal') shown = false; else if (!shown && m.phaseT >= CHEER.joy) { shown = true; f(m, tape); } if (m.phase === 'half') secondHalf(m); } return m;
};

test('bàn nào cũng dựng được phim: bóng đi từ ngoài sân vào lưới, liền mạch, không dính cảnh đứng chờ', () => {
  let goals = 0, films = 0;
  for (let k = 0; k < 14; k++) film(60 + k, 130, (m, tape) => {
    goals++; const R = tape.clip(m); if (!R) return; films++; assert.ok(R.speed > 5 && R.speed < 220, `bóng bay ${R.speed} km/giờ`); assert.ok(R.dist >= 0 && R.dist < 80); let was: Cell | null = null, leg = -1, frames = 0, deep = 0;
    for (let t = 0; t < CHEER.end - CHEER.joy; t += 1 / 50) {
      R.seek(t); const [a, b, f] = R.pair; assert.ok(f >= 0 && f <= 1); for (const c of [a, b]) for (const p of c.men) assert.ok(Number.isFinite(p.x + p.z + p.heading + p.phase));
      if (R.leg === leg && was) assert.ok(Math.hypot(a.ball.x - was.ball.x, a.ball.z - was.ball.z) < 2.2, 'bóng nhảy cóc giữa phim'); was = a; leg = R.leg; frames++; deep = Math.max(deep, a.ball.x * R.end);
    } assert.equal(leg, 1); assert.ok(frames > 200); assert.ok(deep > 52.5, `phim hết mà bóng mới tới ${deep.toFixed(1)}`);
  });
  assert.ok(goals > 14, `mới có ${goals} bàn`); assert.ok(films / goals > 0.95, `${films}/${goals} bàn có phim`);
});

test('bấm bỏ qua: trận tua tới lúc giao bóng, phim đứng lại ở khung hình cũ', () => {
  let done = 0; film(61, 130, (m, tape) => { const R = tape.clip(m)!; if (!R) return; R.seek(1); const at = R.now; m.pads[0]!.skip = true; const t = m.phaseT; stepMatch(m, { mx: 0, mz: 0, sprint: false, shoot: false, pass: false }, dt); assert.ok(m.phaseT - t > 3); R.seek(m.phaseT - CHEER.joy); assert.equal(R.now, at); assert.equal(R.dt, 0); done++; }); assert.ok(done > 0);
});

test('hai góc quay đổi theo từng bàn cho đỡ nhàm', () => {
  const seen = new Set<string>(); for (let k = 0; k < 10; k++) film(80 + k, 130, (m, tape) => { const R = tape.clip(m); if (!R) return; for (let t = 0; t < 3; t += 0.1) { R.seek(t); seen.add(R.take); } }); assert.ok(seen.size >= 4, [...seen].join(', '));
});
