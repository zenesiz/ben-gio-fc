import * as THREE from 'three';
import { hex } from '../../character/loft.ts';
import { BOARD, SEA } from '../../sim/constants.ts';
import { lerp, makeRng, TAU } from '../../sim/math.ts';
import type { Props } from '../props.ts';
import type { Seat } from '../stadium.ts';
import { canvasTexture, decalMaterial } from '../textures.ts';
import { LIGHT, light, propMaterial } from '../toon.ts';

type Ctx = CanvasRenderingContext2D;
/** Khúc bậc ngồi: từ x tới x. */
export type Span = readonly [number, number];
export interface Rows { spans: readonly Span[]; rows: number; z: number; /** Mỗi bậc lùi ra bao nhiêu và cao thêm bao nhiêu. */ deep: number; rise: number; /** -1 là phía xa, 1 là phía gần máy quay. */ side: 1 | -1 }

/** Dựng bậc ngồi. */
export function benches(p: Props, R: Rows, a: string, b: string, top: string): void {
  for (const [x0, x1] of R.spans) for (let i = 0; i < R.rows; i++) p.box((x0 + x1) / 2, 0, R.side * (R.z + i * R.deep), x1 - x0, R.rise * (i + 1), R.deep, i % 2 ? a : b, { top });
}
/** Rải khán giả lên bậc ngồi, thưa dày theo `fill`. */
export function sit(R: Rows, fill: number, seed: number, step = 0.74): Seat[] {
  const r = makeRng(seed), out: Seat[] = []; for (const [x0, x1] of R.spans) for (let i = 0; i < R.rows; i++) for (let x = x0 + 0.5; x < x1 - 0.4; x += step) if (r() < fill) out.push([x + (r() - 0.5) * 0.2, R.rise * (i + 1), R.side * (R.z + i * R.deep), R.side < 0 ? 0 : Math.PI]); return out;
}
/** Mép sân phía xa: bờ tường, và vách dựng đứng xuống chỗ trũng nơi bóng hay rơi xuống. */
export function brink(p: Props, wall: string, top: string, deep: string, w = 150): void { p.box(0, 0, SEA.z + 0.25, w, 0.62, 0.5, wall, { top }); p.box(0, -3.4, SEA.z - 0.15, w, 3.4, 0.3, deep, { ink: false }); }

/** Bảng chữ lớn. `led` là chữ tự sáng. */
export function sign(text: string, w: number, h: number, bg: string, fg: string, o: { led?: boolean; edge?: string; size?: number } = {}): THREE.Mesh {
  const W = Math.min(2048, Math.round(w * 64)), H = Math.round((W * h) / w), t = canvasTexture(W, H, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = H * 0.09; g.strokeRect(H * 0.045, H * 0.045, W - H * 0.09, H - H * 0.09); }
    g.fillStyle = fg; g.font = `400 ${Math.round(H * (o.size ?? 0.6))}px "Dela Gothic One", "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(text).width; g.translate(W / 2, H * 0.53); g.scale(Math.min(1, (W - H * 0.5) / m), 1); g.fillText(text, 0, 0);
  }, { aniso: 8 }), geo = new THREE.PlaneGeometry(w, h); paint(geo);
  return new THREE.Mesh(geo, propMaterial({ map: t, side: THREE.DoubleSide, edge: -0.4, ...(o.led ? { glow: 1 } : {}) }));
}
/** Vật liệu đồ vật cần kênh màu theo đỉnh; hình phẳng thì cho trắng hết. */
export function paint(g: THREE.BufferGeometry, c: readonly [number, number, number] = [1, 1, 1]): THREE.BufferGeometry { const n = g.attributes.position!.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([c[0], c[1], c[2], 0], i * 4); g.setAttribute('aColor', new THREE.BufferAttribute(a, 4)); return g; }

/** Mặt nước nhỏ: mương, hồ. Hai màu nền và màu vân sáng. */
export function water(noise: THREE.Texture, x: number, z: number, w: number, d: number, y: number, a: string, b: string, foam: string): THREE.Mesh {
  const v = (h: string): THREE.Vector3 => new THREE.Vector3(...hex(h)), geo = new THREE.PlaneGeometry(w, d); geo.rotateX(-Math.PI / 2); geo.translate(x, y, z);
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { ...light, uNoise: { value: noise }, uA: { value: v(a) }, uB: { value: v(b) }, uF: { value: v(foam) } },
    vertexShader: `varying vec3 vW; varying vec2 vP; void main() { vP = position.xz; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: `${LIGHT} uniform sampler2D uNoise; uniform float uTime; uniform vec3 uA, uB, uF; varying vec3 vW; varying vec2 vP;
void main() { float d = distance(vW, cameraPosition), t = uTime; vec4 a = texture2D(uNoise, vP * vec2(.05, .11) + vec2(t * .016, t * .007)), b = texture2D(uNoise, vP * vec2(.09, .17) - vec2(t * .013, -t * .01)); float n = a.r + b.g;
  vec3 c = mix(uA, uB, smoothstep(.8, 1.2, n)); c = mix(c, uF, smoothstep(.05, .015, abs(n - 1.05)) * (1. - smoothstep(60., 200., d)) * .8); gl_FragColor = vec4(gloom(haze(c, d), vW), 1.); }`,
  }));
}

/** Vùng đất nhấp nhô theo hàm độ cao, tô bằng đoạn mã `body` (được dùng: p là vị trí, n là pháp tuyến, d là khoảng cách). `facet` là để cạnh gãy khúc, cho vách đá. */
export function land(H: (x: number, z: number) => number, x0: number, x1: number, nx: number, z0: number, z1: number, nz: number, noise: THREE.Texture, body: string, facet = false): THREE.Mesh {
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3), idx: number[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz), k = (j * (nx + 1) + i) * 3; pos[k] = x; pos[k + 1] = H(x, z); pos[k + 2] = z; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; if (z1 > z0) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...light, uNoise: { value: noise } },
    vertexShader: `varying vec3 vP, vN, vW; void main() { vP = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIGHT} uniform sampler2D uNoise; uniform float uTime; varying vec3 vP, vN, vW; void main() { vec3 p = vP, n = ${facet ? 'normalize(cross(dFdx(vW), dFdy(vW)))' : 'normalize(vN)'}; if (n.y < 0.) n = -n; float d = distance(vW, cameraPosition); vec3 c; ${body} gl_FragColor = vec4(gloom(haze(c, d), vW), 1.); }`,
  }));
}

/** Đốm sáng tỏa quanh bóng đèn, ngọn nến, cửa sổ: x, y, z, đường kính (mét), màu. `power` là đèn điện, cúp điện thì tắt. */
export function glows(L: readonly (readonly [number, number, number, number, string])[], o: { power?: boolean; k?: number; /** Lóe rồi tắt như đèn máy ảnh; số càng lớn càng lóe dày. */ blink?: { value: number }; /** Vẫy qua lại bao nhiêu mét, cho que phát sáng trên khán đài. */ wave?: number } = {}): THREE.Points {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(L.length * 4), col = new Float32Array(L.length * 3); L.forEach(([x, y, z, s, c], i) => { pos.set([x, y, z, s], i * 4); col.set(hex(c), i * 3); });
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(L.flatMap(([x, y, z]) => [x, y, z])), 3)); g.setAttribute('aP', new THREE.BufferAttribute(pos, 4)); g.setAttribute('aC', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: { uRes: light.uRes, uPower: light.uPower, uTime: light.uTime, uK: { value: o.k ?? 0.8 }, uOn: { value: o.power ? 1 : 0 }, uBlink: o.blink ?? { value: 0 }, uWave: { value: o.wave ?? 0 } },
    vertexShader: `attribute vec4 aP; attribute vec3 aC; uniform vec2 uRes; uniform float uPower, uTime, uK, uOn, uBlink, uWave; varying vec3 vC; void main() { float q = aP.x * 12.9 + aP.z * 7.3 + aP.y * 3.1; vec4 v = modelViewMatrix * vec4(aP.xyz + vec3(sin(uTime * 2.6 + aP.x * .22) * uWave, abs(cos(uTime * 2.6 + aP.x * .22)) * uWave * .3, 0.), 1.); v.z += min(1.2, aP.w * .25); gl_Position = projectionMatrix * v; gl_PointSize = min(420., aP.w * projectionMatrix[1][1] * uRes.y * .5 / gl_Position.w); vC = aC * uK * mix(.93 + .07 * sin(uTime * 7. + aP.x * 9. + aP.z * 5.), uPower, uOn); if (uBlink > 0.) { float g = fract(sin(q) * 43758.5), z = fract(uTime * (.16 + g * .22) + g * 7.); vC *= step(1. - uBlink, fract(g * 91.7 + floor(uTime * (.16 + g * .22) + g * 7.) * .618)) * smoothstep(.0, .012, z) * smoothstep(.075, .02, z); } }`,
    fragmentShader: `varying vec3 vC; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float k = pow(1. - r, 2.2) * .8 + smoothstep(.2, .1, r) * .55; gl_FragColor = vec4(vC * k, 1.); }`,
  })); m.frustumCulled = false; m.renderOrder = 5; return m;
}
/** Dải sương hoặc mây trôi lững lờ: nhiều tấm mờ đặt so le. Trả về hàm làm nó trôi. */
export function drift(group: THREE.Group, rgb: string, L: readonly (readonly [number, number, number, number, number, number])[], seed = 3): (t: number) => void {
  const tex = canvasTexture(1024, 128, (g, w, h) => { const r = makeRng(seed); for (let i = 0; i < 130; i++) { const x = w * (0.1 + r() * 0.8), y = h * (0.4 + r() * 0.34), a = w * (0.05 + r() * 0.1), b = h * (0.1 + r() * 0.17), f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgb(${rgb} / .4)`); f.addColorStop(1, `rgb(${rgb} / 0)`); g.save(); g.translate(x, y); g.scale(a, b); g.fillStyle = f; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } }, { premul: true }), all: [THREE.Mesh, number, number][] = [];
  L.forEach(([x, y, z, w, h, k], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), decalMaterial(tex, k)); m.position.set(x, y, z); m.renderOrder = 3; m.frustumCulled = false; group.add(m); all.push([m, x, i]); });
  return (t) => { for (const [m, x, i] of all) { m.position.x = x + 13 * Math.sin(t * (0.035 + (i % 3) * 0.012) + i * 2.1); m.updateMatrix(); } };
}

/** Đàn chim trắng lượn vòng, vỗ cánh ngay trong bộ tô màu: tâm x, y, z, bán kính, số con. */
export function birds(L: readonly (readonly [number, number, number, number, number])[], c = '#fffdf6', tip = '#4a4656', size = 1): THREE.Mesh {
  // Mỗi con năm tam giác: thân, hai cánh trong, hai cánh ngoài
  const T: [number, number, number, number][][] = [[[0, 0, 0.62, 0], [0.1, 0, -0.45, 0], [-0.1, 0, -0.45, 0]]]; for (const s of [1, -1]) T.push([[0, 0, 0.2, 0], [s * 0.62, 0, 0.1, 1], [0, 0, -0.18, 0]], [[0, 0, -0.18, 0], [s * 0.62, 0, 0.1, 1], [s * 0.6, 0, -0.17, 1]], [[s * 0.62, 0, 0.1, 1], [s * 1.25, 0, -0.16, 2], [s * 0.6, 0, -0.17, 1]]);
  const pos: number[] = [], at: number[] = [], par: number[] = [], w: number[] = [], r = makeRng(8); for (const [x, y, z, R, n] of L) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r(), q = R * (0.7 + r() * 0.5), dy = (r() - 0.5) * R * 0.3, k = r(); for (const t of T) for (const [u, v, d, l] of t) { pos.push(u, v, d); at.push(x, y + dy, z, q); par.push(a, k); w.push(l); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4)); g.setAttribute('aPar', new THREE.Float32BufferAttribute(par, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...light, uC: { value: new THREE.Vector3(...hex(c)) }, uD: { value: new THREE.Vector3(...hex(tip)) }, uS: { value: size } },
    vertexShader: `attribute vec4 aAt; attribute vec2 aPar; attribute float aW; uniform float uTime, uS; varying vec3 vV; varying float vW, vL; void main() { float t = uTime, f = sin(t * (5. + aPar.y * 1.5) + aPar.y * 30.) * smoothstep(-.35, .3, sin(t * .37 + aPar.y * 20.)); vec3 p = position * uS; float wg = min(aW, 1.) * .62 * uS; p.y += sin(f * .75) * wg + max(aW - 1., 0.) * sin(f * 1.35 - .35) * .62 * uS; float a = aPar.x - t * .11; vec3 dir = vec3(-sin(a), 0., cos(a)) * -1., side = vec3(cos(a), .32, sin(a)); vec3 w = aAt.xyz + vec3(cos(a), .12 * sin(t * .5 + aPar.x), sin(a)) * aAt.w + dir * p.z + normalize(side) * p.x + vec3(0., p.y, 0.); vec4 o = modelMatrix * vec4(w, 1.); vW = aW; vL = f * sign(position.x) ; vV = cameraPosition - o.xyz; gl_Position = projectionMatrix * viewMatrix * o; }`,
    fragmentShader: `${LIGHT} uniform vec3 uC, uD; varying vec3 vV; varying float vW, vL; void main() { vec3 c = mix(uC, uD, smoothstep(1.35, 1.5, vW)); c *= mix(vec3(1.), uShade * 1.15, step(.1, vL) * .8); gl_FragColor = vec4(gloom(haze(c, length(vV) * .6), cameraPosition - vV), 1.); }` })); m.frustumCulled = false; return m;
}

/** Cây bàng: thân thẳng, tán xòe thành từng tầng ngang như mấy cái ô. */
export function tierTree(p: Props, x: number, z: number, s: number, seed: number, a = '#5b9a4a', b = '#478a48', trunk = '#7c5a42'): void {
  const r = makeRng(seed); p.at(x, 0, z, r() * TAU, () => {
    p.cyl(0, 0, 0, 0.3, 0.14, 5.6, trunk, 7); for (let k = 0; k < 3; k++) { const y = 2.7 + k * 1.35, R = 2.5 - k * 0.62, n = 7 - k; p.blob(0, y + 0.1, 0, R * 0.7, k % 2 ? a : b, 0.05, 0.26); for (let i = 0; i < n; i++) { const g = (i / n) * TAU + k + r() * 0.4; p.blob(Math.cos(g) * R * 0.72, y + r() * 0.16, Math.sin(g) * R * 0.72, R * 0.44, r() < 0.5 ? a : b, 0.09, 0.42); } } p.blob(0, 6.8, 0, 0.85, a, 0.1, 0.6);
  }, s);
}
/** Dãy núi đồi vẽ ở chân trời: một nét lượn, tô mảng sáng một bên sườn. `u` là 0..1 theo vòng chân trời. */
export function ridge(g: Ctx, w: number, h: number, o: { base: number; tall: number; seed: number; waves: number; sharp?: number; fill: string; lit?: string }): void {
  const r = makeRng(o.seed), ph = Array.from({ length: 6 }, () => r() * TAU), H = (u: number): number => { let v = 0, a = 1, s = 0; for (let k = 0; k < 6; k++) { const q = Math.sin(u * TAU * o.waves * (1 + k * 0.83) + ph[k]!); v += a * (o.sharp ? 1 - Math.pow(Math.abs(q), o.sharp) : q * 0.5 + 0.5); s += a; a *= 0.58; } return v / s; }, y = (x: number): number => h * o.base - h * o.tall * H(x / w);
  g.fillStyle = o.fill; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y(x)); g.lineTo(w, h); g.fill();
  if (o.lit) { g.fillStyle = o.lit; g.beginPath(); let on = false; for (let x = 0; x < w; x += 6) { const up = y(x + 6) < y(x); if (up) { if (!on) { g.moveTo(x, y(x)); on = true; } g.lineTo(x + 6, y(x + 6)); } else if (on) { g.lineTo(x + h * 0.05, y(x) + h * o.tall * 0.55); g.lineTo(x - h * 0.4, h * o.base + h * 0.02); g.closePath(); on = false; } } g.fill(); }
}
/** Chân dải trời tan vào sương cho khỏi lộ mép. */
export function mist(g: Ctx, w: number, h: number, from: number, rgb: string, k = 0.85): void { const f = g.createLinearGradient(0, h * from, 0, h); f.addColorStop(0, `rgb(${rgb} / 0)`); f.addColorStop(1, `rgb(${rgb} / ${k})`); g.fillStyle = f; g.fillRect(0, h * from, w, h * (1 - from)); }
/** Hai đầu sân: chỗ đất trống giữa lưới chắn và cảnh phía sau. */
export const END = BOARD.x + 1.2;
