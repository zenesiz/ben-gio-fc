import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canLearn, decode, DRILLS, encode, homeSquad, learn, LESSONS, LOCKED, MAXLV, newCup, nextSeason, priceOf, revive, rivalSquad, settle, train } from '../src/cup/cup.ts';
import { FORMS, LADDER, MOVES, RIVALS, SQUAD_BENGIO } from '../src/data/squads.ts';
import { makeMatch, post, winner } from '../src/sim/match/state.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { FINALE, HALF_HOME, VOICE } from '../src/match/voices.ts';
import { MOVE_SAY, TELL } from '../src/match/lines.ts';
import { Bot } from '../tools/bot.ts';
import { makeRng } from '../src/sim/math.ts';

test('năm trường: đủ người, đúng thứ tự vị trí, số áo và mã không trùng', () => {
  assert.equal(LADDER.length, 5); const ids = new Set<string>();
  for (const s of [SQUAD_BENGIO, ...LADDER.map((r) => RIVALS[r])]) {
    assert.equal(s.men.length, 11, s.name); assert.equal(new Set(s.men.map((p) => p.num)).size, 11, `${s.name}: số áo trùng`); assert.equal(s.men.filter((p) => p.duty === 'GK').length, 1);
    for (const p of s.men) { assert.ok(!ids.has(p.id), `mã trùng ${p.id}`); ids.add(p.id); for (const m of p.moves) assert.ok(MOVES[m] && MOVE_SAY[m].say.length && MOVE_SAY[m].back.length, m); for (const k of ['spd', 'dri', 'pas', 'sht', 'def', 'gk', 'sta'] as const) assert.ok(p[k] >= 10 && p[k] <= 99, `${p.name}.${k}`); }
  }
  for (const r of LADDER) { const d = RIVALS[r].men.map((p) => p.duty).join(''); assert.equal(d, RIVALS.gaxep.men.map((p) => p.duty).join(''), r); }
});

test('thoại của mỗi trường trỏ tới đúng người và đủ câu khịa', () => {
  for (const r of LADDER) { const v = VOICE[r]; for (const list of [...v.open, ...v.half, v.won, v.lost]) for (const [side, i, text] of list) { assert.ok((side === 0 || side === 1) && i >= 0 && i < 11 && text.length > 1, `${r}: ${text}`); } for (const list of v.open) assert.ok(list.some((l) => l[0] === 0) && list.some((l) => l[0] === 1)); if (r !== 'gaxep') for (const k of Object.keys(TELL)) assert.ok(v.tell[k as keyof typeof TELL]?.length, `${r} thiếu câu ${k}`); }
  for (const l of [FINALE, ...HALF_HOME]) assert.ok(l.every((x) => x[0] === 0) && new Set(l.map((x) => x[1])).size > 1);
});

test('giải: thắng thì lên vòng và mở chiêu, thua thì đá lại với nửa điểm', () => {
  const c = newCup(); assert.deepEqual(homeSquad(c).men[8]!.moves, ['vochuoi']); const lose = settle(c, 0, 2); assert.equal(c.round, 0); assert.equal(lose.points, 5); assert.equal(c.points, 5);
  const pens = settle({ ...c, log: [] }, 1, 1, true); assert.ok(pens.win, 'hòa nhưng thắng luân lưu thì vẫn đi tiếp'); const win = settle(c, 3, 0); assert.equal(win.points, 15); assert.equal(c.round, 1); assert.equal(win.move?.move, 'giaybay'); assert.ok(homeSquad(c).men[8]!.moves.includes('giaybay')); assert.ok(!homeSquad(c).men[0]!.moves.includes('giochuong'));
  for (let i = 1; i < 4; i++) assert.equal(settle(c, 1, 0).champion, false); const end = settle(c, 2, 1); assert.ok(end.champion); assert.equal(c.cups, 1); assert.equal(c.round, 5);
  nextSeason(c); assert.equal(c.round, 0); for (const l of LOCKED) assert.ok(homeSquad(c).men.find((p) => p.id === l.who)!.moves.includes(l.move)); assert.ok(rivalSquad(c).men[8]!.dri > RIVALS.gaxep.men[8]!.dri);
});

test('buổi tập: trừ điểm, cộng chỉ số, không vượt bậc tối đa; học lỏm chỉ sau khi thắng', () => {
  const c = newCup(); assert.equal(train(c, 0), null); c.points = 500; assert.ok(!canLearn(c, 0) && !learn(c, 0));
  DRILLS.forEach((d, i) => { assert.equal(d.log.length, MAXLV); for (let k = 0; k < MAXLV; k++) assert.ok(train(c, i)); assert.equal(priceOf(c, i), null); assert.equal(train(c, i), null); });
  const h = homeSquad(c); assert.ok(h.men[0]!.sht > SQUAD_BENGIO.men[0]!.sht && h.men[0]!.sht <= 97); assert.equal(h.men[0]!.gk, SQUAD_BENGIO.men[0]!.gk); assert.ok(h.men[1]!.gk > SQUAD_BENGIO.men[1]!.gk);
  c.round = 1; c.points = 12; assert.ok(learn(c, 0)); assert.equal(c.points, 0); assert.ok(homeSquad(c).men.find((p) => p.id === LESSONS[0]!.who)!.moves.includes(LESSONS[0]!.move)); assert.ok(!learn(c, 0));
});

test('mã lưu: ghi rồi đọc lại y nguyên, gõ sai một ký tự là biết', () => {
  const r = makeRng(9); for (let k = 0; k < 300; k++) {
    const c = newCup((['easy', 'mid', 'hard'] as const)[Math.floor(r() * 3)]); Object.assign(c, { round: Math.floor(r() * 6), season: Math.floor(r() * 9), cups: Math.floor(r() * 9), points: Math.floor(r() * 500), learned: Math.floor(r() * 32), won: Math.floor(r() * 120), lost: Math.floor(r() * 120), gf: Math.floor(r() * 500), ga: Math.floor(r() * 500) }); c.lv = c.lv.map(() => Math.floor(r() * 6));
    const s = encode(c); assert.match(s, /^([0-9A-Z]{4}-){4}[0-9A-Z]{4}$/); assert.deepEqual(decode(s.toLowerCase().replace(/-/g, ' ')), c); const i = Math.floor(r() * s.length); if (s[i] === '-') continue; const bad = s.slice(0, i) + (s[i] === 'A' ? 'B' : 'A') + s.slice(i + 1); assert.equal(decode(bad), null, `${s} ${bad}`);
  }
  assert.equal(decode(''), null); assert.equal(decode('XIN CHÀO'), null); assert.equal(revive('{hỏng'), null); assert.equal(revive('{"round":1}'), null); assert.equal(revive(JSON.stringify({ ...newCup(), round: 2 }))!.round, 2);
});

test('Đỉnh Tháp đổi sơ đồ giữa trận, chỗ đứng luôn nằm trong sân', () => {
  for (const f of ['343', '541'] as const) { assert.equal(FORMS[f].length, 10); for (const [u, w] of FORMS[f]) assert.ok(Math.abs(u) < 48 && Math.abs(w) < 32); }
  const m = makeMatch(4, { human: 0, halfLen: 90, level: 'mid', away: RIVALS.dinhthap }), bot = new Bot(0.4, makeRng(3)); kickoff(m, 0); const seen = new Set<string>(); let t = 0;
  while (m.phase !== 'full' && t < 500) { m.ev.length = m.events.length = 0; stepMatch(m, bot.step(m, 1 / 60), 1 / 60); t += 1 / 60; for (const e of m.ev) if (e.type === 'form') { seen.add(e.form); assert.equal(e.side, 1); } if (m.phase === 'half') secondHalf(m); }
  assert.ok(seen.size >= 1, 'chưa đổi sơ đồ lần nào'); assert.equal(m.form[0], '433'); assert.ok(post(m, m.men[12]!).duty);
});

test('trận của giải luôn phân thắng bại: hòa thì hiệp phụ bàn thắng vàng, vẫn hòa thì luân lưu', () => {
  let extra = 0, pens = 0; for (let k = 0; k < 14; k++) {
    const m = makeMatch(70 + k, { human: 0, halfLen: 40, level: 'hard', away: RIVALS[LADDER[k % 5]!], golden: true }), bot = new Bot(0.3, makeRng(k)); kickoff(m, 0); let t = 0, was = 0;
    while (m.phase !== 'full' && t < 1500) { m.ev.length = m.events.length = 0; stepMatch(m, bot.step(m, 1 / 60), 1 / 60); t += 1 / 60; for (const e of m.ev) if (e.type === 'whistle' && e.why === 'extra') { extra++; was = m.tally[0] + m.tally[1]; } if (m.phase === 'half') secondHalf(m); }
    assert.equal(m.phase, 'full'); assert.notEqual(winner(m), -1); if (m.pens) { pens++; assert.equal(m.tally[0], m.tally[1]); } if (m.half === 3) assert.equal(m.tally[0] + m.tally[1], was + (m.pens ? 0 : 1));
  }
  assert.ok(extra > 0, 'chưa gặp hiệp phụ để thử'); assert.ok(pens > 0, 'chưa gặp luân lưu để thử');
});
