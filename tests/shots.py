#!/usr/bin/env python3
"""見た目の確かめ: 40面まで進めた人の 画面を ひととおり 写す(音なし)。
  ~/.local/venvs/ryokoshi/bin/python3 tests/shots.py [出す先の名前] [幅] [高さ] [chromium|webkit]"""
import functools, http.server, socketserver, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).resolve().parent.parent
name = sys.argv[1] if len(sys.argv) > 1 else 'shots'
W = int(sys.argv[2]) if len(sys.argv) > 2 else 390
H = int(sys.argv[3]) if len(sys.argv) > 3 else 844
eng = sys.argv[4] if len(sys.argv) > 4 else 'chromium'
OUT = D / '_check' / name; OUT.mkdir(parents=True, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(D)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/#noinstall'
FAKE = "(() => { const T = Date.UTC(2026,11,31,3,0,0); const R = Date; class F extends R { constructor(...a){ super(...(a.length?a:[T])); } static now(){ return T; } } window.Date = F; })();"
SEED = """(() => { if (sessionStorage.__seeded) return; sessionStorage.__seeded = 1;
  var c = {}; for (var s = 1; s <= 40; s++) c[s] = (s % 4) ? 3 : 2;
  localStorage.setItem('nanpure-v1', JSON.stringify({ unlocked: 41, cleared: c, soundAsked: true, sound: false, rulesSeen: true, intro: 2, niwa2: 1, niwaSeen: 40, tane: 2, taneAll: 6,
    plants: [{i:0,at:10},{i:1,at:20},{i:2,at:30},{i:3,at:36},{i:4,at:39},{i:5,at:39}], visit: {} })); })();"""
errors = []
with sync_playwright() as p:
    if eng == 'webkit':
        b = p.webkit.launch()
    else:
        b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless=True, args=['--mute-audio'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=(eng != 'webkit'))
    ctx.add_init_script(FAKE); ctx.add_init_script(SEED)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url); pg.wait_for_timeout(900)
    def shot(n, wait=500):
        pg.wait_for_timeout(wait); pg.screenshot(path=str(OUT / f'{n}.png'))
    shot('1home')
    pg.evaluate("() => show('map')"); shot('2map')
    pg.evaluate("() => { show('home'); startStage(41); }"); shot('3play', 900)
    pg.evaluate("() => { var i = cur.board.indexOf(0); select(i); }"); shot('4select', 300)
    pg.evaluate("() => { for (var k = 0; k < 81; k++) if (!cur.board[k]) { select(k); input(+cur.solution[k]); } }"); shot('5clear', 2200)
    pg.evaluate("() => { document.querySelectorAll('.overlay.on').forEach(function(o){o.classList.remove('on')}); show('tabi'); }"); shot('6tabi')
    pg.evaluate("() => show('event')"); shot('7event')
    pg.evaluate("() => show('niwa')"); shot('8niwa', 800)
    pg.evaluate("() => show('hana')"); shot('9hana', 800)
    pg.evaluate("() => { show('home'); }"); shot('10home2')
    b.close()
print('エラー:', errors if errors else 'なし'); print('写真:', OUT)
srv.shutdown()
