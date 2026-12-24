import * as THREE from 'three';
import { BONES } from '../character/rig.ts';
import { light, SHADOW } from './toon.ts';

/** Vật liệu cho nhân vật dựng từ VRoid: tô mảng kiểu phim hoạt hình, viền mực mang màu của chính vùng đó. */
export interface AnimeUniforms {
  uBones: { value: Float32Array };
  uSway: { value: THREE.Vector3 };
  uKit: { value: THREE.Texture | null };
  uHead: { value: THREE.Texture | null };
  uFlash: { value: number };
  /** Tâm hộp sọ ở dáng gốc, để đặt vòng sáng trên tóc. */
  uCrown: { value: THREE.Vector3 };
  /** Đổi màu tóc và da khi hai người dùng chung một mẫu đầu. */
  uHairTint: { value: THREE.Vector3 };
  uSkinTint: { value: THREE.Vector3 };
  /** Đầu dựng riêng (1) hay nguyên mẫu gốc (0): bóng mái tóc, màu chân tóc, màu ngọn tóc, màu mắt. */
  uOwn: { value: number };
  /** Mặt mũi lấm lem sau chiêu Khói Than, 0 tới 1. */
  uSoot: { value: number };
  uFringe: { value: THREE.Texture | null };
  uHairA: { value: THREE.Vector3 };
  uHairB: { value: THREE.Vector3 };
  uCap: { value: THREE.Vector3 };
  uIris: { value: THREE.Vector3 };
}

/** Phụ kiện không dùng ảnh: màu nằm ngay trong tọa độ ảnh của đỉnh (đỏ và lục ở ngang, lam ở dọc). */
const DYE = /* glsl */ `vec3 dye(vec2 u) { float x = floor(u.x * 65535. + .5), r = floor(x / 256.); return vec3(r, x - r * 256., floor(u.y * 255. + .5)) / 255.; }`;

const SKIN = /* glsl */ `
uniform vec4 uBones[${BONES * 3}];
uniform vec3 uSway;
attribute vec4 aBone; attribute vec4 aWt; attribute vec4 aExt;
void skin(inout vec3 p, inout vec3 n) {
  ivec4 b = ivec4(aBone + .5) * 3;
  vec4 r0 = uBones[b.x] * aWt.x + uBones[b.y] * aWt.y, r1 = uBones[b.x + 1] * aWt.x + uBones[b.y + 1] * aWt.y, r2 = uBones[b.x + 2] * aWt.x + uBones[b.y + 2] * aWt.y;
  if (aWt.z > 0.) {
    r0 += uBones[b.z] * aWt.z + uBones[b.w] * aWt.w; r1 += uBones[b.z + 1] * aWt.z + uBones[b.w + 1] * aWt.w; r2 += uBones[b.z + 2] * aWt.z + uBones[b.w + 2] * aWt.w;
  }
  vec4 q = vec4(p, 1.);
  p = vec3(dot(r0, q), dot(r1, q), dot(r2, q)) + uSway * (aExt.y / 255.);
  n = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)));
}`;

export function animeMaterial(u: AnimeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...light, ...u }, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
${SKIN}
uniform mat4 uShadowMat, uFixedMat;
varying vec3 vN, vV, vR, vShadow, vFixed; varying vec2 vUv; varying vec4 vAo; flat varying int vPart; flat varying vec3 vDye;
uniform vec3 uCrown, uSun;
${DYE}
void main() {
  vec3 p = position, n = normal;
  skin(p, n);
  vec4 w = modelMatrix * vec4(p, 1.);
  vN = mat3(modelMatrix) * n;
  // Mặt và tóc không nhận bóng thô của chính mái tóc: điểm hỏi bóng dời ra ngoài đầu về phía nắng
  float own = aExt.z > 1.5 && aExt.z < 6.5 ? .34 : 0.;
  vShadow = (uShadowMat * vec4(w.xyz + vN * .02 + uSun * own, 1.)).xyz;
  vFixed = (uFixedMat * vec4(w.xyz + vN * .05, 1.)).xyz;
  vec3 q = position - uCrown;
  vAo = vec4(aExt.w / 255., q.y / (length(q) + 1e-4), q.x, q.z);
  // Hướng ra ngoài của cả khối tóc (khớp đầu là khớp số 4): ánh viền tính theo khối, không theo từng lọn
  vR = mat3(modelMatrix) * vec3(dot(uBones[12].xyz, q), dot(uBones[13].xyz, q), dot(uBones[14].xyz, q));
  vUv = uv; vPart = int(aExt.z + .5); vDye = vPart == 9 ? dye(uv) : vec3(0.);
  vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  if (vPart == ${5}) {
    // Mày và mi hiện xuyên qua tóc mái, đúng quy ước phim hoạt hình
    vec3 e = normalize(vV); vec4 c = projectionMatrix * viewMatrix * vec4(w.xyz + e * .03 * step(.1, dot(normalize(vN), e)), 1.);
    gl_Position.z = c.z / c.w * gl_Position.w;
  }
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uSunTint, uShade, uRimDir, uRim, uFog, uKey, uHairTint, uSkinTint;
uniform vec2 uFogRange; uniform float uSelf, uFlash, uOwn, uSoot;
uniform vec3 uHairA, uHairB, uCap, uIris;
uniform sampler2D uKit, uHead, uFringe;
varying vec3 vN, vV, vR; varying vec2 vUv; varying vec4 vAo; flat varying int vPart; flat varying vec3 vDye;
${SHADOW}
void main() {
  bool onBody = vPart < 2 || vPart > 6;
  vec4 kit = texture2D(uKit, vUv), hd = texture2D(uHead, vUv);
  vec4 t = vPart == 9 ? vec4(vDye, 1.) : onBody ? kit : hd;
  if (t.a < .5) discard;
  vec3 base = t.rgb, n = normalize(gl_FrontFacing ? vN : -vN), v = normalize(vV);
  float fringe = mix(smoothstep(.7, .9, t.a), smoothstep(.36, .64, texture2D(uFringe, vUv * 1.6).r), uOwn);
  if (vPart == 2) base = min(base * uSkinTint, 1.);
  else if (uOwn < .5) { if (vPart == 3 || vPart == 5) base = min(base * uHairTint, 1.); }
  else if (vPart == 3) {
    // Ảnh tóc chia ba làn, mỗi lọn nằm trong một làn: mép lọn sẫm hơn, ba sắc độ lệch nhau một chút
    float hx = (vUv.x * 1024. - 646.) / 84., side = min(fract(hx), 1. - fract(hx));
    base = vUv.y > .502 ? uCap : mix(uHairA, uHairB, smoothstep(.36, .98, vUv.y * 2.)) * mix(.8, 1., smoothstep(.02, .2, side)) * (.94 + .06 * floor(hx));
  }
  // Mày theo màu tóc, mi luôn sẫm để mắt vẫn rõ khi tóc nhạt màu
  else if (vPart == 5) base = vUv.y > .915 ? uHairA * .82 : min(base * min(uHairTint, vec3(1.1)), 1.);
  else if (vPart == 4 && vUv.x < .315 && vUv.y > .62 && vUv.y < .79) { float g = max(base.g, base.b); base = mix(mix(uIris * .16, uIris, smoothstep(.06, .6, g)), mix(uIris, vec3(1.), .42), smoothstep(.55, .86, g)); }
  base *= 1. - uSoot * (vPart == 2 ? .68 : vPart == 3 ? .5 : 0.);
  float sun = mix(1., sunlit(), uSelf), d = dot(n, uKey), rimK = 1.;
  vec3 dark = base * mix(uShade, vec3(.86, .7, .8), .45); float edge = .05, soft = .03;
  if (vPart == 1 || vPart == 2) { dark = base * vec3(.86, .66, .66); edge = vPart == 2 ? -.12 : .02; soft = .04; rimK = .7; }
  // Tóc: pha pháp tuyến từng lọn với hướng của cả khối, mảng sáng tối liền nhau thay vì vụn theo sợi
  else if (vPart == 3) { dark = base * vec3(.66, .58, .72); edge = .1; d = dot(normalize(mix(n, normalize(vR), .58)), uKey); }
  else if (vPart >= 4 && vPart <= 6) { dark = base * vec3(.82, .76, .84); d = 1.; rimK = 0.; }
  // Chỗ khuất chìm vào bóng sớm hơn, nên cằm đổ bóng xuống cổ, gấu áo đổ bóng xuống quần
  d -= (1. - smoothstep(.25, .85, vAo.x)) * (vPart == 2 ? .55 : 1.1);
  float lit = smoothstep(edge - soft, edge + soft, d) * sun;
  if (vPart == 2) lit *= fringe;
  vec3 c = mix(dark, base * uSunTint, lit);
  if (vPart == 1 || vPart == 2) c = mix(c, base * vec3(1.02, .74, .66), smoothstep(0., .5, lit) * smoothstep(1., .5, lit) * .7);
  if (vPart == 3) {
    // Vòng sáng trên tóc: đứt quãng theo từng lọn, dày mỏng khác nhau, trôi nhẹ theo góc nhìn
    float lock = atan(vAo.z, vAo.w) * 5.1 + vUv.x * 3., id = floor(lock), r = fract(sin(id * 91.7) * 437.5), jag = abs(fract(lock) - .5);
    float e = vAo.y - .56 - v.y * .28 + jag * .12 - r * .05, w = mix(.012, .05, r);
    float ring = (1. - smoothstep(w * .55, w, abs(e))) * step(.22, r) * smoothstep(.12, .4, dot(n, v)) * (vUv.y > .502 ? 0. : 1.);
    c = mix(c, base * 1.35 + vec3(.16, .1, .03), ring * mix(.2, .85, lit));
  }
  vec3 rn = vPart == 3 ? normalize(mix(n, normalize(vR), .78)) : n;
  float f = 1. - max(dot(rn, v), 0.);
  float rim = smoothstep(.62, .72, f) * smoothstep(.05, .35, dot(rn, uRimDir)) * rimK;
  c = mix(c, vPart == 3 ? base * 1.2 + uRim * .16 : base * .55 + uRim * .5, rim * .6);
  c = mix(c, uFog, clamp((length(vV) - uFogRange.x) / (uFogRange.y - uFogRange.x), 0., 1.) * .85);
  gl_FragColor = vec4(mix(c, vec3(1.), uFlash), 1.);
}`,
  });
}

export function animeOutline(u: AnimeUniforms, px = 2.2): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { ...light, ...u, uPx: { value: px } },
    vertexShader: /* glsl */ `
${SKIN}
uniform vec2 uRes; uniform float uPx;
varying vec2 vUv; flat varying int vPart; flat varying vec3 vDye;
${DYE}
void main() {
  vec3 p = position, n = normal;
  skin(p, n);
  vec4 clip = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
  vec3 nv = mat3(viewMatrix) * mat3(modelMatrix) * n;
  vec2 d = normalize(nv.xy * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * uRes + 1e-5);
  float unit = projectionMatrix[1][1] * uRes.y * .5 / clip.w, w = min(uPx, .0075 * unit) * aExt.x / 255.;
  // Tóc có rất nhiều lọn: đứng xa thì bỏ nét mực giữa các lọn cho khỏi rối
  if (aExt.z > 2.5 && aExt.z < 3.5) w *= smoothstep(220., 520., unit);
  clip.xy += d * w * 2. / uRes * clip.w;
  clip.z += (aExt.z > 2.5 && aExt.z < 3.5 ? .0005 : .0002) * clip.w;
  vPart = int(aExt.z + .5); vUv = uv; vDye = vPart == 9 ? dye(uv) : vec3(0.);
  if (aExt.x < 8.) clip = vec4(2., 2., 2., 1.);
  gl_Position = clip;
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uKit, uHead; uniform vec3 uHairA, uHairB, uCap, uSkinTint; uniform float uOwn; varying vec2 vUv; flat varying int vPart; flat varying vec3 vDye;
void main() {
  vec4 kit = texture2D(uKit, vUv), hd = texture2D(uHead, vUv);
  vec4 t = vPart == 9 ? vec4(vDye, 1.) : vPart < 2 || vPart > 6 ? kit : hd;
  if (t.a < .5) discard;
  bool sk = vPart == 1 || vPart == 2;
  vec3 b = t.rgb; if (vPart == 2) b *= uSkinTint; else if (vPart == 3 && uOwn > .5) b = vUv.y > .502 ? uCap : mix(uHairA, uHairB, smoothstep(.36, .98, vUv.y * 2.));
  // Tóc càng sáng thì nét mực càng ngả theo màu tóc, khỏi lấm tấm đen
  float pale = vPart == 3 && uOwn > .5 ? smoothstep(.25, .75, dot(b, vec3(.3, .55, .15))) : 0.;
  gl_FragColor = vec4(sk ? b * vec3(.5, .24, .24) : mix(b * mix(.34, .5, pale), vec3(.15, .08, .19), mix(.5, .16, pale)), 1.);
}`,
  });
}

export function animeCaster(u: AnimeUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...u }, side: THREE.DoubleSide, colorWrite: false,
    vertexShader: /* glsl */ `${SKIN} void main() { vec3 p = position, n = normal; skin(p, n); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); }`,
    fragmentShader: `void main() { gl_FragColor = vec4(1.); }`,
  });
}
