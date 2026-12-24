/** Cho máy tự đá nhiều trận để cân bằng: node tools/league.ts <số trận> [giây mỗi hiệp] [easy|mid|hard: có người chơi giả] [tay nghề 0..1] [mức dùng thao tác nâng cao 0..1] [full|few|off: dừng hình] [đối thủ: gaxep|doiche|mothan|anhden|dinhthap] [cộng chỉ số cho Bến Gió] */
import { makeMatch, type Match } from '../src/sim/match/state.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { Bot } from './bot.ts';
import { makeRng } from '../src/sim/math.ts';
import { RIVALS, SQUAD_BENGIO, type RivalId, type Squad } from '../src/data/squads.ts';
const lv = process.argv[4] as 'easy' | 'mid' | 'hard' | undefined, skill = Number(process.argv[5] ?? 0.5), pro = Number(process.argv[6] ?? 0), stopsAt = (process.argv[7] ?? 'full') as 'full' | 'few' | 'off', away = RIVALS[(process.argv[8] ?? 'gaxep') as RivalId], plus = Number(process.argv[9] ?? 0);
const home: Squad = { ...SQUAD_BENGIO, men: SQUAD_BENGIO.men.map((c) => ({ ...c, spd: c.spd + plus * 0.6, dri: c.dri + plus, pas: c.pas + plus, sht: c.sht + plus, def: c.def + plus, gk: c.duty === 'GK' ? c.gk + plus : c.gk, sta: Math.min(99, c.sta + plus) })) };
const N = Number(process.argv[2] ?? 40), len = Number(process.argv[3] ?? 180), dt = 1 / 60, IDLE = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
const sum = { g0: 0, g1: 0, shots0: 0, shots1: 0, duels: 0, pass: 0, good: 0, poss: 0, w: 0, d: 0, l: 0, out: 0, corner: 0, stuck: 0, real: 0, tired: 0 }, ends: Record<string, number> = {}, act: Record<string, number> = {}, by: Record<string, number> = {}, spread: Record<string, number> = {}; const t0 = performance.now(); let steps = 0, stops = 0, live = '';
for (let k = 0; k < N; k++) {
  const m: Match = makeMatch(1000 + k, { home, away, human: lv ? 0 : -1, halfLen: len, stops: stopsAt, ...(lv ? { level: lv } : {}) }), bot = new Bot(skill, makeRng(k + 5), pro); kickoff(m, k % 2 ? 1 : 0); let t = 0, still = 0, lx = 0, lz = 0;
  while (m.phase !== 'full' && t < len * 6) {
    m.ev.length = 0; m.events.length = 0; stepMatch(m, lv ? bot.step(m, dt) : IDLE, dt); t += dt; steps++; if (m.phase === 'half') secondHalf(m);
    for (const e of m.ev) { if (e.type === 'end') ends[e.end] = (ends[e.end] ?? 0) + 1; if (e.type === 'out') { sum.out++; if (e.kind === 'corner') sum.corner++; } if (e.type === 'score') by[m.men[e.by]!.cap.name] = (by[m.men[e.by]!.cap.name] ?? 0) + 1; if (e.type === 'tired') sum.tired++; if (e.type === 'trick') act[`qua ${e.trick} ${e.foe < 0 ? 'không ai' : e.win ? 'ăn' : 'hụt'}`] = (act[`qua ${e.trick} ${e.foe < 0 ? 'không ai' : e.win ? 'ăn' : 'hụt'}`] ?? 0) + 1; if (e.type === 'tackle') { const k = `xoạc ${m.men[e.id]!.side ? 'máy' : 'mình'} ${e.on < 0 ? 'bóng' : e.win ? 'sạch' : 'hụt'}`; act[k] = (act[k] ?? 0) + 1; } if (e.type === 'live') { const k = `sút ${m.men[e.id]!.side ? 'máy' : 'mình'} ${e.kind}`; act[k] = (act[k] ?? 0) + 1; live = `${m.men[e.id]!.side ? 'máy' : 'mình'} ${e.kind}`; } if (e.type === 'score' && live) { act[`BÀN ${live}`] = (act[`BÀN ${live}`] ?? 0) + 1; live = ''; } if (e.type === 'end') live = ''; }
    if (m.phase === 'play') { if (Math.hypot(m.ball.x - lx, m.ball.z - lz) > 1.5) { lx = m.ball.x; lz = m.ball.z; still = 0; } else still += dt; if (still > 6) { sum.stuck++; if (sum.stuck < 6) console.log('kẹt', k, m.phase, 'chủ', m.ball.owner, 'x', m.ball.x.toFixed(1), 'z', m.ball.z.toFixed(1), 'y', m.ball.y.toFixed(2), m.passTo, m.plan.chase, m.gkHold.toFixed(1)); still = -99; } }
    if (!Number.isFinite(m.ball.x + m.ball.z)) { console.log('hỏng số', k, m.phase); break; }
  }
  sum.real += t; stops += m.stops; const [a, b] = m.tally; sum.g0 += a; sum.g1 += b; if (a > b) sum.w++; else if (a < b) sum.l++; else sum.d++; spread[a + b] = (spread[a + b] ?? 0) + 1;
  sum.shots0 += m.stats[0].shots; sum.shots1 += m.stats[1].shots; sum.duels += m.stats[0].duels; sum.pass += m.stats[0].pass + m.stats[1].pass; sum.good += m.stats[0].good + m.stats[1].good; sum.poss += m.stats[0].poss / (m.stats[0].poss + m.stats[1].poss);
}
const f = (x: number) => (x / N).toFixed(2);
console.log(`${N} trận, mỗi hiệp ${len}s, mất ${((performance.now() - t0) / 1000).toFixed(0)}s, ${((performance.now() - t0) / steps * 1000).toFixed(0)} µs/bước`);
console.log(`bàn ${f(sum.g0)} – ${f(sum.g1)} | thắng/hòa/thua ${sum.w}/${sum.d}/${sum.l} | sút ${f(sum.shots0)} – ${f(sum.shots1)} | đối đầu ${f(sum.duels)} | chuyền ${f(sum.pass)}, tới chân ${((sum.good / sum.pass) * 100).toFixed(0)}% | giữ bóng ${f(sum.poss * 100)}% | ra biên ${f(sum.out)}, góc ${f(sum.corner)} | dài ${f(sum.real)}s | mệt ${f(sum.tired)} | kẹt ${sum.stuck} | dừng chọn thẻ hiệp 2: ${f(stops)}`);
if (pro || stopsAt !== 'full') console.log('thao tác mỗi trận', Object.fromEntries(Object.entries(act).sort().map(([k, v]) => [k, Number((v / N).toFixed(2))])));
console.log('kết quả sút', ends, '\nghi bàn', by, '\nphân bố tổng bàn', spread);
