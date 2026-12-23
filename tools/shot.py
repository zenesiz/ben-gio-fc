"""Chụp hình kiểm tra: python3 tools/shot.py <trang> <ra.png> <rộng> <cao> <dpr> <<< 'mã JS trả về khi xong'"""
import sys
from playwright.sync_api import sync_playwright
page_url, out, w, h, dpr = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), float(sys.argv[5])
js = sys.stdin.read()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
    pg.on('console', lambda m: None if 'GPU stall' in m.text or 'vite' in m.text else print('[console]', m.type, m.text[:1500]))
    pg.on('pageerror', lambda e: print('[error]', str(e)[:1500]))
    pg.goto('http://localhost:5199/' + page_url)
    pg.wait_for_function('window.V || window.G', timeout=60000)
    print(pg.evaluate('async () => {' + js + '}'))
    pg.screenshot(path=out)
    b.close()
