export const TAU = Math.PI * 2;

/*
 * Hàm lượng giác và lũy thừa chỉ dùng cộng, trừ, nhân, chia, căn: bốn phép mà mọi máy đều làm tròn y hệt nhau.
 * Math.sin, Math.exp... thì mỗi trình duyệt tính lệch nhau ở vài chữ số cuối; đá hai máy, lệch một li là hai trận khác nhau.
 * Toàn bộ src/sim phải dùng các hàm này. Hệ số theo thư viện fdlibm.
 */
const P1 = 1.57079632673412561417, P2 = 6.07710050650619224932e-11, HALF = 0.63661977236758134308;
const ksin = (x: number): number => { const z = x * x; return x + z * x * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const kcos = (x: number): number => { const z = x * x, h = 0.5 * z, w = 1 - h; return w + (1 - w - h + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))))); };
export function sin(x: number): number { const n = Math.round(x * HALF), r = x - n * P1 - n * P2, q = ((n % 4) + 4) % 4; return q === 0 ? ksin(r) : q === 1 ? kcos(r) : q === 2 ? -ksin(r) : -kcos(r); }
export function cos(x: number): number { const n = Math.round(x * HALF), r = x - n * P1 - n * P2, q = ((n % 4) + 4) % 4; return q === 0 ? kcos(r) : q === 1 ? -ksin(r) : q === 2 ? -kcos(r) : ksin(r); }
function atan(x: number): number {
  let a = x < 0 ? -x : x, hi = 0, lo = 0, big = true;
  if (a > 1e15) return x < 0 ? -Math.PI / 2 : Math.PI / 2;
  if (a < 0.4375) big = false; else if (a < 0.6875) { a = (2 * a - 1) / (2 + a); hi = 4.63647609000806093515e-1; lo = 2.26987774529616870924e-17; } else if (a < 1.1875) { a = (a - 1) / (a + 1); hi = 7.85398163397448278999e-1; lo = 3.06161699786838301793e-17; }
  else if (a < 2.4375) { a = (a - 1.5) / (1 + 1.5 * a); hi = 9.82793723247329054082e-1; lo = 1.39033110312309984516e-17; } else { a = -1 / a; hi = 1.57079632679489655800; lo = 6.12323399573676603587e-17; }
  const z = a * a, w = z * z, s1 = z * (3.33333333333329318027e-1 + w * (1.42857142725034663711e-1 + w * (9.09088713343650656196e-2 + w * (6.66107313738753120669e-2 + w * (4.97687799461593236017e-2 + w * 1.62858201153657823623e-2))))), s2 = w * (-1.99999999998764832476e-1 + w * (-1.11111104054623557880e-1 + w * (-7.69187620504482999495e-2 + w * (-5.83357013379057348645e-2 + w * -3.65315727442169155270e-2))));
  const r = big ? hi - (a * (s1 + s2) - lo - a) : a - a * (s1 + s2); return x < 0 ? -r : r;
}
export function atan2(y: number, x: number): number { if (x === 0) return y === 0 ? 0 : y > 0 ? Math.PI / 2 : -Math.PI / 2; const a = atan(y / x); return x > 0 ? a : y < 0 ? a - Math.PI : a + Math.PI; }
/** 2^k chính xác tuyệt đối, dựng bằng phép nhân đôi và chia đôi. */
const POW2 = ((): number[] => { const t = new Array<number>(129).fill(1); for (let i = 65; i <= 128; i++) t[i] = t[i - 1]! * 2; for (let i = 63; i >= 0; i--) t[i] = t[i + 1]! / 2; return t; })();
export function exp(x: number): number {
  if (x < -44) return 0; if (x > 44) x = 44; const k = Math.round(x * 1.44269504088896338700), hi = x - k * 6.93147180369123816490e-1, lo = k * 1.90821492927058770002e-10, r = hi - lo, t = r * r;
  const c = r - t * (1.66666666666666019037e-1 + t * (-2.77777777770155933842e-3 + t * (6.61375632143793436117e-5 + t * (-1.65339022054652515390e-6 + t * 4.13813679705723846039e-8)))); return (1 - (lo - (r * c) / (2 - c) - hi)) * POW2[k + 64]!;
}
export const hypot = (x: number, y: number, z = 0): number => Math.sqrt(x * x + y * y + z * z);

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Đưa góc về khoảng (-π, π]. */
export function wrap(a: number): number {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}
export const lerpAngle = (a: number, b: number, t: number) => a + wrap(b - a) * t;
/** Hệ số tiến về đích không phụ thuộc bước thời gian. */
export const damp = (rate: number, dt: number) => 1 - exp(-rate * dt);
export const fract = (x: number) => x - Math.floor(x);

/** Bộ số ngẫu nhiên có hạt giống: cùng hạt giống thì trận diễn ra y hệt. `s` là trạng thái, đọc ghi được để chép trận sang máy khác. */
export interface Rng { (): number; s: number }
export function makeRng(seed: number): Rng {
  const f = (() => {
    f.s = (f.s + 0x6d2b79f5) >>> 0;
    let t = f.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Rng;
  f.s = seed >>> 0 || 1; return f;
}
