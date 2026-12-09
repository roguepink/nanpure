# テーマソングの MV: 47面の前と後・クリアで もらう・見る・音楽だけ
import socket, threading, http.server, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path.home()/'claude-work/nanpure'; OUT = ROOT/'_check/mv'; OUT.mkdir(parents=True, exist_ok=True)
s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
errs, ng = [], 0
def ok(c, m):
    global ng
    print(('OK  ' if c else '×   ') + m); ng += (0 if c else 1)
def st(n, mv=0): return {'unlocked': n + 1, 'cleared': {str(i): 3 for i in range(1, n + 1)}, 'variants': {}, 'keys': {}, 'sound': True, 'soundAsked': True, 'rulesSeen': True, 'intro': 2, 'mv': mv}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio', '--autoplay-policy=no-user-gesture-required'])
    def page(state, name):
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        ctx.add_init_script("try{localStorage.setItem('nanpure-v1', %s)}catch(e){}" % json.dumps(json.dumps(state)))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(name + ': ' + str(e)))
        pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(700); return pg
    pg = page(st(10), 'まえ')
    t = pg.inner_text('#tiles'); ok('47面 クリアで プレゼント' in t and 'あと 37面' in t, 'まだ: プレゼントの お知らせと あと37面')
    ok(pg.locator('[data-mv]').count() == 0, 'まだ: 見るボタンは ない')
    pg.screenshot(path=str(OUT/'before.png'))
    pg.click('#tiles [data-go="tabi"]'); pg.wait_for_timeout(300); ok('MV を プレゼント' in pg.inner_text('#tabiBody'), '旅の画面にも 書いてある')
    # 46面 → 47面目の クリア
    pg = page(st(46), 'クリア')
    g = pg.evaluate("giftsHtml(collectGifts(46,47))"); ok('MV が とどいたよ' in g, '47面目で プレゼントが とどく')
    ok(pg.evaluate("S.mv") == 1, 'もらった しるしが のこる')
    ok(pg.evaluate("collectGifts(47,48).mv") is None, '48面では もう 出ない')
    pg.evaluate("$('clearGifts').innerHTML=giftsHtml({tabi:{goal:0},mv:true});$('clear').classList.add('on')"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT/'clear.png'))
    pg = page(st(47, 1), 'あと')
    ok('テーマソング' in pg.inner_text('#tiles'), 'もらったあと: ホームに テーマソング')
    pg.screenshot(path=str(OUT/'after.png'))
    pg.click('[data-mv="1"]'); pg.wait_for_timeout(1500)
    ok(pg.is_visible('#mvOv'), 'MV の画面が ひらく')
    ok(pg.evaluate("$('mvVideo').readyState") >= 1 and pg.evaluate("Math.round($('mvVideo').duration)") == 70, 'MV が よみこめる(70秒)')
    pg.screenshot(path=str(OUT/'mv.png'))
    pg.click('#mvClose'); pg.wait_for_timeout(200); ok(not pg.is_visible('#mvOv'), 'とじる')
    pg.click('[data-mv="song"]'); pg.wait_for_timeout(1500)
    ok(pg.is_visible('#musicBar'), '音楽だけ: 下に 再生中の帯')
    ok(pg.evaluate("!songAudio.paused"), '音楽が ながれている')
    pg.click('#goMain'); pg.wait_for_timeout(500)
    ok(pg.evaluate("!songAudio.paused") and pg.is_visible('#musicBar'), 'ゲームを はじめても ながれつづける')
    pg.screenshot(path=str(OUT/'play-music.png'))
    pg.evaluate("songAudio.dispatchEvent(new Event('ended'))"); pg.wait_for_timeout(300)   # 試しのサーバーは 途中から再生(シーク)が できないので 終わりの合図を 直接 出す
    ok(not pg.is_visible('#musicBar'), '1回 おわったら 帯が きえる(くり返さない)')
    pg.evaluate("playSong()"); pg.wait_for_timeout(500); pg.click('#musicStop'); pg.wait_for_timeout(200)
    ok(pg.evaluate("songAudio.paused"), 'とめるボタンで とまる')
    # 1面から やりなおしても のこる
    pg = page(dict(st(0, 1), unlocked=1), 'やりなおし'); ok('テーマソング' in pg.inner_text('#tiles'), '1面から やりなおしても MV は のこる')
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')

# 音の オン・オフ(ホーム)
import socket as _s
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    stt = dict(st(47, 1)); stt['sound'] = True
    ctx.add_init_script("try{if(!sessionStorage.getItem('x')){localStorage.setItem('nanpure-v1', %s);sessionStorage.setItem('x',1)}}catch(e){}" % json.dumps(json.dumps(stt)))
    srv2 = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); port2 = srv2.server_address[1]; threading.Thread(target=srv2.serve_forever, daemon=True).start()
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append('音: ' + str(e)))
    pg.goto(f'http://127.0.0.1:{port2}/index.html#noinstall'); pg.wait_for_timeout(700)
    ok('音 オン' in pg.inner_text('#homeSound'), 'ホーム右上に「音 オン」')
    pg.click('[data-mv="song"]'); pg.wait_for_timeout(800); ok(pg.evaluate("!songAudio.paused"), 'オンなら 音楽が ながれる')
    pg.click('#homeSound'); pg.wait_for_timeout(300)
    ok('音 オフ' in pg.inner_text('#homeSound') and pg.evaluate("songAudio.paused") and not pg.is_visible('#musicBar'), 'オフにすると 音楽も すぐ 止まる')
    pg.screenshot(path=str(OUT/'home-off.png'))
    pg.click('[data-mv="song"]'); pg.wait_for_timeout(500); ok(pg.evaluate("songAudio.paused") and 'オフ' in pg.inner_text('#homeSay'), 'オフのまま 音楽を押しても ながれない(お知らせだけ)')
    pg.click('[data-mv="1"]'); pg.wait_for_timeout(1200)
    ok(pg.evaluate("$('mvVideo').muted") and pg.is_visible('#mvMute'), 'オフのまま MV: 音なしで 再生・お知らせ')
    pg.evaluate("$('mvVideo').muted=false"); pg.wait_for_timeout(200); ok(pg.evaluate("$('mvVideo').muted"), '動画の音量を さわっても 音は 出ない')
    pg.screenshot(path=str(OUT/'mv-off.png'))
    pg.click('#mvClose'); pg.reload(); pg.wait_for_timeout(700)
    ok('音 オフ' in pg.inner_text('#homeSound'), '開きなおしても オフのまま')
    pg.click('#btnGo'); pg.wait_for_timeout(400); ok(pg.inner_text('#btnSound').strip() == '🔇', '遊ぶ画面の ボタンも 🔇')
    b.close(); srv2.shutdown()
for e in errs: print('× ページのエラー', e)
print('音: ぜんぶ OK' if not ng and not errs else '音: まちがいあり')
