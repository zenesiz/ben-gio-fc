import * as THREE from 'three';
import { SEA } from '../sim/constants.ts';
import { clamp, lerp, makeRng } from '../sim/math.ts';
import type { Mood, V3 } from './mood.ts';
import { light } from './toon.ts';
import { canvasTexture, decalMaterial } from './textures.ts';

type Ctx = CanvasRenderingContext2D;

const v3 = (v: V3): THREE.Vector3 => new THREE.Vector3(...v);
/** Vòm trời sáu dải màu từ chân trời lên đỉnh. Bến Gió là hoàng hôn: cam sát chân trời, hồng đào, rồi xanh ngọc. */
function dome(M: Mood): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { uC: { value: M.sky.map(v3) }, uGlow: { value: v3(M.glow) }, uGlowDir: { value: v3(M.glowDir).normalize() }, uGlowK: { value: M.glowK } },
      vertexShader: `varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
uniform vec3 uC[6], uGlow, uGlowDir; uniform float uGlowK; varying vec3 vD;
void main() {
  vec3 d = normalize(vD); float h = d.y;
  vec3 c = mix(uC[0], uC[1], smoothstep(-.01, .05, h));
  c = mix(c, uC[2], smoothstep(.04, .13, h));
  c = mix(c, uC[3], smoothstep(.10, .30, h));
  c = mix(c, uC[4], smoothstep(.26, .55, h));
  c = mix(c, uC[5], smoothstep(.5, 1., h));
  // phía mặt trời ấm hơn
  c = mix(c, uGlow, pow(max(dot(d, uGlowDir), 0.), 3.) * uGlowK);
  gl_FragColor = vec4(c, 1.);
}`,
    }),
  );
  m.renderOrder = -10; m.frustumCulled = false; m.name = 'sky';
  return m;
}

/** Mây tích kiểu phim hoạt hình: chồng các cụm tròn, mỗi cụm có mảng sáng và mảng tối riêng. */
function paintCloud(g: Ctx, w: number, h: number, seed: number, C: Mood['cloud']): void {
  const rng = makeRng(seed), base = h * 0.86;
  const puffs: { x: number; y: number; r: number }[] = [];
  const humps = 3 + Math.floor(rng() * 2), tops = Array.from({ length: humps }, (_, i) => ({ x: lerp(0.2, 0.8, (i + 0.2 + rng() * 0.6) / humps), h: 0.45 + rng() * 0.55, w: 0.13 + rng() * 0.12 }));
  const env = (u: number) => { let e = 0.16 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 3)), 0.6); for (const t of tops) e = Math.max(e, t.h * Math.exp(-(((u - t.x) / t.w) ** 2))); return e; };
  for (let i = 0; i < 230; i++) {
    const u = 0.05 + rng() * 0.9, top = env(u) * h * 0.72, k = Math.sqrt(rng());
    const r = lerp(0.05, 0.115, rng()) * h * (0.65 + env(u) * 0.7) * (1.1 - k * 0.45);
    puffs.push({ x: u * w, y: base - top * k * 0.98, r });
  }
  puffs.sort((a, b) => a.y - b.y);
  const { lit, mid, dark } = C;
  for (const p of puffs) {
    const low = clamp((p.y - (base - h * 0.42)) / (h * 0.42), 0, 1);
    g.save();
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.clip();
    g.fillStyle = low > 0.62 ? dark[1]! : dark[0]!; g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    g.fillStyle = mid; g.beginPath(); g.arc(p.x - p.r * 0.2, p.y - p.r * 0.22, p.r * 0.95, 0, 7); g.fill();
    if (low < 0.9) { g.fillStyle = low > 0.5 ? lit[1]! : lit[0]!; g.beginPath(); g.arc(p.x - p.r * 0.36, p.y - p.r * 0.36, p.r * 0.86, 0, 7); g.fill(); }
    g.restore();
  }
  // Chân mây tan vào sương
  g.globalCompositeOperation = 'destination-out';
  const f = g.createLinearGradient(0, base - h * 0.16, 0, h * 0.98);
  f.addColorStop(0, 'rgb(0 0 0 / 0)'); f.addColorStop(0.62, 'rgb(0 0 0 / .72)'); f.addColorStop(1, 'rgb(0 0 0 / 1)');
  g.fillStyle = f; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
}

/** Mây ti: vài dải lông vũ mảnh, tan ở hai đầu. */
function streak(g: Ctx, w: number, h: number, seed: number, C: Mood['cloud']): void {
  const rng = makeRng(seed);
  for (let i = 0; i < 9; i++) {
    const cx = w * (0.28 + rng() * 0.44), cy = h * (0.25 + (i / 9) * 0.5), l = w * (0.12 + rng() * 0.13), t = h * (0.02 + rng() * 0.035);
    for (let k = 0; k < 5; k++) {
      const x = cx + (rng() - 0.5) * l * 0.7, y = cy + (rng() - 0.5) * t * 3, a = l * (0.45 + rng() * 0.5);
      const f = g.createLinearGradient(x - a, 0, x + a, 0); f.addColorStop(0, `rgb(${C.wisp[0]} / 0)`); f.addColorStop(0.45, `rgb(${C.wisp[0]} / .62)`); f.addColorStop(1, `rgb(${C.wisp[1]} / 0)`);
      g.fillStyle = f; g.beginPath(); g.moveTo(x - a, y); g.quadraticCurveTo(x, y - t, x + a, y - t * 0.3); g.quadraticCurveTo(x, y + t * 0.7, x - a, y); g.fill();
    }
  }
}

/** Đảo đá vôi ngoài khơi: hai lớp xa gần, vẽ trên một dải cong. */
export function paintIslands(g: Ctx, w: number, h: number): void {
  const rng = makeRng(21);
  const layer = (count: number, height: number, lit: string, dark: string, hatch: string, y0: number) => {
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.2 + rng() * 0.6) / count) * w, ww = w * (0.018 + rng() * 0.05), hh = h * height * (0.45 + rng() * 0.55);
      const n = 9, pts: [number, number][] = [];
      for (let k = 0; k <= n; k++) {
        const u = k / n, e = Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03, 0, 1)), 0.42);
        pts.push([x - ww + u * ww * 2, y0 - hh * e * (0.78 + rng() * 0.3) * (k === 0 || k === n ? 0 : 1)]);
      }
      const path = () => { g.beginPath(); g.moveTo(pts[0]![0], y0); for (let k = 1; k < pts.length; k++) { const a = pts[k - 1]!, b = pts[k]!; g.quadraticCurveTo(a[0] + (b[0] - a[0]) * 0.3, b[1], b[0], b[1]); } g.lineTo(pts[n]![0], y0); g.closePath(); };
      g.save(); path(); g.fillStyle = dark; g.fill(); g.clip();
      g.fillStyle = lit;
      for (let k = 0; k < n; k++) { const p = pts[k]!; g.beginPath(); g.moveTo(p[0] - ww * 0.12, y0); g.lineTo(p[0] - ww * 0.02, p[1] - 3); g.lineTo(p[0] + ww * 0.13, p[1] - 3); g.lineTo(p[0] + ww * (0.02 + rng() * 0.1), p[1] + (y0 - p[1]) * (0.5 + rng() * 0.5)); g.closePath(); if (rng() < 0.8) g.fill(); }
      g.fillStyle = hatch; for (let k = 0; k < 16; k++) { const px = x + (rng() - 0.5) * ww * 1.8; g.beginPath(); g.ellipse(px, y0 - rng() * hh * 0.85, ww * (0.04 + rng() * 0.09), hh * 0.05, 0, 0, 7); g.fill(); }
      g.restore();
    }
  };
  layer(17, 0.62, '#e9b9a6', '#cda1a6', 'rgb(190 160 165 / .5)', h * 0.93);
  layer(9, 0.9, '#c9b48f', '#8f8f97', 'rgb(110 150 120 / .75)', h * 0.96);
}

/** Mặt biển: dải màu theo khoảng cách, vân sóng mảnh và ánh mây hồng loang ngang. */
function sea(noise: THREE.Texture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(3000, 1500, 1, 1); geo.rotateX(-Math.PI / 2); geo.translate(0, SEA.y, SEA.z - 0.6 - 750);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...light, uNoise: { value: noise } },
    vertexShader: `varying vec3 vW; varying vec2 vP; void main() { vP = position.xz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */ `
uniform sampler2D uNoise; uniform float uTime; varying vec3 vW; varying vec2 vP;
void main() {
  float d = distance(vW, cameraPosition); vec2 p = vP;
  vec3 c = mix(vec3(.075, .470, .490), vec3(.235, .650, .625), smoothstep(40., 170., d));
  c = mix(c, vec3(.640, .765, .690), smoothstep(150., 480., d));
  c = mix(c, vec3(.990, .790, .620), smoothstep(380., 1250., d));
  float t = uTime;
  vec4 a = texture2D(uNoise, p * vec2(.018, .034) + vec2(t * .010, t * .006)), b = texture2D(uNoise, p * vec2(.031, .061) - vec2(t * .012, -t * .009));
  float n = a.r + b.g, fade = 1. - smoothstep(110., 330., d);
  float crest = smoothstep(.055, .02, abs(n - 1.04)) * fade;
  float swell = smoothstep(.98, 1.12, n);
  c = mix(c, c * vec3(.80, .90, .93), smoothstep(.95, .70, n) * .55 * fade);
  c = mix(c, vec3(.560, .850, .800), swell * .28 * fade);
  c = mix(c, vec3(1., .960, .870), crest * .75);
  // Loang màu mây
  float w = texture2D(uNoise, p * vec2(.0016, .010) + vec2(t * .002, 0.)).b;
  c = mix(c, vec3(1., .800, .660), smoothstep(.5, .74, w) * .42 * smoothstep(60., 220., d));
  // Bọt sát chân kè
  float shore = ${SEA.z.toFixed(1)} - p.y;
  float foam = smoothstep(2.6 + 1.5 * sin(p.x * .25 + t * .9) + a.b * 2., .3, shore);
  c = mix(c, vec3(.985, .970, .910), foam * smoothstep(.40, .55, b.r + foam * .35));
  gl_FragColor = vec4(c, 1.);
}`,
  }));
  m.name = 'sea'; m.matrixAutoUpdate = false;
  return m;
}

export interface Sky { group: THREE.Group; update(dt: number): void }

/** Trời, mây và dải chân trời. `far` vẽ những gì thấy ở tít xa: đảo đá, đồi, phố, núi. */
export function makeSky(M: Mood, far: (g: CanvasRenderingContext2D, w: number, h: number) => void, o: { wrap?: number; height?: number; clouds?: number } = {}): Sky {
  const group = new THREE.Group(), puff = (o.clouds ?? 1) * M.cloud.alpha;
  group.add(dome(M));

  const wrap = o.wrap ?? 3, tall = o.height ?? 120, strip = new THREE.CylinderGeometry(1180, 1180, tall, 48, 1, true, Math.PI - wrap / 2, wrap);
  const isl = new THREE.Mesh(strip, decalMaterial(canvasTexture(4096, 256, far, { premul: true }), 1, THREE.BackSide));
  isl.position.y = tall / 2 - 10; isl.scale.x = -1; isl.renderOrder = -8;
  group.add(isl);

  const clouds: { m: THREE.Mesh; v: number }[] = [];
  const tex = [31, 47, 58, 73].map((s) => canvasTexture(1024, 512, (g, w, h) => paintCloud(g, w, h, s, M.cloud), { premul: true }));
  const wisp = canvasTexture(1024, 256, (g, w, h) => streak(g, w, h, 5, M.cloud), { premul: true });
  const add = (t: THREE.Texture, az: number, el: number, size: number, ratio: number, alpha: number, v: number, flip = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * ratio), decalMaterial(t, alpha * puff));
    const r = 1300, a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    m.position.set(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, -Math.cos(a) * Math.cos(e) * r);
    m.lookAt(0, 0, 0); m.scale.x = flip; m.renderOrder = -9;
    group.add(m); clouds.push({ m, v });
  };
  add(wisp, -24, 21, 1200, 0.25, 0.9, 0.5); add(wisp, 40, 26, 1300, 0.25, 0.8, 0.5, -1); add(wisp, -82, 22, 1200, 0.25, 0.8, 0.5);
  add(tex[0]!, -34, 8.4, 640, 0.5, 1, 1.1); add(tex[1]!, -4, 6.6, 460, 0.5, 0.96, 0.9); add(tex[2]!, 24, 9.4, 760, 0.5, 1, 1.2);
  add(tex[3]!, 55, 8, 620, 0.5, 1, 1); add(tex[1]!, 84, 9, 720, 0.5, 1, 1, -1); add(tex[0]!, 112, 8, 640, 0.5, 1, 0.9, -1);
  add(tex[2]!, -66, 9, 700, 0.5, 1, 1, -1); add(tex[3]!, -98, 8, 660, 0.5, 1, 0.9); add(tex[0]!, 150, 9, 700, 0.5, 1, 1); add(tex[1]!, -150, 9, 700, 0.5, 1, 1);
  return {
    group,
    update(dt) { for (const c of clouds) { c.m.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -c.v * dt * 0.0011); c.m.lookAt(0, 0, 0); if (c.m.scale.x < 0) c.m.scale.x = -1; } },
  };
}

export { sea as makeSea };
