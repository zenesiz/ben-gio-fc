import * as THREE from 'three';
import '@fontsource/dela-gothic-one/latin.css';
import '@fontsource/dela-gothic-one/vietnamese.css';
import '@fontsource/dela-gothic-one/latin-ext.css';
import { bakeKit } from '../src/character/kit.ts';
import { Cast } from '../src/character/cast.ts';
import { BENGIO, rivalLook, type Look } from '../src/character/look.ts';
import { Hero } from '../src/character/hero.ts';
import { loadPiece, type Piece } from '../src/character/mesh.ts';
import { solve, newPose, P } from '../src/character/pose.ts';
import { Animator, type BodyState } from '../src/character/animator.ts';
import { stepLength } from '../src/sim/constants.ts';
import { light } from '../src/render/toon.ts';
import { Shadows } from '../src/render/shadow.ts';

const W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace; THREE.ColorManagement.enabled = false;
r.setPixelRatio(devicePixelRatio); r.setSize(W, H); document.body.append(r.domElement);
light.uRes.value.set(W * devicePixelRatio, H * devicePixelRatio); light.uFogRange.value.set(500, 5000);
const shadows = new Shadows(2048); shadows.bake(r, new THREE.Scene(), 5, 64);
const scene = new THREE.Scene(); scene.background = new THREE.Color().setRGB(0.62, 0.8, 0.77);
const cam = new THREE.PerspectiveCamera(24, W / H, 0.05, 200);
const ground = new THREE.GridHelper(40, 160, 0x4d7a70, 0x74a89d); scene.add(ground);
const tex = async (u: string): Promise<THREE.Texture> => { const t = await new THREE.TextureLoader().loadAsync(u); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; };
const heroes: Hero[] = [];
const st = (o: Partial<BodyState>): BodyState => ({ x: 0, z: 0, heading: 0, speed: 0, phase: 0, turn: 0, accel: 0, kick: null, kickT: 0, trapT: 9, hasBall: false, charge: 0, alert: 1, cheer: 0, pose: 0, ...o });
const cache = new Map<string, Promise<any>>();
const once = <T>(k: string, f: () => Promise<T>): Promise<T> => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k) as Promise<T>; };
const far = new THREE.Vector3(), ball = new THREE.Vector3();
(window as any).V = {
  THREE, scene, cam, light, heroes, ground, P, newPose, solve, Animator, st, stepLength, r,
  clear() { for (const h of heroes) scene.remove(h.root); heroes.length = 0; },
  BENGIO, rivalLook,
  async cast(look: Look, x = 0, z = 0, ry = 0) { await document.fonts.load('40px "Dela Gothic One"', 'BẾN GIÓ 10 HẢI'); const c = await once('cast', async () => { const q = new Cast(r); await q.load('hai', ['hai']); return q; }), h = c.make(look, 1024); h.root.position.set(x, 0, z); h.root.rotation.y = ry; scene.add(h.root); heroes.push(h); return h; },
  dress(h: Hero, look = BENGIO[0]!, size = 1024) { h.u.uKit.value = bakeKit(r, h.pieces[0]!, h.lods[0]!, h.u.uKit.value!, look, size); return h; },
  async add(id: string, x = 0, z = 0, ry = 0, body = id, head = 1) {
    await document.fonts.load('40px "Dela Gothic One"', 'BẾN GIÓ 10 HẢI');
    const [b, h, k, f] = await Promise.all([once(`${body}-b`, () => loadPiece(`/char/${body}-body.json`)), once(`${id}-h`, () => loadPiece(`/char/${id}-head.json`)), once(`${body}-k`, () => tex(`/char/${body}-body.webp`)), once(`${id}-f`, () => tex(`/char/${id}-head.webp`))]) as [Piece, Piece, THREE.Texture, THREE.Texture];
    const c = new Hero([b, h], k, f, undefined, head); c.root.position.set(x, 0, z); c.root.rotation.y = ry; scene.add(c.root); heroes.push(c); return c;
  },
  pose(h: Hero, s: Partial<BodyState>, look: number[] = [0, 1.45, 50], n = 40) {
    const a = new Animator(1), S = st({ x: h.root.position.x, z: h.root.position.z, heading: h.root.rotation.y, ...s });
    far.fromArray(look); ball.set(S.x + 0.5, 0.13, S.z);
    for (let k = 0; k < n; k++) a.update(h as any, S, far, ball, 1 / 60);
  },
  shot(p: number[], t: number[], fov = 24) { cam.fov = fov; cam.position.set(p[0]!, p[1]!, p[2]!); cam.lookAt(t[0]!, t[1]!, t[2]!); cam.updateProjectionMatrix(); shadows.render(r, scene, new THREE.Vector3(t[0]!, 0, t[2]!), 7); r.render(scene, cam); return r.info.render.triangles; },
};
