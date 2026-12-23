import * as THREE from 'three';
import { PITCH } from '../sim/constants.ts';
import { clamp01 } from '../sim/math.ts';
import { KEEPER, type World } from '../sim/world.ts';
import { LAYER } from '../character/character.ts';
import { casterMaterial, propMaterial } from './toon.ts';
import { canvasTexture } from './textures.ts';

function withColor(g: THREE.BufferGeometry, c: [number, number, number]): THREE.BufferGeometry {
  const n = g.attributes.position!.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, 0], i * 4);
  g.setAttribute('aColor', new THREE.BufferAttribute(a, 4)); return g;
}

/** Thủ môn gỗ học sinh tự cưa: ông lái đò râu quai nón, nón lá, găng tay to. */
function paintKeeper(g: CanvasRenderingContext2D, w: number, h: number): void {
  const s = w / 128; g.scale(s, s); void h; g.lineJoin = 'round'; g.lineCap = 'round';
  const shape = (f: () => void, fill: string, lw = 5) => { g.beginPath(); f(); g.closePath(); g.fillStyle = fill; g.strokeStyle = '#3b2733'; g.lineWidth = lw; g.stroke(); g.fill(); };
  shape(() => { g.moveTo(40, 188); g.lineTo(34, 110); g.quadraticCurveTo(64, 96, 94, 110); g.lineTo(88, 188); }, '#2f6f86');
  shape(() => { g.rect(40, 180, 20, 22); }, '#5a3b2e'); shape(() => { g.rect(68, 180, 20, 22); }, '#5a3b2e');
  shape(() => { g.moveTo(36, 114); g.quadraticCurveTo(10, 98, 9, 58); g.lineTo(24, 54); g.quadraticCurveTo(30, 84, 48, 98); }, '#2f6f86');
  shape(() => { g.moveTo(92, 114); g.quadraticCurveTo(118, 98, 119, 58); g.lineTo(104, 54); g.quadraticCurveTo(98, 84, 80, 98); }, '#2f6f86');
  for (const x of [15, 113]) shape(() => { g.ellipse(x, 44, 13, 15, 0, 0, 7); }, '#ffc53a');
  shape(() => { g.ellipse(64, 74, 23, 25, 0, 0, 7); }, '#e2a274');
  shape(() => { g.moveTo(42, 78); g.quadraticCurveTo(46, 104, 64, 104); g.quadraticCurveTo(82, 104, 86, 78); g.quadraticCurveTo(76, 86, 64, 84); g.quadraticCurveTo(52, 86, 42, 78); }, '#5b4a48', 3);
  g.fillStyle = '#ffffff'; for (const x of [55, 73]) { g.beginPath(); g.ellipse(x, 68, 6, 6.5, 0, 0, 7); g.fill(); g.strokeStyle = '#3b2733'; g.lineWidth = 2; g.stroke(); }
  g.fillStyle = '#3b2733'; g.beginPath(); g.arc(56.5, 69, 2.6, 0, 7); g.arc(71.5, 69, 2.6, 0, 7); g.fill();
  g.strokeStyle = '#c96f52'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 70); g.lineTo(62, 79); g.stroke();
  g.strokeStyle = '#fff1dc'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(56, 92); g.quadraticCurveTo(64, 97, 72, 92); g.stroke();
  shape(() => { g.moveTo(64, 18); g.lineTo(104, 58); g.quadraticCurveTo(64, 48, 24, 58); }, '#f0d79a');
  g.strokeStyle = '#cfae69'; g.lineWidth = 2; for (const x of [-22, -8, 8, 22]) { g.beginPath(); g.moveTo(64, 22); g.lineTo(64 + x, 52); g.stroke(); }
  shape(() => { g.rect(50, 122, 28, 34); }, '#fff1dc', 3); g.fillStyle = '#e2452f'; g.font = '400 26px "Dela Gothic One", sans-serif'; g.textAlign = 'center'; g.fillText('1', 64, 149);
}

function paintTarget(g: CanvasRenderingContext2D, w: number): void {
  const c = w / 2; for (const [r, f] of [[0.98, '#3b2733'], [0.92, '#fff6e6'], [0.72, '#f2603c'], [0.5, '#fff6e6'], [0.28, '#f2603c']] as const) { g.fillStyle = f; g.beginPath(); g.arc(c, c, c * r, 0, 7); g.fill(); }
}

export class Training {
  readonly group = new THREE.Group();
  private readonly keeper: THREE.Group;
  private readonly discs: THREE.Mesh[] = [];

  constructor() {
    const kt = canvasTexture(256, 420, (g, w, h) => paintKeeper(g, w, h)), kg = withColor(new THREE.PlaneGeometry(1.36, 2.23), [1, 1, 1]); kg.translate(0, 2.23 / 2 - 0.05, 0); kg.rotateY(-Math.PI / 2);
    const front = new THREE.Mesh(kg, propMaterial({ map: kt, side: THREE.DoubleSide, edge: -0.6 }));
    const cg = new THREE.BoxGeometry(0.05, KEEPER.h, KEEPER.hw * 1.7); cg.translate(0, KEEPER.h / 2, 0); const cast = new THREE.Mesh(cg, casterMaterial()); cast.layers.set(LAYER.caster);
    const base = new THREE.Mesh(withColor(new THREE.BoxGeometry(0.5, 0.12, 1).translate(0.05, 0.06, 0), [0.45, 0.3, 0.22]), propMaterial());
    this.keeper = new THREE.Group(); this.keeper.add(front, cast, base); this.group.add(this.keeper);
    const rail = new THREE.Mesh(withColor(new THREE.BoxGeometry(0.1, 0.03, 6.6).translate(PITCH.hl - 0.28, 0.015, 0), [0.5, 0.42, 0.4]), propMaterial()); this.group.add(rail);

    const tt = canvasTexture(256, 256, (g, w) => paintTarget(g, w)), tg = withColor(new THREE.CircleGeometry(0.5, 28), [1, 1, 1]); tg.rotateY(-Math.PI / 2);
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(tg, propMaterial({ map: tt, side: THREE.DoubleSide, edge: -0.6 })); this.discs.push(m); this.group.add(m); }
  }

  update(w: World, t: number): void {
    const k = w.keeper; this.keeper.visible = k.on;
    this.keeper.position.set(k.x, 0, k.z);
    // Bị bóng nện thì lắc lư như lật đật
    const hit = Math.exp(-k.hitT * 3.2) * Math.sin(k.hitT * 19) * 0.42; this.keeper.rotation.set(Math.sin(t * 5) * 0.03 - k.vz * 0.025, 0, -hit);
    this.discs.forEach((m, i) => {
      const q = w.targets[i]; if (!q) { m.visible = false; return; }
      const drop = q.hit ? q.t : 0; m.visible = !q.hit || drop < 0.7;
      m.position.set(PITCH.hl + 0.14 + drop * 1.2, q.y - drop * drop * 5, q.z); m.rotation.set(Math.sin(t * 1.6 + i) * 0.05, drop * 14, 0); const s = 1 - clamp01((drop - 0.45) / 0.25); m.scale.setScalar(Math.max(0.01, s));
    });
  }
}
