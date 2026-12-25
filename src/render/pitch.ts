import * as THREE from 'three';
import { BOARD, SEA } from '../sim/constants.ts';
import { light, SHADOW } from './toon.ts';
import { grassTexture } from './textures.ts';

/** Mặt sân: vạch vôi, vệt cắt cỏ và chỗ mòn đều tính trong shader nên nét ở mọi khoảng cách. */
export function makePitch(noise: THREE.Texture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(260, 62 - SEA.z, 1, 1);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (62 + SEA.z) / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...light, uGrass: { value: grassTexture() }, uNoise: { value: noise } },
    vertexShader: /* glsl */ `
uniform mat4 uShadowMat, uFixedMat; varying vec3 vShadow, vFixed; varying vec2 vP; varying vec3 vV;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = position.xz; vV = cameraPosition - w.xyz; // tọa độ của chính tấm sân, để sân xoay thì vạch và vệt cỏ xoay theo
  vShadow = (uShadowMat * w).xyz; vFixed = (uFixedMat * w).xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uFog; uniform vec2 uFogRange; uniform float uTime;
uniform sampler2D uGrass, uNoise;
varying vec2 vP; varying vec3 vV;
${SHADOW}
float ln(float d) {
  float f = fwidth(d) * .75 + 1e-4;
  return clamp((.065 - abs(d)) / f + .5, 0., 1.) * min(1., .2 / f);
}
float dot2(float d, float r) { float f = fwidth(d) + 1e-4; return clamp((r - d) / f + .5, 0., 1.); }
void main() {
  vec2 p = vP, q = abs(p);
  float dist = length(vV);
  vec4 big = texture2D(uNoise, p * .011), mid = texture2D(uNoise, p * .06 + .3);
  vec4 g = texture2D(uGrass, p * .31);
  float near = clamp(1. - dist / 55., 0., 1.);

  // Cỏ: vệt cắt dọc sân xen vệt ngang mờ, ngả màu theo mảng lớn
  float sx = step(.5, fract((p.x + 3.) / 12.)), sz = step(.5, fract(p.y / 13.6 + .25));
  vec3 a = vec3(.560, .735, .300), b = vec3(.462, .662, .278);
  float band = q.x < 52.6 && q.y < 34.1 ? sx * .8 + sz * .2 : .45;
  vec3 grass = mix(b, a, band);
  grass = mix(grass, vec3(.640, .722, .292), smoothstep(.5, .8, big.r) * .55);
  grass = mix(grass, vec3(.366, .600, .306), smoothstep(.52, .82, big.g) * .45);
  grass *= 1. + (g.r - .5) * mix(.16, .52, near);
  grass += vec3(.10, .11, .03) * g.g * near;

  // Chỗ cỏ mòn: trước khung thành, chấm giữa, dọc biên
  float worn = max(max(1. - length((q - vec2(50.5, 0.)) / vec2(4.6, 5.6)), 1. - length((q - vec2(41.5, 0.)) / vec2(2., 1.8))), 1. - length(p / vec2(3., 2.6)));
  worn = max(worn, .55 - abs(q.y - 35.4) * .55);
  float bare = smoothstep(.30, .42, worn * .8 + (mid.r - .5) * .75 + (mid.g - .5) * .35);
  vec3 soil = mix(vec3(.800, .640, .420), vec3(.730, .560, .360), smoothstep(.45, .6, mid.b)) * (1. + (g.r - .5) * .25 * near);
  vec3 c = mix(grass, soil, bare * .86);

  // Vạch vôi
  float in1 = step(q.x, 52.565) * step(q.y, 34.065);
  float l = max(ln(q.y - 34.) , ln(q.x - 52.5));
  l = max(l, ln(p.x)); l = max(l, ln(length(p) - 9.15)); l = max(l, dot2(length(p), .2));
  float box = step(35.94, q.x) * step(q.y, 20.225), six = step(46.94, q.x) * step(q.y, 9.225);
  l = max(l, box * max(ln(q.x - 36.), ln(q.y - 20.16)));
  l = max(l, six * max(ln(q.x - 47.), ln(q.y - 9.16)));
  float dp = length(q - vec2(41.5, 0.));
  l = max(l, dot2(dp, .2)); l = max(l, step(q.x, 36.) * ln(dp - 9.15));
  l = max(l, ln(length(q - vec2(52.5, 34.)) - 1.));
  l *= in1 * (.94 - .4 * smoothstep(.55, .75, mid.a) - .25 * bare);
  c = mix(c, vec3(.985, .970, .900), l);

  // Ngoài sân: đất nện hai đầu, kè đá phía biển
  float out1 = max(q.x - ${(BOARD.x + 0.35).toFixed(2)}, q.y - ${(BOARD.z + 0.35).toFixed(2)});
  if (out1 > -.6) {
    vec3 dirt = mix(vec3(.858, .710, .490), vec3(.792, .632, .420), smoothstep(.4, .62, mid.r));
    dirt = mix(dirt, grass * .96, smoothstep(.56, .70, big.b * .55 + mid.g * .5));
    if (p.y < -${BOARD.z.toFixed(1)}) {
      vec2 t = abs(fract(p / vec2(2.4, 1.6)) - .5);
      float j = smoothstep(.47, .485, max(t.x, t.y)) * clamp(1. - dist / 90., 0., 1.);
      dirt = mix(vec3(.890, .790, .660), vec3(.835, .725, .590), smoothstep(.4, .6, mid.g)); dirt *= 1. - j * .22;
    }
    c = mix(c, dirt, smoothstep(-.25, .05, out1 + (mid.r - .5) * .35));
  }

  float sun = sunlit();
  // Mảng mây trôi in bóng nhạt trên sân
  float cl = texture2D(uNoise, p * .0042 + vec2(uTime * .0022, uTime * .0009)).r;
  sun *= 1. - .32 * smoothstep(.56, .66, cl);
  vec3 dark = c * vec3(.560, .640, .720), lit = c * vec3(1.06, 1.02, .90);
  c = mix(dark, lit, sun);
  c = mix(c, uFog, clamp((dist - uFogRange.x) / (uFogRange.y - uFogRange.x), 0., 1.) * .85);
  gl_FragColor = vec4(c, 1.);
}`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.matrixAutoUpdate = false; m.name = 'pitch';
  return m;
}
