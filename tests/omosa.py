#!/usr/bin/env python3
"""重さを はかる: 古いスマホくらいの 遅さ(CPU 6倍 遅く)にして、前の版と 今の版を 比べる。音なし。
  ~/.local/venvs/ryokoshi/bin/python3 tests/omosa.py 前の版のフォルダ"""
import functools, http.server, socketserver, threading, sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
NEW = Path(__file__).resolve().parent.parent
OLD = Path(sys.argv[1])
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
def serve(d):
    s = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(d)))
    threading.Thread(target=s.serve_forever, daemon=True).start(); return s
SEED = """(() => { if (sessionStorage.__s) return; sessionStorage.__s = 1; var c = {}; for (var s = 1; s <= 40; s++) c[s] = 3;
  localStorage.setItem('nanpure-v1', JSON.stringify({ unlocked: 41, cleared: c, soundAsked: true, sound: false, rulesSeen: true, intro: 2, niwa2: 1, niwaSeen: 40 })); })();"""
FPS = """() => new Promise(res => { var f = [], t0 = performance.now(), last = t0;
  function tick(t) { f.push(t - last); last = t; if (t - t0 < 3000) requestAnimationFrame(tick); else {
    f.sort((a, b) => a - b); var avg = f.reduce((a, b) => a + b, 0) / f.length;
    res({ fps: Math.round(1000 / avg), worst: Math.round(f[f.length - 1]), slow: f.filter(x => x > 34).length, n: f.length }); } }
  requestAnimationFrame(tick); })"""
TAP = """async () => { var b = document.querySelector('#pad .num'); var t = []; for (var k = 0; k < 8; k++) {
  var s = performance.now(); b.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); b.click();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); t.push(performance.now() - s); }
  t.sort((a,b)=>a-b); return Math.round(t[Math.floor(t.length/2)]); }"""
out = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless=True, args=['--mute-audio'])
    for label, d in (('前の版', OLD), ('今の版', NEW)):
        srv = serve(d); url = f'http://127.0.0.1:{srv.server_address[1]}/#noinstall'
        r = {}
        for rate in (1, 6):
            ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
            ctx.add_init_script(SEED); pg = ctx.new_page(); cdp = ctx.new_cdp_session(pg)
            cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
            pg.goto(url, wait_until='load')
            lt = pg.evaluate("() => { var n = performance.getEntriesByType('navigation')[0]; return Math.round(n.loadEventEnd); }")
            pg.wait_for_timeout(800)
            home = pg.evaluate(FPS)
            pg.evaluate("() => startStage(41)"); pg.wait_for_timeout(1200)
            play = pg.evaluate(FPS)
            tap = pg.evaluate(TAP)
            r[f'x{rate}'] = {'開くまで(ミリ秒)': lt, 'はじめの画面': home, '遊ぶ画面': play, 'ボタンを押してから 画面が かわるまで(ミリ秒)': tap}
            ctx.close()
        tot = sum(f.stat().st_size for f in d.glob('*.html')) + sum(f.stat().st_size for f in d.glob('*.js') if f.name != 'hana.js')
        r['最初に読む 大きさ(KB・花うらないの絵を のぞく)'] = round(tot / 1024)
        out[label] = r; srv.shutdown()
    b.close()
print(json.dumps(out, ensure_ascii=False, indent=1))
