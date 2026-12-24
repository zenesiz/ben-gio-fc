import * as THREE from 'three';
import { TAU } from '../sim/math.ts';
import { canvasTexture } from './textures.ts';

const KINDS = ['bang', 'ask', 'sweat', 'anger', 'star', 'swirl', 'heart', 'zzz', 'note', 'bulb', 'fire', 'bread', 'dots', 'tear', 'ball', 'puff'] as const;
export type Emote = (typeof KINDS)[number];
type Spot = () => { x: number; y: number; z: number } | null;
interface One { k: number; at: Spot; t: number; dur: number; dx: number; dy: number; size: number; orbit: number; phase: number; sway: number }
const MAX = 72;

function paint(g: CanvasRenderingContext2D): void {
  const ink = '#22182c', cell = (i: number, f: () => void) => { g.save(); g.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64); f(); g.restore(); };
  g.lineJoin = g.lineCap = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const both = (fill: string, lw = 12) => { g.strokeStyle = ink; g.lineWidth = lw; g.stroke(); g.fillStyle = fill; g.fill(); };
  const word = (t: string, fill: string, size: number, y = 4) => { g.font = `400 ${size}px "Dela Gothic One", sans-serif`; g.strokeStyle = ink; g.lineWidth = 18; g.strokeText(t, 0, y); g.fillStyle = fill; g.fillText(t, 0, y); };
  const drop = (s: number) => { g.beginPath(); g.moveTo(0, -38 * s); g.bezierCurveTo(30 * s, 0, 30 * s, 34 * s, 0, 34 * s); g.bezierCurveTo(-30 * s, 34 * s, -30 * s, 0, 0, -38 * s); g.closePath(); };
  cell(0, () => word('!', '#f2603c', 104)); cell(1, () => word('?', '#ffc53a', 100));
  cell(2, () => { drop(1); both('#8fd8f2'); g.beginPath(); g.ellipse(-9, 14, 5, 9, 0.4, 0, TAU); g.fillStyle = '#fff'; g.fill(); });
  cell(3, () => { g.strokeStyle = ink; for (const [c, l] of [[ink, 24], ['#e8392b', 12]] as const) { g.strokeStyle = c; g.lineWidth = l; for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2 + 0.2); g.beginPath(); g.moveTo(12, -38); g.quadraticCurveTo(12, -12, 38, -12); g.stroke(); g.restore(); } } });
  cell(4, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 19 : 44; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); both('#ffd23f'); });
  cell(5, () => { for (const [c, l] of [[ink, 22], ['#fff3df', 10]] as const) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU * 2.3, r = 5 + (i / 60) * 36; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); } });
  cell(6, () => { g.beginPath(); g.moveTo(0, 36); g.bezierCurveTo(-62, -8, -34, -50, 0, -20); g.bezierCurveTo(34, -50, 62, -8, 0, 36); g.closePath(); both('#ff6b7d'); });
  cell(7, () => word('Z', '#cfe6ff', 88)); 
  cell(8, () => { g.beginPath(); g.ellipse(-14, 26, 17, 13, -0.4, 0, TAU); g.rect(-3, -38, 8, 62); g.moveTo(4, -38); g.quadraticCurveTo(34, -28, 26, 2); g.quadraticCurveTo(24, -16, 4, -18); both('#129c9b', 11); });
  cell(9, () => { g.beginPath(); g.arc(0, -10, 28, 0, TAU); both('#ffe36b'); g.beginPath(); g.rect(-12, 18, 24, 18); both('#c9cbd6', 9); });
  cell(10, () => { g.beginPath(); g.moveTo(0, 40); g.bezierCurveTo(-44, 34, -34, -6, -14, -18); g.bezierCurveTo(-12, -4, -2, -6, 0, -44); g.bezierCurveTo(26, -24, 44, 32, 0, 40); g.closePath(); both('#ff7a2f'); g.beginPath(); g.ellipse(2, 22, 11, 14, 0, 0, TAU); g.fillStyle = '#ffd23f'; g.fill(); });
  cell(11, () => { g.rotate(-0.4); g.beginPath(); g.ellipse(0, 0, 46, 20, 0, 0, TAU); both('#dd9a4b'); g.strokeStyle = '#8a4f22'; g.lineWidth = 5; for (const x of [-18, 0, 18]) { g.beginPath(); g.moveTo(x - 6, -9); g.lineTo(x + 6, 7); g.stroke(); } });
  cell(12, () => { for (const x of [-30, 0, 30]) { g.beginPath(); g.arc(x, 6, 11, 0, TAU); both('#fff3df', 11); } });
  cell(13, () => { g.rotate(0.5); drop(0.8); both('#6cc6ee'); }); 
  cell(14, () => { g.beginPath(); g.arc(0, 0, 36, 0, TAU); both('#fff6e6'); g.fillStyle = '#f2603c'; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.beginPath(); g.arc(Math.cos(a) * 24, Math.sin(a) * 24, 8, 0, TAU); g.fill(); } g.fillStyle = '#17324d'; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); });
  cell(15, () => { g.beginPath(); for (const [x, y, r] of [[-20, 8, 20], [8, -10, 24], [24, 12, 17], [0, 16, 20]] as const) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.strokeStyle = ink; g.lineWidth = 14; g.stroke(); g.fillStyle = '#fff3df'; g.fill(); });
}

/** Ký hiệu cảm xúc bật trên đầu cầu thủ, tất cả trong một lệnh vẽ. */
export class Emotes {
  readonly mesh: THREE.Mesh;
  private readonly list: One[] = [];
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private readonly aPar = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);

  constructor() {
    const q = new THREE.PlaneGeometry(1, 1), map = canvasTexture(512, 512, (g) => paint(g), { mip: true, premul: true }); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position!); this.geo.setAttribute('uv', q.attributes.uv!);
    this.geo.setAttribute('aPos', this.aPos); this.geo.setAttribute('aPar', this.aPar); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: { uMap: { value: map } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 aPos; attribute vec3 aPar; varying vec2 vUv; varying float vA;
void main() { float c = cos(aPar.y), s = sin(aPar.y); vUv = (vec2(mod(aPar.x, 4.), floor(aPar.x / 4.)) + vec2(uv.x, 1. - uv.y)) / 4.; vUv.y = 1. - vUv.y; vA = aPar.z;
  gl_Position = projectionMatrix * (viewMatrix * vec4(aPos.xyz, 1.) + vec4(mat2(c, s, -s, c) * position.xy * aPos.w, 0., 0.)); }`,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vA; void main() { gl_FragColor = texture2D(uMap, vUv) * vA; if (gl_FragColor.a < .02) discard; }`,
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 15; this.mesh.visible = false;
  }

  pop(kind: Emote, at: Spot, dur = 1.1, o: { dx?: number; dy?: number; size?: number; wait?: number; sway?: number } = {}): void {
    if (this.list.length >= MAX) this.list.shift(); this.list.push({ k: KINDS.indexOf(kind), at, t: -(o.wait ?? 0), dur, dx: o.dx ?? 0, dy: o.dy ?? 0, size: o.size ?? 0.42, orbit: 0, phase: 0, sway: o.sway ?? 0 });
  }
  /** Sao bay vòng quanh đầu. */
  dizzy(at: Spot, dur = 1.6, wait = 0): void { for (let i = 0; i < 4; i++) { if (this.list.length >= MAX) this.list.shift(); this.list.push({ k: i % 2 ? 5 : 4, at, t: -wait, dur, dx: 0, dy: 0.02, size: 0.2, orbit: 0.3, phase: (i / 4) * TAU, sway: 0 }); } }
  clear(): void { this.list.length = 0; }

  update(dt: number, cam: THREE.Camera): void {
    let n = 0; const e = cam.matrixWorld.elements, rx = e[0]!, rz = e[2]!;
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i]!.t += dt) >= this.list[i]!.dur) this.list.splice(i, 1);
    for (const p of this.list) {
      if (p.t < 0) continue; const c = p.at(); if (!c) continue; const inn = Math.min(1, p.t / 0.16), out = Math.min(1, (p.dur - p.t) / 0.18), s = p.size * (inn < 1 ? 1.35 * inn * (2 - inn) - 0.35 * inn * inn : 1) * out; let x = p.dx * rx, y = p.dy, z = p.dx * rz;
      if (p.orbit) { const a = p.phase + p.t * 5; x += Math.cos(a) * p.orbit; z += Math.sin(a) * p.orbit; y += Math.sin(a * 2) * 0.03; } else y += 0.06 * Math.sin(p.t * 5) + (p.sway ? p.t * p.sway : 0);
      this.aPos.setXYZW(n, c.x + x, c.y + y, c.z + z, Math.max(0.001, s)); this.aPar.setXYZ(n, p.k, p.orbit ? p.t * 3 : 0.12 * Math.sin(p.t * 6), Math.min(1, out * 1.5)); n++;
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) this.aPos.needsUpdate = this.aPar.needsUpdate = true;
  }
}
