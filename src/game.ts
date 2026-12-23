import * as THREE from 'three';
import { Sound } from './audio/audio.ts';
import { Animator, type BodyState } from './character/animator.ts';
import type { Actor } from './character/actor.ts';
import { Cast } from './character/cast.ts';
import { Character } from './character/character.ts';
import { Hero } from './character/hero.ts';
import { BENGIO, rivalLook } from './character/look.ts';
import type { InputHub } from './input/input.ts';
import { BallView } from './render/ballView.ts';
import { CameraRig } from './render/cameraRig.ts';
import { Fx, PlayerRing } from './render/fx.ts';
import { GoalView } from './render/goal.ts';
import { makePitch } from './render/pitch.ts';
import { Shadows } from './render/shadow.ts';
import { makeSea, makeSky, type Sky } from './render/sky.ts';
import { makeStadium, STATIC_LAYER, type Stadium } from './render/stadium.ts';
import { noiseTexture } from './render/textures.ts';
import { light } from './render/toon.ts';
import { Training } from './render/training.ts';
import { DT, PITCH } from './sim/constants.ts';
import { clamp, damp, lerp, lerpAngle, smooth } from './sim/math.ts';
import type { Input, KickAction, SimEvent } from './sim/types.ts';
import { giveBall, makeWorld, resetTargets, setCrowd, stepWorld, type World } from './sim/world.ts';
import type { Hud } from './ui/hud.ts';
import { Perf, type Sample } from './ui/perf.ts';

export type Quality = 'auto' | 'high' | 'mid' | 'low';
interface Snap { x: number; z: number; heading: number; speed: number; phase: number; turn: number; accel: number; actT: number; trapT: number; kick: KickAction | null }
interface Man { ch: Actor; an: Animator; prev: Snap; cur: Snap; dust: number }
type Cine = { step: 'strike' | 'flight' | 'after' | 'goal'; t: number; dx: number; dz: number } | null;

const snap = (): Snap => ({ x: 0, z: 0, heading: 0, speed: 0, phase: 0, turn: 0, accel: 0, actT: 0, trapT: 9, kick: null });
const NONE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };

/** Nối lõi mô phỏng với hình, tiếng, điều khiển. Lõi không biết gì về lớp này. */
export class Game {
  world: World = makeWorld(20261223);
  readonly rig = new CameraRig();
  readonly sound = new Sound();
  readonly perf = new Perf();
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private readonly shadows = new Shadows(2048);
  private readonly fx = new Fx();
  private readonly ring = new PlayerRing();
  private readonly ball = new BallView();
  private readonly men: Man[] = [];
  private readonly cast: Cast;
  private modern = false;
  private goals: GoalView[] = [];
  private training!: Training;
  private stadium!: Stadium;
  private sky!: Sky;
  private readonly hud: Hud;
  private readonly input: InputHub;

  mode: 'load' | 'title' | 'play' | 'pause' | 'bench' = 'load';
  cineOn = true;
  private quality: Quality = 'auto';
  private dpr = 2;
  private size = { w: 844, h: 390 };
  private last = 0;
  private acc = 0;
  private time = 0;
  private stopFor = 0;
  private slow = 1;
  private cine: Cine = null;
  private readonly ballPrev = new THREE.Vector3();
  private readonly ballCur = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private cheerFor = 0;
  private sadFor = 0;
  private crowdHeat = 0;
  private cornerT = 9;
  private lineFor = 0;
  private refill = 0;
  private auto = { t: 0, bad: 0, good: 0, before: 0, wait: 0, stuck: false };
  private bench: { t: number; stage: number; rows: Sample[]; was: { crowd: boolean; q: Quality; cine: boolean }; done: (r: Sample[], info: string) => void } | null = null;
  private lesson = 0;
  private lessonT = 0;
  stats = { calls: 0, tris: 0 };

  constructor(canvas: HTMLCanvasElement, hud: Hud, input: InputHub) {
    this.hud = hud; this.input = input;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.info.autoReset = false; this.renderer.setClearColor(0xf0b98e, 1);
    this.cast = new Cast(this.renderer);
    input.onTap = () => { if (this.cine) this.endCine(); };
    try { this.lesson = Number(localStorage.getItem('bengio.lesson') ?? 0); } catch { /* chế độ riêng tư */ }
  }

  /** Dựng cảnh theo từng phần để màn chờ không bị đứng hình. */
  async build(step: (label: string) => void): Promise<void> {
    const rest = () => new Promise<void>((r) => setTimeout(r, 0));
    const noise = noiseTexture(); step('Trải cỏ'); await rest();
    this.scene.add(makePitch(noise), makeSea(noise)); step('Vẽ mây'); await rest();
    this.sky = makeSky(noise); this.scene.add(this.sky.group); step('Dựng bến cảng'); await rest();
    this.stadium = makeStadium(); this.scene.add(this.stadium.group); step('Căng lưới'); await rest();
    this.goals = [new GoalView(1), new GoalView(-1)]; this.scene.add(...this.goals.map((g) => g.group));
    this.training = new Training(); this.scene.add(this.training.group); step('Gọi Hải ra sân'); await rest();
    try { await this.cast.load('hai', ['hai']); this.modern = true; } catch (e) { console.warn('Chưa có mô hình mới, dùng bản cũ', e); }
    this.addMan(0); this.scene.add(this.ball.group, this.ring.mesh, this.fx.mesh, this.fx.lines);
    light.uFixedMap.value = null; this.scene.updateMatrixWorld(true);
    this.shadows.bake(this.renderer, this.scene, STATIC_LAYER, 2048);
    this.capture(); this.capture();
    this.resize(); this.mode = 'title'; this.rig.cut('title'); this.ring.mesh.visible = false;
  }

  private addMan(i: number): void {
    const hero = i === 0, look = i < 11 ? BENGIO[i]! : rivalLook(i - 11);
    const ch: Actor = this.modern ? this.cast.make(look, hero ? 2048 : 512) : new Character(look, hero ? 2048 : 512, hero ? 1 : 0.62);
    ch.root.traverse((o) => { o.matrixAutoUpdate = o === ch.root; });
    this.scene.add(ch.root); this.men.push({ ch, an: new Animator(i), prev: snap(), cur: snap(), dust: 0 });
  }

  /** Thêm hoặc bớt 21 cầu thủ chạy mẫu, mỗi khung hình dựng một người để không khựng. */
  async crowd(on: boolean): Promise<void> {
    if (on) {
      while (this.men.length < 22) { this.addMan(this.men.length); if (this.mode !== 'load') await new Promise((r) => setTimeout(r, 0)); }
      setCrowd(this.world, true); this.capture(); this.capture();
    } else setCrowd(this.world, false);
    for (let i = 1; i < this.men.length; i++) this.men[i]!.ch.root.visible = on;
    this.applyQuality();
  }

  // ---------- hình ảnh ----------
  setQuality(q: Quality): void { this.quality = q; this.auto = { t: 0, bad: 0, good: 0, before: 0, wait: 0, stuck: false }; this.dpr = { auto: 2, high: 2.5, mid: 1.75, low: 1.25 }[q]; this.applyQuality(); }
  private applyQuality(): void {
    const low = this.quality === 'low' || (this.quality === 'auto' && this.dpr < 1.4);
    this.shadows.resize(low ? 1024 : 2048);
    this.men.forEach((m, i) => { m.ch.outline.visible = i === 0 || !low; });
    this.resize();
  }
  resize(): void {
    const { w, h } = this.hud.fit(); this.size = { w, h };
    const d = Math.min(devicePixelRatio || 1, this.dpr);
    this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false); light.uRes.value.set(w * d, h * d);
  }

  /** Tự hạ hoặc nâng độ phân giải theo FPS đo được. */
  private tune(real: number): void {
    if (this.quality !== 'auto' || this.auto.stuck || this.mode !== 'play') return;
    const a = this.auto, f = this.perf.fps; a.t += real; if (a.wait > 0) { a.wait -= real; return; }
    if (a.before > 0) {
      // Vừa hạ hình: nếu FPS không khá hơn thì máy đang bị ghim nhịp, trả lại như cũ
      if (f < a.before * 1.08) { this.dpr = Math.min(2, this.dpr + 0.5); a.stuck = true; this.applyQuality(); }
      a.before = 0; return;
    }
    a.bad = f < 52 ? a.bad + real : 0; a.good = f > 58 ? a.good + real : 0;
    if (a.bad > 1.6 && this.dpr > 1.15) { a.before = f; this.dpr = Math.max(1.1, this.dpr - 0.35); a.wait = 1.4; a.bad = 0; this.applyQuality(); }
    else if (a.good > 12 && this.dpr < 2) { this.dpr = Math.min(2, this.dpr + 0.25); a.good = 0; a.wait = 1.4; this.applyQuality(); }
  }

  // ---------- trạng thái ----------
  start(): void { this.sound.unlock(); this.sound.whistle(1); this.mode = 'play'; this.rig.ease('play'); this.input.enabled = true; this.ring.mesh.visible = true; this.acc = 0; this.perf.reset(); this.lessonT = 0; this.teach(0); }
  pause(on: boolean): void { if (this.mode === 'title' || this.mode === 'load' || this.mode === 'bench') return; if (on) this.endCine(); this.mode = on ? 'pause' : 'play'; this.input.release(); this.input.enabled = !on; this.sound.pause(on); this.perf.gap(); }
  freshBall(): void { if (this.mode === 'play') { this.endCine(); giveBall(this.world); } }

  startBench(done: (r: Sample[], info: string) => void): void {
    this.bench = { t: -0.8, stage: 0, rows: [], was: { crowd: this.world.players.length > 1, q: this.quality, cine: this.cineOn }, done };
    this.mode = 'bench'; this.input.enabled = false; this.cineOn = false; this.quality = 'mid'; this.dpr = 2; this.applyQuality();
    void this.crowd(false); this.rig.cut('play'); this.ring.mesh.visible = true; this.hud.hint('Đang đo 1/3: một cầu thủ'); this.sound.pause(false);
  }

  private stepBench(real: number): Input {
    const b = this.bench!; b.t += real;
    if (b.t < 0) this.perf.reset();
    if (b.t >= 7.2) {
      b.rows.push(this.perf.read(['1 cầu thủ', '22 cầu thủ', '22 người + cận cảnh'][b.stage]!, this.stats.calls, this.stats.tris)); b.stage++; b.t = -0.8;
      if (b.stage === 1) { void this.crowd(true); this.hud.hint('Đang đo 2/3: 22 cầu thủ'); }
      if (b.stage === 2) this.hud.hint('Đang đo 3/3: cận cảnh');
      if (b.stage === 3) { this.finishBench(); return NONE; }
    }
    if (b.stage === 2) { const k = Math.floor((b.t + 1) / 1.7) % 3, s = (['strike', 'goal', 'flight'] as const)[k]!; if (this.rig.shot !== s) this.rig.cut(s, -1); } else if (this.rig.shot !== 'play') this.rig.cut('play');
    const a = this.time * 0.9; return { mx: Math.cos(a), mz: Math.sin(a * 2) * 0.8, sprint: Math.sin(a * 0.7) > 0, shoot: this.time % 4 > 3.4, pass: false };
  }

  private finishBench(): void {
    const b = this.bench!, gl = this.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); this.bench = null;
    const os = /OS (\d+_\d+)/.exec(navigator.userAgent)?.[1]?.replace('_', '.') ?? navigator.platform, d = this.renderer.getPixelRatio();
    const info = `Màn ${screen.width}x${screen.height}@${devicePixelRatio}, vẽ ${Math.round(this.size.w * d)}x${Math.round(this.size.h * d)}, iOS ${os}, ${ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'GPU ?'}, bản ${__BUILD__}`;
    this.cineOn = b.was.cine; this.setQuality(b.was.q); void this.crowd(b.was.crowd); this.hud.hint(''); this.rig.cut('play'); this.mode = 'pause'; b.done(b.rows, info);
  }

  // ---------- vòng lặp ----------
  frame = (now: number): void => {
    const real = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0; this.last = now;
    if (this.mode === 'load') return;
    if (this.mode === 'pause') { this.perf.gap(); return; }
    this.perf.frame(now); const t0 = performance.now();
    this.advance(real); this.draw();
    this.perf.work(performance.now() - t0); this.tune(real);
  };

  /** Tiến game thêm `real` giây thật: mô phỏng, hoạt cảnh, camera. Tách khỏi vẽ để máy thử tự động gọi được. */
  advance(real: number): void {
    this.time += real; light.uTime.value = this.time;
    const w = this.world, title = this.mode === 'title';
    const inp = this.mode === 'bench' ? this.stepBench(real) : this.input.read(this.rigYaw);
    // Nhịp thời gian: khựng khi va chạm mạnh, chậm lại trong cảnh quay
    this.stopFor = Math.max(0, this.stopFor - real);
    const target = this.stopFor > 0 ? 0.04 : this.cine ? this.cineSpeed() : 1;
    this.slow = this.stopFor > 0 ? target : this.slow + (target - this.slow) * damp(18, real);
    const dt = real * this.slow;
    if (!title) {
      this.acc = Math.min(this.acc + dt, 0.12);
      while (this.acc >= DT) { this.acc -= DT; stepWorld(w, inp, DT); this.capture(); this.react(w.events); w.events.length = 0; }
    }
    this.present(clamp(this.acc / DT, 0, 1), dt, real);
    this.direct(real);
    if (this.mode === 'play') this.teach(real);
  }

  private get rigYaw(): number { const c = this.rig.cam.matrixWorld.elements; return this.rig.shot === 'play' ? Math.atan2(-c[8]!, c[10]!) : 0; }

  private capture(): void {
    const w = this.world;
    for (let i = 0; i < w.players.length && i < this.men.length; i++) {
      const m = this.men[i]!, p = w.players[i]!, t = m.prev; m.prev = m.cur; m.cur = t;
      t.x = p.x; t.z = p.z; t.heading = p.heading; t.speed = p.speed; t.phase = p.phase; t.turn = p.turn; t.accel = p.accel; t.actT = p.actT; t.trapT = p.trapT; t.kick = p.kick;
    }
    this.ballPrev.copy(this.ballCur); this.ballCur.set(w.ball.x, w.ball.y, w.ball.z);
    if (this.ballPrev.distanceToSquared(this.ballCur) > 9) this.ballPrev.copy(this.ballCur);
  }

  private present(a: number, dt: number, real: number): void {
    const w = this.world, b = this.ballPrev.clone().lerp(this.ballCur, a), title = this.mode === 'title';
    this.cheerFor = Math.max(0, this.cheerFor - dt); this.sadFor = Math.max(0, this.sadFor - dt); this.cornerT += dt;
    for (let i = 0; i < w.players.length && i < this.men.length; i++) {
      const m = this.men[i]!, p = m.prev, c = m.cur, same = p.kick === c.kick;
      const s: BodyState = {
        x: lerp(p.x, c.x, a), z: lerp(p.z, c.z, a), heading: lerpAngle(p.heading, c.heading, a), speed: lerp(p.speed, c.speed, a),
        phase: (p.phase + (c.phase - p.phase + (c.phase < p.phase - 0.5 ? 1 : 0)) * a) % 1, turn: lerp(p.turn, c.turn, a), accel: lerp(p.accel, c.accel, a),
        kick: c.kick, kickT: same ? lerp(p.actT, c.actT, a) : c.actT, trapT: c.trapT, hasBall: w.ball.owner === i, charge: 0, alert: 1, cheer: 0, pose: 0,
      };
      if (i === 0) {
        s.charge = w.charge.power; s.cheer = smooth(0, 0.25, this.cheerFor);
        m.an.mood = this.cheerFor > 0 ? 'happy' : this.sadFor > 0 ? 'sad' : 'neutral';
        if (title) { s.heading = -0.3; s.alert = 0; s.pose = 1; this.look.copy(this.rig.cam.position); this.look.y += 0.25; b.set(s.x + 0.05, 0.135, s.z + 0.43); }
        else if (w.ball.owner === 0) { const h = s.heading, k = 7; this.look.set(s.x + Math.sin(h) * k, w.charge.on || s.kick ? 0.4 : 0.75, s.z + Math.cos(h) * k); if (s.charge > 0.2) this.look.set(PITCH.hl * Math.sign(Math.sin(h) || 1), 1.2, 0); }
        else this.look.copy(b);
        this.ring.update(s.x, s.z, s.heading, w.charge.on, w.charge.power, real); this.ring.mesh.visible = !title && this.cine === null;
        // Bụi tung mỗi khi chân đạp đất lúc nước rút
        const beat = Math.floor(s.phase * 2 + 0.1); if (beat !== m.dust && s.speed > 6.2 && !s.kick) this.fx.dust(s.x - Math.sin(s.heading) * 0.35, s.z - Math.cos(s.heading) * 0.35, 2, -Math.sin(s.heading), -Math.cos(s.heading), 0.8); m.dust = beat;
      } else this.look.copy(b);
      m.an.update(m.ch, s, this.look, b, dt);
      if (m.ch instanceof Hero) m.ch.fit(this.rig.cam, this.size.h, i === 0);
    }
    this.ball.update(w.ball, b.x, b.y, b.z, this.rig.cam, dt);
    for (const g of this.goals) g.update(w.ball, b.x, b.y, b.z, dt);
    this.training.update(w, this.time); this.stadium.update(this.time); this.sky.update(real);
    this.crowdHeat = Math.max(0, this.crowdHeat - real * 0.42); this.stadium.cheer.value += (Math.min(1, this.crowdHeat) - this.stadium.cheer.value) * damp(7, real);
    this.lineFor = Math.max(0, this.lineFor - real);
    this.fx.update(dt, real); this.sound.update(real);
    if (this.refill > 0) { this.refill -= dt; if (this.refill <= 0) { resetTargets(w); this.hud.score(w.score.goals, 0); } }
  }

  // ---------- đạo diễn ----------
  private cineSpeed(): number {
    const c = this.cine!, me = this.world.players[0]!;
    if (c.step === 'strike') return me.kick && !me.kick.done ? 0.34 : 0.26;
    if (c.step === 'flight') return lerp(0.5, 0.95, smooth(0, 0.5, c.t));
    return 1;
  }

  private direct(real: number): void {
    const w = this.world, me = w.players[0]!, m = this.men[0]!, k = me.kick;
    if (this.mode === 'play' && !this.cine && this.cineOn && k?.perfect && k.onGoal && !k.done && me.act === 'kick' && Math.abs(k.aimX - me.x) < 36) {
      this.cine = { step: 'strike', t: 0, dx: 1, dz: 0 }; this.rig.cut('strike', -Math.sign(Math.sin(me.heading)) || 1); this.hud.cine(true);
    }
    const c = this.cine, b = w.ball;
    if (c) {
      c.t += real; const v = Math.hypot(b.vx, b.vz);
      if (v > 6) { c.dx = b.vx / v; c.dz = b.vz / v; }
      if (c.step === 'strike' && k?.done && me.actT > k.contact + 0.13) { c.step = 'flight'; c.t = 0; this.rig.cut('flight'); }
      else if (c.step === 'flight' && (!b.live || b.owner >= 0 || c.t > 2.2)) { c.step = 'after'; c.t = 0; }
      else if (c.step === 'after' && c.t > (this.cheerFor > 0 ? 0.75 : 0.5)) { if (this.cheerFor > 0) { c.step = 'goal'; c.t = 0; this.rig.cut('goal'); } else this.endCine(); }
      else if (c.step === 'goal' && (c.t > 2.1 || this.cheerFor <= 0)) this.endCine();
    }
    const h = lerpAngle(m.prev.heading, m.cur.heading, 0.5), p = m.ch.root.position, crowd = w.players.length > 1 ? 1 : 0;
    this.rig.update({ px: p.x, pz: p.z, heading: h, speed: me.speed, vx: c ? c.dx : b.vx, vz: c ? c.dz : b.vz, bx: this.ball.pos.x, by: this.ball.pos.y, bz: this.ball.pos.z, charging: w.charge.on ? w.charge.t : 0, wide: crowd }, real, this.size.w / this.size.h);
    this.keyLight(real);
    const on = c?.step === 'flight' ? 0.5 : c?.step === 'strike' && k?.done ? 0.75 : this.lineFor > 0 ? 0.42 : 0;
    if (on) S.copy(this.ball.pos).project(this.rig.cam);
    if (c?.step === 'strike') S.set(-0.05, 0.1, 0); // chừa mặt nhân vật
    this.fx.setLines(on, clamp(S.x, -0.6, 0.6), clamp(S.y, -0.5, 0.5), this.size.w / this.size.h, c?.step === 'strike' ? 1.02 : 0.62);
  }

  /** Cảnh thường: nắng thật. Cảnh cận: đèn chính đứng chếch bên vai máy quay, tắt bóng tự đổ. */
  private keyLight(real: number): void {
    const close = this.rig.shot === 'strike' || this.rig.shot === 'goal' || this.rig.shot === 'title', cam = this.rig.cam;
    if (close) { cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; K.set(e[8]! * 0.62 - e[0]! * 0.62, 0.55, e[10]! * 0.62 - e[2]! * 0.62).normalize(); } else K.set(-0.56, 0.62, 0.55).normalize();
    light.uKey.value.lerp(K, this.rig.shot === 'play' ? damp(6, real) : 1).normalize(); light.uSelf.value = close ? 0 : 1;
  }

  private endCine(): void { if (!this.cine) return; this.cine = null; this.hud.cine(false); this.rig.cut('play'); this.input.release(); }

  // ---------- phản ứng với sự kiện của lõi ----------
  private react(ev: SimEvent[]): void {
    const w = this.world, s = this.sound, b = w.ball;
    for (const e of ev) switch (e.type) {
      case 'touch': s.touch(e.hard); if (e.hard > 0.75) this.fx.grass(b.x, b.z, 2, 1.2); break;
      case 'trap': s.touch(clamp(e.hard / 14, 0.3, 1)); if (e.hard > 6) this.fx.dust(b.x, b.z, 3); break;
      case 'kick': {
        const k = e.kick, p = k.type === 'shot' ? k.power : 0.3; s.kick(p); this.ball.hot = k.perfect && k.onGoal;
        this.fx.impact(b.x, b.y + 0.05, b.z, p, this.ball.hot);
        if (k.type === 'shot' && k.power > 0.5) { this.stopFor = this.cine ? 0.1 : 0.05; this.rig.kick(0.35 + k.power * 0.4); this.lineFor = 0.22; }
        if (this.lesson === 2 && k.type === 'shot') this.nextLesson(); break;
      }
      case 'bounce': s.bounce(e.hard); if (e.hard > 5) this.fx.grass(e.x, e.z, 4, 1.6); break;
      case 'post': s.post(e.hard); if (e.hard > 5) { this.rig.kick(0.5); this.stopFor = 0.05; this.fx.impact(e.x, e.y, e.z, 0.4, false); if (b.live) { this.hud.call(e.y > 2.2 ? 'TRÚNG XÀ!' : 'TRÚNG CỘT!', 'coral'); s.roar(0.5, 0.5); this.crowdHeat = 0.5; } } break;
      case 'net': s.net(e.hard); break;
      case 'board': s.board(e.hard); if (e.hard > 9) this.rig.kick(0.2); break;
      case 'keeper': s.wood(e.hard); if (e.hard > 6) { this.rig.kick(0.4); this.fx.impact(b.x, b.y, b.z, 0.35, false); this.hud.call('THỦ MÔN GỖ CẢN!', 'coral', true); this.sadFor = 1.2; s.groan(); } break;
      case 'target': {
        const n = w.targets.filter((t) => t.hit).length, t = w.targets[e.index]!; s.ding(n - 1); this.cornerT = t.y > 1.2 ? 0 : 5; this.fx.burst(PITCH.hl - 0.1, t.y, t.z, [0.95, 0.38, 0.24]); this.hud.score(w.score.goals, n);
        if (e.all) { this.refill = 3.2; setTimeout(() => this.hud.call('HẠ CẢ BỐN BIA!', 'gold', true), 1400); } break;
      }
      case 'goal': {
        this.hud.call(this.cornerT < 0.3 ? 'GÓC CHỮ\u00a0A!!!' : 'VÀO!!!', 'gold'); this.cornerT = 9; s.roar(1, 2.1); s.drums(); this.crowdHeat = 1.9; this.cheerFor = 2.7; this.rig.kick(0.5);
        this.fx.confetti(e.side * (PITCH.hl + 1), -5.4, 34, -e.side); this.fx.confetti(e.side * (PITCH.hl + 1), 5.4, 34, -e.side); this.hud.score(w.score.goals, w.targets.filter((t) => t.hit).length); break;
      }
      case 'miss': if (this.cheerFor <= 0) { this.sadFor = 1.3; if (b.y > -2) this.hud.call('TRẬT RỒI!', '', true); s.groan(); } break;
      case 'splash': this.fx.splash(e.x, e.z); s.splash(); this.hud.call('BÕM!', '', true); break;
      case 'newball': s.bounce(4); break;
      case 'whiff': break;
    }
  }

  // ---------- hướng dẫn ----------
  private nextLesson(): void { this.lesson++; this.lessonT = 0; try { localStorage.setItem('bengio.lesson', String(this.lesson)); } catch { /* bỏ qua */ } }
  private teach(real: number): void {
    const me = this.world.players[0]!, touch = this.input.touch; this.lessonT += real;
    if (this.lesson === 0) { this.hud.hint(touch ? 'Đặt ngón cái lên nửa trái màn hình rồi kéo để chạy' : 'Phím WASD hoặc mũi tên để chạy'); if (me.speed > 3 && this.lessonT > 0.9) this.nextLesson(); }
    else if (this.lesson === 1) { this.hud.hint(touch ? 'Kéo cần ra hết cỡ để bứt tốc' : 'Giữ Shift để bứt tốc'); if (me.speed > 6.6 && this.lessonT > 0.9) this.nextLesson(); }
    else if (this.lesson === 2) this.hud.hint(touch ? 'Giữ nút SÚT, thả khi vòng lực tới khoảng xanh' : 'Giữ K, thả khi vòng lực tới khoảng xanh');
    else if (this.lesson === 3 && this.lessonT > 2.5) { this.hud.hint(touch ? 'Lúc sút, đẩy cần lên hoặc xuống để chọn góc' : 'Lúc sút, giữ W hoặc S để chọn góc', 5200); this.nextLesson(); }
    else if (this.lesson === 3) this.hud.hint('');
  }

  draw(): void {
    const r = this.renderer; r.info.reset(); this.scene.updateMatrixWorld();
    const wide = this.world.players.length > 1; this.shadows.render(r, this.scene, this.rig.focus, this.rig.shot === 'play' ? (wide ? 62 : 46) : 38);
    this.rig.cam.updateMatrixWorld(); r.render(this.scene, this.rig.cam);
    this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles };

  }
  get pixelRatio(): number { return this.renderer.getPixelRatio(); }
}
const S = new THREE.Vector3(), K = new THREE.Vector3();
declare const __BUILD__: string;
