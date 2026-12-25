import * as THREE from 'three';
import type { RGB } from './loft.ts';
import type { Kit, Look } from './look.ts';
import { PART, type Piece } from './mesh.ts';
import { newPose, P as Q, solve } from './pose.ts';
import { B, BONES, rigFromBind } from './rig.ts';

/**
 * Vẽ áo đấu thẳng lên mô hình: mỗi điểm ảnh biết mình nằm ở đâu trên người,
 * nên sọc, sóng, số áo liền mạch qua mọi đường may và đổi đội chỉ là đổi bảng màu.
 */
const c3 = (c: RGB): THREE.Vector3 => new THREE.Vector3(c[0], c[1], c[2]);

interface Marks { hem: number; cuff: number; neck: number; shoulder: number; shorts: number; waist: number; knee: number; ankle: number; midZ: number; hand: number }

const RING = 40;

function measure(p: Piece): { m: Marks; ring: THREE.Vector3[] } {
  const box = (part: number): number[] => {
    const o = [9, 9, 9, -9, -9, -9];
    for (let i = 0; i < p.n; i++) if (p.ext[i * 4 + 2] === part) for (let c = 0; c < 3; c++) { const x = p.pos[i * 3 + c]!; o[c] = Math.min(o[c]!, x); o[c + 3] = Math.max(o[c + 3]!, x); }
    return o;
  };
  const top = box(PART.cloth), sh = box(PART.shorts), j = p.joints;
  // Đường viền cổ áo: các cạnh chỉ thuộc một tam giác, nằm trên cao và gần cổ
  const edge = new Map<string, number>(), key = (i: number): string => `${Math.round(p.pos[i * 3]! * 4000)},${Math.round(p.pos[i * 3 + 1]! * 4000)},${Math.round(p.pos[i * 3 + 2]! * 4000)}`;
  const ends = new Map<string, [number, number]>(), idx = p.lod[0]!;
  for (let t = 0; t < idx.length; t += 3) {
    if (p.ext[idx[t]! * 4 + 2] !== PART.cloth) continue;
    for (let k = 0; k < 3; k++) { const a = idx[t + k]!, b = idx[t + ((k + 1) % 3)]!, A = key(a), Q = key(b), e = A < Q ? `${A}|${Q}` : `${Q}|${A}`; edge.set(e, (edge.get(e) ?? 0) + 1); ends.set(e, [a, b]); }
  }
  const pts: THREE.Vector3[] = [], shoulderY = j[B.armL]![1]!;
  for (const [e, n] of edge) if (n === 1) for (const i of ends.get(e)!) if (p.pos[i * 3 + 1]! > shoulderY - 0.02 && Math.abs(p.pos[i * 3]!) < 0.12) pts.push(new THREE.Vector3(p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!));
  // Xếp theo góc quanh cổ rồi lấy trung bình theo cửa sổ, được một vòng tròn trơn
  const c = pts.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(Math.max(1, pts.length)), ring: THREE.Vector3[] = [];
  for (let k = 0; k < RING; k++) {
    const a = (k / RING) * Math.PI * 2 - Math.PI, sum = new THREE.Vector3(); let w = 0;
    for (const q of pts) { let d = Math.abs(Math.atan2(q.x - c.x, q.z - c.z) - a); d = Math.min(d, Math.PI * 2 - d); const g = Math.exp(-((d / 0.16) ** 2)); sum.addScaledVector(q, g); w += g; }
    ring.push(w > 1e-6 ? sum.divideScalar(w) : new THREE.Vector3(9, 9, 9));
  }
  return { ring, m: { hem: top[1]!, cuff: top[3]!, neck: top[4]!, shoulder: j[B.armL]![0]!, shorts: sh[1]!, waist: sh[4]!, knee: j[B.shinL]![1]!, ankle: j[B.footL]![1]!, midZ: j[B.chest]![2]!, hand: j[B.handL]![0]! } };
}

/** Hình giữa phù hiệu trên ngực áo, tâm ở (0, 0), rộng khoảng 9. */
const line = (g: CanvasRenderingContext2D, ...P: number[][]): void => { g.beginPath(); for (const p of P) p.forEach((_, i) => { if (i % 2 === 0) (i ? g.lineTo : g.moveTo).call(g, p[i]!, p[i + 1]!); }); g.stroke(); };
const CREST: Record<Kit['crest'], (g: CanvasRenderingContext2D) => void> = {
  bengio: (g) => { g.beginPath(); g.moveTo(0, -5.6); g.lineTo(0, 6); g.moveTo(-4.2, 1.2); g.quadraticCurveTo(-3.4, 6, 0, 6); g.quadraticCurveTo(3.4, 6, 4.2, 1.2); g.moveTo(-2.6, -3); g.lineTo(2.6, -3); g.stroke(); },
  // Đường ray chạy về chân trời
  gaxep: (g) => line(g, [-3.6, 6, -1.2, -5.6], [3.6, 6, 1.2, -5.6], [-4, 3.4, 4, 3.4], [-3, 0, 3, 0], [-2.2, -3, 2.2, -3]),
  // Búp chè một tôm hai lá
  doiche: (g) => { line(g, [0, 6.2, 0, -0.5]); for (const [x, y, r, a] of [[-2.6, -0.6, 3.1, 0.75], [2.6, -0.6, 3.1, -0.75], [0, -3.6, 2.7, 0]] as const) { g.beginPath(); g.ellipse(x, y, 1.35, r, -a, 0, Math.PI * 2); g.fill(); } },
  // Cuốc chim bắt chéo xẻng
  mothan: (g) => { line(g, [-3, 5.6, 2.6, -3.6], [3, 5.6, -2.6, -3.6]); g.beginPath(); g.moveTo(-0.6, -5.6); g.quadraticCurveTo(3.4, -5.2, 5, -1.4); g.stroke(); g.beginPath(); g.ellipse(-3, -4, 1.5, 2.1, -0.55, 0, Math.PI * 2); g.fill(); },
  // Ngôi sao dưới đèn rọi
  anhden: (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2, r = i % 2 ? 2.3 : 5.4; (i ? g.lineTo : g.moveTo).call(g, Math.cos(a) * r, Math.sin(a) * r + 0.4); } g.closePath(); g.fill(); },
  // Ngọn tháp ba tầng
  dinhthap: (g) => { line(g, [0, -6, 0, -4]); for (const [y, w] of [[-3.6, 2.2], [-0.4, 3.3], [3, 4.4]] as const) { g.beginPath(); g.moveTo(-w, y + 0.9); g.lineTo(-w * 0.5, y - 0.6); g.lineTo(w * 0.5, y - 0.6); g.lineTo(w, y + 0.9); g.closePath(); g.fill(); g.fillRect(-w * 0.55, y + 0.9, w * 1.1, 1.7); } },
};

/** Chữ và số của một cầu thủ: nửa trái là ngực, nửa phải là lưng, góc dưới là số trên quần. */
function decals(look: Look, size: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = size * 2; cv.height = size;
  const g = cv.getContext('2d')!, k = look.kit; g.scale(size / 100, size / 100);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const text = (s: string, x: number, y: number, h: number, wide = 1, edge = 0.16): void => {
    g.save(); g.translate(x, y); g.scale(wide, 1); g.font = `400 ${h}px "Dela Gothic One", "Arial Black", sans-serif`;
    g.lineWidth = h * edge; g.strokeStyle = k.numberEdge; g.strokeText(s, 0, 0); g.fillStyle = k.number; g.fillText(s, 0, 0); g.restore();
  };
  if (k.back) { text(k.back, 150, 32, 17, 0.86, 0.1); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.premultiplyAlpha = true; t.anisotropy = 8; return t; }
  text(k.word, 50, 47, 13.5, 0.84); text(String(look.number), 33, 25, 14, 0.9);
  g.save(); g.translate(67, 24);
  g.fillStyle = k.numberEdge; g.beginPath(); g.moveTo(-7, -8.5); g.lineTo(7, -8.5); g.lineTo(7, 1.5); g.quadraticCurveTo(6, 7.5, 0, 10); g.quadraticCurveTo(-6, 7.5, -7, 1.5); g.closePath(); g.fill();
  g.strokeStyle = g.fillStyle = k.number; g.lineWidth = 1.3; g.lineCap = g.lineJoin = 'round'; CREST[k.crest](g); g.restore();
  text(String(look.number), 150, 52, 52, 0.88, 0.13); if (look.name) text(look.name.toUpperCase(), 150, 14, 12.5, 0.9);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.premultiplyAlpha = true; t.anisotropy = 8; return t;
}

const paint = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, depthTest: false, depthWrite: false,
  uniforms: {
    uBase: { value: null }, uDecal: { value: null }, uTop: { value: new THREE.Vector4() }, uLeg: { value: new THREE.Vector4() }, uMidZ: { value: 0 }, uWaist: { value: 1 },
    cShirt: { value: new THREE.Vector3() }, cSleeve: { value: new THREE.Vector3() }, cTrim: { value: new THREE.Vector3() }, cCollar: { value: new THREE.Vector3() }, cShorts: { value: new THREE.Vector3() }, cStripe: { value: new THREE.Vector3() },
    cSock: { value: new THREE.Vector3() }, cSock2: { value: new THREE.Vector3() }, cBand: { value: new THREE.Vector3() }, cBoot: { value: new THREE.Vector3() }, cSole: { value: new THREE.Vector3() }, cSkin: { value: new THREE.Vector3() }, uPattern: { value: 0 }, uRing: { value: [] }, cAccent: { value: new THREE.Vector3() }, uPit: { value: new THREE.Vector3() },
    cArm: { value: new THREE.Vector4() }, cWrist: { value: new THREE.Vector4() }, cGlove: { value: new THREE.Vector4() }, uHand: { value: 0.5 },
  },
  vertexShader: /* glsl */ `
attribute vec4 aExt; attribute vec3 aStand;
varying vec3 vP, vN, vS; varying vec2 vUv; varying float vAo; flat varying int vPart;
void main() { vP = position; vS = aStand; vN = normal; vUv = uv; vAo = aExt.w / 255.; vPart = int(aExt.z + .5); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`,
  fragmentShader: /* glsl */ `
uniform sampler2D uBase, uDecal; uniform vec4 uTop, uLeg; uniform float uMidZ, uWaist; uniform int uPattern;
uniform vec4 cArm, cWrist, cGlove; uniform float uHand; uniform vec3 uPit;
uniform vec3 cShirt, cSleeve, cTrim, cCollar, cShorts, cStripe, cSock, cSock2, cBand, cBoot, cSole, cSkin;
varying vec3 vP, vN, vS; varying vec2 vUv; varying float vAo; flat varying int vPart;
uniform vec3 uRing[${RING}]; uniform vec3 cAccent;
float collar() { float d = 1.; for (int i = 0; i < ${RING}; i++) { vec3 a = uRing[i], b = uRing[(i + 1) % ${RING}], e = b - a, w = vP - a; d = min(d, length(w - e * clamp(dot(w, e) / max(dot(e, e), 1e-9), 0., 1.))); } return d; }
float PX = 1.;
/** Cạnh sắc theo mét thật, không nhòe ở chỗ hàm bị gãy. */
float on(float d) { return clamp(d / PX + .5, 0., 1.); }
float turn(float d) { return clamp(d / max(fwidth(d), 1e-6) + .5, 0., 1.); }
void main() {
  PX = max(max(length(dFdx(vP)), length(dFdy(vP))), 1e-6);
  vec4 t = texture2D(uBase, vUv);
  float l = dot(t.rgb, vec3(.3, .55, .15)), ax = abs(vP.x), a = atan(vP.x, vP.z - uMidZ);
  vec3 c = t.rgb;
  if (vPart == ${PART.cloth}) {
    float hem = uTop.x, cuff = uTop.y, neck = uTop.z, sh = uTop.w;
    c = cShirt;
    // Tay raglan: đường may kẻ thẳng từ cổ xuống nách ở dáng dang tay nửa chừng, nên buông hay giơ tay đều cong êm
    float seam = abs(vS.x) - mix(uPit.x, sh * .56, clamp((vS.y - uPit.y) / (neck - uPit.y), 0., 1.));
    seam /= clamp(length(vec2(dFdx(seam), dFdy(seam))) / PX, .3, 1.4);
    if (vP.y < uPit.z + .004 && ax < sh * 1.32) seam = -.1;
    float fold = mix(.8, 1., smoothstep(.55, .97, l));
    c = mix(c, cTrim, on(seam + .004)); c = mix(c, cSleeve, on(seam - .004));
    if (uPattern == 0) {
      float w = sin(a * 7.) * .011;
      c = mix(c, cTrim, on(hem + .088 + w - vP.y) * (1. - on(seam))); c = mix(c, cSleeve, on(hem + .062 + sin(a * 7. + .5) * .011 - vP.y) * (1. - on(seam)));
    } else if (uPattern == 1) {
      float s = vP.x * .8 + (vP.y - hem) * .62 - .16, k = (1. - on(seam));
      c = mix(c, cSleeve, on(.045 - abs(s)) * k); c = mix(c, cTrim, on(.007 - abs(s - .062)) * k);
    } else if (uPattern == 2) c = mix(c, cTrim, on(.006 - abs(mod(vP.y - hem, .045) - .02)) * on(hem + .2 - vP.y) * (1. - on(seam)));
    else if (uPattern == 4) {
      // Ruộng bậc thang: các dải cong lượn quanh thân, càng xuống càng đậm
      float h = vP.y - hem + sin(a * 2. + .6) * .03 + sin(a * 5.) * .008, k = (1. - on(seam)), r = .062, n = floor(h / r), f = h - n * r;
      c = mix(c, cSleeve, on(h * -1. + .31) * step(.5, mod(n, 2.)) * k * .55); c = mix(c, cTrim, on(.0035 - abs(f - .004)) * on(.31 - h) * k);
    } else if (uPattern == 5) {
      // Vạch cảnh báo chéo ở gấu áo
      float h = vP.y - hem, k = (1. - on(seam)), s = mod(vP.x * step(0., vP.z - uMidZ) * 1. + a * .13 + h, .07);
      c = mix(c, cTrim, on(.085 - h) * k); c = mix(c, cSleeve, on(.085 - h) * on(.017 - abs(s - .035)) * k); c = mix(c, cTrim, on(.004 - abs(h - .1)) * k);
    } else if (uPattern == 6) {
      // Đèn rọi: chấm tròn to dần về gấu áo
      float h = vP.y - hem, k = (1. - on(seam)); vec2 g = vec2(a * .125, h) / .042; g.x += .5 * mod(floor(g.y), 2.); vec2 q = (fract(g) - .5) * .042; float rad = .0135 * clamp(1. - h / .3, 0., 1.);
      c = mix(c, cTrim, on(rad - length(q)) * step(.002, rad) * k); c = mix(c, cSleeve, on(.018 - h) * k);
    } else if (uPattern == 7) {
      // Giấy kẻ ô với một đường lề đỏ dọc thân trái
      float h = vP.y - hem, k = (1. - on(seam)); vec2 g = vec2(a * .13, h); vec2 q = abs(fract(g / .034) - .5) * .034; float ln = max(on(.0013 - (.017 - q.x)), on(.0013 - (.017 - q.y)));
      c = mix(c, mix(cShirt, cSleeve, .42), ln * k); c = mix(c, vec3(.93, .36, .36), on(.0028 - abs(vP.x - .098)) * step(uMidZ, vP.z) * k); c = mix(c, cSleeve, on(.03 - h) * k);
    }
    c = mix(c, cTrim, on(ax - cuff + .02)); c = mix(c, cCollar, on(.021 - collar()));
    // Băng đội trưởng trên tay áo trái
    float band = abs(vP.x - cuff + .062);
    if (cArm.w > .5 && vP.x > 0.) { c = mix(c, cArm.rgb, on(.03 - band)); c = mix(c, cSleeve, on(.0045 - abs(band - .018))); }
    vec2 q = vec2(vP.x, neck - .035 - vP.y) / .29;
    float back = step(vP.z, uMidZ);
    q = back > .5 ? vec2(.75 - q.x * .5 / 1.16, q.y / 1.16 - .03) : vec2(.25 + q.x * .5, q.y - .1);
    vec4 k = ax < .15 && q.y > 0. && q.y < 1. ? texture2D(uDecal, q) : vec4(0.);
    c = (c * (1. - k.a) + k.rgb) * mix(1., fold, on(collar() - .03));
  } else if (vPart == ${PART.shorts}) {
    c = cShorts;
    float s = abs(abs(a) - 1.5708 - .06);
    c = mix(c, cStripe, turn(.09 - s) * turn(s - .035)); c = mix(c, cStripe, on(uLeg.x + .012 - vP.y));
    c *= mix(.82, 1., smoothstep(.5, .95, l));
  } else if (vPart == ${PART.skin}) {
    float top = uLeg.y - .075;
    c = cSkin * mix(.9, 1.02, smoothstep(.7, .95, l));
    if (cWrist.w > .5) c = mix(c, cWrist.rgb, on(.0075 - abs(vP.x + uHand - .028)));
    if (cGlove.w > .5) c = mix(c, cGlove.rgb * mix(.85, 1., smoothstep(.7, .95, l)), on(ax - uHand + .035));
    if (vP.y < top + .02 && ax < .4) {
      c = mix(c, cSkin * vec3(.8, .62, .6), on(top + .008 - vP.y)); c = mix(c, vP.x > 0. ? cSock : cSock2, on(top - vP.y));
      c = mix(c, cBand, on(.009 - abs(top - vP.y - .02))); c = mix(c, cBand, on(.009 - abs(top - vP.y - .052)));
    }
  } else if (vPart == ${PART.shoe}) {
    // Ảnh giày gốc có ba vùng trắng, đỏ, đen: thành màu chính, màu nhấn và dây giày
    float red = smoothstep(.22, .45, t.r - t.g), ink = (1. - smoothstep(.12, .34, l)) * (1. - red);
    c = cBoot * mix(.82, 1., smoothstep(.55, .92, l)); c = mix(c, cAccent, red); c = mix(c, vec3(.13, .1, .18), ink);
    c = mix(c, cSole, on(.026 - vP.y)); c = mix(c, vec3(.16, .13, .2), on(.007 - vP.y));
  }
  gl_FragColor = vec4(c, 1.);
}`,
});

const grow = (): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, uniforms: { uT: { value: null }, uPx: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: /* glsl */ `uniform sampler2D uT; uniform float uPx; varying vec2 vUv;
void main() { vec4 c = texture2D(uT, vUv); if (c.a < .5) { vec4 s = vec4(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec4 q = texture2D(uT, vUv + vec2(x, y) * uPx); if (q.a > .5) s += vec4(q.rgb, 1.); } if (s.a > 0.) c = vec4(s.rgb / s.a, 1.); } gl_FragColor = c; }`,
});

const HALF = 0.85;
const stood = new WeakMap<Piece, { pos: Float32Array; pit: THREE.Vector3 }>();

/** Vị trí từng đỉnh khi dang tay nửa chừng (giữa chữ T và buông tay), để kẻ đường may vai. */
function standing(p: Piece): { pos: Float32Array; pit: THREE.Vector3 } {
  const had = stood.get(p); if (had) return had;
  const rig = rigFromBind(p.joints, { height: 1, width: 1, belly: 0, shoulders: 1 }), pose = newPose(), m = new Float32Array(BONES * 12);
  pose[Q.Ly] = pose[Q.Ry] = rig.ankleY; pose[Q.La] = pose[Q.Ra] = HALF;
  solve(rig, pose, m);
  const n = p.pos.length / 3, all = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) {
    let s = 0; for (let k = 0; k < 4; k++) { const w = p.wt[i * 4 + k]! / 255; if (!w) continue; const o = p.bone[i * 4 + k]! * 12 + r * 4; s += w * (m[o]! * p.pos[i * 3]! + m[o + 1]! * p.pos[i * 3 + 1]! + m[o + 2]! * p.pos[i * 3 + 2]! + m[o + 3]!); }
    all[i * 3 + r] = s;
  }
  // Nách: điểm thấp nhất của áo ngay cạnh khớp vai ở dáng chữ T
  const sh = p.joints[B.armL]!, pit = new THREE.Vector3(sh[0]! * 1.2, sh[1]! - 0.16, sh[1]! - 0.16); let low = 9;
  for (let i = 0; i < n; i++) if (p.ext[i * 4 + 2] === PART.cloth && Math.abs(p.pos[i * 3]! - sh[0]! * 1.3) < 0.025 && p.pos[i * 3 + 1]! > sh[1]! - 0.22 && p.pos[i * 3 + 1]! < low) { low = p.pos[i * 3 + 1]!; pit.set(Math.abs(all[i * 3]!), all[i * 3 + 1]!, low); }
  const out = { pos: all, pit }; stood.set(p, out); return out;
}

let P: THREE.ShaderMaterial | null = null, G: THREE.ShaderMaterial | null = null;
const measured = new WeakMap<Piece, ReturnType<typeof measure>>();

export function bakeKit(r: THREE.WebGLRenderer, body: Piece, geo: THREE.BufferGeometry, base: THREE.Texture, look: Look, size: number): THREE.Texture {
  P ??= paint(); G ??= grow();
  if (!measured.has(body)) measured.set(body, measure(body));
  const { m, ring } = measured.get(body)!, k: Kit = look.kit, u = P.uniforms as Record<string, { value: any }>;
  const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(geo.attributes)) g.setAttribute(n, a as THREE.BufferAttribute);
  const stand = standing(body); g.setAttribute('aStand', new THREE.BufferAttribute(stand.pos, 3)); u.uPit!.value.copy(stand.pit);
  g.setIndex(new THREE.BufferAttribute(body.lod[0]!, 1));
  const dec = decals(look, Math.min(1024, size));
  u.uBase!.value = base; u.uDecal!.value = dec; u.uTop!.value.set(m.hem, m.cuff, m.neck, m.shoulder); u.uLeg!.value.set(m.shorts, m.knee, m.ankle, 0); u.uMidZ!.value = m.midZ; u.uRing!.value = ring; u.cAccent!.value.copy(c3(look.bootAccent ?? k.sleeve)); u.uWaist!.value = m.waist;
  u.uPattern!.value = { wave: 0, rail: 1, keeper: 2, plain: 3, terrace: 4, coal: 5, spot: 6, grid: 7 }[k.pattern];
  const sock = look.socks?.[0] ?? k.sock, opt4 = (v: THREE.Vector4, c?: RGB): void => { if (c) v.set(c[0], c[1], c[2], 1); else v.set(0, 0, 0, 0); };
  opt4(u.cArm!.value, look.captain ? [1, 0.82, 0.25] : undefined); opt4(u.cWrist!.value, look.bracelet); opt4(u.cGlove!.value, look.gloves); u.uHand!.value = m.hand;
  for (const [n, v] of Object.entries({ cShirt: k.shirt, cSleeve: k.sleeve, cTrim: k.trim, cCollar: k.collar, cShorts: k.shorts, cStripe: k.stripe, cSock: sock, cSock2: look.socks?.[1] ?? k.sock, cBand: k.sockBand, cBoot: look.boots, cSole: look.bootSole, cSkin: look.skin })) u[n]!.value.copy(c3(v));

  const opt = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false } as const;
  let a = new THREE.WebGLRenderTarget(size, size, opt), b = new THREE.WebGLRenderTarget(size, size, opt);
  const out = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 });
  const cam = new THREE.Camera(), scene = new THREE.Scene(), mesh = new THREE.Mesh(g, P); mesh.frustumCulled = false; scene.add(mesh);
  const was = r.getRenderTarget(), clear = r.getClearAlpha(), col = r.getClearColor(new THREE.Color()); r.setClearColor(0, 0);
  r.setRenderTarget(a); r.clear(); r.render(scene, cam);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), G); quad.frustumCulled = false; const s2 = new THREE.Scene(); s2.add(quad); G.uniforms.uPx!.value = 1 / size;
  for (let i = 0; i < 6; i++) { G.uniforms.uT!.value = a.texture; r.setRenderTarget(b); r.clear(); r.render(s2, cam); [a, b] = [b, a]; }
  G.uniforms.uT!.value = a.texture; r.setRenderTarget(out); r.clear(); r.render(s2, cam);
  r.setRenderTarget(was); r.setClearColor(col, clear);
  a.dispose(); b.dispose(); dec.dispose(); quad.geometry.dispose(); g.dispose();
  out.texture.userData.target = out; return out.texture; // giữ khung vẽ đi kèm để lúc thay người trả lại đủ bộ nhớ
}
