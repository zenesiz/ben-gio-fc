import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ATK, BEATS, DEF, KEEP, MOVES, PERSONA, SHOTS, SQUAD_BENGIO, SQUAD_GAXEP, type Cmd } from '../src/data/squads.ts';
import { makeRng } from '../src/sim/math.ts';
import { kickoff, maxStops, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { makeMatch, type Level, type Match, type MatchEvent } from '../src/sim/match/state.ts';
import { startDuel } from '../src/sim/match/duel.ts';
import { startShot } from '../src/sim/match/shots.ts';
import type { Input } from '../src/sim/types.ts';
import { Bot } from '../tools/bot.ts';

const IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false }, dt = 1 / 60;
function whole(m: Match, input: () => Input, each?: (ev: MatchEvent[]) => void): number {
  kickoff(m, 0); let t = 0;
  while (m.phase !== 'full' && t < 1500) { m.ev.length = 0; m.events.length = 0; stepMatch(m, input(), dt); t += dt; each?.(m.ev); if (m.phase === 'half') secondHalf(m); assert.ok(Number.isFinite(m.ball.x + m.ball.y + m.ball.z), 'bóng hỏng số'); }
  assert.equal(m.phase, 'full', `trận không kết thúc sau ${t.toFixed(0)} giây`); return t;
}

test('khắc chế ba lệnh khép vòng: mỗi lệnh thắng một, thua một', () => {
  for (const [a, b] of [[ATK, DEF], [SHOTS, KEEP]] as const) for (const [x, y] of [[a, b], [b, a]] as const) for (const c of x as readonly Exclude<Cmd, 'move'>[]) {
    assert.ok((y as readonly Cmd[]).includes(BEATS[c])); assert.equal((y as readonly Exclude<Cmd, 'move'>[]).filter((o) => BEATS[o] === c).length, 1);
  }
});

test('hai đội đủ 11 người, một thủ môn đúng chỗ, chiêu có thật', () => {
  for (const [s, gk] of [[SQUAD_BENGIO, 1], [SQUAD_GAXEP, 0]] as const) {
    assert.equal(s.men.length, 11); assert.equal(new Set(s.men.map((c) => c.num)).size, 11); assert.deepEqual(s.men.map((c, i) => (c.duty === 'GK' ? i : -1)).filter((i) => i >= 0), [gk]);
    for (const c of s.men) { assert.ok(PERSONA[c.persona]); for (const v of c.moves) assert.ok(MOVES[v]); }
  }
});

test('máy đá với máy: 30 trận trọn vẹn, trung bình 2 đến 5 bàn, bóng không kẹt', () => {
  let goals = 0;
  for (let k = 0; k < 30; k++) {
    const m = makeMatch(300 + k, { human: -1 }); let still = 0, x = 0, z = 0;
    whole(m, () => IDLE, () => { if (m.phase !== 'play' || Math.hypot(m.ball.x - x, m.ball.z - z) > 1.2) { x = m.ball.x; z = m.ball.z; still = 0; } else still += dt; assert.ok(still < 9, `trận ${k}: bóng nằm im 9 giây ở ${x.toFixed(0)}, ${z.toFixed(0)}`); });
    goals += m.tally[0] + m.tally[1]; for (const p of m.men) assert.ok(Math.abs(p.x) < 58 && Math.abs(p.z) < 38);
  }
  assert.ok(goals / 30 > 2 && goals / 30 < 5, `trung bình ${(goals / 30).toFixed(2)} bàn`);
});

test('người chơi giả ở ba độ khó: luôn cầm người bên mình, số pha dừng hình có giới hạn', () => {
  for (const level of ['easy', 'mid', 'hard'] as Level[]) for (let k = 0; k < 4; k++) {
    const m = makeMatch(70 + k, { level }), bot = new Bot(0.5, makeRng(k + 1)); let stops = 0;
    whole(m, () => bot.step(m, dt), (ev) => { assert.equal(m.men[m.pads[0]!.active]!.side, 0); for (const e of ev) if (e.type === 'duel' && e.user) stops++; });
    assert.ok(stops <= maxStops(m) * 2, `${stops} pha dừng`);
  }
});

test('bấm loạn xạ hoặc bỏ máy đó đều không làm treo trận', () => {
  for (const wild of [true, false]) {
    const m = makeMatch(9), r = makeRng(3);
    whole(m, () => { if (!wild) return IDLE; m.pads[0]!.pick = Math.floor(r() * 5) - 1; if (r() < 0.1) m.pads[0]!.tap = r(); return { mx: r() * 2 - 1, mz: r() * 2 - 1, sprint: r() < 0.5, shoot: r() < 0.3, pass: r() < 0.3 }; });
  }
});

test('đoán đúng ý thì dễ thắng hơn hẳn đoán sai', () => {
  const win = (right: boolean): number => {
    let n = 0;
    for (let k = 0; k < 160; k++) {
      const m = makeMatch(500 + k, { level: 'mid' }); kickoff(m, 0); m.phase = 'play'; m.ball.owner = 0; m.spirit = [0, 0]; const a = m.men[0]!, d = m.men[13]!; a.x = 0; a.z = 0; d.x = 1.4; d.z = 0; startDuel(m, a, d, 0);
      let i = 0; while (m.duel && m.duel.stage !== 'act' && i++ < 600) { if (m.duel.stage === 'choose') { const dc = m.duel.dc as Exclude<Cmd, 'move'>; m.pads[0]!.pick = ATK.findIndex((c) => (right ? BEATS[c] === dc : BEATS[dc] === c)); } stepMatch(m, IDLE, dt); }
      if (m.duel?.win === 'a') n++;
    }
    return n / 160;
  };
  const good = win(true), bad = win(false); assert.ok(good > 0.7 && bad < 0.3, `đúng ${good.toFixed(2)}, sai ${bad.toFixed(2)}`);
});

test('mọi kiểu cú sút đều kết thúc và trả trận về trạng thái bình thường', () => {
  const seen = new Set<string>();
  for (let k = 0; k < 240; k++) {
    const m = makeMatch(900 + k, { human: k % 3 === 0 ? 0 : -1 }); kickoff(m, 0); m.phase = 'play'; const p = m.men[k % 2 ? 0 : 10]!; p.x = 30 + (k % 17); p.z = (k % 21) - 10; m.ball.owner = p.id; m.ball.x = p.x + 0.5; m.ball.z = p.z; m.spirit = [k % 2 ? 100 : 0, k % 5 ? 0 : 100]; startShot(m, p); let t = 0;
    while ((m.phase as string) === 'shot' && t < 16) { const P = m.pads[0]; if (P && m.shot!.stage === 'choose' && t > 0.6) P.pick = k % 4; if (P && m.shot!.stage === 'wind' && m.shot!.t > 0.8) P.tap = 0.8; m.ev.length = 0; m.events.length = 0; stepMatch(m, IDLE, dt); t += dt; for (const e of m.ev) if (e.type === 'end') seen.add(e.end); if ((m.phase as string) === 'goal') seen.add('goal'); }
    assert.ok(t < 12, `cú sút ${k} kéo dài ${t.toFixed(1)} giây`);
  }
  for (const e of ['goal', 'save', 'parry', 'wide']) assert.ok(seen.has(e), `chưa thấy ${e}`);
});

test('cùng hạt giống thì cả trận giống hệt', () => {
  const run = () => { const m = makeMatch(77, { human: -1, halfLen: 60 }); whole(m, () => IDLE); return JSON.stringify([m.tally, m.men.map((p) => [p.x, p.z]), m.stats]); };
  assert.equal(run(), run());
});

test('hiệp phụ kéo dài: thủ môn mỏi tay dần nên cùng một cú sút càng về sau càng dễ vào', () => {
  const rate = (extras: number): number => { let goals = 0; for (let k = 0; k < 160; k++) { const m = makeMatch(7000 + k, { human: -1, golden: true, halfLen: 60 }); kickoff(m, 0); m.extras = extras; m.phase = 'play'; const p = m.men[0]!; p.x = 38; p.z = 1; m.ball.owner = 0; startShot(m, p); for (let t = 0; t < 8 && (m.phase as string) === 'shot'; t += 1 / 60) { stepMatch(m, { mx: 0, mz: 0, sprint: false, shoot: false, pass: false }, 1 / 60); if (m.tally[0] > 0) break; } goals += m.tally[0]; } return goals / 160; };
  const one = rate(1), three = rate(3), five = rate(5); assert.ok(three > one + 0.1 && five > three, `hiệp phụ 1: ${one}, 3: ${three}, 5: ${five}`);
});
