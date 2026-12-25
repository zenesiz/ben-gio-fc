import * as THREE from 'three';
import { BONES } from '../character/rig.ts';
import { ATLAS } from '../character/face.ts';

/**
 * Tô màu kiểu truyện tranh. Mọi phép pha làm thẳng trên màu hiển thị (sRGB) như khi vẽ tay,
 * nên màu chọn trong bảng màu là màu thấy trên màn hình, và máy đỡ một bước đổi hệ màu.
 */
export const light = {
  uSun: { value: new THREE.Vector3(-0.66, 0.62, 0.42).normalize() },
  /** Hướng sáng riêng cho nhân vật: trong cảnh quay được xoay về phía camera để mặt không chìm trong bóng. */
  uKey: { value: new THREE.Vector3(-0.56, 0.62, 0.55).normalize() },
  uSelf: { value: 1 },
  uSunTint: { value: new THREE.Color().setRGB(1.05, 1.0, 0.93) },
  uShade: { value: new THREE.Color().setRGB(0.7, 0.6, 0.79) },
  uRimDir: { value: new THREE.Vector3(0.75, 0.35, -0.65).normalize() },
  uRim: { value: new THREE.Color().setRGB(1.0, 0.86, 0.66) },
  uFog: { value: new THREE.Color().setRGB(0.98, 0.8, 0.66) },
  uFogRange: { value: new THREE.Vector2(60, 700) },
  uShadowMap: { value: null as THREE.Texture | null },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowOn: { value: 0 },
  uShadowTexel: { value: 1 / 2048 },
  uFixedMap: { value: null as THREE.Texture | null },
  uFixedMat: { value: new THREE.Matrix4() },
  uRes: { value: new THREE.Vector2(1, 1) },
  uTime: { value: 0 },
  /** Điện của sân: 1 là đủ sáng, 0 là cúp điện. Mọi thứ tự phát sáng đều nhân với số này. */
  uPower: { value: 1 },
  /** Cúp điện: x, z của vũng sáng đi theo bóng, độ sáng vũng ấy, và trời tối tới đâu (0 là không tối). */
  uGloom: { value: new THREE.Vector4(0, 0, 0, 0) },
};

/** Tối đi cả cảnh, chừa một vũng sáng quanh quả bóng. Gọi ở bước cuối của mọi shader có nhận sáng. */
export const GLOOM = /* glsl */ `
uniform vec4 uGloom;
vec3 gloom(vec3 c, vec3 w) { if (uGloom.w < .004) return c; float s = (1. - smoothstep(4.4, 9.5, distance(w.xz, uGloom.xy))) * uGloom.z; return c * mix(vec3(1.), mix(vec3(.31, .33, .5), vec3(1.05, 1., .86), s), uGloom.w); }`;

export const SHADOW = /* glsl */ `
uniform highp sampler2DShadow uShadowMap, uFixedMap;
uniform float uShadowOn, uShadowTexel;
varying vec3 vShadow, vFixed;
float sunlit() {
  vec2 f = abs(vFixed.xy - .5);
  float still = max(f.x, f.y) > .498 ? 1. : texture(uFixedMap, vFixed);
  if (uShadowOn < .5) return still;
  vec3 c = vShadow;
  vec2 e = abs(c.xy - .5);
  if (max(e.x, e.y) > .495 || c.z > 1.) return still;
  float o = uShadowTexel * .7;
  float s = texture(uShadowMap, vec3(c.xy + vec2(-o, -o * .4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(o * .4, -o), c.z))
          + texture(uShadowMap, vec3(c.xy + vec2(o, o * .4), c.z)) + texture(uShadowMap, vec3(c.xy + vec2(-o * .4, o), c.z));
  return min(still, mix(s * .25, 1., smoothstep(.44, .495, max(e.x, e.y))));
}`;

const SKIN = /* glsl */ `
uniform vec4 uBones[${BONES * 3}];
uniform vec3 uSway;
attribute vec4 aColor; attribute vec2 aBone; attribute vec2 aMix;
void skin(inout vec3 p, inout vec3 n) {
  int a = int(aBone.x + .5) * 3, b = int(aBone.y + .5) * 3; float k = aMix.x;
  vec4 r0 = mix(uBones[a], uBones[b], k), r1 = mix(uBones[a + 1], uBones[b + 1], k), r2 = mix(uBones[a + 2], uBones[b + 2], k);
  vec4 q = vec4(p, 1.);
  p = vec3(dot(r0, q), dot(r1, q), dot(r2, q)) + uSway * aColor.a;
  n = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)));
}`;

export const LIGHT = /* glsl */ `
uniform vec3 uSun, uSunTint, uShade, uRimDir, uRim, uFog;
uniform vec2 uFogRange;
vec3 toon(vec3 base, vec3 n, float sun, float edge) {
  float d = dot(n, uSun);
  float l = smoothstep(edge - .035, edge + .035, d) * sun;
  vec3 dark = base * uShade, lit = base * uSunTint;
  return mix(dark, lit, l);
}
vec3 haze(vec3 c, float dist) { return mix(c, uFog, clamp((dist - uFogRange.x) / (uFogRange.y - uFogRange.x), 0., 1.) * .85); }
${GLOOM}
`;

export interface SkinUniforms {
  uBones: { value: Float32Array };
  uSway: { value: THREE.Vector3 };
  uMap: { value: THREE.Texture };
  uFace: { value: THREE.Vector2 };
  uFlash: { value: number };
}

export function skinMaterial(u: SkinUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...light, ...u },
    vertexShader: /* glsl */ `
${SKIN}
uniform mat4 uShadowMat, uFixedMat;
varying vec3 vN, vC, vV, vShadow, vFixed; varying vec2 vUv; varying float vPart;
void main() {
  vec3 p = position, n = normal;
  skin(p, n);
  vec4 w = modelMatrix * vec4(p, 1.);
  vN = mat3(modelMatrix) * n;
  vShadow = (uShadowMat * vec4(w.xyz + vN * .02, 1.)).xyz;
  vFixed = (uFixedMat * vec4(w.xyz + vN * .05, 1.)).xyz;
  vC = aColor.rgb; vUv = uv; vPart = aMix.y;
  vV = cameraPosition - w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
${LIGHT}
${SHADOW}
uniform sampler2D uMap; uniform vec2 uFace; uniform vec3 uKey; uniform float uFlash, uSelf;
varying vec3 vN, vC, vV; varying vec2 vUv; varying float vPart;
void main() {
  vec3 base = vC, n = normalize(vN);
  float edge = .06;
  if (vPart > 1.5 && vPart < 2.5) {
    vec4 t = texture2D(uMap, vec2(vUv.x, vUv.y * ${ATLAS.shirtH.toFixed(3)}));
    base = t.rgb;
  } else if (vPart > .5 && vPart < 1.5) {
    if (vUv.x > .004 && vUv.x < .996 && vUv.y > .004 && vUv.y < .996) {
      vec4 t = texture2D(uMap, uFace + vUv * vec2(${(1 / ATLAS.cols).toFixed(6)}, ${((1 - ATLAS.shirtH) / ATLAS.rows).toFixed(6)}));
      base = base * (1. - t.a) + t.rgb;
    }
    edge = -.08;
  }
  float sun = mix(1., sunlit(), uSelf);
  float lit = smoothstep(edge - .035, edge + .035, dot(n, uKey)) * sun;
  vec3 c = mix(base * uShade, base * uSunTint, lit);
  vec3 v = normalize(vV);
  float f = 1. - max(dot(n, v), 0.);
  float rim = smoothstep(.62, .72, f) * smoothstep(.05, .35, dot(n, uRimDir));
  c = mix(c, base * .55 + uRim * .5, rim * .62);
  c = haze(c, length(vV));
  c = gloom(c, cameraPosition - vV);
  gl_FragColor = vec4(mix(c, vec3(1.), uFlash), 1.);
}`,
  });
}

export function outlineMaterial(u: SkinUniforms, px = 2.4): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { ...light, ...u, uPx: { value: px } },
    vertexShader: /* glsl */ `
${SKIN}
uniform vec2 uRes; uniform float uPx;
varying vec3 vC;
void main() {
  vec3 p = position, n = normal;
  skin(p, n);
  vec4 clip = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
  vec3 nv = mat3(viewMatrix) * mat3(modelMatrix) * n;
  vec2 d = normalize(nv.xy * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * uRes + 1e-5);
  float w = min(uPx, .011 * projectionMatrix[1][1] * uRes.y * .5 / clip.w);
  clip.xy += d * w * 2. / uRes * clip.w;
  clip.z += .00025 * clip.w;
  if (aMix.y > 2.5) clip = vec4(2., 2., 2., 1.);
  vC = aMix.y > 1.5 ? vec3(.2, .12, .22) : mix(aColor.rgb * .3, vec3(.16, .09, .2), .55);
  gl_Position = clip;
}`,
    fragmentShader: /* glsl */ `varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.); }`,
  });
}

/** Chỉ ghi độ sâu, dùng khi chụp bản đồ bóng đổ. */
export function casterMaterial(u?: SkinUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: u ? { ...u } : {},
    side: THREE.DoubleSide,
    colorWrite: false,
    vertexShader: u
      ? /* glsl */ `${SKIN} void main() { vec3 p = position, n = normal; skin(p, n); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.); }`
      : /* glsl */ `void main() {
#ifdef USE_INSTANCING
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.);
#else
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
#endif
}`,
    fragmentShader: `void main() { gl_FragColor = vec4(1.); }`,
  });
}

/** Đồ vật tĩnh: màu theo đỉnh, có thể đung đưa theo gió bằng kênh alpha. */
export function propMaterial(o: { shadow?: boolean; edge?: number; wind?: number; map?: THREE.Texture; side?: THREE.Side; /** Tự phát sáng, 0..1. */ glow?: number; /** Ảnh trôi ngang bao nhiêu vòng mỗi giây. */ scroll?: number; /** Bảng đèn: ảnh gồm bấy nhiêu hàng, cứ bảy giây lật sang hàng kế. */ rows?: number } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...light, uEdge: { value: o.edge ?? 0.05 }, uWind: { value: o.wind ?? 0 }, uMap: { value: o.map ?? null }, uGlow: { value: o.glow ?? 0 }, uScroll: { value: o.scroll ?? 0 }, uRows: { value: o.rows ?? 0 } },
    defines: { ...(o.shadow === false ? {} : { SHADOWED: 1 }), ...(o.map ? { MAPPED: 1 } : {}), ...(o.glow ? { GLOWING: 1 } : {}) },
    side: o.side ?? THREE.FrontSide,
    vertexShader: /* glsl */ `
attribute vec4 aColor;
uniform mat4 uShadowMat, uFixedMat; uniform float uTime, uWind;
varying vec3 vN, vC, vV, vShadow, vFixed; varying vec2 vUv;
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = modelMatrix * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.);
  if (uWind > 0.) {
    float t = uTime * 1.7 + w.x * .35 + w.z * .27;
    w.xyz += vec3(sin(t) + .4 * sin(t * 2.7), .25 * sin(t * 1.9), .5 * cos(t * 1.3)) * aColor.a * uWind;
  }
  vN = normalize(mat3(m) * normal);
  vC = aColor.rgb;
#ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
#endif
  vUv = uv; vV = cameraPosition - w.xyz;
  vShadow = (uShadowMat * vec4(w.xyz + vN * .03, 1.)).xyz;
  vFixed = (uFixedMat * vec4(w.xyz + vN * .16, 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
${LIGHT}
#ifdef SHADOWED
${SHADOW}
#endif
uniform float uEdge, uGlow, uScroll, uRows, uTime, uPower; uniform sampler2D uMap;
varying vec3 vN, vC, vV; varying vec2 vUv;
void main() {
  vec3 base = vC;
#ifdef MAPPED
  float T = uTime / 7., fl = uRows > .5 ? (floor(T) + smoothstep(.0, .07, fract(T))) / uRows : 0.;
  vec4 t = texture2D(uMap, vec2(vUv.x + uTime * uScroll, vUv.y + fl)); base *= t.rgb; if (t.a < .5) discard;
#endif
  vec3 n = normalize(gl_FrontFacing ? vN : -vN);
  float sun = 1.;
#ifdef SHADOWED
  sun = sunlit();
#endif
  vec3 c = toon(base, n, sun, uEdge);
  c = gloom(haze(c, length(vV)), cameraPosition - vV);
#ifdef GLOWING
  c = mix(c, base * 1.12, uGlow * uPower);
#endif
  gl_FragColor = vec4(c, 1.);
}`,
  });
}
