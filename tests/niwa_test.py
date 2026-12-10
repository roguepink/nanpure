# なかまの庭: 広い庭・スクロール・場所ボタン・なかまを タップ
import threading, http.server, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path.home()/'claude-work/nanpure'; OUT = ROOT/'_check/niwa'; OUT.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port = srv.server_address[1]; threading.Thread(target=srv.serve_forever, daemon=True).start()
errs, ng = [], 0
def ok(c, m):
    global ng
    print(('OK  ' if c else '×   ') + m); ng += (0 if c else 1)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
    for n in [10, 124, 300]:
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        st = {'unlocked': n + 1, 'cleared': {str(i): 3 for i in range(1, n + 1)}, 'sound': False, 'soundAsked': True, 'rulesSeen': True, 'intro': 2, 'niwaSeen': n - 1}
        ctx.add_init_script("localStorage.setItem('nanpure-v1', %s)" % json.dumps(json.dumps(st)))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(600)
        pg.click('#tiles [data-go="niwa"]'); pg.wait_for_timeout(800)
        items = pg.locator('#niwaWorld .it').count(); ans = pg.locator('#niwaWorld .an').count()
        ok(items == min(n, 300), f'[{n}面] 花や家 {items}こ')
        ok(ans == 1 + pg.evaluate('friendsOwned()'), f'[{n}面] なかま {ans}ひき(ぜんぶ 出る)')
        ok(pg.evaluate("$('niwaWrap').scrollWidth") >= 2400, f'[{n}面] 庭が 広い(よこ 2400)')
        # 重なりの多さ(同じ場所に 2つ以上)
        pos = pg.evaluate("Array.from(document.querySelectorAll('#niwaWorld .it')).map(e=>[parseInt(e.style.left),parseInt(e.style.top)])")
        close = sum(1 for i in range(len(pos)) for j in range(i) if abs(pos[i][0]-pos[j][0]) < 22 and abs(pos[i][1]-pos[j][1]) < 22)
        ok(close <= len(pos) // 10, f'[{n}面] ほとんど 重ならない(近すぎ {close}組)')
        pg.screenshot(path=str(OUT/f'niwa-{n}.png'))
        if n == 124:
            for zi in range(5):
                pg.click(f'[data-zone="{zi}"]'); pg.wait_for_timeout(900); pg.locator('#niwaWrap').screenshot(path=str(OUT/f'zone{zi}.png'))
            pg.click('[data-zone="2"]'); pg.wait_for_timeout(900)
            pg.evaluate("document.querySelector('#niwaWorld [data-an]').click()"); pg.wait_for_timeout(200)
            ok(pg.locator('#niwaWorld .heart').count() == 1, 'なかまを タップすると ハートが 出る')
        ctx.close()
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')
