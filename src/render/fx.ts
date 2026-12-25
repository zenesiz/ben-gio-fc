import * as THREE from 'three';
import { hex, type RGB } from '../character/loft.ts';
import { TAU } from '../sim/math.ts';

const MAX = 260;
/** Hình vẽ của hạt: 0 cụm bụi tròn, 1 ngọn cỏ, 2 ngôi sao va chạm, 3 giấy màu, 4 vòng tròn loang, 5 chiếc lá. */
type Shape = 0 | 1 | 2 | 3 | 4 | 5;

interface Particle { life: number; max: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; s0: number; s1: number; rot: number; vr: number; g: number; drag: number; shape: Shape; c: RGB; a: number }

/** Mọi hiệu ứng hạt nằm trong một lệnh vẽ duy nhất. */
export class Fx {
  readonly mesh: THREE.Mesh;
  readonly lines: THREE.Mesh;
  private readonly pool: Particle[] = [];
  private readonly aPos: THREE.InstancedBufferAttribute;
  private readonly aCol: THREE.InstancedBufferAttribute;
  private readonly aPar: THREE.InstancedBufferAttribute;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly lineU = { uA: { value: 0 }, uT: { value: 0 }, uAspect: { value: 2 }, uC: { value: new THREE.Vector2(0, 0) }, uR: { value: 0.62 } };
  lineTarget = 0;

  constructor() {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position!);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.aPar = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
    for (const a of [this.aPos, this.aCol, this.aPar]) a.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aPos', this.aPos); this.geo.setAttribute('aCol', this.aCol); this.geo.setAttribute('aPar', this.aPar); this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */ `
attribute vec4 aPos, aCol; attribute vec2 aPar; varying vec4 vC; varying vec2 vP; varying float vS;
void main() {
  vC = aCol; vP = position.xy * 2.; vS = aPar.y; float c = cos(aPar.x), s = sin(aPar.x);
  vec2 q = position.xy; if ((vS > 2.5 && vS < 3.5) || vS > 4.5) q.y *= abs(cos(aPar.x * 1.7)) * .8 + .15;
  q = mat2(c, s, -s, c) * q * aPos.w;
  vec4 v = vS > 3.5 && vS < 4.5 ? viewMatrix * vec4(aPos.xyz + vec3(q.x, 0., q.y), 1.) : viewMatrix * vec4(aPos.xyz, 1.) + vec4(q, 0., 0.);
  gl_Position = projectionMatrix * v;
}`,
      fragmentShader: /* glsl */ `
varying vec4 vC; varying vec2 vP; varying float vS;
void main() {
  float r = length(vP), a = vC.a; vec3 c = vC.rgb;
  if (vS < .5) { a *= smoothstep(1., .82, r); c *= mix(.86, 1.05, smoothstep(-.2, .3, dot(vP, vec2(-.5, .8)))); }
  else if (vS < 1.5) a *= step(abs(vP.x), .34 * (1. - vP.y) * .5 + .02);
  else if (vS < 2.5) {
    float t = atan(vP.y, vP.x), k = abs(fract(t / 6.28318 * 9.) - .5) * 2.; k = mix(.34, .98 - .3 * step(.5, fract(t / 6.28318 * 4.5)), pow(k, 2.2));
    if (r > k) discard; c = mix(vec3(1., .99, .92), vC.rgb, smoothstep(k * .62, k * .7, r));
  }
  else if (vS > 4.5) { float w = .46 * (1. - vP.x * vP.x) * (1. + .25 * vP.x), e = abs(vP.y); a *= 1. - smoothstep(w, w + .05, e); c *= e < .05 ? .72 : vP.y > 0. ? 1.08 : .9; }
  else if (vS > 3.5) a *= smoothstep(.70, .78, r) * smoothstep(1., .92, r);
  if (a < .02) discard;
  gl_FragColor = vec4(c, a);
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;

    this.lines = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, uniforms: this.lineU,
      vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: /* glsl */ `
uniform float uA, uT, uAspect, uR; uniform vec2 uC; varying vec2 vP;
float h(float n) { return fract(sin(n * 91.7) * 43758.5); }
void main() {
  vec2 p = (vP - uC) * vec2(uAspect, 1.); float r = length(p), t = atan(p.y, p.x) / 6.28318 + .5;
  float k = t * 110., i = floor(k), f = abs(fract(k) - .5) * 2., n = h(i + floor(uT * 18.) * 7.);
  float start = mix(uR, uR + .9, n), w = smoothstep(start, start + .9, r);
  float a = step(.42, h(i * 1.7 + floor(uT * 18.))) * step(f, w * .9) * smoothstep(start, start + .12, r);
  gl_FragColor = vec4(1., .985, .93, a * uA);
}`,
    }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 20; this.lines.visible = false;
  }

  private emit(p: Partial<Particle> & { x: number; y: number; z: number; max: number }): void {
    if (this.pool.length >= MAX) this.pool.shift();
    this.pool.push({ life: 0, vx: 0, vy: 0, vz: 0, s0: 0.2, s1: 0.2, rot: 0, vr: 0, g: 0, drag: 0, shape: 0, c: [1, 1, 1], a: 1, ...p });
  }

  /** Va chạm mạnh: ngôi sao kiểu truyện tranh, vòng loang và vụn cỏ. */
  impact(x: number, y: number, z: number, k: number, hot: boolean): void {
    const c: RGB = hot ? [0.98, 0.45, 0.2] : [1, 0.8, 0.35];
    this.emit({ x, y, z, max: 0.13 + k * 0.05, s0: 0.5 + k * 0.5, s1: 1.1 + k * 1.3, shape: 2, c, rot: Math.random() * 6 });
    this.emit({ x, y: 0.03, z, max: 0.35, s0: 0.4, s1: 1.6 + k * 2, shape: 4, c: [1, 0.98, 0.9], a: 0.55 });
    this.grass(x, z, 6 + Math.round(k * 12), 1.5 + k * 3);
  }

  grass(x: number, z: number, n: number, v: number): void {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.3 + Math.random() * 0.7); this.emit({ x, y: 0.06, z, vx: Math.cos(a) * s * 0.6, vy: 1 + Math.random() * v * 0.7, vz: Math.sin(a) * s * 0.6, g: 9, drag: 1.5, max: 0.4 + Math.random() * 0.4, s0: 0.1, s1: 0.06, rot: a, vr: (Math.random() - 0.5) * 16, shape: 1, c: Math.random() < 0.6 ? [0.42, 0.62, 0.24] : [0.62, 0.78, 0.32] }); }
  }

  dust(x: number, z: number, n: number, dx = 0, dz = 0, size = 1): void {
    for (let i = 0; i < n; i++) this.emit({ x: x + (Math.random() - 0.5) * 0.25, y: 0.08, z: z + (Math.random() - 0.5) * 0.25, vx: dx + (Math.random() - 0.5) * 0.8, vy: 0.35 + Math.random() * 0.5, vz: dz + (Math.random() - 0.5) * 0.8, drag: 3, max: 0.4 + Math.random() * 0.3, s0: 0.16 * size, s1: 0.62 * size, shape: 0, c: [0.95, 0.92, 0.76], a: 0.5 });
  }

  /** Khói, sương, hơi nước: cụm mềm bay lên chậm, màu tùy chiêu. */
  smoke(x: number, y: number, z: number, n: number, c: RGB, o: { size?: number; wide?: number; rise?: number; life?: number; a?: number } = {}): void {
    const s = o.size ?? 1, w = o.wide ?? 0.5; for (let i = 0; i < n; i++) this.emit({ x: x + (Math.random() - 0.5) * w * 2, y: y + (Math.random() - 0.5) * w * 0.7, z: z + (Math.random() - 0.5) * w * 2, vx: (Math.random() - 0.5) * 0.7, vy: (o.rise ?? 0.6) * (0.5 + Math.random()), vz: (Math.random() - 0.5) * 0.7, drag: 1.4, max: (o.life ?? 0.9) * (0.7 + Math.random() * 0.6), s0: 0.28 * s, s1: 0.95 * s, shape: 0, c, a: o.a ?? 0.75 });
  }
  /** Tia lửa, mảnh vụn văng ra. */
  spark(x: number, y: number, z: number, n: number, c: RGB, v = 4): void { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (0.4 + Math.random() * 0.8); this.emit({ x, y, z, vx: Math.cos(a) * s, vy: 1.4 + Math.random() * v * 0.7, vz: Math.sin(a) * s, g: 11, drag: 0.8, max: 0.35 + Math.random() * 0.35, s0: 0.12, s1: 0.05, rot: a, vr: 14, shape: 3, c }); } }

  confetti(x: number, z: number, n: number, dir: number): void {
    const cols = ['#f2603c', '#ffc53a', '#1f9a98', '#fff6e6', '#5a8fd0'].map(hex);
    for (let i = 0; i < n; i++) this.emit({ x, y: 0.4, z, vx: dir * (2 + Math.random() * 5), vy: 5 + Math.random() * 6, vz: (Math.random() - 0.5) * 7, g: 5, drag: 1.1, max: 2.2 + Math.random() * 1.2, s0: 0.17, s1: 0.17, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, shape: 3, c: cols[i % cols.length]! });
  }

  /** Lá bàng, lá phượng cuốn theo gió chướng. */
  leaf(x: number, y: number, z: number): void {
    this.emit({ x: x - 3, y, z, vx: 9 + Math.random() * 7, vy: (Math.random() - 0.3) * 2, vz: (Math.random() - 0.5) * 3, g: 0.6, drag: 0.4, max: 0.7 + Math.random() * 0.5, s0: 0.34, s1: 0.26, rot: Math.random() * 6, vr: 7 + Math.random() * 7, shape: 5, c: ([[0.85, 0.3, 0.16], [0.95, 0.62, 0.2], [0.52, 0.66, 0.24]] as RGB[])[Math.floor(Math.random() * 3)]! });
  }

  splash(x: number, z: number): void {
    for (let i = 0; i < 34; i++) { const a = Math.random() * TAU, s = 1 + Math.random() * 3.4; this.emit({ x, y: -2.8, z, vx: Math.cos(a) * s, vy: 4 + Math.random() * 7, vz: Math.sin(a) * s, g: 11, max: 0.9 + Math.random() * 0.5, s0: 0.5, s1: 0.2, shape: 0, c: [0.93, 0.99, 0.97], a: 0.9 }); }
  }

  burst(x: number, y: number, z: number, c: RGB): void {
    this.emit({ x, y, z, max: 0.24, s0: 0.8, s1: 2.6, shape: 2, c, rot: Math.random() * 6 });
    for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, s = 2 + Math.random() * 4; this.emit({ x, y, z, vx: -1 - Math.random() * 3, vy: Math.sin(a) * s, vz: Math.cos(a) * s, g: 9, max: 0.7, s0: 0.2, s1: 0.1, rot: a, vr: 9, shape: 3, c }); }
  }

  setLines(alpha: number, cx: number, cy: number, aspect: number, inner: number): void { this.lineTarget = alpha; this.lineU.uR.value = inner; this.lineU.uC.value.set(cx, cy); this.lineU.uAspect.value = aspect; }

  clear(): void { this.pool.length = 0; }

  update(dt: number, real: number): void {
    let n = 0;
    for (let i = this.pool.length - 1; i >= 0; i--) { const p = this.pool[i]!; p.life += dt; if (p.life >= p.max) this.pool.splice(i, 1); }
    for (const p of this.pool) {
      const k = Math.exp(-p.drag * dt), t = p.life / p.max, e = 1 - (1 - t) * (1 - t);
      p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
      if (p.y < 0.02 && p.g > 0 && p.z > -46) { p.y = 0.02; p.vy = 0; p.vx *= 0.8; p.vz *= 0.8; p.vr *= 0.7; }
      this.aPos.setXYZW(n, p.x, p.y, p.z, p.s0 + (p.s1 - p.s0) * e); this.aCol.setXYZW(n, p.c[0], p.c[1], p.c[2], p.a * (p.shape === 2 ? 1 : 1 - t * t)); this.aPar.setXY(n, p.rot, p.shape); n++;
    }
    this.geo.instanceCount = n; this.mesh.visible = n > 0;
    if (n) this.aPos.needsUpdate = this.aCol.needsUpdate = this.aPar.needsUpdate = true;
    const u = this.lineU; u.uT.value += real; u.uA.value += (this.lineTarget - u.uA.value) * Math.min(1, real * (this.lineTarget > u.uA.value ? 22 : 7)); this.lines.visible = u.uA.value > 0.02;
  }
}

/** Vòng dưới chân người chơi, kiêm thanh lực khi giữ nút sút. */
export class PlayerRing {
  readonly mesh: THREE.Mesh;
  private readonly u = { uP: { value: 0 }, uOn: { value: 0 }, uT: { value: 0 }, uStam: { value: 1 }, uTint: { value: new THREE.Color(1, 0.97, 0.88) } };

  /** `other` là vòng nhạt hơn dưới chân người mà máy kia đang cầm. */
  constructor(other = false) {
    if (other) this.u.uTint.value.set(1, 0.52, 0.4); const g = new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `varying vec2 vP; void main() { vP = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
uniform float uP, uOn, uT, uStam; uniform vec3 uTint; varying vec2 vP;
float ring(float r, float a, float b) { float f = fwidth(r) + .004; return smoothstep(a - f, a + f, r) * (1. - smoothstep(b - f, b + f, r)); }
void main() {
  float r = length(vP), t = atan(vP.x, vP.y) / 6.28318; // 0 ở phía trước mặt
  float base = ring(r, .50, .57) * (1. - uOn), notch = ring(r, .57, .74) * step(abs(t), .035 * (1. - (r - .57) / .17)) ;
  // Vòng dưới chân vơi dần theo thể lực
  float tired = step(uStam, abs(t) * 2.); vec3 ringC = mix(uStam < .3 ? vec3(1., .42, .26) : uTint, vec3(.30, .28, .36), tired);
  vec4 c = vec4(mix(ringC, uTint, step(base, notch)), max(base * .88, notch * .95 * (1. - uOn)));
  float k = abs(t) * 2., gauge = ring(r, .78, 1.02) * uOn; // lực đầy dần từ trước ra sau
  vec3 g = uP < .72 ? mix(vec3(1., .95, .82), vec3(1., .80, .28), uP / .72) : uP <= .9 ? vec3(.20, .86, .62) : vec3(.96, .30, .20);
  float fill = step(k, uP), sweet = step(.72, k) * step(k, .9);
  vec4 d = vec4(mix(mix(vec3(.12, .16, .24), vec3(.10, .42, .38), sweet), g, fill), gauge * mix(.55, .96, fill));
  gl_FragColor = d.a > .01 ? d : c;
  if (gl_FragColor.a < .01) discard;
}`,
    }));
    this.mesh.position.y = 0.025; this.mesh.renderOrder = 1;
  }

  update(x: number, z: number, heading: number, charging: boolean, power: number, dt: number, stam = 1): void {
    this.mesh.position.x = x; this.mesh.position.z = z; this.mesh.rotation.y = heading;
    this.u.uStam.value = stam; this.u.uP.value = power; this.u.uOn.value += ((charging ? 1 : 0) - this.u.uOn.value) * Math.min(1, dt * 16); this.u.uT.value += dt;
  }
}

/** Dấu trên cỏ báo cú chuyền đang giữ sẽ tới đâu: vòng tròn thở nhẹ và ba mũi tên chỉ hướng bóng tới. */
export class AimMark {
  readonly mesh: THREE.Mesh; private readonly u = { uT: { value: 0 }, uA: { value: 0 }, uC: { value: new THREE.Color(1, 0.8, 0.24) } }; private on = false;
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `varying vec2 vP; void main() { vP = vec2(position.x, position.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
uniform float uT, uA; uniform vec3 uC; varying vec2 vP;
float band(float x, float lo, float hi, float f) { return smoothstep(lo - f, lo + f, x) * (1. - smoothstep(hi - f, hi + f, x)); }
void main() {
  float r = length(vP), f = fwidth(r) + .008, R = 1.12 + .08 * sin(uT * 9.), ring = band(r, R - .2, R, f), core = 1. - smoothstep(.26 - f, .26 + f, r);
  // Ba mũi tên chữ V chạy dần về phía vòng tròn
  float s = -vP.y - 1.3, y = s + abs(vP.x) * .7, q = fract(y / .56 + uT * 2.4) * .56, arrow = step(0., s) * step(s, 1.7) * (1. - smoothstep(.42 - f, .42 + f, abs(vP.x))) * band(q, .08, .3, f) * (1. - s / 1.9);
  float a = max(max(ring, core), arrow), edge = max(band(r, R - .27, R + .07, f), 1. - smoothstep(.34 - f, .34 + f, r));
  vec4 c = vec4(mix(vec3(.13, .09, .17), uC, a), max(a, edge * .7) * uA); if (c.a < .02) discard; gl_FragColor = c;
}` })); this.mesh.position.y = 0.03; this.mesh.renderOrder = 1; this.mesh.visible = false;
  }
  /** Hướng (dx, dz) là chiều bóng đang tới. */
  set(p: { x: number; z: number } | null, dx = 1, dz = 0): void { if (p) { const k = this.on ? 0.35 : 1; this.mesh.position.x += (p.x - this.mesh.position.x) * k; this.mesh.position.z += (p.z - this.mesh.position.z) * k; this.mesh.rotation.y = Math.atan2(dx, dz); } this.on = p !== null; }
  update(dt: number): void { this.u.uT.value += dt; this.u.uA.value += ((this.on ? 1 : 0) - this.u.uA.value) * Math.min(1, dt * 16); this.mesh.visible = this.u.uA.value > 0.03; }
}

/** Bia tập sút treo trong khung thành và thủ môn gỗ. */
export { MAX as FX_MAX };
