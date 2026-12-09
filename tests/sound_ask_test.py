# はじめての スタートで「音を 出しますか?」(答えるまで 鳴らさない・答えは 覚える)
import socket, threading, http.server, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path.home()/'claude-work/nanpure'; OUT = ROOT/'_check/mv'
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
errs, ng = [], 0
def ok(c, m):
    global ng
    print(('OK  ' if c else '×   ') + m); ng += (0 if c else 1)
SPY = "window._tones=0;(function(){var A=window.AudioContext||window.webkitAudioContext;if(!A)return;var o=A.prototype.createOscillator;A.prototype.createOscillator=function(){window._tones++;return o.apply(this,arguments)}})();"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
    for choice in ['saOff', 'saOn']:
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        ctx.add_init_script(SPY)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(600)
        ok(pg.evaluate("S.sound") is False, f'[{choice}] はじめは 音が オフ')
        pg.click('#homeSound') if False else None
        pg.click('#tiles [data-go="tabi"]'); pg.wait_for_timeout(200); pg.click('#tabi [data-back]'); pg.wait_for_timeout(200)
        pg.click('#btnGo'); pg.wait_for_timeout(300)
        ok(pg.is_visible('#soundAsk'), f'[{choice}] はじめて スタートすると 音の えらびが 出る')
        ok(pg.evaluate("window._tones") == 0, f'[{choice}] ここまで 音は 0回')
        if choice == 'saOff': pg.screenshot(path=str(OUT/'sound-ask.png'))
        pg.click('#' + choice); pg.wait_for_timeout(500)
        ok(pg.is_visible('#play') and not pg.is_visible('#soundAsk'), f'[{choice}] えらぶと そのまま ステージが はじまる')
        want = choice == 'saOn'
        ok(pg.evaluate("S.sound") is want and pg.evaluate("S.soundAsked") is True, f'[{choice}] 答えを 覚える')
        if not want: ok(pg.evaluate("window._tones") == 0, '[saOff] 出さないなら 音は 0回のまま')
        pg.reload(); pg.wait_for_timeout(600); pg.click('#btnGo'); pg.wait_for_timeout(300)
        ok(not pg.is_visible('#soundAsk') and pg.is_visible('#play'), f'[{choice}] 2回目からは きかない')
        ok(pg.evaluate("S.sound") is want, f'[{choice}] 開きなおしても 同じ せってい')
        ctx.close()
    # 前から 遊んでいる人(まだ 答えていない)も 1回だけ きく
    ctx = b.new_context(viewport={'width': 390, 'height': 844})
    ctx.add_init_script("if(!sessionStorage.x){localStorage.setItem('nanpure-v1', %s);sessionStorage.x=1}" % json.dumps(json.dumps({'unlocked': 5, 'cleared': {'1': 3}, 'sound': True, 'rulesSeen': True, 'intro': 2})))
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(600)
    ok(pg.evaluate("S.sound") is False, '前からの人も 答えるまでは 鳴らさない')
    pg.click('#btnMap'); pg.wait_for_timeout(300); ok(pg.is_visible('#soundAsk'), '前からの人: ステージを えらぶ でも きく')
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')
