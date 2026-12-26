import { Fingers, type Finger } from './fingers.ts';

/** Trang thử cảm ứng: dùng đúng bộ theo dõi ngón tay của game, vẽ ra những gì máy thật sự báo về. */
const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const pane = $('pane'), view = $<HTMLCanvasElement>('view'), c = view.getContext('2d')!, KINDS = ['down', 'up', 'cancel'] as const;
let count: Record<string, number> = {}, travel = 0, taps = 0, both = 0, frames = 0, since = performance.now(), hz = 0, over = false;
const trail = new Map<Finger, [number, number][]>(), left = (f: { clientX: number }): boolean => f.clientX < innerWidth / 2;
for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'touchstart', 'touchend', 'touchcancel']) pane.addEventListener(k, () => { count[k] = (count[k] ?? 0) + 1; }, { capture: true, passive: true });
const F = new Fingers({
  down: (f) => { trail.set(f, [[f.clientX, f.clientY]]); if (!left(f)) { taps++; if (F.live.some((o) => o !== f && left(o))) both++; } },
  move: (f) => { const t = trail.get(f); if (!t) return; const [x, y] = t.at(-1)!; if (left(f)) travel += Math.hypot(f.clientX - x, f.clientY - y); t.push([f.clientX, f.clientY]); if (t.length > 60) t.shift(); },
  up: (f) => { trail.delete(f); },
}); F.watch(pane, true);

const safari = /Version\/([\d.]+)/.exec(navigator.userAgent)?.[1] ?? '?', desk = /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1, app = matchMedia('(display-mode: standalone)').matches;
function draw(now: number): void {
  requestAnimationFrame(draw); frames++; if (now - since > 500) { hz = Math.round((frames * 1000) / (now - since)); frames = 0; since = now; }
  const d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight; if (view.width !== w * d || view.height !== h * d) { view.width = w * d; view.height = h * d; } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.lineWidth = 6; c.lineCap = c.lineJoin = 'round';
  for (const [f, t] of trail) { c.strokeStyle = left(f) ? '#7be0a4' : '#ff9b80'; c.beginPath(); t.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.fillStyle = '#ffc940'; c.beginPath(); c.arc(f.clientX, f.clientY, 30, 0, 7); c.fill(); }
  const a = travel > 900, b = taps >= 5; $('left').classList.toggle('ok', a); $('right').classList.toggle('ok', b);
  if (!over) $('sum').textContent = !a ? 'Giữ ngón cái trái rồi vẽ vòng tròn.' : !b ? `Vẫn giữ tay trái, tay phải chạm thêm ${5 - taps} lần.` : both > 1 ? 'Cảm ứng tốt: hai tay cùng lúc đều nhận đủ.' : 'Nhận đủ từng tay, nhưng chưa thấy hai tay cùng lúc.'; if (a && b) over = true; $('done').classList.toggle('hide', !over || F.live.length > 0);
  const n = (p: string, ks: readonly string[]): string => ks.map((k) => count[p + k] ?? 0).join('/');
  $('raw').textContent = `Safari ${safari} · ${w}×${h} @${devicePixelRatio} · ${hz} hình/giây · ${desk ? 'trang cho máy tính' : app ? 'mở từ màn hình chính' : self !== top ? 'trang nhúng' : 'trang thường'} · đang chạm ${F.live.length} · pointer ${n('pointer', KINDS)} · touch ${n('touch', ['start', 'end', 'cancel'])} · gỡ kẹt ${F.rescued}`;
}
$('again').addEventListener('click', () => { count = {}; travel = taps = both = 0; F.rescued = 0; over = false; }); requestAnimationFrame(draw);
