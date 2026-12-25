/** Cho người chơi giả đá trọn Giải Mùa Hè nhiều lần để xem vòng nào dễ, vòng nào nghẽn: node tools/season.ts <số giải> [giây mỗi hiệp] [easy|mid|hard] [tay nghề] [mức thao tác nâng cao] */
import { canLearn, homeSquad, learn, LESSON_PRICE, LESSONS, newCup, priceOf, rivalSquad, settle, train } from '../src/cup/cup.ts';
import { LADDER } from '../src/data/squads.ts';
import { makeRng } from '../src/sim/math.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { makeMatch, winner, type Level } from '../src/sim/match/state.ts';
import { Bot } from './bot.ts';
const N = Number(process.argv[2] ?? 10), len = Number(process.argv[3] ?? 150), level = (process.argv[4] ?? 'mid') as Level, skill = Number(process.argv[5] ?? 0.4), pro = Number(process.argv[6] ?? 0), dt = 1 / 60;
const row = LADDER.map(() => ({ play: 0, win: 0, gf: 0, ga: 0, extra: 0, lv: 0 })); let tries = 0, done = 0, stuck = 0;
for (let k = 0; k < N; k++) {
  const c = newCup(level); let n = 0;
  while (c.round < 5 && n < 40) {
    const at = c.round, R = row[at]!, m = makeMatch(9000 + k * 97 + n * 13, { human: 0, halfLen: len, level, home: homeSquad(c), away: rivalSquad(c), golden: true }), bot = new Bot(skill, makeRng(k * 50 + n), pro); kickoff(m, 0); let t = 0; R.lv += c.lv.reduce((a, b) => a + b, 0);
    while (m.phase !== 'full' && t < len * 12) { m.ev.length = m.events.length = 0; stepMatch(m, bot.step(m, dt), dt); t += dt; if (m.phase === 'half') secondHalf(m); } if (m.phase !== 'full') { stuck++; break; }
    n++; R.play++; R.gf += m.tally[0]; R.ga += m.tally[1]; if (m.half === 3) R.extra++; const won = winner(m) === 0; if (won) R.win++; settle(c, m.tally[0], m.tally[1], won);
    // Tiêu điểm như người chơi bình thường: ưu tiên sút, rê, phòng thủ, thủ môn; dư thì học lỏm
    for (let guard = 0; guard < 30; guard++) { const i = [3, 1, 4, 5, 0, 2, 6].sort((a, b) => c.lv[a]! - c.lv[b]!).find((i) => (priceOf(c, i) ?? 999) <= c.points); const l = LESSONS.findIndex((_, q) => canLearn(c, q)); if (l >= 0 && c.points >= LESSON_PRICE && guard > 1) learn(c, l); else if (i !== undefined) train(c, i); else break; }
  }
  tries += n; if (c.round >= 5) done++;
}
console.log(`${N} giải, ${level}, tay nghề ${skill}: vô địch ${done}, trung bình ${(tries / N).toFixed(1)} trận mỗi giải, treo ${stuck}`);
row.forEach((r, i) => console.log(`  vòng ${i + 1} ${LADDER[i]!.padEnd(9)} thắng ${((r.win / Math.max(1, r.play)) * 100).toFixed(0).padStart(3)}% (${r.play} trận) bàn ${(r.gf / r.play).toFixed(2)} – ${(r.ga / r.play).toFixed(2)} hiệp phụ ${((r.extra / r.play) * 100).toFixed(0)}% bậc tập ${(r.lv / r.play).toFixed(1)}`));
