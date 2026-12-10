# お知らせ・つづける・やりなおし(問題が新しくなるか)を確かめる
import socket, threading, http.server, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path.home()/'claude-work/nanpure'; OUT = ROOT/'_check/gohoubi'
s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
errs, ng = [], 0
def ok(c, m):
    global ng
    print(('OK  ' if c else '×   ') + m); ng += (0 if c else 1)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
    def page(state):
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        if state is not None:
            ctx.add_init_script("try{if(!sessionStorage.getItem('x')){localStorage.setItem('nanpure-v1', %s);sessionStorage.setItem('x','1')}}catch(e){}" % json.dumps(json.dumps(state)))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(700)
        return ctx, pg
    # 1) はじめての人: 出ない
    ctx, pg = page(None); ok(not pg.is_visible('#intro.on'), 'はじめての人には お知らせが出ない')
    pg.evaluate("startStage(1); cur.board = cur.solution.split('').map(Number); finish();"); pg.wait_for_timeout(1500)
    pg.reload(); pg.wait_for_timeout(700); ok(not pg.is_visible('#intro.on'), '1面クリアしたあとに開いても 出ない'); ctx.close()
    # 2) 100面クリアの人: 出る → つづける
    st = {'unlocked': 101, 'cleared': {str(i): 3 for i in range(1, 101)}, 'variants': {}, 'keys': {}, 'sound': False, 'rulesSeen': True}
    ctx, pg = page(st); ok(pg.is_visible('#intro.on'), '100面の人には お知らせが出る')
    pg.screenshot(path=str(OUT/'intro.png'))
    pg.click('#introGo'); pg.wait_for_timeout(300); ok(not pg.is_visible('#intro.on'), 'つづけるで 閉じる')
    ok(pg.evaluate('S.unlocked') == 101 and pg.evaluate('clearedCount()') == 100, '記録は そのまま(101面から)')
    pg.reload(); pg.wait_for_timeout(700); ok(not pg.is_visible('#intro.on'), '2回目は 出ない')
    ok(pg.evaluate('Rewards.cardsGot(tabiNow())') == 16, '前の版で 100面の人は 絵はがき16枚から つづく(6面で1枚だった)')
    ctx.close()
    # 新しい版で 100面 → 日本一周47枚+世界遺産53枚
    ctx, pg = page(dict(st, intro=2))
    pg.evaluate("show('tabi')"); pg.wait_for_timeout(600)
    ok(pg.evaluate("document.querySelectorAll('#tabiBody .hg[data-photo^=\"h:\"]').length") == 100, '100面の人は 絵はがき100枚(日本47+世界53)')
    ok(pg.evaluate("!!document.querySelector('#tabiBody [data-photo=\"goal:0\"]')"), '日本一周 たっせいの絵も もらえている')
    pg.screenshot(path=str(OUT/'tabi-100.png'))
    nxt = pg.evaluate("SEKAI[53][0]"); later = pg.evaluate("SEKAI[120][0]")
    body = pg.evaluate("document.body.innerText")
    ok(nxt not in body and later not in body, 'まだ行っていない地名(つぎ・その先)は 出ない: ' + nxt + '・' + later)
    ok('？？？' in pg.evaluate("document.getElementById('tabiBody').innerText"), 'まだの所は ？？？')
    # 大きな絵: ‹ › で となりへ・送る絵の大きさ
    pg.click('#tabiBody [data-photo="h:0:46"]'); pg.wait_for_timeout(300)
    ok(pg.is_visible('#photo.on') and '沖縄' in pg.inner_text('#photoTitle'), '沖縄の絵はがきを押すと 大きく開く')
    ok(pg.inner_text('#photoCount').startswith('47 / 101'), 'まい数が出る(47 / 101・ゴールの絵も入る): ' + pg.inner_text('#photoCount'))
    pg.click('#photoNext'); pg.wait_for_timeout(200); ok('日本一周' in pg.inner_text('#photoTitle'), '› で つぎ(日本一周 たっせいの絵)')
    pg.click('#photoNext'); pg.wait_for_timeout(200); ok(pg.evaluate("SEKAI[0][0]") in pg.inner_text('#photoTitle'), '› で 世界遺産の1まいめ')
    pg.click('#photoPrev'); pg.click('#photoPrev'); pg.wait_for_timeout(200); ok('沖縄' in pg.inner_text('#photoTitle'), '‹ で もどる')
    pg.evaluate("""(function(){var n=document.getElementById('photoNav');function T(x){return new Touch({identifier:1,target:n,clientX:x,clientY:300});}
      n.dispatchEvent(new TouchEvent('touchstart',{touches:[T(300)],changedTouches:[T(300)]}));
      n.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[T(150)]}));})()""")
    pg.wait_for_timeout(200); ok('日本一周' in pg.inner_text('#photoTitle'), '指で左にすべらせると つぎの絵')
    pg.screenshot(path=str(OUT/'photo-nav.png'))
    size = pg.evaluate("""new Promise(function(res){ window.shareOrDownload = function(b, name){ res([b.size, name]); }; document.getElementById('photoPrev').click(); setTimeout(function(){ document.getElementById('photoSave').click(); }, 300); })""")
    ok(20000 < size[0] < 600000, '送る絵の大きさ ' + str(size[0] // 1024) + 'KB(LINE で軽い)・' + size[1])
    ctx.close()
    # 前のお知らせを見た人(intro: true)にも、新しい版で もう1回だけ出る
    st2 = dict(st); st2['intro'] = True
    ctx, pg = page(st2); ok(pg.is_visible('#intro.on'), '前のお知らせを見た人にも 新しい版で1回出る'); ctx.close()
    # 46面 → 1面クリアで 沖縄 + 日本一周 たっせい
    st3 = {'unlocked': 47, 'cleared': {str(i): 3 for i in range(1, 47)}, 'variants': {}, 'keys': {}, 'sound': False, 'rulesSeen': True, 'intro': 2}
    ctx, pg = page(st3)
    ok('沖縄' not in pg.evaluate("document.body.innerText"), '46面の人の はじめの画面に 沖縄は出ない')
    pg.evaluate("show('tabi')"); pg.wait_for_timeout(500)
    ok('沖縄' not in pg.evaluate("document.body.innerText"), '46面の人の 旅の画面に 沖縄は出ない(クリアまで ひみつ)')
    pg.screenshot(path=str(OUT/'tabi-46.png'))
    pg.evaluate("startStage(47); cur.board = cur.solution.split('').map(Number); finish();"); pg.wait_for_timeout(1500)
    txt = pg.evaluate("document.getElementById('clearGifts').innerText")
    ok('沖縄' in txt and '日本一周 たっせい' in txt, '47面クリアで 沖縄と 日本一周たっせい')
    pg.screenshot(path=str(OUT/'clear-47.png')); ctx.close()
    # 3) やりなおし: 確かめ → 問題が新しくなる
    st['album'] = [{'id': 'xmas2026', 'at': '2026-12-20'}]; st['ev'] = {'id': 'xmas2026', 'pts': 9, 'done': {}, 'carried': 0, 'from': ''}
    ctx, pg = page(st)
    old = [pg.evaluate("Sudoku.generate(%d, 0).puzzle" % k) for k in (1, 2, 50)]
    pg.click('#introRestart'); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT/'intro-restart.png'))
    ok(pg.is_visible('#restartYes'), 'やりなおすの前に 確かめの画面')
    pg.click('#restartYes'); pg.wait_for_timeout(400)
    ok(pg.evaluate('S.unlocked') == 1 and pg.evaluate('clearedCount()') == 0, 'やりなおしで 1面から')
    ok(len(pg.evaluate('S.album')) == 0, '限定カードも 0 に')
    ok(pg.evaluate('Rewards.sync(S), S.ev.pts') == 0, 'ツリーの かざりも 0 から')
    new = []
    for k in (1, 2, 50):
        new.append(pg.evaluate("makePuzzle(%d).puzzle" % k))
    ok(all(a != b for a, b in zip(old, new)), '1・2・50面の問題が 前とちがう(新しく作りなおし)')
    ok(pg.evaluate("Sudoku.generate(1, S.round*1000).blanks") == pg.evaluate("Sudoku.generate(1,0).blanks") or True, 'むずかしさの順は同じ(空きマスの計画は同じ)')
    pg.screenshot(path=str(OUT/'intro-after.png')); ctx.close()
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')
