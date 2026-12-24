import * as THREE from 'three';

/**
 * Bóng mái tóc đổ lên mặt, vẽ một lần cho từng người ngay trên GPU.
 * Lượt 1 lấy độ sâu khuôn mặt nhìn từ phía nắng, lượt 2 tìm chỗ có tóc che ngay phía trước da,
 * lượt 3 trải kết quả ra ảnh da mặt. Tóc vươn quá xa mặt không đổ bóng, để mắt không bị tối.
 */
const L = new THREE.Vector3(-0.2, 0.62, 0.76).normalize(), S = new THREE.Vector3(0, 1, 0).cross(L).normalize(), U = L.clone().cross(S);
const HALF = 0.17, REACH = 0.045;
const VIEW = /* glsl */ `
attribute vec4 aExt; uniform vec3 uC, uS, uU, uL; varying vec3 vP;
vec3 toLight(vec3 p) { vec3 q = p - uC; return vec3(dot(q, uS), dot(q, uU), dot(q, uL)) / ${HALF.toFixed(3)}; }`;
const mat = (vs: string, fs: string, u: Record<string, { value: unknown }>): THREE.ShaderMaterial => new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3() }, uS: { value: S }, uU: { value: U }, uL: { value: L }, ...u }, vertexShader: VIEW + vs, fragmentShader: fs, side: THREE.DoubleSide, toneMapped: false });

let kit: { depth: THREE.WebGLRenderTarget; hit: THREE.WebGLRenderTarget; a: THREE.ShaderMaterial; b: THREE.ShaderMaterial; c: THREE.ShaderMaterial; scene: THREE.Scene; mesh: THREE.Mesh; cam: THREE.Camera } | null = null;
function tools(): NonNullable<typeof kit> {
  if (kit) return kit;
  const d = new THREE.DepthTexture(512, 512, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter;
  const depth = new THREE.WebGLRenderTarget(512, 512, { depthTexture: d, format: THREE.RedFormat, generateMipmaps: false }), hit = new THREE.WebGLRenderTarget(512, 512, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const flat = (part: number): string => `void main() { vP = toLight(position); gl_Position = abs(aExt.z - ${part}.) < .5 ? vec4(vP.xy, -vP.z, 1.) : vec4(2., 2., 2., 1.); }`;
  const a = mat(flat(2), 'void main() { gl_FragColor = vec4(1.); }', {});
  // Độ sâu 0..1 đổi lại thành khoảng cách dọc theo tia nắng
  const b = mat(flat(3), `uniform sampler2D uFace; varying vec3 vP; void main() { float z = texture2D(uFace, vP.xy * .5 + .5).r; float front = 1. - z * 2., gap = (vP.z - front) * ${HALF.toFixed(3)}; if (z > .999 || gap < .0004 || gap > ${REACH}) discard; gl_FragColor = vec4(1.); }`, { uFace: { value: d } }); b.depthTest = b.depthWrite = false;
  const c = mat('varying vec3 vN; void main() { vP = toLight(position); vN = normal; vec2 t = uv * 1.6; gl_Position = abs(aExt.z - 2.) < .5 ? vec4(t * 2. - 1., 0., 1.) : vec4(2., 2., 2., 1.); }', `uniform sampler2D uFace, uHit; varying vec3 vP;
void main() { vec2 t = vP.xy * .5 + .5; float s = 0.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) s += texture2D(uHit, t + vec2(i, j) / 400.).r; float z = texture2D(uFace, t).r, back = ((1. - z * 2.) - vP.z) * ${HALF.toFixed(3)}; gl_FragColor = vec4(1. - (back > .02 ? 0. : s / 9.)); }`, { uFace: { value: d }, uHit: { value: hit.texture } }); c.depthTest = c.depthWrite = false;
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), a), scene = new THREE.Scene(); mesh.frustumCulled = false; scene.add(mesh); return (kit = { depth, hit, a, b, c, scene, mesh, cam: new THREE.Camera() });
}

export function bakeFringe(r: THREE.WebGLRenderer, geo: THREE.BufferGeometry, centre: readonly number[], size = 512): THREE.Texture {
  const k = tools(), out = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  for (const m of [k.a, k.b, k.c]) (m.uniforms.uC!.value as THREE.Vector3).fromArray(centre); k.mesh.geometry = geo;
  const was = r.getRenderTarget(), alpha = r.getClearAlpha(), col = r.getClearColor(new THREE.Color()), auto = r.autoClear; r.autoClear = false;
  const pass = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget, clear: number): void => { k.mesh.material = m; r.setRenderTarget(t); r.setClearColor(clear, 1); r.clear(true, true, false); r.render(k.scene, k.cam); };
  pass(k.a, k.depth, 0); pass(k.b, k.hit, 0); pass(k.c, out, 0xffffff);
  r.setRenderTarget(was); r.setClearColor(col, alpha); r.autoClear = auto; out.texture.userData.target = out; return out.texture;
}
