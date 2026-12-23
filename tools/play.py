"""Điều khiển game bằng tay để kiểm tra: đọc kịch bản JS từ stdin, mỗi khối '--- tên' chụp một hình.
python3 tools/play.py <rộng> <cao> <dpr> [thêm tham số URL]"""
import sys, time
from playwright.sync_api import sync_playwright
w, h, dpr = int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3])
extra = sys.argv[4] if len(sys.argv) > 4 else ''
base = 'http://localhost:5199/'
parts = [p.split('\n', 1) for p in sys.stdin.read().split('--- ')[1:]]
HELP = '''
window.sim = (sec, input, dt = 1/60) => { const g = G; const old = g.input.read; g.input.read = () => ({mx:0,mz:0,sprint:false,shoot:false,pass:false, ...(typeof input === 'function' ? input() : input || {})}); const n = Math.round(sec/dt); for (let i=0;i<n;i++) g.advance(dt); g.input.read = old; };
window.show = () => { G.draw(); return [G.stats.calls, G.stats.tris]; };
'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=dpr, has_touch=True, is_mobile='mobile' in extra)
    pg = ctx.new_page()
    pg.on('console', lambda m: None if 'GPU stall' in m.text or 'vite' in m.text else print('[console]', m.type, m.text[:1800]))
    pg.on('pageerror', lambda e: print('[error]', str(e)[:1800]))
    t = time.time()
    pg.goto(base + '?manual' + extra)
    pg.wait_for_function('window.G && G.mode === "title"', timeout=120000)
    print('nạp', round(time.time() - t, 1), 's')
    pg.evaluate(HELP)
    for name, js in parts:
        name = name.strip()
        t = time.time(); r = pg.evaluate('async () => {' + js + '}')
        pg.screenshot(path=f'shots/{name}.png'); print(name, r, round(time.time() - t, 1), 's')
    b.close()
