# 今の版(4〜6面で絵はがき1枚)で 124面まで 進んだ人が、新しい版を 開いたとき
import threading, http.server, json, datetime
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path.home()/'claude-work/nanpure'; OUT = ROOT/'_check/tsunagi'; OUT.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
errs, ng = [], 0
def ok(c, m):
    global ng
    print(('OK  ' if c else '×   ') + m); ng += (0 if c else 1)
OLD = {'unlocked': 125, 'cleared': {str(i): 3 for i in range(1, 125)}, 'variants': {}, 'keys': {}, 'sound': True, 'rulesSeen': True,
       'ev': {'id': 'xmas2026', 'pts': 15, 'done': {}}, 'album': [], 'niwaSeen': 124, 'round': 0, 'intro': True}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    ctx.add_init_script("if(!sessionStorage.x){localStorage.setItem('nanpure-v1', %s);sessionStorage.x=1}" % json.dumps(json.dumps(OLD)))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(900)
    ok(pg.is_visible('#intro'), 'お知らせの画面が 出る')
    t = pg.inner_text('#introCard'); print('   ', t.replace('\n', ' / ')[:400])
    pg.screenshot(path=str(OUT/'intro.png'), full_page=True)
    ok('124' in t, '124面の クリアが のこっている')
    pg.click('#introCard [data-mv]'); pg.wait_for_timeout(400)
    ok(pg.is_visible('#soundAsk'), 'さっそく 見る → まず 音を きく')
    pg.click('#saOn'); pg.wait_for_timeout(1000); ok(pg.is_visible('#mvOv') and not pg.evaluate("$('mvVideo').muted"), '音を 出す → MV が 音つきで ひらく')
    pg.click('#mvClose'); pg.wait_for_timeout(300); ok(pg.is_visible('#intro'), 'とじると お知らせに もどる')
    pg.click('#introGo'); pg.wait_for_timeout(400)
    tl = pg.inner_text('#tiles'); print('   ', tl.replace('\n', ' / ')[:400])
    ok('テーマソング' in tl, 'MV が すぐ 見られる')
    ok('15' in tl, 'クリスマスツリーの 飾りが そのまま(15)')
    ok('世界遺産' in tl, '世界遺産めぐりに 進んでいる')
    pg.screenshot(path=str(OUT/'home.png'))
    pg.click('#tiles [data-go="tabi"]'); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT/'tabi.png'))
    ok(pg.evaluate("Rewards.tabi(clearedCount()).got") == 124 - 47, '世界遺産の 絵はがき 77枚')
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')
