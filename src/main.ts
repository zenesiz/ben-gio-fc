import * as THREE from 'three';
import '@fontsource/dela-gothic-one/latin.css';
import '@fontsource/dela-gothic-one/latin-ext.css';
import '@fontsource/dela-gothic-one/vietnamese.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/latin-ext-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import './ui/styles.css';
import { Game, type Quality } from './game.ts';
import { InputHub } from './input/input.ts';
import { $, Hud } from './ui/hud.ts';

// Màu trong game là màu hiển thị, không qua hệ tuyến tính của Three.js
THREE.ColorManagement.enabled = false;

const hud = new Hud();
hud.fit();
const input = new InputHub({ zone: $('zone'), base: $('stick'), knob: $('knob'), shoot: $('shoot'), pass: $('pass') }, hud.toStage);

const store = { get: (k: string) => { try { return localStorage.getItem(`bengio.${k}`); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(`bengio.${k}`, v); } catch { /* trình duyệt chặn lưu */ } } };

async function boot(): Promise<void> {
  const start = $<HTMLButtonElement>('start');
  let game: Game;
  try { game = new Game($<HTMLCanvasElement>('view'), hud, input); } catch (e) { start.textContent = 'MÁY KHÔNG MỞ ĐƯỢC 3D'; console.error(e); return; }
  (window as unknown as { G: Game }).G = game;
  await Promise.race([Promise.all([document.fonts.load('40px "Dela Gothic One"', 'BẾN GIÓ 10'), document.fonts.load('600 14px "Be Vietnam Pro"', 'Chạm')]), new Promise((r) => setTimeout(r, 2500))]);
  await game.build((s) => { start.textContent = `${s.toUpperCase()}…`; });

  let showFps = store.get('fps') === '1';
  const touchy = matchMedia('(pointer: coarse)').matches; input.touch = touchy;
  $('keys').textContent = touchy ? 'Cầm ngang máy, chơi bằng hai ngón cái' : 'WASD chạy, Shift bứt tốc, K sút, J chuyền';
  start.textContent = 'VÀO SÂN'; start.disabled = false;

  start.addEventListener('click', () => {
    $('title').classList.add('gone'); setTimeout(() => $('title').classList.add('hide'), 400); $('hud').classList.remove('hide');
    const el = document.documentElement; // Android: toàn màn hình và khóa ngang; iPhone không hỗ trợ thì bỏ qua
    if (touchy && el.requestFullscreen) void el.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => undefined);
    game.start();
  });

  const sheet = $('sheet'), report = $('report');
  const open = (on: boolean) => { sheet.classList.toggle('hide', !on); game.pause(on); };
  $('menu').addEventListener('click', () => open(true)); $('close').addEventListener('click', () => { game.sound.unlock(); open(false); });
  $('again').addEventListener('click', () => game.freshBall());
  $('fps').addEventListener('click', () => { showFps = !showFps; store.set('fps', showFps ? '1' : '0'); if (!showFps) $('meter').textContent = ''; });
  input.onKey = (c) => { if (c === 'KeyR') game.freshBall(); if (c === 'KeyF') $('fps').click(); if (c === 'Escape' || c === 'KeyP') { if (game.mode === 'play') open(true); else if (game.mode === 'pause' && report.classList.contains('hide')) open(false); } };

  const bind = (id: string, key: string, def: boolean, fn: (v: boolean) => void) => { const e = $<HTMLInputElement>(id), v = store.get(key); e.checked = v === null ? def : v === '1'; fn(e.checked); e.addEventListener('change', () => { store.set(key, e.checked ? '1' : '0'); fn(e.checked); }); };
  bind('oCine', 'cine', true, (v) => { game.cineOn = v; }); bind('oKeep', 'keeper', true, (v) => { game.world.keeper.on = v; });
  bind('oSound', 'sound', true, (v) => { game.sound.on = v; }); bind('oShake', 'shake', !matchMedia('(prefers-reduced-motion: reduce)').matches, (v) => { game.rig.calm = !v; });
  $<HTMLInputElement>('oCrowd').addEventListener('change', (e) => { void game.crowd((e.target as HTMLInputElement).checked); });
  const quality = (q: Quality) => { game.setQuality(q); store.set('quality', q); for (const b of document.querySelectorAll<HTMLElement>('.seg button')) b.classList.toggle('on', b.dataset.q === q); };
  for (const b of document.querySelectorAll<HTMLElement>('.seg button')) b.addEventListener('click', () => quality(b.dataset.q as Quality));
  quality((store.get('quality') as Quality | null) ?? 'auto');
  const alone = matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  $('home').textContent = alone || !touchy ? '' : 'Muốn hết thanh địa chỉ: bấm Chia sẻ trong Safari, chọn Thêm vào MH chính.';

  $('bench').addEventListener('click', () => {
    sheet.classList.add('hide');
    game.startBench((rows, info) => { hud.report(rows, info); report.classList.remove('hide'); });
  });
  $('done').addEventListener('click', () => { report.classList.add('hide'); game.pause(false); });
  $('copy').addEventListener('click', () => {
    const t = $<HTMLTextAreaElement>('raw'), b = $('copy'), ok = () => { b.textContent = 'Đã sao chép'; setTimeout(() => { b.textContent = 'Sao chép kết quả'; }, 1800); };
    navigator.clipboard?.writeText(t.value).then(ok).catch(() => { t.focus(); t.select(); if (document.execCommand('copy')) ok(); else b.textContent = 'Giữ vào ô chữ để chép'; });
  });

  const fit = () => game.resize(); addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250)); visualViewport?.addEventListener('resize', fit);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (game.mode === 'play') open(true); game.sound.pause(true); } });
  document.addEventListener('pointerup', () => { if (game.mode === 'play') game.sound.unlock(); });
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => { if (e.cancelable && !(e.target as HTMLElement).closest?.('.card, button:not(#shoot):not(#pass)')) e.preventDefault(); }, { passive: false });
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });

  let shown = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop); game.frame(now);
    if (now - shown > 400) {
      shown = now; const f = game.perf.fps, c = $('fps'); c.textContent = f.toFixed(0); c.className = f < 28 ? 'bad' : f < 50 ? 'warn' : '';
      if (showFps && game.mode !== 'pause') $('meter').textContent = `CPU ${game.perf.cpuNow.toFixed(1)} ms\n${game.stats.calls} lệnh vẽ\n${(game.stats.tris / 1000).toFixed(0)}k tam giác\nnét x${game.pixelRatio.toFixed(2)}`;
    }
  };
  if (!new URLSearchParams(location.search).has('manual')) requestAnimationFrame(loop);
}
void boot();
