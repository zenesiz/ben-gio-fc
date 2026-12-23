import * as THREE from 'three';
import '@fontsource/dela-gothic-one/latin.css';
import '@fontsource/dela-gothic-one/vietnamese.css';
import '@fontsource/dela-gothic-one/latin-ext.css';
import { Character } from '../src/character/character.ts';
import { BENGIO, rivalLook } from '../src/character/look.ts';
import { light } from '../src/render/toon.ts';

declare global { interface Window { V: any } }
const W = innerWidth, H = innerHeight;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
r.setPixelRatio(devicePixelRatio); r.setSize(W, H); document.body.append(r.domElement);
light.uRes.value.set(W * devicePixelRatio, H * devicePixelRatio);
light.uFogRange.value.set(500, 5000);
const scene = new THREE.Scene(); scene.background = new THREE.Color().setRGB(0.55, 0.76, 0.72);
const cam = new THREE.PerspectiveCamera(24, W / H, 0.05, 200);
const chars: Character[] = [];
window.V = {
  THREE, scene, cam, chars, light,
  async ready() { await document.fonts.load('40px "Dela Gothic One"', 'BẾN GIÓ 10'); return true; },
  clear() { for (const c of chars) { scene.remove(c.root); c.dispose(); } chars.length = 0; },
  add(i: number, x = 0, z = 0, ry = 0, rival = false, size = 2048) {
    const c = new Character(rival ? rivalLook(i) : BENGIO[i]!, size);
    c.root.position.set(x, 0, z); c.root.rotation.y = ry; scene.add(c.root); chars.push(c); return c.triangles;
  },
  shot(p: number[], t: number[], fov = 24) { cam.fov = fov; cam.position.set(p[0], p[1], p[2]); cam.lookAt(t[0], t[1], t[2]); cam.updateProjectionMatrix(); r.render(scene, cam); return r.info.render; },
};

import { Animator, type BodyState } from '../src/character/animator.ts';
import { stepLength } from '../src/sim/constants.ts';
const st = (o: Partial<BodyState>): BodyState => ({ x: 0, z: 0, heading: 0, speed: 0, phase: 0, turn: 0, accel: 0, kick: null, kickT: 0, trapT: 9, hasBall: false, charge: 0, alert: 1, cheer: 0, pose: 0, ...o });
const far = new THREE.Vector3(50, 1.4, 0), ball = new THREE.Vector3();
const ground = new THREE.GridHelper(40, 160, 0x4d7a70, 0x74a89d); scene.add(ground);
Object.assign(window.V, {
  /** Xếp n dáng cạnh nhau: fn(i) trả về trạng thái. */
  strip(n: number, gap: number, fn: (i: number) => Partial<BodyState>, who = 0) {
    window.V.clear();
    for (let i = 0; i < n; i++) {
      const c = new Character(BENGIO[who]!, 512); scene.add(c.root); chars.push(c);
      const a = new Animator(1), s = st({ heading: Math.PI / 2, ...fn(i) }), x = (i - (n - 1) / 2) * gap;
      far.set(x + 50, 1.3, 0); ball.set(x + 0.55, 0.13, -0.1);
      for (let k = 0; k < 40; k++) a.update(c, { ...s, x: x, kick: null, speed: s.speed }, far, ball, 1 / 60);
      a.update(c, { ...s, x: x }, far, ball, 1 / 60);
    }
  },
  /** Chạy cả một cú sút liên tục để khóa chân trụ hoạt động đúng, chụp ở các mốc. */
  kicks(times: number[], gap: number, type: string, foot: string, speed = 4) {
    window.V.clear();
    times.forEach((T, i) => {
      const c = new Character(BENGIO[foot === 'L' ? 0 : 1]!, 512); scene.add(c.root); chars.push(c);
      const a = new Animator(1), contact = type === 'shot' ? 0.2 : 0.12, kick: any = { type, power: 0.8, foot, contact, done: false, dir: 0 };
      const x0 = (i - (times.length - 1) / 2) * gap;
      let x = x0 - speed * 0.75 * contact, sp = speed, ph = 0.5;
      for (let k = 0; k < 30; k++) { ph = (ph + sp / 60 / (2 * stepLength(sp))) % 1; a.update(c, st({ x, heading: Math.PI / 2, speed: sp, phase: ph }), far.set(60, 1, 0), ball.set(x + 0.5, 0.13, 0), 1 / 60); }
      const n = Math.round((T + contact) * 240);
      for (let k = 0; k <= n; k++) {
        const t = k / 240, before = t < contact; sp *= Math.exp(-(before ? 1.6 : 3.4) / 240); x += sp / 240;
        if (before) ball.set(x + 0.52, 0.135, foot === 'L' ? -0.11 : 0.11); else ball.set(x + 0.52 + (t - contact) * 25, 0.3, 0);
        a.update(c, st({ x, heading: Math.PI / 2, speed: sp, phase: 0.9, kick: { ...kick, done: !before }, kickT: t }), far.set(60, 1, 0), ball, 1 / 240);
      }
    });
  },
  stepLength,
});
