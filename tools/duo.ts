/** Cho hai người chơi giả ngang tay đá với nhau để cân sức các trường: node tools/duo.ts <số trận> [giây mỗi hiệp] [tay nghề] [thao tác nâng cao] [full|few|off] [trường] */
import { LADDER, RIVALS, SQUAD_BENGIO } from '../src/data/squads.ts';
import { even } from '../src/data/even.ts';
import { makeRng } from '../src/sim/math.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { makeMatch, winner, type StopMode } from '../src/sim/match/state.ts';
import { Bot } from './bot.ts';
const N = Number(process.argv[2] ?? 60), half = Number(process.argv[3] ?? 90), skill = Number(process.argv[4] ?? 0.6), pro = Number(process.argv[5] ?? 0.5), stops = (process.argv[6] ?? 'full') as StopMode, dt = 1 / 60;
for (const foe of LADDER.filter((f) => !process.argv[7] || f === process.argv[7])) {
  let w = 0, extra = 0, g0 = 0, g1 = 0, duel = 0, shot = 0, time = 0, hang = 0, shoot = 0; const [home, away] = even(SQUAD_BENGIO, RIVALS[foe]);
  for (let k = 0; k < N; k++) {
    const m = makeMatch(4000 + k, { human: 2, halfLen: half, home, away, stops, golden: true }), r = makeRng(k * 7 + 3), bots = [new Bot(skill, r, pro, 0), new Bot(skill, r, pro, 1)]; kickoff(m, k % 2 ? 1 : 0); let t = 0;
    while (m.phase !== 'full' && t < half * 12) { m.ev.length = m.events.length = 0; stepMatch(m, [bots[0]!.step(m, dt), bots[1]!.step(m, dt)], dt); t += dt; for (const e of m.ev) { if (e.type === 'duel' && e.user) duel++; if (e.type === 'shot') shot++; } if (m.phase === 'half') { if (m.half === 2) extra++; secondHalf(m); } }
    if (m.phase !== 'full') hang++; time += t; g0 += m.tally[0]; g1 += m.tally[1]; if (winner(m) === 0) w++; if (m.pens) shoot++;
  }
  console.log(`${foe.padEnd(9)} Bến Gió thắng ${((w / N) * 100).toFixed(0)}% | bàn ${(g0 / N).toFixed(2)} – ${(g1 / N).toFixed(2)} | hiệp phụ ${((extra / N) * 100).toFixed(0)}%, luân lưu ${((shoot / N) * 100).toFixed(0)}% | chọn thẻ ${(duel / N).toFixed(1)} pha, sút ${(shot / N).toFixed(1)} | dài ${(time / N).toFixed(0)}s | treo ${hang}`);
}
