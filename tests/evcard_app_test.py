# 完成カード: ツリー完成 → 3まいから 1まい えらぶ → 見る・保存しても のこる。「限定」の 文字が 出ない
import threading, http.server, json
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path.home()/'claude-work/nanpure'; O = R/'_check/evcard'; O.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=str(R), **k)
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start()
U = f'http://127.0.0.1:{sv.server_address[1]}/index.html#noinstall'
cl = {str(i): 1 for i in range(1, 41)}
st = {'cleared': cl, 'unlocked': 41, 'intro': 2, 'sound': 0, 'ev': {'id': 'xmas2026', 'pts': 24, 'done': {}, 'carried': 0, 'from': ''}}
def ok(c, m): print(('○ ' if c else '× ') + m); assert c, m
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=1)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(U); pg.evaluate("s => localStorage.setItem('nanpure-v1', JSON.stringify(s))", st); pg.reload(); pg.wait_for_timeout(600)
    # 1面 クリアした ことにして ごほうびを 出す
    pg.evaluate("""() => { var before = clearedCount(); var g = collectGifts(before, before + 1); save();
       $('clearGifts').innerHTML = giftsHtml(g); fillCards($('clearGifts')); $('clear').classList.add('on'); }""")
    pg.wait_for_timeout(1200)
    ok(pg.locator('#clearGifts [data-pick]').count() == 1, 'ごほうびに「カードを えらんでね」が 出る')
    ok(pg.evaluate("[].every.call(document.querySelectorAll('#clearGifts .evmini img'), i => i.src.indexOf('data:image') === 0)"), '小さい カード3まいが 描けた')
    pg.screenshot(path=str(O/'app-gift.jpg'))
    pg.evaluate("document.querySelector('#clearGifts [data-pick]').click()"); pg.wait_for_timeout(1200)
    ok(pg.locator('#pick.on').count() == 1, 'えらぶ 画面が ひらく'); pg.screenshot(path=str(O/'app-pick.jpg'))
    pg.evaluate("document.querySelectorAll('#pick .evp')[1].click()"); pg.wait_for_timeout(800)
    pg.screenshot(path=str(O/'app-pick2.jpg'))
    pg.evaluate("document.getElementById('pickOk').click()"); pg.wait_for_timeout(1200)
    ok(pg.locator('#photo.on .evc.shine img').count() == 1, 'えらんだ カードが キラッと ひらく'); pg.screenshot(path=str(O/'app-photo.jpg'))
    d = pg.evaluate("JSON.parse(localStorage.getItem('nanpure-v1'))")
    ok(d['album'][0].get('card') == 1, 'えらんだ カード(②)が 保存される')
    pg.reload(); pg.wait_for_timeout(600)
    pg.evaluate("show('event')"); pg.wait_for_timeout(1500)
    ok(pg.locator('#evBody .evc img').count() == 1 and pg.locator('#evBody [data-pick]').count() == 0, '読みこみ直しても カードは そのまま・もう えらべない')
    pg.screenshot(path=str(O/'app-event.jpg'), full_page=True)
    txt = pg.evaluate("document.body.innerText")
    ok('限定' not in txt, '画面に「限定」の 文字が ない')
    ok(not errs, 'エラーなし ' + ' / '.join(errs))
    b.close()
sv.shutdown()
