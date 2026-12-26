import * as THREE from 'three';
import { hex } from '../../character/loft.ts';
import { makeRng, TAU } from '../../sim/math.ts';
import type { Match } from '../../sim/match/state.ts';
import { minuteOf } from '../../sim/match/match.ts';
import { Props } from '../props.ts';
import { dressing, netPosts, place, type Ad } from '../stadium.ts';
import { canvasTexture } from '../textures.ts';
import { light, propMaterial } from '../toon.ts';
import type { Plan } from '../venue.ts';
import { benches, glows, land, mist, paint, sign, sit, tierTree, type Rows } from './kit.ts';

/** Sân nhà học viện Ánh Đèn: khán đài hai tầng, bảng đèn chữ chạy, màn hình khổng lồ, đá đêm như diễn ca nhạc. */
const ADS: readonly Ad[] = [
  ['HỌC VIỆN ÁNH ĐÈN', '#2a1f6b', '#ffe36b'], ['KEO XỊT TÓC VĨNH CỬU', '#e23f8f', '#fff6ff'], ['NƯỚC SUỐI VÀNG 24K', '#1f2f5f', '#ffd23f'], ['GIÀY TỰ CỘT DÂY', '#18a5b8', '#ffffff'],
  ['CHỤP HÌNH 5 GIÂY', '#ffcf3a', '#3a1f5f'], ['KÍNH RÂM BAN ĐÊM', '#14122e', '#5fe3ff'], ['TRÀ SỮA KIM CƯƠNG', '#8a4fd0', '#fff2c8'], ['SẠC NHANH HƠN CHẠY', '#2fa85f', '#ffffff'],
];
const K = { con: '#8b86b5', conD: '#746fa0', top: '#a9a4cf', wall: '#4a4583', wallD: '#383468', steel: '#c9c8e6', dark: '#1d1a3b', glass: '#4b62b0', glassL: '#6f8fdc', gold: '#ffcf4a', pink: '#ff5fa8', cyan: '#5fe0ff', white: '#f3f1ff', violet: '#7a55d6' };
const FAR: Rows = { spans: [[-56, -20], [-16, 16], [20, 56]], rows: 3, z: 42.1, deep: 1.05, rise: 0.42, side: -1 }, NEAR: Rows = { spans: [[-50, 50]], rows: 6, z: 42.6, deep: 1.1, rise: 0.45, side: 1 };
const PYLON: readonly (readonly [number, number])[] = [[-70, -58], [70, -58], [-72, 62], [72, 62]];

function far(p: Props): void {
  benches(p, FAR, K.con, K.conD, K.top); p.box(0, -3.4, -46, 132, 7.6, 1.2, K.wall, { top: K.top }); p.box(0, 3.4, -45.2, 132, 0.18, 0.5, K.steel, { ink: false });
  // Tầng trên: bậc bê tông dốc, mái che uốn cong có giàn thép
  for (let i = 0; i < 5; i++) p.box(0, 4.2, -47.6 - i * 2.9, 132, 1.1 + i * 1.9, 2.9, i % 2 ? K.wallD : K.wall, { ink: false }); p.box(0, 0, -62.4, 134, 20.5, 1.2, K.wallD); for (const x of [-66.6, 66.6]) p.box(x, 0, -54.4, 1.2, 16.5, 17, K.wall);
  for (let x = -60; x <= 60; x += 15) { p.box(x, 4.2, -61, 0.7, 16.8, 0.7, K.steel); p.box(x, 19.4, -53.6, 0.5, 0.9, 17, K.steel, { rx: 0.07 }); for (let i = 0; i < 5; i++) p.box(x, 18.5, -59.6 + i * 3.2, 0.2, 1.9, 0.2, K.steel, { rx: i % 2 ? 0.7 : -0.7, ink: false }); }
  p.box(0, 20.3, -53.6, 136, 0.4, 18.6, '#dcd9f4', { rx: 0.07, top: '#8f8bc0' }); p.box(0, 20.7, -44.3, 136, 1, 0.5, K.violet, { ink: false });
  for (const x of [-18, 18]) { p.box(x, 0, -43.4, 3.2, 1.7, 3.6, K.dark); }
}
function pylons(p: Props): void { for (const [x, z] of PYLON) { const s = Math.sign(z), c = Math.sign(x); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) p.box(x + a * 1.1, 0, z + b * 1.1, 0.34, 27, 0.34, K.steel, { ink: false }); for (let y = 2; y < 26; y += 3) { p.box(x, y, z - s * 1.1, 2.5, 0.16, 0.16, K.steel, { ink: false }); p.box(x, y + 0.9, z - s * 1.1, 0.14, 3, 0.14, K.steel, { rz: 0.7, ink: false }); } p.box(x - c * 0.6, 26.6, z - s * 0.9, 8.4, 5.4, 0.5, K.dark, { rx: s * 0.24 }); } }
/** Đầu trái: tòa nhà kính của học viện, cầu thang rộng và sao đèn trên nóc. */
function left(p: Props): void {
  netPosts(p, -1, K.steel); p.at(-92, 0, 0, 0, () => {
    p.box(0, 0, 0, 20, 17, 62, K.wall, { top: '#a7a3d0' }); p.box(10.2, 0.6, 0, 0.4, 15.6, 58, '#2b3272', { ink: false }); for (let z = -29; z <= 29; z += 4.83) p.box(10.5, 0.4, z, 0.35, 16.2, 0.3, K.steel, { ink: false }); for (let y = 0.5; y < 17; y += 4) p.box(10.5, y, 0, 0.35, 0.26, 58.4, K.steel, { ink: false });
    p.box(2, 17, 0, 14, 6, 26, K.wallD, { top: '#a7a3d0' }); p.box(13.5, 4.4, 0, 7, 0.4, 15, K.white); for (const z of [-6.8, 6.8]) p.cyl(16.4, 0, z, 0.24, 0.24, 4.4, K.gold, 10); for (let i = 0; i < 4; i++) p.box(14.5 + i * 0.5, 0, 0, 7 - i, 0.26 * (4 - i) , 15 - i * 0.6, K.top, { ink: false });
  });
  for (const [z, k] of [[-24, 3], [-13.5, 5], [13.5, 7], [24, 9]] as const) { p.cyl(-69, 0, z, 1.3, 1.5, 0.9, K.white, 12); tierTree(p, -69, z, 0.78, k, '#3f9a6a', '#2f7f63', '#5b4a63'); }
}
/** Đầu phải: màn hình khổng lồ trên giàn thép, cổng chào uốn cong. */
export const SCREEN = { x: 76, y: 13.6, w: 29, h: 12.6 };
function right(p: Props): void {
  netPosts(p, 1, K.steel); const S = SCREEN; p.box(S.x + 0.9, S.y - S.h / 2 - 0.7, 0, 1.4, S.h + 1.4, S.w + 1.4, K.dark); for (const z of [-13, -4.4, 4.4, 13]) p.box(S.x + 1.2, 0, z, 0.9, S.y - S.h / 2, 0.9, K.steel); for (let i = 0; i < 6; i++) p.box(S.x + 1.2, 0.4, -11 + i * 4.4, 0.24, 6.4, 0.24, K.steel, { rx: i % 2 ? 0.72 : -0.72, ink: false });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.box(S.x + 3, S.y - 5.4 + i * 4, s * (S.w / 2 + 2.8), 1.6, 3.6, 3.2, '#2c2850');
  p.geometry(new THREE.TorusGeometry(4.6, 0.55, 8, 26, Math.PI), K.pink, { mat: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(66.5, 0, 29) }); p.geometry(new THREE.TorusGeometry(3.7, 0.4, 8, 26, Math.PI), K.gold, { mat: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(66.3, 0, 29) });
  const r = makeRng(4); for (let i = 0; i < 10; i++) p.box(68 + r() * 4, 0, -34 + i * 2.6, 2.1, 0.9 + r() * 0.8, 1.9, i % 2 ? K.dark : '#3b3669');
}
function near(p: Props): void { benches(p, NEAR, K.con, K.conD, K.top); p.box(0, 0, 50.4, 104, 8.6, 0.9, K.wall, { top: K.top }); for (let x = -48; x <= 48; x += 12) p.box(x, 0, 49.7, 1.1, 10.2, 1.6, K.wallD, { top: K.gold }); p.box(0, 10.2, 49.9, 104, 0.4, 2.6, '#dcd9f4'); }
/** Dải đèn, cửa kính sáng, mặt đèn pha. */
function lit(p: Props): void {
  const w = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: string, o: { rx?: number } = {}): void => p.box(x, y, z, sx, sy, sz, c, { ink: false, ...o }), r = makeRng(12);
  w(0, 21, -44.02, 136, 0.42, 0.1, K.cyan); w(0, 4.24, -45.34, 132, 0.12, 0.12, K.pink); for (let x = -57; x <= 57; x += 6) w(x, 19.6, -46.6, 2.6, 0.16, 0.5, '#fff8e6'); for (let i = 0; i < 12; i++) for (let k = 0; k < 4; k++) if (r() < 0.74) w(-81.6, 0.95 + k * 4, -26.6 + i * 4.83, 0.08, 3.3, 4.1, r() < 0.6 ? K.glassL : r() < 0.5 ? '#ffe0a3' : '#c79bff');
  for (const [x, z] of PYLON) { const s = Math.sign(z), c = Math.sign(x); for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) w(x - c * 0.6 - 3.4 + i * 1.36, 27.1 + k * 1.2, z - s * (1.7 - k * 0.29), 1.02, 0.92, 0.1, '#ffffff', { rx: s * 0.24 }); } for (let i = 0; i < 26; i++) { const a = (i / 25) * Math.PI; w(65.9, Math.sin(a) * 4.6, 29 + Math.cos(a) * 4.6, 0.12, 0.26, 0.26, '#fff6c8'); }
  const S = SCREEN; for (const s of [-1, 1]) { w(S.x + 0.1, S.y - S.h / 2 - 0.5, s * (S.w / 2 + 0.45), 0.1, S.h + 1, 0.22, K.pink); w(S.x + 0.1, S.y + s * (S.h / 2 + 0.45), 0, 0.1, 0.22, S.w + 1, K.cyan); }
}
/** Tầng khán đài trên: đám đông vẽ sẵn, lấm tấm áo hồng tím vàng trong bóng tối. */
function upper(): THREE.Mesh {
  const t = canvasTexture(2048, 512, (g, w, h) => { const r = makeRng(31), sh = ['#8f5fc8', '#c4588f', '#5470c0', '#b9a34f', '#6a5fae', '#d8d2ee', '#4b478a']; g.fillStyle = '#2b2758'; g.fillRect(0, 0, w, h); for (let k = 0; k < 13; k++) { const y = h * ((k + 0.75) / 13); g.fillStyle = k % 2 ? '#373270' : '#312c66'; g.fillRect(0, y - 4, w, h / 13 + 4); for (let x = 8; x < w; x += 15) { if (r() < 0.14 || Math.abs((x % 512) - 256) < 13) continue; const q = x + r() * 6; g.fillStyle = sh[Math.floor(r() * sh.length)]!; g.beginPath(); g.ellipse(q, y + 9, 6.6, 12, 0, 0, 7); g.fill(); g.fillStyle = r() < 0.75 ? '#b98a86' : '#9a7078'; g.beginPath(); g.arc(q, y - 7, 5, 0, 7); g.fill(); g.fillStyle = '#211b3a'; g.beginPath(); g.arc(q, y - 9, 5, Math.PI, 0); g.fill(); } } }, { aniso: 4 });
  const g = new THREE.PlaneGeometry(131, 16.8); paint(g); g.rotateX(-0.97); g.translate(0, 10.95, -54.2); return new THREE.Mesh(g, propMaterial({ map: t, shadow: false, glow: 0.62 }));
}
/** Nền lát sau khán đài: bãi xe kẻ vạch, xa dần thì tối lại. */
const floor = (noise: THREE.Texture): THREE.Mesh => land(() => 0, -460, 460, 1, -46, -640, 1, noise, `vec4 a = texture2D(uNoise, p.xz * .02); c = mix(vec3(.27, .25, .47), vec3(.22, .20, .41), a.r); float l = step(.94, fract(p.x / 3.4)) * step(.35, fract(p.z / 16.)) * (1. - smoothstep(60., 150., d)); c = mix(c, vec3(.62, .60, .86), l * .6);`);
/** Mấy dãy cao ốc gần học viện, cửa sổ sáng lốm đốm. */
function city(): THREE.Mesh {
  const r = makeRng(17), pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], t = canvasTexture(256, 512, (g, w, h) => { g.fillStyle = '#332c69'; g.fillRect(0, 0, w, h); const q = makeRng(3); for (let y = 10; y < h; y += 21) { g.fillStyle = '#2a2459'; g.fillRect(0, y + 12, w, 5); for (let x = 7; x < w; x += 20) { const v = q(); g.fillStyle = v < 0.4 ? '#ffd98a' : v < 0.52 ? '#9fdcff' : v < 0.58 ? '#ff9fd0' : '#3f3880'; g.fillRect(x, y, 11, 11); } } }, { repeat: true, aniso: 4 });
  const quad = (a: number[], b: number[], c: number[], d: number[], n: [number, number, number], u: number, v: number, k: number): void => { for (const [p, s, q] of [[a, 0, 0], [b, u, 0], [c, u, v], [a, 0, 0], [c, u, v], [d, 0, v]] as const) { pos.push(...p); nor.push(...n); uv.push(s, q); col.push(k, k, k, 0); } };
  for (let i = 0; i < 40; i++) { const far = i % 2, x = -210 + i * 10.8 + (r() - 0.5) * 8, z = -92 - far * 46 - r() * 30, w = 6 + r() * 7, d = 6 + r() * 6, h = 16 + r() * r() * 48 + far * 10, k = 0.82 + r() * 0.3, u = (w * 2) / 26, v = h / 34; quad([x - w, 0, z + d], [x + w, 0, z + d], [x + w, h, z + d], [x - w, h, z + d], [0, 0, 1], u, v, k); const s = x > 0 ? -1 : 1, o = s * w; quad([x + o, 0, z + s * d], [x + o, 0, z - s * d], [x + o, h, z - s * d], [x + o, h, z + s * d], [s, 0, 0], (d * 2) / 26, v, k * 0.72); quad([x - w, h, z + d], [x + w, h, z + d], [x + w, h, z - d], [x - w, h, z - d], [0, 1, 0], 0.01, 0.01, 0.6); }
  const g = new THREE.BufferGeometry(); for (const [n, a, c] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aColor', col, 4]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(a, c)); return new THREE.Mesh(g, propMaterial({ map: t, glow: 0.8, shadow: false }));
}
/** Chùm sáng đèn pha: bốn nón mờ chiếu xuống sân. */
function beams(): THREE.Mesh {
  const pos: number[] = [], uv: number[] = []; for (const [x, z] of PYLON) for (const [tx, tz, w] of [[Math.sign(x) * 26, Math.sign(z) * 8, 9], [Math.sign(x) * 8, Math.sign(z) * 16, 8]] as const) for (const q of [0, 1]) { const y0 = 29, a = q ? [w, 0] : [0, w]; pos.push(x, y0, z, tx - a[0]!, 0, tz - a[1]!, tx + a[0]!, 0, tz + a[1]!); uv.push(0.5, 1, 0, 0, 1, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: light.uPower }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform float uPower; varying vec2 vUv; void main() { float s = abs(vUv.x - .5) / max(.02, (1. - vUv.y) * .5); gl_FragColor = vec4(vec3(.72, .78, 1.) * pow(max(0., 1. - s), 1.6) * smoothstep(.02, .5, vUv.y) * .16 * uPower, 1.); }' })); m.renderOrder = 4; m.frustumCulled = false; return m;
}
/** Vòi tưới tự bật: mỗi vòi quay tròn, bắn ra một cung nước. */
const HEADS: readonly (readonly [number, number])[] = [[-39, -21], [-13, -21], [13, -21], [39, -21], [-26, 0], [0, 1.5], [26, 0], [-39, 21], [-13, 21], [13, 21], [39, 21]];
function spray(): { group: THREE.Group; k: { value: number } } {
  const N = 300, pos = new Float32Array(HEADS.length * N * 3), par = new Float32Array(HEADS.length * N * 4), r = makeRng(6); HEADS.forEach(([x, z], h) => { for (let i = 0; i < N; i++) { const n = h * N + i; pos.set([x, 0, z], n * 3); par.set([i / N + r() * 0.01, h * 1.7 + (i % 2) * Math.PI, r(), r()], n * 4); } });
  const g = new THREE.BufferGeometry(), k = { value: 0 }; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aP', new THREE.BufferAttribute(par, 4)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: light.uTime, uRes: light.uRes, uK: k },
    vertexShader: `attribute vec4 aP; uniform float uTime, uK; uniform vec2 uRes; varying float vA; void main() { float u = fract(aP.x + uTime * .62), a = aP.y - (uTime - u * .55) * 2.1 + (aP.z - .5) * .42, r = u * 9.6 * (.35 + .65 * uK) * (.93 + aP.w * .14); vec3 p = position + vec3(cos(a) * r, .12 + 9.4 * u * (1. - u) * .52 * (.4 + .6 * uK) + (aP.w - .5) * .7 * u, sin(a) * r); vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp((.09 + .2 * u * aP.w + .06 * u) * projectionMatrix[1][1] * uRes.y * .5 / gl_Position.w, 1.5, 60.); vA = uK * (.8 - .5 * u) * smoothstep(1., .92, u); }`,
    fragmentShader: `varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1. || vA < .01) discard; gl_FragColor = vec4(mix(vec3(.93, .98, 1.), vec3(.62, .82, 1.), smoothstep(.3, .9, r)), vA * (1. - smoothstep(.7, 1., r)) * .8); }` })); m.frustumCulled = false; m.renderOrder = 4;
  // Màn nước: mỗi tia là một dải mỏng loe dần, vân nước chạy từ vòi ra ngoài
  const S = 18, at: number[] = [], pu: number[] = [], id: number[] = []; HEADS.forEach(([x, z], h) => { for (const q of [0, Math.PI]) for (let i = 0; i < S; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { at.push(x, 0, z); pu.push((i + a) / S, b); id.push(h * 1.7 + q); } });
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); f.setAttribute('aA', new THREE.Float32BufferAttribute(id, 1));
  const w = new THREE.Mesh(f, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: light.uTime, uK: k },
    vertexShader: `attribute float aA; uniform float uTime, uK; varying vec2 vUv; varying float vS; vec3 jet(float u, float s) { float a = aA - (uTime - u * .55) * 2.1 + s * .19, r = u * 9.6 * (.35 + .65 * uK); return vec3(cos(a) * r, .12 + 9.4 * u * (1. - u) * .52 * (.4 + .6 * uK), sin(a) * r); } void main() { float u = uv.x, s = uv.y * 2. - 1.; vec3 p = position + jet(u, s) + vec3(0., s * (.05 + .34 * u), 0.); vUv = uv; vS = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uTime, uK; varying vec2 vUv; varying float vS; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } void main() { float u = vUv.x, v = vUv.y, q = floor(v * 7.), g = fract(u * (3. + h(vec2(q, vS)) * 2.) - uTime * 2.6 + h(vec2(q, vS + 3.))); float a = smoothstep(.0, .25, g) * smoothstep(1., .6, g) * (1. - pow(abs(v * 2. - 1.), 2.2)) * smoothstep(1., .55, u) * smoothstep(.0, .05, u); gl_FragColor = vec4(mix(vec3(.80, .93, 1.), vec3(1.), step(.5, h(vec2(q, 7.)))), a * uK * .62); }` })); w.frustumCulled = false; w.renderOrder = 4;
  const group = new THREE.Group(); group.add(w, m); group.visible = false; return { group, k };
}

export const plan: Plan = {
  land: { w: 900, near: 420 }, sky: { wrap: 6.2, height: 250, clouds: 0.7 },
  far(g, w, h) {
    const r = makeRng(5); for (const [n, lo, hi, c, win] of [[120, 0.18, 0.72, '#40387c', 0.2], [100, 0.12, 0.5, '#2b2560', 0.34]] as const) for (let i = 0; i < n; i++) { const x = r() * w, ww = 14 + r() * 34, hh = h * (lo + r() * r() * (hi - lo)); g.fillStyle = c; g.fillRect(x, h - hh, ww, hh); if (r() < 0.2) g.fillRect(x + ww / 2 - 1, h - hh - 12, 2, 12); for (let y = h - hh + 5; y < h - 4; y += 7) for (let q = x + 3; q < x + ww - 3; q += 6) if (r() < win) { g.fillStyle = r() < 0.7 ? 'rgb(255 222 150 / .85)' : r() < 0.5 ? 'rgb(150 215 255 / .85)' : 'rgb(255 150 210 / .85)'; g.fillRect(q, y, 3, 3.4); } } mist(g, w, h, 0.7, '62 52 112', 0.75);
  },
  build(noise, M) {
    const group = new THREE.Group(); let triangles = place(group, [far, pylons, left, right, near], M.ink); const g = new Props(); lit(g); const gb = g.build(propMaterial({ glow: 1, shadow: false }), M.ink); group.add(gb.mesh, upper(), beams()); triangles += gb.triangles;
    group.add(floor(noise), city()); triangles += 40 * 12;
    const seats = [...sit(FAR, 0.8, 5, 0.7), ...sit(NEAR, 0.55, 6, 0.78)], r = makeRng(9), stick: [number, number, number, number, string][] = [], flash: [number, number, number, number, string][] = []; for (const [x, y, z] of seats) if (r() < 0.42) stick.push([x + 0.3, y + 1.02, z - Math.sign(z) * 0.2, 0.62, r() < 0.5 ? '#ff6fb8' : r() < 0.6 ? '#6fe0ff' : '#ffe07a']);
    for (let i = 0; i < 260; i++) { const v = r(); stick.push([(r() - 0.5) * 126, 5.2 + v * 9.2, -48.6 - v * 13.2, 0.6, ['#ff6fb8', '#6fe0ff', '#ffe07a', '#c79bff'][Math.floor(r() * 4)]!]); } for (let i = 0; i < 190; i++) { const v = r(), low = r() < 0.4; flash.push(low ? [(r() - 0.5) * 108, 1.5, -42.2 - v * 2, 2.1, '#ffffff'] : [(r() - 0.5) * 126, 5.4 + v * 9, -48.8 - v * 13, 2.6, '#f4f6ff']); }
    const blink = { value: 0.25 }, lamps: [number, number, number, number, string][] = []; for (const [x, z] of PYLON) lamps.push([x - Math.sign(x) * 0.6, 29.4, z - Math.sign(z) * 1.9, 26, '#dfe8ff']); group.add(glows(stick, { power: true, k: 0.75, wave: 0.16 }), glows(flash, { k: 1, blink }), glows(lamps, { power: true, k: 0.8 }));
    // Dải đèn chữ chạy giữa hai tầng, bảng tên và ngôi sao trên nóc
    const tape = sign('★  ÁNH ĐÈN  ★  TỎA SÁNG LÊN  ', 33, 2.05, '#1a1240', '#ffe36b', { led: true, size: 0.72 }), tm = tape.material as THREE.ShaderMaterial, map = tm.uniforms.uMap!.value as THREE.Texture; map.wrapS = THREE.RepeatWrapping; tm.uniforms.uScroll!.value = 0.035; { const uv = tape.geometry.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4); } tape.scale.x = 4; tape.position.set(0, 2.32, -45.36); const name = sign('HỌC VIỆN ÁNH ĐÈN', 24, 3.1, '#2a1f6b', '#ffe36b', { led: true, edge: '#ff5fa8' }); name.position.set(-81.2, 20.2, 0); name.rotation.y = Math.PI / 2; group.add(tape, name);
    // Màn hình khổng lồ: tỉ số, phút, và mặt người vừa ghi bàn
    const S = SCREEN, cv = document.createElement('canvas'); cv.width = 768; cv.height = 336; const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.NoColorSpace; st.generateMipmaps = true; st.minFilter = THREE.LinearMipmapLinearFilter; const sg = new THREE.PlaneGeometry(S.w, S.h); paint(sg); const screen = new THREE.Mesh(sg, propMaterial({ map: st, glow: 1, shadow: false })); screen.position.set(S.x + 0.12, S.y, 0); screen.rotation.y = -Math.PI / 2; group.add(screen); let shown = '', hero = -1, heroT = 0;
    const draw = (m: Match | null, face: HTMLCanvasElement | null): void => {
      const c = cv.getContext('2d')!, W = cv.width, H = cv.height, F = (n: number): string => `400 ${n}px "Dela Gothic One", "Arial Black", sans-serif`; const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#3a1f8a'); bg.addColorStop(0.55, '#6a2fb0'); bg.addColorStop(1, '#d43f94'); c.fillStyle = bg; c.fillRect(0, 0, W, H); c.save(); c.globalAlpha = 0.16; c.fillStyle = '#fff'; for (let i = -2; i < 12; i++) { c.beginPath(); c.moveTo(i * 90, H); c.lineTo(i * 90 + 44, H); c.lineTo(i * 90 + 190, 0); c.lineTo(i * 90 + 146, 0); c.fill(); } c.restore(); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (m && face) { c.save(); c.beginPath(); c.arc(176, 168, 138, 0, 7); c.fillStyle = '#ffe36b'; c.fill(); c.clip(); c.drawImage(face, 34, 22, 284, 284); c.restore(); c.fillStyle = '#ffe36b'; c.font = F(92); c.fillText('VÀOOO!', 536, 104); const n = m.scorers[m.scorers.length - 1]?.name ?? ''; c.fillStyle = '#fff'; c.font = F(54); const k = Math.min(1, 380 / c.measureText(n).width); c.save(); c.translate(536, 208); c.scale(k, 1); c.fillText(n, 0, 0); c.restore(); }
      else { c.fillStyle = '#ffe36b'; c.font = F(40); c.fillText('HỌC VIỆN ÁNH ĐÈN', W / 2, 48); c.fillStyle = 'rgb(20 14 52 / .72)'; c.fillRect(60, 92, W - 120, 150); c.fillStyle = '#fff'; c.font = F(108); c.fillText(m ? `${m.tally[0]} - ${m.tally[1]}` : '★ ★ ★', W / 2, 172, 250); c.font = F(34); c.fillStyle = '#c9f3ff'; c.fillText(m ? `PHÚT ${minuteOf(m)}` : 'TỎA SÁNG LÊN', W / 2, 284); if (m) { c.font = F(36); c.fillStyle = '#ffb27a'; c.fillText(m.squads[0].name.toUpperCase(), 158, 172, 168); c.fillStyle = '#ff9fd0'; c.fillText(m.squads[1].name.toUpperCase(), W - 158, 172, 168); } }
      c.fillStyle = 'rgb(10 6 34 / .3)'; for (let x = 0; x < W; x += 6) c.fillRect(x, 0, 1.6, H); for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 1.6); st.needsUpdate = true;
    }; draw(null, null);
    const wet = spray(); group.add(wet.group); const d = dressing(group, ADS, { seats, shirts: ['#ff7fbf', '#8f6fe8', '#f3f1ff', '#ffcf4a', '#6fcff0', '#8f6fe8'].map(hex), pants: '#2b2756' }, true); triangles += d.triangles; void TAU;
    return {
      group, cheer: d.cheer, triangles, update(n) {
        const q = n.m?.prank; wet.k.value = q && q.id === 'spray' && q.on ? q.k : 0; wet.group.visible = wet.k.value > 0.01; blink.value = 0.12 + 0.5 * d.cheer.value;
        const m = n.m; if (m?.phase === 'goal' && m.phaseT < 0.4 && m.scorers.length) { hero = m.lastBy; heroT = 8; } heroT -= n.dt; const f = heroT > 0 && hero >= 0 ? n.face(hero) : null, key = m ? `${m.tally.join('-')}|${minuteOf(m)}|${f ? hero : ''}` : ''; if (key !== shown) { shown = key; draw(m, f); }
      },
    };
  },
};
