"""Thử cảm ứng đa điểm như trên điện thoại, game chạy vòng lặp thật."""
import sys, time
from playwright.sync_api import sync_playwright
w, h = int(sys.argv[1]), int(sys.argv[2])
turned = h > w
def at(x, y):  # tọa độ sân khấu (ngang) -> tọa độ màn hình
    return (w - y, x) if turned else (x, y)
SW, SH = (h, w) if turned else (w, h)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg)
    pg.on('console', lambda m: None if 'GPU stall' in m.text or 'vite' in m.text else print('[console]', m.type, m.text[:600]))
    pg.on('pageerror', lambda e: print('[error]', str(e)[:900]))
    pg.goto('http://localhost:5199/'); pg.wait_for_function('window.G && G.mode === "title"', timeout=120000)
    pg.evaluate("G.setQuality('low')")
    box = pg.evaluate("(()=>{const r=document.getElementById('start').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    pg.touchscreen.tap(*box); time.sleep(1.2)
    print('chế độ', pg.evaluate('G.mode'), 'xoay', pg.evaluate("document.getElementById('stage').classList.contains('turned')"), 'âm thanh', pg.evaluate("G.sound.ctx && G.sound.ctx.state"))
    pts = {}
    def send(kind, **ch):
        for k, v in ch.items():
            if v is None: pts.pop(k, None)
            else: pts[k] = v
        t = [{'x': at(*v)[0], 'y': at(*v)[1], 'id': i} for i, (k, v) in enumerate(sorted(pts.items()))]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': t})
    S = lambda: pg.evaluate("({x:+G.world.players[0].x.toFixed(2),z:+G.world.players[0].z.toFixed(2),v:+G.world.players[0].speed.toFixed(2),charge:+G.world.charge.power.toFixed(2),shots:G.world.score.shots,own:G.world.ball.owner})")
    print('đầu', S())
    send('touchStart', stick=(120, SH - 110)); send('touchMove', stick=(150, SH - 110)); time.sleep(0.9); print('kéo phải nhẹ', S())
    send('touchMove', stick=(210, SH - 110)); time.sleep(1.2); print('kéo hết cỡ', S())
    send('touchMove', stick=(230, SH - 190)); time.sleep(0.8); print('chéo lên', S(), pg.evaluate("document.getElementById('stick').className"))
    pg.screenshot(path='shots/touch1.png')
    r = pg.evaluate("(()=>{const r=document.getElementById('shoot').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    sx, sy = (r[1], w - r[0]) if turned else r
    send('touchStart', zz=(sx, sy)); time.sleep(0.5); print('giữ SÚT', S()); send('touchMove', stick=(240, SH - 120)); time.sleep(0.15)
    send('touchEnd', zz=None); time.sleep(1.3); print('thả SÚT', S())
    send('touchEnd', stick=None); time.sleep(0.8); print('thả cần', S())
    pg.screenshot(path='shots/touch2.png'); b.close()
