#!/usr/bin/env python3
"""節分(豆まき)の画面を 日付を 2027-01-20 にして 確かめる。音は消す。
  ~/.local/venvs/ryokoshi/bin/python3 tests/setsubun_test.py"""
import functools, http.server, socketserver, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).resolve().parent.parent
OUT = D / '_check' / 'setsubun'; OUT.mkdir(parents=True, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(D)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/#noinstall'
FAKE = "(() => { const T = Date.UTC(2027,0,20,3,0,0); const R = Date; class F extends R { constructor(...a){ super(...(a.length?a:[T])); } static now(){ return T; } } window.Date = F; })();"
errors, fails = [], []
def check(c, m):
    print(('OK  ' if c else 'NG  ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless=True, args=['--mute-audio'])
    for pts, seen, name in ((0, 0, 'p00'), (1, 0, 'p01-fresh'), (7, 6, 'p07-fresh'), (14, 14, 'p14'), (15, 15, 'p15-done')):
        ctx = b.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=2, has_touch=True, is_mobile=True)
        ctx.add_init_script(FAKE)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url); pg.wait_for_timeout(300)
        pg.evaluate(f"""() => {{ Rewards.sync(S); S.ev.pts = {pts}; S.ev.seen = {seen};
            if ({pts} >= 15) {{ S.ev.done['setsubun2027'] = '2027-01-20'; }} save(); show('event'); }}""")
        pg.wait_for_timeout(2400)
        check(pg.evaluate("() => $('evTitle').textContent") == '節分', f'{name}: 題が 節分')
        check(pg.evaluate("() => document.querySelectorAll('#evBody .mame').length") == pts, f'{name}: 豆が {pts}こ')
        if pts < 15: check(pg.evaluate("() => !!document.querySelector('#evBody .ch.oni')"), f'{name}: 鬼がいる')
        else: check(pg.evaluate("() => !!document.querySelector('#evBody .ch.fuku')"), f'{name}: お多福がいる')
        pg.locator('#evBody .scene').screenshot(path=str(OUT / f'{name}.png'))
        ctx.close()
    b.close()
print('エラー:', errors or 'なし')
sys.exit(1 if fails or errors else 0)
