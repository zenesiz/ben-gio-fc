import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/sim/math.ts';
import { aimPass, aimThrough, doPass } from '../src/sim/match/ai.ts';
import { powerOf } from '../src/sim/match/human.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { startLive } from '../src/sim/match/shots.ts';
import { startSlide } from '../src/sim/match/skill.ts';
import { makeMatch, type Man, type Match, type StopMode } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';
import { makeWorld, stepWorld } from '../src/sim/world.ts';
import { HALF_HOME, VOICE } from '../src/match/voices.ts';
import { Bot } from '../tools/bot.ts';

const dt = 1 / 60, IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
const step = (m: Match, i: Partial<Input> = {}): void => { m.ev.length = 0; m.events.length = 0; stepMatch(m, { ...IDLE, ...i }, dt); };
/** Dựng tình huống: Hải (số 0) cầm bóng ở chỗ cho trước, đối thủ dạt xa, thủ môn đúng vị trí. */
function solo(seed: number, x: number, z: number, stops: StopMode = 'full'): [Match, Man] {
  const m = makeMatch(seed, { level: 'mid', stops }); kickoff(m, 0); m.phase = 'play'; m.cool = 9; m.since = 9; const p = m.men[0]!; p.x = x; p.z = z; p.heading = Math.PI / 2; p.speed = 5; p.immune = 0; m.ball.owner = 0; m.ball.x = x + 0.5; m.ball.z = z; m.pads[0]!.active = 0;
  for (const q of m.men) if (q.side === 1) { if (q.cap.duty === 'GK') { const dx = 52.5 - x, d = Math.hypot(dx, z), o = 0.5 + d * 0.085; q.x = 52.5 - (dx / d) * o; q.z = (z / d) * o; } else { q.x = -20 - (q.id % 5) * 3; q.z = -28 + (q.id % 7) * 8; } } return [m, p];
}

test('chạm SÚT là dừng lại chọn thẻ, giữ SÚT là sút luôn trong nhịp chạy', () => {
  const [a] = solo(1, 36, 2); step(a); for (let i = 0; i < 6; i++) step(a, { mx: 1, shoot: true }); step(a, { mx: 1 }); step(a, { mx: 1 }); assert.equal(a.shot?.stage, 'choose');
  const [b] = solo(1, 36, 2); step(b); let t = 0; while (b.phase === 'play' && t < 60) { step(b, { mx: 1, mz: 0.6, shoot: t < 42 }); t++; } assert.equal(b.shot?.live, 'drive'); assert.ok(b.shot!.pw > 0.72 && b.shot!.pw < 0.95, `lực ${b.shot!.pw}`);
  const [c] = solo(1, 36, 2, 'off'); step(c); for (let i = 0; i < 6; i++) step(c, { mx: 1, shoot: true }); step(c, { mx: 1 }); assert.equal(c.shot?.live, 'drive', 'tắt dừng hình thì chạm cũng sút luôn');
});

test('kéo lên lúc canh lực là lốp, kéo ngang là cứa lòng', () => {
  for (const [flag, kind] of [['mod', 'chip'], ['curl', 'curl']] as const) { const [m] = solo(3, 35, 4); step(m); let t = 0; while (m.phase === 'play' && t < 60) { step(m, { mx: 1, shoot: t < 36, [flag]: t < 36 }); t++; } assert.equal(m.shot?.live, kind); }
});

test('canh lực đúng vùng xanh thì ăn hơn hẳn giữ hụt hoặc giữ lố', () => {
  const rate = (power: number): number => { let n = 0; for (let k = 0; k < 220; k++) { const [m, p] = solo(100 + k, 39, 3); startLive(m, p, { kind: 'drive', power, mz: -1 }); let t = 0; while (m.phase === 'shot' && t < 6) { step(m); t += dt; } assert.ok(t < 5.5, 'cú sút treo'); if ((m.phase as string) === 'goal') n++; } return n / 220; };
  const low = rate(0.15), good = rate(0.8), over = rate(1.1); assert.ok(good > 0.33 && good < 0.65, `đẹp ${good.toFixed(2)}`); assert.ok(good > low + 0.15 && good > over + 0.2, `hụt ${low.toFixed(2)}, đẹp ${good.toFixed(2)}, lố ${over.toFixed(2)}`);
  assert.equal(powerOf('shoot', 0.68) > 0.72 && powerOf('shoot', 0.68) < 0.9, true); assert.ok(powerOf('shoot', 1.1) > 1);
});

test('chuyền: giữ lâu thì tìm người xa hơn; chọc khe rơi phía trước người nhận', () => {
  let near = 0, far = 0, ahead = 0, n = 0;
  for (let k = 0; k < 40; k++) { const [m, p] = solo(40 + k, -8 + (k % 9), (k % 11) - 5); let j = 0; for (const q of m.men) if (q.side === 0 && q !== p && q.cap.duty !== 'GK') { q.x = p.x + 7 + (j % 5) * 6.5; q.z = p.z + (j % 2 ? 3 : -3) + (j % 3); q.heading = Math.PI / 2; j++; } const a = aimPass(m, p, 1, 0, false, 0.05), b = aimPass(m, p, 1, 0, false, 0.95), c = aimThrough(m, p, 1, 0, false, 0.5); if (!a || !b || !c) continue; n++; near += a.d; far += b.d; ahead += c.x - c.to.x; }
  assert.ok(n > 25); assert.ok(far / n > near / n + 5, `gần ${(near / n).toFixed(1)} m, xa ${(far / n).toFixed(1)} m`); assert.ok(ahead / n > 6, `khe sâu ${(ahead / n).toFixed(1)} m`);
});

test('giữa trận thật, chuyền sệt giữ được bóng trên 65%, chọc khe trên 48%', () => {
  for (const [kind, least] of [['pass', 0.65], ['through', 0.48]] as const) {
    let n = 0, ok = 0;
    for (let k = 0; k < 90; k++) {
      const m = makeMatch(9000 + k, { level: 'mid', stops: 'off' }), bot = new Bot(0.5, makeRng(k)); kickoff(m, 0); let t = 0, go = false;
      while (t < 120 && !go) { m.ev.length = 0; m.events.length = 0; stepMatch(m, bot.step(m, dt), dt); t += dt; if (m.phase === 'half') break; const a = m.men[m.pads[0]!.active]!; go = t > 6 + (k % 31) && m.phase === 'play' && m.ball.owner === a.id && a.act !== 'kick' && !a.gag && a.held > 0.5 && m.ball.y < 0.3 && Math.abs(a.x) < 30; }
      if (!go) continue; const a = m.men[m.pads[0]!.active]!, o = kind === 'pass' ? aimPass(m, a, 1, 0, false) : aimThrough(m, a, 1, 0, false, 0.4); if (!o) continue; n++; doPass(m, a, o); let w = 0; while (w < 6) { step(m); w += dt; if (m.phase !== 'play') break; if (w > 0.3 && m.ball.owner >= 0) { if (m.men[m.ball.owner]!.side === 0) ok++; break; } }
    }
    assert.ok(n > 60 && ok / n > least, `${kind}: ${ok}/${n}`);
  }
});

test('bật tường: chuyền xong người chuyền tự băng lên', () => {
  const [m, p] = solo(8, 0, 0); step(m); const x = p.x; for (let i = 0; i < 7; i++) step(m, { mx: 1, pass: true, mod: true }); step(m, { mx: 1 }); let run = 0; for (let i = 0; i < 100 && m.phase === 'play'; i++) { step(m); run = Math.max(run, p.runT); } assert.ok(run > 2, 'không có pha băng lên'); assert.ok(p.x > x + 6, `mới chạy ${(p.x - x).toFixed(1)} m`);
});

test('máy lấy đà xoạc: vuốt né thì thoát phần lớn, cứ chạy thẳng thì hay mất bóng', () => {
  const keep = (dodge: boolean): number => {
    let ok = 0; const N = 160;
    for (let k = 0; k < N; k++) {
      const [m, p] = solo(600 + k, 5, 0, 'off'), d = m.men[13]!; d.x = 8.2; d.z = 0.3; d.heading = -Math.PI / 2; d.wind = 0.34; m.slideCool = 9; let t = 0, fn = 0, fell = false; step(m, { mx: 1, fn });
      while (t < 1.4) { if (dodge && t > 0.3 && !fn) fn = 1; step(m, { mx: 1, sprint: true, fn, fx: fn ? 0 : 0, fz: fn ? 1 : 0 }); t += dt; if (p.gag) fell = true; if (m.phase !== 'play') break; } if (!fell) ok++;
    } return ok / N;
  };
  const yes = keep(true), no = keep(false); assert.ok(yes > 0.66 && yes > no + 0.2, `né ${yes.toFixed(2)}, chạy thẳng ${no.toFixed(2)}`);
});

test('xoạc: trúng thì bóng bật ra, trượt thì nằm sân một lúc rồi dậy, không ai kẹt', () => {
  let win = 0; const N = 160;
  for (let k = 0; k < N; k++) {
    const m = makeMatch(700 + k, { level: 'mid', stops: 'off' }); kickoff(m, 0); m.phase = 'play'; m.cool = 9; const a = m.men[19]!, d = m.men[3]!; for (const q of m.men) if (q !== a && q !== d) q.x = -40 * Math.sign(q.side - 0.5) * (q.cap.duty === 'GK' ? 1.2 : 1); a.x = 6; a.z = 0; a.heading = -Math.PI / 2; a.speed = 5; a.immune = 0; m.ball.owner = a.id; m.ball.x = 5.5; m.ball.z = 0; d.x = 2.8; d.z = 0.2; d.heading = Math.PI / 2; m.pads[0]!.active = 3;
    assert.ok(startSlide(m, d, 1, 0)); let t = 0, hit = false; while (t < 2.6) { step(m); t += dt; for (const e of m.ev) if (e.type === 'tackle' && e.id === 3 && e.win) hit = true; if (m.phase !== 'play') break; } if (hit) win++; if (m.phase === 'play') assert.ok(!d.tackle, 'vẫn còn đang xoạc');
  } assert.ok(win / N > 0.35 && win / N < 0.8, `trúng ${(win / N).toFixed(2)}`);
});

test('tắt dừng hình thì chỉ còn chọn hướng ở đá phạt; để ít thì ít hơn hẳn', () => {
  const count = (stops: StopMode): number => { let n = 0; for (let k = 0; k < 4; k++) { const m = makeMatch(50 + k, { level: 'mid', stops, halfLen: 120 }), bot = new Bot(0.5, makeRng(k), 0.6); kickoff(m, 0); let t = 0, was = ''; while (m.phase !== 'full' && t < 900) { m.ev.length = 0; m.events.length = 0; stepMatch(m, bot.step(m, dt), dt); t += dt; if (m.phase === 'half') secondHalf(m); const now = m.duel && m.duel.user >= 0 ? 'd' : m.shot?.stage === 'choose' && m.shot.user >= 0 && !m.shot.pen ? 's' : ''; if (now && now !== was) n++; was = now; } assert.equal(m.phase, 'full'); } return n / 4; };
  const full = count('full'), few = count('few'), off = count('off'); assert.equal(off, 0); assert.ok(few < full * 0.75, `đủ ${full}, ít ${few}`);
});

test('bấm loạn mọi nút ở cả ba kiểu dừng hình: trận vẫn đá hết, luôn điều khiển người đội mình', () => {
  for (const stops of ['full', 'few', 'off'] as const) for (let k = 0; k < 3; k++) {
    const m = makeMatch(20 + k, { level: 'hard', stops, halfLen: 90 }), r = makeRng(k + 40), i: Input = { ...IDLE, fn: 0 }; kickoff(m, 0); let t = 0;
    while (m.phase !== 'full' && t < 900) {
      if (r() < 0.2) for (const b of ['shoot', 'pass', 'through', 'lob', 'mod', 'curl', 'slide', 'swap', 'call', 'keeper', 'sprint'] as const) if (r() < 0.3) i[b] = !i[b]; if (r() < 0.05) { i.mx = r() * 2 - 1; i.mz = r() * 2 - 1; } if (r() < 0.04) { i.fx = r() * 2 - 1; i.fz = r() * 2 - 1; i.fn!++; } m.push[0] = Math.floor(r() * 3) - 1; m.pads[0]!.pick = Math.floor(r() * 5) - 1; if (r() < 0.1) m.pads[0]!.tap = r();
      m.ev.length = 0; m.events.length = 0; stepMatch(m, i, dt); t += dt; if (m.phase === 'half') secondHalf(m); assert.equal(m.men[m.pads[0]!.active]!.side, 0); assert.ok(Number.isFinite(m.ball.x + m.ball.y + m.ball.z));
      for (const p of m.men) assert.ok(Number.isFinite(p.x + p.z + p.heading + p.speed) && Math.abs(p.x) < 60 && Math.abs(p.z) < 40);
    } assert.equal(m.phase, 'full', `${stops} ${k}: trận không kết thúc`);
  }
});

test('dâng cao thì cả đội đứng cao hơn lùi sâu', () => {
  const line = (v: number): number => { let s = 0, n = 0; for (let k = 0; k < 16; k++) { const m = makeMatch(80 + k, { human: 0, stops: 'off' }), bot = new Bot(0.4, makeRng(k)); kickoff(m, 0); m.push[0] = v; for (let t = 0; t < 70; t += dt) { m.ev.length = 0; m.events.length = 0; stepMatch(m, bot.step(m, dt), dt); if (m.phase === 'play') for (const p of m.men) if (p.side === 0 && p.cap.duty !== 'GK') { s += p.x - m.ball.x; n++; } } } return s / n; };
  const up = line(1), down = line(-1); assert.ok(up > down + 2, `dâng ${up.toFixed(1)}, lùi ${down.toFixed(1)}`);
});

test('sân tập: mỗi hướng vuốt ra một động tác, giữ SÚT rồi bấm CHUYỀN là vờ sút', () => {
  const turn = (f: number): string => { const w = makeWorld(5), p = w.players[0]!; for (let k = 0; k < 40; k++) stepWorld(w, { ...IDLE, mx: 1, fn: 0 }, dt); w.events.length = 0; stepWorld(w, { ...IDLE, mx: 1, fn: 1, fx: Math.sin(p.heading + f), fz: Math.cos(p.heading + f) }, dt); const e = w.events.find((v) => v.type === 'trick'); for (let k = 0; k < 90; k++) stepWorld(w, { ...IDLE, mx: 1, fn: 1 }, dt); assert.equal(p.trick, null); return e?.type === 'trick' ? e.id : ''; };
  assert.deepEqual([0, 1.5, -1.5, 3.1].map(turn), ['knock', 'step', 'step', 'drag']);
  const w = makeWorld(5); for (let k = 0; k < 20; k++) stepWorld(w, { ...IDLE, mx: 1, shoot: true }, dt); w.events.length = 0; stepWorld(w, { ...IDLE, mx: 1, shoot: true, pass: true }, dt); assert.ok(w.events.some((e) => e.type === 'trick' && e.id === 'fake')); assert.equal(w.ball.owner, 0);
});

test('mọi màn đối đáp đều có người Bến Gió và ít nhất hai người nói', () => {
  for (const list of [...Object.values(VOICE).flatMap((v) => [...v.open, ...v.half, v.won, v.lost]), ...HALF_HOME]) { assert.ok(list.some((l) => l[0] === 0)); assert.ok(new Set(list.map((l) => l[0] * 11 + l[1])).size >= 2); for (const l of list) assert.ok(l[1] >= 0 && l[1] < 11 && l[2].length > 0); }
});

test('sân tập: bấm loạn cả nút mới vẫn không hỏng', () => {
  const w = makeWorld(5), r = makeRng(6), i: Input = { ...IDLE, fn: 0 };
  for (let k = 0; k < 60 * 150; k++) { if (r() < 0.08) for (const b of ['shoot', 'pass', 'lob', 'mod', 'curl', 'sprint'] as const) if (r() < 0.4) i[b] = !i[b]; if (r() < 0.03) { i.mx = r() * 2 - 1; i.mz = r() * 2 - 1; } if (r() < 0.03) { i.fx = r() * 2 - 1; i.fz = r() * 2 - 1; i.fn!++; } w.events.length = 0; stepWorld(w, i, dt); assert.ok(Number.isFinite(w.ball.x + w.ball.y + w.ball.z + w.players[0]!.x)); }
});
