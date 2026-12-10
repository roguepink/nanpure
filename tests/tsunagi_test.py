# 今の版(6面で絵はがき1枚)で 124面まで 進んだ人が、新しい版を 開いたとき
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
    ok('20枚' in t and 'あと 27面' in t, '絵はがき 20枚(前の版の 6面で1枚)から つづく・日本一周まで あと27面')
    ok(not pg.is_visible('#introCard [data-mv]'), 'MV は まだ(日本一周で もらえる)')
    pg.click('#introGo'); pg.wait_for_timeout(400)
    tl = pg.inner_text('#tiles'); print('   ', tl.replace('\n', ' / ')[:400])
    ok('日本一周で プレゼント' in tl and 'あと 27面' in tl, 'ホームに「日本一周で プレゼント・あと27面」')
    ok('15' in tl, 'クリスマスツリーの 飾りが そのまま(15)')
    pg.screenshot(path=str(OUT/'home.png'))
    pg.click('#tiles [data-go="tabi"]'); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT/'tabi.png'), full_page=True)
    tt = pg.inner_text('#tabiBody') if pg.locator('#tabiBody').count() else pg.inner_text('body')
    ok('岐阜' not in tt and '？？？' in tt, 'つぎの 県(岐阜)は まだ ？？？')
    ok(pg.evaluate("clearedCount()") == 124 and pg.evaluate("Rewards.cardsGot(tabiNow())") == 20, '記録 124面・絵はがき 20枚')
    ok(pg.evaluate("JSON.parse(localStorage.getItem('nanpure-v1')).tabiBase.cards") == 20, 'つなぎの しるしが 保存された')
    # 1面 クリアした → 21枚目(岐阜)
    h = pg.evaluate("S.cleared['125']=3; save(); giftsHtml(collectGifts(124,125))")
    ok('岐阜' in h, '125面を クリア → 岐阜の 絵はがき(21枚目)')
    # もう一度 ひらいても つながったまま(しるしが 残る)
    pg.reload(); pg.wait_for_timeout(800)
    ok(pg.evaluate("Rewards.cardsGot(tabiNow())") == 21, 'ひらきなおしても 21枚')
    # 日本一周(47枚目)で MV、そのあと 世界へ
    pg.evaluate("for(var i=126;i<=150;i++) S.cleared[i]=3; save()")
    ok(pg.evaluate("tabiNow()") == 46 and not pg.evaluate("hasMV()"), '150面: 46枚・MV は まだ')
    h = pg.evaluate("S.cleared['151']=3; save(); giftsHtml(collectGifts(150,151))")
    ok('沖縄' in h and 'MV' in h, '151面: 沖縄で 日本一周 → MV プレゼント')
    h = pg.evaluate("S.cleared['152']=3; save(); giftsHtml(collectGifts(151,152))")
    ok(pg.evaluate("Rewards.tabi(tabiNow()).chapter") == 1, '152面: 世界遺産めぐりへ'); print('   ', h[:160])
    # 庭は 124面ぶん そのまま
    ok(pg.evaluate("Math.min(clearedCount(), Rewards.MAXG)") == 152, '庭の 花や家も 記録どおり')
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')
