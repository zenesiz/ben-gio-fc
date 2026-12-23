import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DT, GOAL, PITCH, BALL_R, SPEED } from '../src/sim/constants.ts';
import { makeWorld, stepWorld, setCrowd, type World } from '../src/sim/world.ts';
import { SWEET, CHARGE, solveLaunch } from '../src/sim/shot.ts';
import { flight, makeBall, stepFreeBall } from '../src/sim/ball.ts';
import type { Input, SimEvent } from '../src/sim/types.ts';

const still: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };

function run(w: World, seconds: number, input: Partial<Input> = {}, each?: () => void): SimEvent[] {
  const all: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    w.events.length = 0;
    stepWorld(w, { ...still, ...input }, DT);
    all.push(...w.events);
    each?.();
  }
  return all;
}

function shoot(w: World, power: number, stick: Partial<Input>): SimEvent[] {
  return [...run(w, power * CHARGE.full, { ...stick, shoot: true }), ...run(w, 3, stick)];
}

test('bộ tính đường sút đưa bóng qua đúng điểm nhắm dù có xoáy và cản', () => {
  for (const [x, z, ty, tz] of [[30, 0, 1.8, 3], [22, 15, 0.5, -3], [38, -12, 2, 2.8], [18, 5, 1.2, 0]] as const) {
    const b = makeBall(x, z);
    const l = solveLaunch(b, PITCH.hl, ty, tz, 29, -18, 10, 0.5);
    const p = { x: b.x, y: b.y, z: b.z, ...l };
    while (p.x < PITCH.hl) flight(p, 1 / 240);
    assert.ok(Math.hypot(p.y - ty, p.z - tz) < 0.18, `lệch ${Math.hypot(p.y - ty, p.z - tz).toFixed(2)} m từ (${x}, ${z})`);
  }
});

test('bóng lăn chậm dần rồi dừng hẳn, không trôi mãi', () => {
  const b = makeBall(-30, 0); b.vx = 14;
  const ev: SimEvent[] = [];
  for (let i = 0; i < 60 * 14; i++) stepFreeBall(b, DT, ev);
  assert.ok(Math.abs(b.vx) < 0.01 && b.x > -8 && b.x < 20, `dừng ở x=${b.x.toFixed(1)}, v=${b.vx.toFixed(2)}`);
});

test('bóng nảy thấp dần', () => {
  const b = makeBall(0, 0); b.y = 3;
  const ev: SimEvent[] = []; let peak = 0, seen = 0; const peaks: number[] = [];
  for (let i = 0; i < 60 * 5; i++) {
    const n = ev.length; stepFreeBall(b, DT, ev);
    if (ev.length > n) { if (seen++) peaks.push(peak); peak = 0; }
    peak = Math.max(peak, b.y);
  }
  assert.ok(peaks.length >= 2);
  for (let i = 1; i < peaks.length; i++) assert.ok(peaks[i]! < peaks[i - 1]!);
});

test('cú sút căng nhất không xuyên cột dọc', () => {
  const b = makeBall(40, 0);
  const l = solveLaunch(b, PITCH.hl, 1, GOAL.hw + GOAL.post, 34, 0, 0, 0.5);
  Object.assign(b, l); const ev: SimEvent[] = [];
  for (let i = 0; i < 90; i++) stepFreeBall(b, DT, ev);
  assert.ok(ev.some((e) => e.type === 'post'));
});

test('sút trong vùng lực đẹp vào góc trống thì thành bàn và bóng nằm trong lưới', () => {
  const w = makeWorld(); w.keeper.on = false;
  const ev = shoot(w, (SWEET.from + SWEET.to) / 2, { mx: 0.98, mz: -0.2 });
  const kick = ev.find((e) => e.type === 'kick');
  assert.ok(kick && kick.type === 'kick' && kick.kick.perfect && kick.kick.onGoal);
  assert.ok(ev.some((e) => e.type === 'goal'), 'phải có bàn thắng');
  assert.equal(w.score.goals, 1);
});

test('lưới giữ bóng lại: lún dưới 1,2 m rồi rơi xuống trong khung thành', () => {
  const w = makeWorld(); w.keeper.on = false;
  let deep = 0, last = 0;
  run(w, 0.8 * CHARGE.full, { mx: 1, shoot: true });
  run(w, 2.6, {}, () => { deep = Math.max(deep, w.ball.x); last = w.ball.x; });
  assert.ok(deep < PITCH.hl + GOAL.depth + 1.2, `bóng đi tới ${deep.toFixed(2)}`);
  assert.ok(last > PITCH.hl - 1, `bóng dừng ở ${last.toFixed(2)}`);
});

test('giữ quá lâu thì bóng vọt xà hoặc trúng xà, không vào', () => {
  let goals = 0;
  for (let s = 1; s <= 12; s++) {
    const w = makeWorld(s); w.keeper.on = false;
    const ev = shoot(w, 1.35, { mx: 1 });
    if (ev.some((e) => e.type === 'goal')) goals++;
  }
  assert.ok(goals <= 3, `${goals}/12 cú quá lực vẫn vào`);
});

test('rê bóng: bóng luôn ở gần chân khi chạy, tăng tốc và ngoặt gấp', () => {
  const w = makeWorld();
  let far = 0;
  const near = () => { far = Math.max(far, Math.hypot(w.ball.x - w.players[0]!.x, w.ball.z - w.players[0]!.z)); };
  run(w, 1.5, { mx: -1, sprint: true }, near);
  run(w, 1, { mz: 1 }, near);
  run(w, 1, { mz: -1, sprint: true }, near);
  run(w, 1, { mx: 0.6, mz: 0.8 }, near);
  assert.equal(w.ball.owner, 0);
  assert.ok(far < 1.75, `bóng từng cách ${far.toFixed(2)} m`);
});

test('chạm bóng đúng nhịp chân: 2 lần mỗi vòng khi chạy thường, 1 lần khi nước rút', () => {
  const w = makeWorld(); w.players[0]!.x = -40; w.ball.x = -39.5;
  run(w, 1.5, { mx: 0.88 });
  const jog = run(w, 2, { mx: 0.88 }).filter((e) => e.type === 'touch').length / 2;
  run(w, 1, { mx: 1, sprint: true });
  const sprint = run(w, 2, { mx: 1, sprint: true }).filter((e) => e.type === 'touch').length / 2;
  assert.ok(jog > 3.4 && jog < 5.4, `chạy thường ${jog} lần/giây`);
  assert.ok(sprint > 1.8 && sprint < 3.4, `nước rút ${sprint} lần/giây`);
});

test('đạt tốc độ tối đa trong dưới 1,6 giây và quay đầu trong dưới 0,9 giây', () => {
  const w = makeWorld(); const p = w.players[0]!; p.x = -40; w.ball.owner = -1; w.ball.x = 40; w.ball.z = 20; w.ball.live = false;
  let t = 0; while (p.speed < SPEED.sprint * 0.97 && t < 4) { run(w, DT, { mx: 1, sprint: true }); t += DT; }
  assert.ok(t < 1.6, `tăng tốc hết ${t.toFixed(2)} giây`);
  t = 0; while ((p.speed < 3 || Math.sin(p.heading) > -0.95) && t < 4) { run(w, DT, { mx: -1, sprint: true }); t += DT; }
  assert.ok(t < 0.9, `quay đầu hết ${t.toFixed(2)} giây`);
});

test('chuyền vào bảng thì bóng bật lại', () => {
  const w = makeWorld(); w.players[0]!.z = 30; w.ball.z = 30; w.players[0]!.heading = 0; w.ballDir = 0;
  const ev = [...run(w, 0.05, { mz: 1, pass: true }), ...run(w, 1.4, {})];
  assert.ok(ev.some((e) => e.type === 'board'));
});

test('cùng hạt giống thì diễn biến giống hệt', () => {
  const play = () => { const w = makeWorld(42); setCrowd(w, true); run(w, 3, { mx: 1, mz: 0.2, sprint: true }); shoot(w, 0.9, { mx: 1 }); return JSON.stringify([w.ball, w.players]); };
  assert.equal(play(), play());
});

test('22 cầu thủ chạy 60 giây không ai ra ngoài sân, không số lỗi', () => {
  const w = makeWorld(5); setCrowd(w, true);
  for (let s = 0; s < 60; s++) {
    const a = s * 0.7;
    run(w, 1, { mx: Math.sin(a), mz: Math.cos(a), sprint: s % 3 === 0, shoot: s % 9 === 4 });
    for (const p of w.players) assert.ok(Number.isFinite(p.x + p.z + p.heading + p.speed) && Math.abs(p.x) < 58 && Math.abs(p.z) < 38);
  }
  assert.ok(Number.isFinite(w.ball.x + w.ball.y + w.ball.z) && w.ball.y >= BALL_R - 0.01 - 5);
});

test('một bước mô phỏng 22 cầu thủ tốn dưới 0,3 ms trên máy này', () => {
  const w = makeWorld(5); setCrowd(w, true);
  run(w, 2, { mx: 1 });
  const t0 = performance.now(); run(w, 10, { mx: 1, mz: 0.3 }); const ms = (performance.now() - t0) / 600;
  assert.ok(ms < 0.3, `${ms.toFixed(3)} ms`);
});
