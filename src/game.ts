import * as THREE from 'three';
import { Sound } from './audio/audio.ts';
import { Animator, type BodyState } from './character/animator.ts';
import type { Actor } from './character/actor.ts';
import { Cast } from './character/cast.ts';
import { Character } from './character/character.ts';
import { Hero } from './character/hero.ts';
import { BENCH, PHOTO } from './character/photo.ts';
import { Studio, type Faces } from './character/portrait.ts';
import { BENGIO, REF, rivalLook } from './character/look.ts';
import type { InputHub } from './input/input.ts';
import { Beacon } from './render/beacon.ts';
import { BallView } from './render/ballView.ts';
import { CameraRig } from './render/cameraRig.ts';
import { AimMark, Fx, PlayerRing } from './render/fx.ts';
import { GoalView } from './render/goal.ts';
import { Shadows } from './render/shadow.ts';
import { shine, type VenueId } from './render/mood.ts';
import { STATIC_LAYER } from './render/stadium.ts';
import { makeVenue, type Venue } from './render/venue.ts';
import { noiseTexture } from './render/textures.ts';
import { light } from './render/toon.ts';
import { Training } from './render/training.ts';
import { DT, PITCH } from './sim/constants.ts';
import { clamp, damp, lerp, lerpAngle, smooth } from './sim/math.ts';
import type { Ball, Input, KickAction, SimEvent } from './sim/types.ts';
import { giveBall, makeWorld, resetTargets, setCrowd, stepWorld, type World } from './sim/world.ts';
import { Referee, REF_ID } from './match/referee.ts';
import type { Cell, Reel } from './match/replay.ts';
import { MatchShow, type Bill, type Wrap } from './match/show.ts';
import { skitPose, skitProps, type Skit, type SkitId } from './cup/skits.ts';
import type { RivalId, TeamId } from './data/squads.ts';
import { Emotes } from './render/emotes.ts';
import { Gear, PropBox, type GearId } from './render/gagProps.ts';
import type { Lockstep } from './net/lockstep.ts';
import { stepMatch } from './sim/match/match.ts';
import { powerOf } from './sim/match/human.ts';
import { CHEER, isGk, type Match } from './sim/match/state.ts';
import type { Hud } from './ui/hud.ts';
import { Perf, type Sample } from './ui/perf.ts';

export type Quality = 'auto' | 'high' | 'mid' | 'low';
interface Snap { x: number; z: number; heading: number; speed: number; phase: number; turn: number; accel: number; actT: number; trapT: number; kick: KickAction | null }
interface Man { ch: Actor; an: Animator; prev: Snap; cur: Snap; dust: number; /** Giây còn lại của lớp muội than trên mặt. */ soot: number; /** Người này đội phụ kiện chung của trường. */ gear: boolean }
type Cine = { step: 'strike' | 'flight' | 'after' | 'goal'; t: number; dx: number; dz: number } | null;

const snap = (): Snap => ({ x: 0, z: 0, heading: 0, speed: 0, phase: 0, turn: 0, accel: 0, actT: 0, trapT: 9, kick: null });
const NONE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };

/** Nối lõi mô phỏng với hình, tiếng, điều khiển. Lõi không biết gì về lớp này. */
export class Game {
  /** Sân tập và trận đấu dùng chung cảnh; match khác null là đang đá trận. */
  private readonly drill: World = makeWorld(20261223);
  world: World = this.drill;
  match: Match | null = null;
  readonly show: MatchShow;
  private readonly emotes = new Emotes();
  private readonly props = new PropBox();
  private readonly fly = { x: 1, z: 0 };
  readonly rig = new CameraRig();
  readonly sound = new Sound();
  readonly perf = new Perf();
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  private readonly shadows = new Shadows(2048);
  private readonly fx = new Fx();
  private readonly ring = new PlayerRing();
  private readonly ring2 = new PlayerRing(true);
  private readonly mark = new AimMark();
  private readonly ball = new BallView();
  private readonly men: Man[] = [];
  private readonly cast: Cast;
  private modern = false;
  private goals: GoalView[] = [];
  private training!: Training;
  /** Sân nhà luôn giữ sẵn cho màn chính và sân tập; sân khách dựng khi cần, mỗi lúc chỉ giữ một. */
  private noise!: THREE.Texture; private home!: Venue; private away: Venue | null = null; private venue!: Venue;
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
  /** Mốc của bài nhập môn: một chỗ trên cỏ, hoặc số thứ tự của người đang được chỉ. */ private guidepost: { x: number; z: number } | number | null = null; private readonly beacon = new Beacon(); /** Học xong bài nhập môn. */ onGraduate: (() => void) | null = null;
  /** Chỗ để màn giải đấu ghi sổ khi trận kết thúc. */ onResult: ((m: Match) => Wrap | null) | null = null;
  private rival: RivalId = 'gaxep';
  private gear: { id: GearId; view: Gear } | null = null; private ref: Referee | null = null;
  private skit: Skit | null = null;
  /** Dây nối với máy kia khi đá hai người; null là đá với máy. */ net: Lockstep | null = null;
  /** Còn phải đá đuổi bao nhiêu bước sau khi nắn lại trận theo máy kia. */ chase = 0;
  private turned = false;
  private readonly studio: Studio;
  /** Chân dung của 22 người đang có mặt, theo thứ tự trên sân. */ readonly faces: (Faces | null)[] = [];

  constructor(canvas: HTMLCanvasElement, hud: Hud, input: InputHub) {
    this.hud = hud; this.input = input;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.info.autoReset = false; this.renderer.setClearColor(0xf0b98e, 1);
    this.cast = new Cast(this.renderer); this.studio = new Studio(this.renderer);
    input.onTap = () => { if (this.match) this.show.tap(); else if (this.cine) this.endCine(); };
    const V = new THREE.Vector3(), men = this.men, game = this;
    this.show = new MatchShow({
      rig: this.rig, sound: this.sound, fx: this.fx, emotes: this.emotes, props: this.props, hud, get size() { return game.size; }, ball: this.ball.pos, cineOn: () => this.cineOn, touch: () => input.touch, device: () => input.device, rumble: (k, ms) => input.rumble(k, ms),
      ref: () => this.ref, body: (id) => (id === REF_ID && this.ref ? this.ref.ch.root.position : men[id]!.ch.root.position), project: (x, y, z) => { V.set(x, y, z).project(this.rig.cam); return { x: (V.x * 0.5 + 0.5) * this.size.w, y: (0.5 - V.y * 0.5) * this.size.h, on: V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.15 }; },
      flash: (id, v) => { men[id]!.ch.u.uFlash.value = v; }, freeze: (t) => { this.stopFor = Math.max(this.stopFor, t); }, streaks: (t) => { this.lineFor = t; }, heat: (v) => { this.crowdHeat = v; }, done: (m) => this.onResult?.(m) ?? null, soot: (id, s) => { men[id]!.soot = s; }, face: (id) => this.faces[id] ?? null,
      mark: (at) => { this.guidepost = at; }, layout: () => ({ arrows: input.layout === 'arrows', two: input.two }), graduate: () => this.onGraduate?.(),
    });
    try { this.lesson = Number(localStorage.getItem('bengio.lesson') ?? 0); } catch { /* chế độ riêng tư */ }
  }

  /** Dựng cảnh theo từng phần để màn chờ không bị đứng hình. */
  async build(step: (label: string) => void): Promise<void> {
    const rest = () => new Promise<void>((r) => setTimeout(r, 0));
    this.noise = noiseTexture(); step('Trải cỏ'); await rest();
    this.home = this.venue = await makeVenue('bengio', this.noise, (k) => step(k < 0.4 ? 'Vẽ mây' : k < 0.8 ? 'Dựng bến cảng' : 'Căng lưới')); this.scene.add(this.home.group); await rest();
    this.goals = [new GoalView(1), new GoalView(-1)]; this.scene.add(...this.goals.map((g) => g.group));
    this.training = new Training(); this.scene.add(this.training.group); step('Gọi Hải ra sân'); await rest();
    try { await this.cast.load('hai', ['hai']); this.modern = true; } catch (e) { console.warn('Chưa có mô hình mới, dùng bản cũ', e); }
    this.addMan(0); this.ring2.mesh.visible = false; this.scene.add(this.ball.group, this.ring.mesh, this.ring2.mesh, this.mark.mesh, this.beacon.group, this.fx.mesh, this.fx.lines, this.emotes.mesh, this.props.group);
    light.uFixedMap.value = null; this.scene.updateMatrixWorld(true);
    this.shadows.bake(this.renderer, this.scene, STATIC_LAYER, 2048);
    this.capture(); this.capture();
    this.resize(); this.mode = 'title'; this.rig.cut('title'); this.ring.mesh.visible = false;
  }

  /** Xoay cả sân bãi, trời biển và nắng nửa vòng, cho người cầm đội khách cũng thấy đội mình đá về phía biển như đội nhà. */
  private turn(on: boolean): void {
    this.rig.flip = on; if (on === this.turned) return; this.turned = on; light.uKey.value.x *= -1; light.uKey.value.z *= -1; this.relight();
  }
  /** Đặt lại hướng sân, nắng, màu trời và bóng đổ của cảnh vật theo sân đang đá. */
  private relight(): void {
    const V = this.venue; this.home.group.visible = V === this.home; V.group.rotation.y = this.turned ? Math.PI : 0; V.group.traverse((o) => { if (!o.matrixAutoUpdate) return; o.updateMatrix(); });
    shine(V.mood, this.turned); this.renderer.setClearColor(V.mood.clear, 1); light.uGloom.value.set(0, 0, 0, 0); light.uPower.value = 1; light.uFixedMap.value = null; this.scene.updateMatrixWorld(true); this.shadows.bake(this.renderer, this.scene, STATIC_LAYER, 2048);
  }
  /** Chuyển sang đá ở sân khác. Sân khách cũ được dỡ đi trước khi dựng sân mới cho nhẹ máy. */
  async travel(id: VenueId, step?: (k: number) => void): Promise<void> {
    if (this.venue.id === id) return; if (this.away && this.away.id !== id && id !== 'bengio') { this.scene.remove(this.away.group); this.away.dispose(); this.away = null; }
    if (id === 'bengio') { if (this.away) this.away.group.visible = false; this.venue = this.home; } else { this.away ??= await makeVenue(id, this.noise, step); this.scene.add(this.away.group); this.away.group.visible = true; this.venue = this.away; } this.relight();
  }

  /** Dựng cầu thủ thứ i. Ô đã có người thì thay người mới vào đúng chỗ đó. */
  private addMan(i: number): void {
    const hero = i === 0, look = i < 11 ? BENGIO[i]! : rivalLook(i - 11, this.rival), old = this.men[i];
    const ch: Actor = this.modern ? this.cast.make(look, hero ? 2048 : 512) : new Character(look, hero ? 2048 : 512, hero ? 1 : 0.62);
    this.faces[i] = ch instanceof Hero ? this.studio.shoot(ch, 144, look.gear ? GEAR_OF[this.rival] : null) : null;
    ch.root.traverse((o) => { o.matrixAutoUpdate = o === ch.root; }); this.scene.add(ch.root);
    if (old) { this.scene.remove(old.ch.root); old.ch.dispose(); old.ch = ch; old.an = new Animator(i); old.soot = 0; old.gear = !!look.gear; } else this.men.push({ ch, an: new Animator(i), prev: snap(), cur: snap(), dust: 0, soot: 0, gear: !!look.gear });
  }
  /** Chân dung cho trang kỷ yếu: người đang có mặt thì lấy ảnh sẵn, người khác thì dựng tạm, chụp rồi trả bộ nhớ. */
  async snap(team: TeamId, i: number): Promise<Faces | null> {
    const at = team === 'bengio' ? i : team === this.rival ? i + 11 : -1; if (at >= 0 && this.faces[at] && !this.calling) return this.faces[at]!; await new Promise((r) => setTimeout(r, 16)); if (!this.modern) return null;
    const look = team === 'bengio' ? BENGIO[i]! : rivalLook(i, team), h = this.cast.make(look, 256), f = this.studio.shoot(h, 144, look.gear && team !== 'bengio' ? GEAR_OF[team] : null); h.dispose(); return f;
  }
  /** Gọi đồng đội ra chụp ảnh chung ở màn hình chính: mỗi nhịp dựng một người, đang bận vào trận thì thôi. */
  async gather(): Promise<void> { for (let i = this.men.length; i < 11; i++) { await new Promise((r) => setTimeout(r, 130)); if (this.mode !== 'title' || this.calling || this.men.length !== i) return; this.addMan(i); this.joined[i] = this.time; } }
  private readonly joined: number[] = []; private calling = false;
  /** Cả đội đứng sau đội trưởng, xoay theo ống kính một chút để không ai che ai. */
  private group(dt: number): void {
    const o = this.men[0]!.ch.root.position, c = this.rig.cam.position, h = Math.atan2(c.x - o.x, c.z - o.z) * 0.8, s = Math.sin(h), k = Math.cos(h), eye = this.look.copy(c);
    PHOTO.forEach((p, n) => {
      const m = this.men[n + 1]; if (!m) return; const x = o.x + p.x * k - p.z * s, z = o.z - p.x * s - p.z * k, born = Math.min(1, (this.time - (this.joined[n + 1] ?? -9)) / 0.32), pop = born < 1 ? 1 + 0.22 * Math.sin(born * Math.PI) - (1 - born) ** 2 : 1; m.ch.root.visible = true; if (born <= 0.06) this.fx.dust(x, z, 3, 0, 0, 0.9);
      m.an.mood = this.skit && this.skit.t > 0.7 ? 'happy' : 'neutral'; m.an.update(m.ch, { x, z, heading: h + p.turn, speed: 0, phase: 0, turn: 0, accel: 0, kick: null, kickT: 0, trapT: 9, hasBall: false, charge: 0, alert: 0, cheer: 0, pose: 0, photo: p.id }, eye, this.ball.pos, dt); m.ch.root.scale.setScalar(Math.max(0.01, pop)); if (p.up) m.ch.root.position.y += BENCH.y; if (m.ch instanceof Hero) m.ch.setLevel(1);
    });
    const B = this.props.get('bench'); B.position.set(o.x + BENCH.x * k - BENCH.z * s, 0, o.z - BENCH.x * s - BENCH.z * k); B.rotation.y = h;
    // Con Vện chen vào khung hình, đuôi vẫy không ngừng
    if (!this.skit) { const x = o.x + 0.66 * k - 0.62 * s, z = o.z - 0.66 * s - 0.62 * k; this.props.dog.update({ on: true, x, z, heading: h - 0.45, speed: 0, phase: 0, has: false, t: this.time, due: 0, gone: false }, x, z, h - 0.45, this.time); }
    for (let i = 11; i < this.men.length; i++) this.men[i]!.ch.root.visible = false;
  }

  /** Đội khách đổi thì thay áo, thay người và phụ kiện, dựng dần từng người để không khựng. */
  private async guests(id: RivalId, step?: (k: number) => void): Promise<void> {
    const rest = () => new Promise<void>((r) => setTimeout(r, 0)), swap = id !== this.rival; this.calling = true; await rest(); const had = this.men.length; this.rival = id;
    while (this.men.length < 22) { this.addMan(this.men.length); step?.(this.men.length / 22); await rest(); }
    if (swap) for (let i = 11; i < had; i++) { this.addMan(i); step?.((i - 10) / 11); await rest(); }
    if (!this.ref && this.modern) { const ch = this.cast.make(REF, 512); ch.root.traverse((o) => { o.matrixAutoUpdate = o === ch.root; }); this.scene.add(ch.root); ch.root.visible = false; this.ref = new Referee(ch); await rest(); }
    const g = GEAR_OF[id]; if (this.gear?.id !== g) { if (this.gear) this.scene.remove(this.gear.view.group); this.gear = g ? { id: g, view: new Gear(g, 11) } : null; if (this.gear) this.scene.add(this.gear.view.group); } this.calling = false;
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

  // ---------- trận đấu ----------
  /** Vào trận: gọi đủ 22 người (dựng dần để không khựng) rồi giao sân khấu cho đạo diễn. */
  async startMatch(o: Omit<Bill, 'seed'> & { seed?: number }, step?: (k: number) => void, net: Lockstep | null = null, go?: () => Promise<void>): Promise<void> {
    await this.guests(o.rival, step && ((k) => step(k * 0.8))); await this.travel(o.venue ?? 'bengio', step && ((k) => step(0.8 + k * 0.2))); await go?.(); this.net = net; this.chase = 0; this.turn(o.duo?.side === 1); this.skit = null; this.props.clear(); this.props.dog.root.visible = false;
    this.endCine(); this.sound.unlock(); this.fx.clear(); this.match = this.show.begin({ ...o, seed: o.seed ?? (Date.now() % 1e6) + 1 }); this.world = this.match; this.training.group.visible = false;
    if (this.ref) this.ref.ch.root.visible = true; for (const m of this.men) { m.ch.root.visible = true; m.ch.root.scale.setScalar(1); m.ch.u.uFlash.value = 0; m.an.mood = 'neutral'; } this.cheerFor = this.sadFor = 0; this.capture(); this.capture(); this.applyQuality();
    this.mode = 'play'; this.input.enabled = true; this.acc = 0; this.slow = 1; this.perf.reset(); this.hud.hint('');
  }
  leaveMatch(): void {
    if (!this.match) return; for (const g of this.goals) g.veil(true); this.mark.set(null); this.show.stop(); this.net = null; this.turn(false); this.ring2.mesh.visible = false; this.match = null; void this.travel('bengio'); this.sound.place('bengio'); if (this.ref) this.ref.ch.root.visible = false; this.world = this.drill; this.training.group.visible = true; this.fx.clear(); for (let i = 0; i < this.men.length; i++) { this.men[i]!.ch.root.visible = i === 0 || this.drill.players.length > 1; this.men[i]!.soot = 0; }
    this.capture(); this.capture(); this.hud.cine(false); this.mode = 'title'; this.rig.cut('title'); this.ring.mesh.visible = false; this.input.enabled = false; this.input.release(); this.applyQuality();
  }

  // ---------- hình ảnh ----------
  setQuality(q: Quality): void { this.quality = q; this.auto = { t: 0, bad: 0, good: 0, before: 0, wait: 0, stuck: false }; this.dpr = { auto: 2, high: 2.5, mid: 1.75, low: 1.25 }[q]; this.applyQuality(); }
  private applyQuality(): void {
    const low = this.quality === 'low' || (this.quality === 'auto' && this.dpr < 1.4);
    this.shadows.resize(low ? 1024 : 2048);
    this.men.forEach((m, i) => { m.ch.outline.visible = i === 0 || !low || this.match !== null; });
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
  start(): void { this.props.clear(); this.props.dog.root.visible = false; for (const m of this.men.slice(1)) m.ch.root.visible = this.drill.players.length > 1; this.sound.unlock(); this.sound.whistle(1); this.mode = 'play'; this.rig.ease('play'); this.input.enabled = true; this.ring.mesh.visible = true; this.acc = 0; this.perf.reset(); this.lessonT = 0; this.teach(0); }
  pause(on: boolean): void { if (this.mode === 'title' || this.mode === 'load' || this.mode === 'bench') return; if (on) this.endCine(); this.mode = on ? 'pause' : 'play'; this.input.release(); this.input.enabled = !on; this.sound.pause(on); this.perf.gap(); }
  /** Từ sân tập về màn chính. */
  toTitle(): void { this.endCine(); this.mode = 'title'; this.rig.cut('title'); this.ring.mesh.visible = false; this.input.enabled = false; this.input.release(); }
  freshBall(): void { if (this.mode === 'play' && !this.match) { this.endCine(); giveBall(this.world); } }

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
    this.input.poll();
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
    const target = this.stopFor > 0 ? 0.04 : this.match ? this.show.speed() : this.cine ? this.cineSpeed() : 1;
    this.slow = this.stopFor > 0 ? target : this.slow + (target - this.slow) * damp(18, real);
    const N = this.net, dt = real * this.slow * (N ? N.pace(this.slow, this.acc / DT) : 1); N?.watch(inp);
    if (!title) {
      this.acc = Math.min(this.acc + dt, 0.12);
      if (N && this.match) this.hunt(N, this.match);
      while (this.acc >= DT) {
        // Đá hai người: chưa có nút bấm của máy kia cho bước này thì đứng chờ, không đoán mò
        if (N && this.match && !N.ready) { this.acc = Math.min(this.acc, DT); break; }
        this.acc -= DT; const M = this.match;
        // Lấy sự kiện ra khỏi hàng đợi trước khi diễn: lỡ một màn diễn hỏng thì chỉ mất màn đó, trận vẫn chạy tiếp
        if (M) { const L = this.show.lesson; if (N) { this.show.beat(); N.step(M); } else stepMatch(M, L ? L.before(inp) : inp, DT); this.capture(); const hits = M.events.splice(0), ev = M.ev.splice(0); this.show.record(hits); for (const e of hits) this.show.physics(e); this.show.react(ev); L?.after(ev); } else { stepWorld(w, inp, DT); this.capture(); this.react(w.events); w.events.length = 0; }
      }
    }
    N?.flush(); this.present(clamp(this.acc / DT, 0, 1), dt, real);
    if (this.match) this.directMatch(dt, real); else { this.direct(real); if (this.mode === 'play') this.teach(real); }
  }

  /** Vừa nắn trận theo máy kia: chạy bù thật nhanh cho tới đúng chỗ đang chiếu, không diễn lại những gì đã xem. */
  private hunt(N: Lockstep, M: Match): void { let k = 240; while (this.chase > 0 && k-- > 0 && N.ready) { this.show.beat(); N.step(M); M.events.length = M.ev.length = 0; this.chase--; } }

  private readonly mug = (id: number): HTMLCanvasElement | null => this.faces[id]?.win ?? null;
  private get rigYaw(): number { const c = this.rig.cam.matrixWorld.elements; return this.rig.shot === 'play' ? Math.atan2(-c[8]!, c[10]!) : this.rig.flip ? Math.PI : 0; }

  private capture(): void {
    const w = this.world;
    for (let i = 0; i < w.players.length && i < this.men.length; i++) {
      const m = this.men[i]!, p = w.players[i]!, t = m.prev; m.prev = m.cur; m.cur = t;
      t.x = p.x; t.z = p.z; t.heading = p.heading; t.speed = p.speed; t.phase = p.phase; t.turn = p.turn; t.accel = p.accel; t.actT = p.actT; t.trapT = p.trapT; t.kick = p.kick;
      if ((m.prev.x - t.x) ** 2 + (m.prev.z - t.z) ** 2 > 2) Object.assign(m.prev, t);
    }
    this.ballPrev.copy(this.ballCur); this.ballCur.set(w.ball.x, w.ball.y, w.ball.z);
    if (this.ballPrev.distanceToSquared(this.ballCur) > 9) this.ballPrev.copy(this.ballCur);
  }

  /** Chiếu chậm: dựng lại dáng người và đường bóng từ cuộn băng, trận thật vẫn lặng lẽ trôi phía sau. */
  private rerun(R: Reel, t: number, b: THREE.Vector3): Ball {
    for (const c of R.seek(t)) { if (c.kick) { this.sound.kick(c.kick * 0.7); this.fx.impact(c.ball.x, c.ball.y + 0.05, c.ball.z, c.kick * 0.6, false); } if (c.net) this.sound.net(c.net * 0.6); }
    if (R.fresh) { for (const g of this.goals) g.reset(); for (const c of R.lead(10)) this.still(c, c, 0, DT, b.set(c.ball.x, c.ball.y, c.ball.z)); }
    const [p, c, f] = R.pair; b.set(lerp(p.ball.x, c.ball.x, f), lerp(p.ball.y, c.ball.y, f), lerp(p.ball.z, c.ball.z, f)); this.still(p, c, f, R.dt, b); if (R.fresh) this.ball.jump(b.x, b.y, b.z); return p.ball;
  }
  private still(p: Cell, c: Cell, f: number, dt: number, b: THREE.Vector3): void {
    for (let i = 0; i < p.men.length; i++) {
      const m = this.men[i]!, q = p.men[i]!, r = c.men[i]!, g = q.gag, h = r.gag, same = q.kick === r.kick, star = this.show.starring(i), has = p.ball.owner === i, cam = this.rig.cam.position;
      const s: BodyState = { x: lerp(q.x, r.x, f), z: lerp(q.z, r.z, f), heading: lerpAngle(q.heading, r.heading, f), speed: lerp(q.speed, r.speed, f), phase: (q.phase + (r.phase - q.phase + (r.phase < q.phase - 0.5 ? 1 : 0)) * f) % 1, turn: lerp(q.turn, r.turn, f), accel: lerp(q.accel, r.accel, f), kick: q.kick, kickT: same ? lerp(q.actT, r.actT, f) : q.actT, trapT: q.trapT, hasBall: has && !g, charge: 0, alert: 1, cheer: 0, pose: 0, hug: q.hug ? 1 : 0, gag: g ? { ...g, t: h && h.id === g.id && h.t >= g.t ? lerp(g.t, h.t, f) : g.t } : null };
      if (has) this.look.set(s.x + Math.sin(s.heading) * 7, 0.8, s.z + Math.cos(s.heading) * 7); else this.look.copy(b); m.an.mood = q.mood; m.an.update(m.ch, s, this.look, b, dt); m.ch.root.visible = star || Math.hypot(cam.x - s.x, cam.z - s.z) > 2.2; if (m.ch instanceof Hero) m.ch.fit(this.rig.cam, this.size.h, star);
    }
  }

  private present(a: number, dt: number, real: number): void {
    const R = this.match ? this.show.reel : null, w = this.world, M = this.match, star = M ? this.show.pad.active : 0, b = this.ballPrev.clone().lerp(this.ballCur, a), title = this.mode === 'title';
    this.cheerFor = Math.max(0, this.cheerFor - dt); this.sadFor = Math.max(0, this.sadFor - dt); this.cornerT += dt;
    const B = R ? this.rerun(R, M!.phaseT + a * DT - CHEER.joy, b) : w.ball, step = R ? R.dt : dt;
    for (let i = 0; !R && i < w.players.length && i < this.men.length; i++) {
      const m = this.men[i]!, p = m.prev, c = m.cur, same = p.kick === c.kick;
      const s: BodyState = {
        x: lerp(p.x, c.x, a), z: lerp(p.z, c.z, a), heading: lerpAngle(p.heading, c.heading, a), speed: lerp(p.speed, c.speed, a),
        phase: (p.phase + (c.phase - p.phase + (c.phase < p.phase - 0.5 ? 1 : 0)) * a) % 1, turn: lerp(p.turn, c.turn, a), accel: lerp(p.accel, c.accel, a),
        kick: c.kick, kickT: same ? lerp(p.actT, c.actT, a) : c.actT, trapT: c.trapT, hasBall: w.ball.owner === i, charge: 0, alert: 1, cheer: 0, pose: 0,
      };
      if (M) { this.actor(M, i, m, s, b, a, dt, real); continue; }
      if (i === star) {
        s.charge = w.charge.power; s.cheer = smooth(0, 0.25, this.cheerFor);
        m.an.mood = this.cheerFor > 0 ? 'happy' : this.sadFor > 0 ? 'sad' : 'neutral';
        if (title) { s.heading = -0.3; s.alert = 0; s.pose = 1; this.look.copy(this.rig.cam.position); this.look.y += 0.25; b.set(s.x + 0.05, 0.135, s.z + 0.43); if (this.skit) { const q = skitPose(this.skit); s.pose = 0; if (q.run) { s.speed = 7.6; s.phase = (this.time * 1.75) % 1; s.alert = 1; } if (q.gag) s.gag = q.gag; m.an.mood = q.mood; s.heading = Math.atan2(this.rig.cam.position.x - s.x, this.rig.cam.position.z - s.z) - 0.32; if (this.skit.id !== 'sht') b.y = -3; } }
        else if (w.ball.owner === 0) { const h = s.heading, k = 7; this.look.set(s.x + Math.sin(h) * k, w.charge.on || s.kick ? 0.4 : 0.75, s.z + Math.cos(h) * k); if (s.charge > 0.2) this.look.set(PITCH.hl * Math.sign(Math.sin(h) || 1), 1.2, 0); }
        else this.look.copy(b);
        const T = w.players[0]!.trick; if (T && T.id !== 'knock') s.gag = { id: T.id, t: T.t, dur: T.dur, side: T.side, seed: 0 };
        this.ring.update(s.x, s.z, s.heading, w.charge.on, w.charge.power, real); this.ring.mesh.visible = !title && this.cine === null;
        // Bụi tung mỗi khi chân đạp đất lúc nước rút
        const beat = Math.floor(s.phase * 2 + 0.1); if (beat !== m.dust && s.speed > 6.2 && !s.kick) this.fx.dust(s.x - Math.sin(s.heading) * 0.35, s.z - Math.cos(s.heading) * 0.35, 2, -Math.sin(s.heading), -Math.cos(s.heading), 0.8); m.dust = beat;
      } else this.look.copy(b);
      m.an.update(m.ch, s, this.look, b, dt);
      if (m.ch instanceof Hero) m.ch.fit(this.rig.cam, this.size.h, i === 0);
    }
    if (R) { if (this.ref) this.ref.ch.root.visible = false; this.props.dog.root.visible = false; } else if (M) { this.stageMatch(M, b, a); const T = this.ref; if (T) { T.update(M, this.show.talking, dt, this.look, b); const c = this.rig.cam.position, near = this.rig.shot !== 'play' && this.rig.shot !== 'talk' && Math.hypot(c.x - T.x, c.z - T.z) < 4; T.ch.root.visible = !near; if (T.ch instanceof Hero) T.ch.fit(this.rig.cam, this.size.h, this.rig.shot === 'talk'); } } else if (title) this.group(dt);
    this.dress(dt); if (title) this.playSkit(dt, real);
    this.ball.update(B, b.x, b.y, b.z, this.rig.cam, step);
    for (const g of this.goals) g.update(B, b.x, b.y, b.z, step);
    this.training.update(w, this.time); this.venue.update({ t: this.time, dt: real, m: M, face: this.mug, s: this.turned ? -1 : 1 });
    this.crowdHeat = Math.max(0, this.crowdHeat - real * 0.42); this.venue.cheer.value += (Math.min(1, this.crowdHeat) - this.venue.cheer.value) * damp(7, real);
    this.lineFor = Math.max(0, this.lineFor - real);
    this.fx.update(dt, real); this.mark.update(real); this.sound.update(real); const G = M ? this.guidepost : null; if (typeof G === 'number') { const q = this.men[G]!.ch.root.position; this.beacon.set({ x: q.x, z: q.z, ring: false }, this.time); } else this.beacon.set(G ? { ...G, ring: true } : null, this.time);
    if (this.refill > 0) { this.refill -= dt; if (this.refill <= 0) { resetTargets(w); this.hud.score(w.score.goals, 0); } }
  }

  /** Một cầu thủ trong trận: ghép dáng chạy với trò diễn, dáng khịa và nét mặt do đạo diễn chọn. */
  private actor(M: Match, i: number, m: Man, s: BodyState, b: THREE.Vector3, a: number, dt: number, real: number): void {
    const p = M.men[i]!, sh = this.show, P = sh.pad, me = i === P.active, still = sh.frozen(i); s.gag = sh.gag(p, a); s.stance = sh.stance(p); s.hug = M.ball.owner === i && isGk(p) ? 1 : 0; m.an.mood = sh.mood(p); if (p.gag) s.hasBall = false; if (me && P.hold.key === 'shoot') s.charge = powerOf('shoot', P.hold.t);
    if (s.hasBall && !s.stance) this.look.set(s.x + Math.sin(s.heading) * 7, 0.8, s.z + Math.cos(s.heading) * 7); else if (s.stance) { const D = M.duel, o = D ? M.men[i === D.a ? D.d : D.a]! : M.men[M.shot!.by === i ? M.shot!.gk : M.shot!.by]!; this.look.set(o.x, 1.4, o.z); } else this.look.copy(b);
    if (me) { const on = this.rig.shot === 'play' && M.phase !== 'goal' && M.phase !== 'full' && M.phase !== 'half'; this.ring.mesh.visible = on; const aim = P.hold.key === 'shoot' && P.hold.t > 0.16 && M.ball.owner === i; this.ring.update(s.x, s.z, s.heading, aim, aim ? Math.min(1, powerOf('shoot', P.hold.t)) : 0, real, p.stam); if (!sh.duo) this.ring2.mesh.visible = false; }
    else if (sh.duo && i === M.pads[p.side]?.active) { this.ring2.mesh.visible = this.rig.shot === 'play' && M.phase !== 'goal' && M.phase !== 'full' && M.phase !== 'half'; this.ring2.update(s.x, s.z, s.heading, false, 0, real, p.stam); }
    const beat = Math.floor(s.phase * 2 + 0.1); if (beat !== m.dust && s.speed > 6.4 && !s.kick && !s.gag && !still) this.fx.dust(s.x - Math.sin(s.heading) * 0.35, s.z - Math.cos(s.heading) * 0.35, 1, -Math.sin(s.heading), -Math.cos(s.heading), 0.8); m.dust = beat;
    m.an.update(m.ch, s, this.look, b, still ? dt * 0.04 : dt);
    // Người lạ đứng chắn trước ống kính thì tạm ẩn
    const c = this.rig.cam.position, close = this.rig.shot !== 'play' && this.rig.shot !== 'save' && !sh.starring(i); const Q = this.rig.pair, mid = this.rig.shot === 'duel' && Math.hypot((Q.ax + Q.bx) / 2 - s.x, (Q.az + Q.bz) / 2 - s.z) < 2.7;
    m.ch.root.visible = !(close && (mid || Math.hypot(c.x - s.x, c.z - s.z) < sh.elbow));
    if (m.ch instanceof Hero) m.ch.fit(this.rig.cam, this.size.h, me || sh.starring(i));
  }
  /** Gắn phụ kiện lên đầu đội khách, và phai dần muội than trên mặt. */
  private dress(dt: number): void {
    const G = this.gear?.view; if (G) { G.begin(); for (let i = 11; i < this.men.length; i++) { const { ch: c, gear } = this.men[i]!; if (gear && c instanceof Hero && c.root.visible) G.add(c.crown(CROWN)); } G.end(); G.group.visible = this.match !== null || this.world.players.length > 1; }
    for (const m of this.men) { if (!(m.ch instanceof Hero) || m.soot <= 0) continue; m.soot = Math.max(0, m.soot - dt); const s = m.ch.u, k = smooth(0, 1.4, m.soot); s.uSoot.value = k; }
  }
  /** Tiểu phẩm nhỏ ở màn hình chính mỗi khi tập xong một bài. */
  act(id: SkitId, say: string): void { this.skit = { id, t: 0, say, said: false, hit: 0 }; }
  private playSkit(dt: number, real: number): void {
    const S = this.skit; this.show.ui.update(real, this.size.w, this.size.h); this.emotes.update(dt, this.rig.cam); if (!S) return; S.t += dt; const root = this.men[0]!.ch.root.position, head = () => ({ x: root.x, y: root.y + 1.86, z: root.z });
    if (!S.said) { S.said = true; this.show.ui.say(0, S.say, 2.6, () => { V3.set(root.x, root.y + 1.9, root.z).project(this.rig.cam); return { x: (V3.x * 0.5 + 0.5) * this.size.w, y: (0.5 - V3.y * 0.5) * this.size.h, on: true }; }); }
    if (skitProps(S, dt, { props: this.props, fx: this.fx, sound: this.sound, emotes: this.emotes, head, x: root.x, z: root.z, cam: this.rig.cam.position, time: this.time })) { this.skit = null; this.props.clear(); this.props.dog.root.visible = false; }
  }
  /** Bóng trong tay thủ môn, con Vện, ký hiệu cảm xúc. */
  private stageMatch(M: Match, b: THREE.Vector3, a: number): void {
    const o = M.ball.owner; if (o >= 0 && isGk(M.men[o]!)) { const p = M.men[o]!, r = this.men[o]!.ch.root.position, low = p.gag?.id === 'smother' || p.gag?.id === 'dive', f = low ? 0.3 : 0.27; b.set(r.x + Math.sin(p.heading) * f, low ? 0.5 : 1.12, r.z + Math.cos(p.heading) * f); }
    const A = M.phase === 'play' ? this.show.pad.aim : null, me = M.men[this.show.pad.active]!; this.mark.set(A, A ? A.x - me.x : 1, A ? A.z - me.z : 0); const g = M.dog.on ? null : this.show.grounded; if (g) { const x = g.x + 1.15, z = g.z + 0.25; this.props.dog.update({ on: true, x, z, heading: 2.5, speed: 0, phase: 0, has: false, t: this.time, due: 0, gone: false }, x, z, 2.5, this.time, true); return; }
    const d = M.dog; this.props.dog.update(d, d.x + Math.sin(d.heading) * d.speed * a * DT, d.z + Math.cos(d.heading) * d.speed * a * DT, d.heading, this.time);
  }
  private directMatch(dt: number, real: number): void {
    const M = this.match!, sh = this.show, B = M.ball; sh.update(dt, real); if (!this.match) return; this.emotes.update(dt, this.rig.cam);
    const p = sh.subject(), r = this.men[p.id]!.ch.root.position, b = this.ball.pos, play = this.rig.shot === 'play', v = Math.hypot(B.vx, B.vz); if (v > 5) { this.fly.x = B.vx / v; this.fly.z = B.vz / v; }
    const free = B.owner < 0, h = play && free && v > 2 ? Math.atan2(B.vx, B.vz) : p.heading, k = play ? (free ? 0.75 : 0.5) : 0;
    this.rig.update({ px: lerp(r.x, b.x, k), pz: lerp(r.z, b.z, k), heading: h, speed: play ? Math.min(7, free ? v * 0.5 : p.speed) : p.speed, vx: this.fly.x, vz: this.fly.z, bx: b.x, by: Math.min(b.y, play ? 5 : 20), bz: b.z, charging: 0, wide: 1 }, real, this.size.w / this.size.h);
    for (const g of this.goals) g.veil(this.rig.shot !== 'guard' && !(this.rig.shot === 'replay' && this.rig.take === 'net' && g.side !== this.rig.end)); this.keyLight(real); const on = sh.streak || (this.lineFor > 0 ? 0.42 : 0); if (on) S.copy(b).project(this.rig.cam); if (this.rig.shot === 'strike') S.set(-0.05, 0.1, 0); this.fx.setLines(on, clamp(S.x, -0.6, 0.6), clamp(S.y, -0.5, 0.5), this.size.w / this.size.h, this.rig.shot === 'strike' ? 1.02 : 0.66);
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
    const close = this.rig.shot === 'strike' || this.rig.shot === 'goal' || this.rig.shot === 'title' || this.rig.shot === 'duel' || this.rig.shot === 'talk' || this.rig.shot === 'corner' || (this.rig.shot === 'replay' && this.rig.take !== 'side' && this.rig.take !== 'crane'), cam = this.rig.cam;
    if (close) { cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; K.set(e[8]! * 0.62 - e[0]! * 0.62, 0.55, e[10]! * 0.62 - e[2]! * 0.62).normalize(); } else K.set(-0.56, 0.62, 0.55).normalize(), this.turned && K.set(-K.x, K.y, -K.z);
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
      case 'trick': s.touch(0.9); this.fx.dust(b.x, b.z, 3, 0, 0, 0.9); break;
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
const S = new THREE.Vector3(), K = new THREE.Vector3(), V3 = new THREE.Vector3(), CROWN = new THREE.Matrix4();
/** Phụ kiện đội đầu của từng trường. */
const GEAR_OF: Record<RivalId, GearId | null> = { gaxep: null, doiche: 'nonla', mothan: 'helmet', anhden: 'shades', dinhthap: 'glasses' };
declare const __BUILD__: string;
