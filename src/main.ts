import * as THREE from 'three';
import '@fontsource/dela-gothic-one/latin.css';
import '@fontsource/dela-gothic-one/latin-ext.css';
import '@fontsource/dela-gothic-one/vietnamese.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/latin-ext-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import './ui/styles.css';
import { Game, type Quality } from './game.ts';
import { winner, type Level, type StopMode } from './sim/match/state.ts';
import { InputHub, type KeyLayout } from './input/input.ts';
import { CARD_PAD, GLYPH } from './match/ui.ts';
import { CupScreen } from './cup/screen.ts';
import { DuoScreen } from './duo/screen.ts';
import { LADDER, RIVALS, type RivalId, type TeamId } from './data/squads.ts';
import { VOICE } from './match/voices.ts';
import { Album } from './ui/album.ts';
import { crest } from './ui/crest.ts';
import { guide, type GuideDev } from './ui/guide.ts';
import { $, Hud } from './ui/hud.ts';

// Màu trong game là màu hiển thị, không qua hệ tuyến tính của Three.js
THREE.ColorManagement.enabled = false;

const hud = new Hud();
hud.fit();
const input = new InputHub({ zone: $('zone'), base: $('stick'), knob: $('knob'), shoot: $('shoot'), pass: $('pass'), through: $('through'), lob: $('lob'), keeper: $('keeper') }, hud.toStage);

const store = { get: (k: string) => { try { return localStorage.getItem(`bengio.${k}`); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(`bengio.${k}`, v); } catch { /* trình duyệt chặn lưu */ } } };

async function boot(): Promise<void> {
  const start = $<HTMLButtonElement>('start');
  let game: Game;
  try { game = new Game($<HTMLCanvasElement>('view'), hud, input); } catch (e) { start.textContent = 'MÁY KHÔNG MỞ ĐƯỢC 3D'; console.error(e); return; }
  (window as unknown as { G: Game }).G = game;
  await Promise.race([Promise.all([document.fonts.load('40px "Dela Gothic One"', 'BẾN GIÓ 10'), document.fonts.load('600 14px "Be Vietnam Pro"', 'Chạm')]), new Promise((r) => setTimeout(r, 2500))]);
  await game.build((s) => { start.textContent = `${s.toUpperCase()}…`; });

  let showFps = store.get('fps') === '1';
  // Safari để chế độ "trang web cho máy tính" thì iPhone tự nhận là máy Mac có chuột: vẫn phải coi là máy cảm ứng
  const touchy = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /Mac|iPhone|iPad/.test(`${navigator.platform} ${navigator.userAgent}`)); input.touch = touchy;
  // Nhãn nút theo thiết bị đang cầm; phím theo sơ đồ đã chọn
  input.layout = (store.get('keys') as KeyLayout | null) ?? 'wasd';
  const glyphs = () => (input.device === 'touch' || input.device === 'keys' ? (input.layout === 'wasd' ? GLYPH.keys : { ...GLYPH.keys, pass: 'S', shoot: 'D', through: 'W', lob: 'A', r2: 'C' }) : GLYPH[input.device]);
  const relabel = () => { game.show.ui.use(input.device, glyphs()); if (!game.match) game.show.ui.role(true, false); };
  input.onDevice = relabel; input.device = touchy ? 'touch' : 'keys'; relabel();
  $('keys').textContent = touchy ? 'Cầm ngang máy, chơi bằng hai ngón cái' : 'Chơi bằng bàn phím hoặc tay cầm, xem Bảng nút trong phần tạm dừng';
  start.textContent = 'GIẢI MÙA HÈ'; start.disabled = false; void game.gather(); for (const id of ['quick', 'toDuo', 'drill', 'toAlbum', 'learn']) $(id).classList.remove('hide');
  // Người mới mở lần đầu thì bài nhập môn đứng đầu hàng; học xong hoặc bỏ qua thì lui xuống hàng dưới
  const greet = () => { const b = $('learn'), hot = store.get('learned') === null && store.get('cup') === null; b.classList.toggle('big', hot); b.classList.toggle('hot', hot); b.classList.toggle('line', !hot); $('title').classList.toggle('fresh', hot); document.querySelector(hot ? '#title .go' : '#title .more')!.prepend(b); }; greet();

  const leaveTitle = () => {
    $('title').classList.add('gone'); setTimeout(() => $('title').classList.add('hide'), 400); $('hud').classList.remove('hide');
    const el = document.documentElement; // Android: toàn màn hình và khóa ngang; iPhone không hỗ trợ thì bỏ qua
    if (touchy && el.requestFullscreen) void el.requestFullscreen({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => undefined);
  };
  const toTitle = () => { greet(); $('grad').classList.add('hide'); game.leaveMatch(); $('rest').classList.add('hide'); $('hud').classList.add('hide'); $('title').classList.remove('hide'); requestAnimationFrame(() => $('title').classList.remove('gone')); };
  // Trước trận: chọn độ khó và thời lượng, nhớ cho lần sau
  let level = (store.get('level') as Level | null) ?? 'easy', half = Number(store.get('half') ?? 150), stops = (store.get('stops') as StopMode | null) ?? 'full';
  const seg = (id: string, now: string, fn: (v: string) => void) => { const all = document.querySelectorAll<HTMLElement>(`#${id} button`), on = (v: string) => { for (const b of all) b.classList.toggle('on', b.dataset.v === v); }; for (const b of all) b.addEventListener('click', () => { on(b.dataset.v!); fn(b.dataset.v!); }); on(now); };
  seg('level', level, (v) => { level = v as Level; store.set('level', v); }); const kind = () => $('setup').classList.toggle('pens', half === 0); kind(); seg('length', String(half), (v) => { half = Number(v); store.set('half', v); kind(); }); seg('stops', stops, (v) => { stops = v as StopMode; store.set('stops', v); if (game.match && !game.net) game.match.stopMode = stops; });
  const padset = (v: string) => { input.two = v === '2'; $('hud').classList.toggle('four', !input.two); }; padset(store.get('pads') ?? '4'); seg('padset', input.two ? '2' : '4', (v) => { store.set('pads', v); padset(v); });
  const zoom = (v: string) => { game.rig.zoom = { near: 0.9, mid: 1.08, far: 1.34 }[v] ?? 1.08; }; zoom(store.get('zoom') ?? 'mid'); seg('zoom', store.get('zoom') ?? 'mid', (v) => { store.set('zoom', v); zoom(v); });
  $('push').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (game.match && game.mode === 'play') game.show.push(); });
  const kick = $<HTMLButtonElement>('kick');
  // Đá nhanh thì tự chọn đối thủ; trong giải thì đối thủ và đội hình do vòng đấu quyết định
  let foe = (store.get('foe') as RivalId | null) ?? 'gaxep', inCup = false; if (!LADDER.includes(foe)) foe = 'gaxep';
  const foes = $('foes'), drawFoes = () => { foes.textContent = ''; for (const id of LADDER) { const b = document.createElement('button'); b.type = 'button'; b.className = id === foe ? 'on' : ''; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === foe)); b.innerHTML = `${crest(id, 26)}<b>${RIVALS[id].name}</b>`; b.addEventListener('click', () => { foe = id; store.set('foe', id); drawFoes(); }); foes.append(b); } $('setupT').textContent = `Gặp ${RIVALS[foe].name}`; $('foeA').textContent = VOICE[foe].about; }; drawFoes();
  // Đá ở sân nào: giải thì đá ở sân đối thủ, đá nhanh thì tự chọn. Địa chỉ có `?venue=` thì theo đó, để thử từng sân
  let away = store.get('ground') !== 'home'; seg('where', away ? 'away' : 'home', (v) => { away = v === 'away'; store.set('ground', v); }); const forced = new URLSearchParams(location.search).get('venue') as TeamId | null, ground = (): TeamId => forced ?? (inCup ? cup.rival : away ? foe : 'bengio');
  let busy = false;
  const enter = async () => {
    if (busy) return; busy = true; const go = inCup ? $<HTMLButtonElement>('cupGo') : kick, was = inCup ? 'VÀO TRẬN' : 'RA SÂN'; go.disabled = kick.disabled = true; game.sound.unlock();
    await game.startMatch(inCup ? { level: cup.cup.level, half: half || 150, stops, rival: cup.rival, venue: ground(), ...cup.squads, golden: true } : { level, half: half || 150, pens: half === 0, stops, rival: foe, venue: ground() }, (k) => { go.textContent = `GỌI ĐỦ NGƯỜI ${Math.round(k * 100)}%`; });
    busy = false; go.disabled = kick.disabled = false; go.textContent = was; $('setup').classList.add('hide'); $('rest').classList.add('hide'); cup.close(); leaveTitle();
  };
  // Bài nhập môn: một buổi tập ngắn ngay trên sân nhà, bỏ qua lúc nào cũng được
  const learn = async () => {
    if (busy) return; busy = true; const b = $<HTMLButtonElement>('learn'), again = $<HTMLButtonElement>('gradAgain'); b.disabled = again.disabled = true; game.sound.unlock();
    await game.startMatch({ level: 'easy', half: 150, stops: 'full', rival: 'gaxep', lesson: true }, (k) => { b.textContent = `Gọi đủ người ${Math.round(k * 100)}%`; }); busy = false; inCup = false; b.disabled = again.disabled = false; b.textContent = 'Học đá 90 giây'; $('grad').classList.add('hide'); leaveTitle();
  };
  $('learn').addEventListener('click', () => void learn()); $('gradAgain').addEventListener('click', () => void learn()); $('gradBack').addEventListener('click', () => toTitle()); $('gradGo').addEventListener('click', () => { toTitle(); cup.open(); });
  $('skipLesson').addEventListener('click', () => { store.set('learned', '1'); game.sound.pop(0); toTitle(); }); game.onGraduate = () => { store.set('learned', '1'); $('grad').classList.remove('hide'); };
  const cup = new CupScreen({ read: () => store.get('cup'), write: (s) => store.set('cup', s), snap: (t, i) => game.snap(t, i), act: (id, say) => { game.sound.unlock(); game.act(id, say); }, sound: (w) => { game.sound.unlock(); if (w === 'ok') game.sound.sting(true); else if (w === 'no') game.sound.pop(0); else game.sound.card(); }, play: () => { inCup = true; void enter(); }, home: () => undefined, stage: (on) => { game.rig.lean = on ? 2.05 : 1.35; } }, level);
  const duo = new DuoScreen({ game, build: __BUILD__, read: store.get, write: store.set, tap: () => { game.sound.unlock(); game.sound.card(); }, enter: () => { inCup = false; $('setup').classList.add('hide'); $('rest').classList.add('hide'); $('sheet').classList.add('hide'); $('title').classList.remove('under'); leaveTitle(); }, leave: () => { $('sheet').classList.add('hide'); toTitle(); } });
  $('toDuo').addEventListener('click', () => { game.sound.unlock(); duo.open(); });
  game.onResult = (m) => (inCup && !duo.on ? cup.finish(m) : null);
  start.addEventListener('click', () => { game.sound.unlock(); cup.open(); }); $('quick').addEventListener('click', () => { game.sound.unlock(); $('setup').classList.remove('hide'); }); kick.addEventListener('click', () => { inCup = false; void enter(); });
  $('setup').addEventListener('click', (e) => { if (e.target === e.currentTarget && !kick.disabled) $('setup').classList.add('hide'); });
  $('drill').addEventListener('click', () => { leaveTitle(); game.start(); });
  const album = new Album({ snap: (t, i) => game.snap(t, i), tap: () => { game.sound.unlock(); game.sound.card(); } }); $('toAlbum').addEventListener('click', () => { game.sound.unlock(); album.open(); });
  // Bảng kết quả: trong giải thì thắng là về thang đấu, thua là đá lại ngay; đá nhanh thì đá lại cùng đối thủ
  const toCup = () => { toTitle(); cup.open(); };
  $('restGo').addEventListener('click', () => { game.sound.unlock(); const won = !!game.match && winner(game.match) === 0; if (!game.show.go()) { $('rest').classList.add('hide'); return; } if (duo.on) { duo.rematch(); return; } if (inCup && won) toCup(); else { $('rest').classList.add('hide'); void enter(); } }); $('restBack').addEventListener('click', () => { if (duo.on) duo.toLobby(); else if (inCup) toCup(); else toTitle(); });
  $('quit').addEventListener('click', () => { open(false); if (duo.on) duo.toLobby(); else if (game.match) { if (inCup) toCup(); else toTitle(); } else { game.toTitle(); toTitle(); } });

  // Bảng nút: mở từ màn chuẩn bị hoặc từ lúc tạm dừng
  let gdev: GuideDev = touchy ? 'touch' : 'keys'; const showGuide = () => { guide(gdev, input.layout, input.two, input.padBlocked); };
  seg('gdev', gdev, (v) => { gdev = v as GuideDev; showGuide(); }); seg('klay', input.layout, (v) => { input.layout = v as KeyLayout; store.set('keys', v); relabel(); showGuide(); });
  for (const b of document.querySelectorAll('.keysheet')) b.addEventListener('click', () => { gdev = input.device === 'touch' ? 'touch' : input.device === 'keys' ? 'keys' : 'pad'; for (const e of document.querySelectorAll<HTMLElement>('#gdev button')) e.classList.toggle('on', e.dataset.v === gdev); showGuide(); $('guide').classList.remove('hide'); });
  $('guideDone').addEventListener('click', () => $('guide').classList.add('hide'));

  const sheet = $('sheet'), report = $('report');
  const open = (on: boolean) => { sheet.classList.toggle('hide', !on); $('quit').textContent = duo.on ? 'Rời trận, về phòng chờ' : 'Về màn hình chính'; duo.pause(on); game.pause(on); };
  $('menu').addEventListener('click', () => open(true)); $('close').addEventListener('click', () => { game.sound.unlock(); open(false); });
  $('again').addEventListener('click', () => game.freshBall());
  $('fps').addEventListener('click', () => { showFps = !showFps; store.set('fps', showFps ? '1' : '0'); if (!showFps) $('meter').textContent = ''; });
  input.onKey = (c) => { if (game.match && game.mode === 'play') { const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(c); if (n >= 0) { const b = document.querySelectorAll<HTMLButtonElement>('#cards.on .pick')[n]; if (b && !b.disabled) game.show.ui.onPick(n); } if (['KeyJ', 'KeyK', 'KeyL', 'KeyI'].includes(c) || (input.layout === 'arrows' && ['KeyS', 'KeyD'].includes(c))) game.show.tap(); if (c === 'KeyZ') game.show.push(-1); if (c === 'KeyX') game.show.push(1); } if (c === 'KeyR') game.freshBall(); if (c === 'KeyF') $('fps').click(); if (c === 'Escape' || c === 'KeyP') { if (!$('album').classList.contains('hide')) album.close(); else if (!$('guide').classList.contains('hide')) $('guide').classList.add('hide'); else if (game.mode === 'play') open(true); else if (game.mode === 'pause' && report.classList.contains('hide')) open(false); } };

  // Tay cầm: bốn nút mặt chọn thẻ, phím lên xuống chỉnh thế trận, Start tạm dừng, nút dưới cùng bấm nút lớn của bảng đang mở
  const panels = ['guide', 'album', 'report', 'lost', 'grad', 'rest', 'code', 'train', 'cup', 'duo', 'setup', 'sheet', 'title'];
  input.onPad = (b) => {
    if (b === 9) { if (game.mode === 'play') open(true); else if (game.mode === 'pause' && report.classList.contains('hide')) { $('guide').classList.add('hide'); open(false); } return; }
    const top = panels.find((id) => !$(id).classList.contains('hide') && !$(id).classList.contains('gone'));
    if (top) { if (b === 0) { const go = $(top).querySelector<HTMLButtonElement>('.big'); if (go && !go.disabled) go.click(); } else if (b === 1) { if (top === 'guide') $('guide').classList.add('hide'); else if (top === 'album') album.close(); else if (top === 'setup' && !kick.disabled) $('setup').classList.add('hide'); else if (top === 'sheet') open(false); else if (top === 'code') $('codeDone').click(); else if (top === 'train') $('trainDone').click(); else if (top === 'cup') $('cupBack').click(); else if (top === 'duo') $('duoBack').click(); } return; }
    if (!game.match || game.mode !== 'play') return; if (b === 12) game.show.push(1); if (b === 13) game.show.push(-1);
    const n = CARD_PAD.indexOf(b as 0 | 1 | 2 | 3); if (n >= 0) { const c = document.querySelectorAll<HTMLButtonElement>('#cards.on .pick')[n]; if (c && !c.disabled && performance.now() - game.show.ui.dealt > 380) game.show.ui.onPick(n); }
  };

  const bind = (id: string, key: string, def: boolean, fn: (v: boolean) => void) => { const e = $<HTMLInputElement>(id), v = store.get(key); e.checked = v === null ? def : v === '1'; fn(e.checked); e.addEventListener('change', () => { store.set(key, e.checked ? '1' : '0'); fn(e.checked); }); };
  bind('oCine', 'cine', true, (v) => { game.cineOn = v; }); bind('oKeep', 'keeper', true, (v) => { game.world.keeper.on = v; });
  bind('oSound', 'sound', true, (v) => { game.sound.on = v; }); bind('oShake', 'shake', !matchMedia('(prefers-reduced-motion: reduce)').matches, (v) => { game.rig.calm = !v; });
  $<HTMLInputElement>('oCrowd').addEventListener('change', (e) => { void game.crowd((e.target as HTMLInputElement).checked); });
  const quality = (q: Quality) => { game.setQuality(q); store.set('quality', q); for (const b of document.querySelectorAll<HTMLElement>('.seg [data-q]')) b.classList.toggle('on', b.dataset.q === q); };
  for (const b of document.querySelectorAll<HTMLElement>('.seg [data-q]')) b.addEventListener('click', () => quality(b.dataset.q as Quality));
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

  // Safari báo kích thước trễ sau khi xoay máy, và hay để trang lệch lên một khúc sau khi bàn phím đóng: đo lại vài nhịp và kéo về đúng chỗ
  const fit = () => { if (scrollX || scrollY || (visualViewport?.offsetTop ?? 0) > 1) scrollTo(0, 0); game.resize(); }, again = () => { for (const t of [60, 250, 600]) setTimeout(fit, t); };
  addEventListener('resize', fit); addEventListener('orientationchange', again); visualViewport?.addEventListener('resize', fit); document.addEventListener('focusout', again); addEventListener('pageshow', again);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (game.mode === 'play') open(true); game.sound.pause(true); } else if (duo.on) void duo.awake(true); });
  document.addEventListener('pointerup', () => { if (game.mode === 'play') game.sound.unlock(); });
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => { if (e.cancelable && !(e.target as HTMLElement).closest?.('.card, input, a, button:not(#shoot):not(#pass)')) e.preventDefault(); }, { passive: false });
  $('view').addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });

  let shown = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop); game.frame(now); duo.frame(now);
    if (now - shown > 400) {
      shown = now; const f = game.perf.fps, c = $('fps'); c.textContent = f.toFixed(0); c.className = f < 28 ? 'bad' : f < 50 ? 'warn' : '';
      if (showFps && game.mode !== 'pause') $('meter').textContent = `CPU ${game.perf.cpuNow.toFixed(1)} ms\n${game.stats.calls} lệnh vẽ\n${(game.stats.tris / 1000).toFixed(0)}k tam giác\nnét x${game.pixelRatio.toFixed(2)}`;
    }
  };
  (window as unknown as { D: DuoScreen }).D = duo; if (!new URLSearchParams(location.search).has('manual')) requestAnimationFrame(loop);
  // Mở bằng mã QR: bốn số nằm sau dấu thăng của địa chỉ
  const code = /^#(\d{4})$/.exec(location.hash)?.[1]; if (code) { duo.open(); duo.join(code); }
}
declare const __BUILD__: string;
void boot();
