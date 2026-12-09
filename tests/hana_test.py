# 花うらない: ひらく・前後の日・たんじょう日・送る絵の大きさ
import socket, threading, http.server, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path.home()/'claude-work/nanpure'; OUT = ROOT/'_check/hana'; OUT.mkdir(parents=True, exist_ok=True)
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
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    ctx.add_init_script("Date.prototype._x=1;")
    st = {'unlocked': 5, 'cleared': {str(i): 3 for i in range(1, 5)}, 'variants': {}, 'keys': {}, 'sound': False, 'rulesSeen': True, 'intro': 2}
    ctx.add_init_script("try{localStorage.setItem('nanpure-v1', %s)}catch(e){}" % json.dumps(json.dumps(st)))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{port}/index.html#noinstall'); pg.wait_for_timeout(700)
    ok('花うらない' in pg.inner_text('#tiles'), 'ホームに 花うらないの ボタン')
    pg.click('#tiles [data-go="hana"]'); pg.wait_for_timeout(800)
    import datetime; t = datetime.date.today()
    ok(f'{t.month}月{t.day}日' in pg.inner_text('#hanaBody'), 'きょうの日付の花が出る')
    name = pg.evaluate("HANA[hanaToday()][2]"); ok(name in pg.inner_text('#hanaBody'), 'きょうの花: ' + name)
    # 見本の文を入れて 見た目を見る(本物の文は 係が書いている)
    pg.evaluate("HANA[hanaAt][4]='一年中みどりを絶やさない松は、変わらない元気と、長く続く幸せのしるし。';HANA[hanaAt][5]='新しい流れが、静かに、でも力強く始まる日です。松が冬の寒さの中でもみどりを保つように、あなたの中には、どんなときもぶれない強さがあります。今日は「これからやってみたいこと」をひとつ、心に決めてみましょう。大きな目標でなくてかまいません。小さな一歩が、時間をかけて大きな実りになっていくはずです。';HANA[hanaAt][6]='朝いちばんに、深呼吸をひとつ';HANA[hanaAt][7]='赤';renderHana()")
    pg.screenshot(path=str(OUT/'hana-today.png'), full_page=False)
    pg.click('#hanaNext'); pg.wait_for_timeout(200); ok('次の日' and pg.evaluate("hanaAt") == (pg.evaluate("hanaToday()") + 1) % 366, '次の日へ')
    ok(pg.is_visible('#hanaBack'), 'きょうに もどるボタンが出る')
    pg.click('#hanaBack'); pg.wait_for_timeout(200); ok(pg.evaluate("hanaAt") == pg.evaluate("hanaToday()"), 'きょうに もどる')
    pg.select_option('#hanaM', '2'); pg.select_option('#hanaD', '29'); pg.click('#hanaGo'); pg.wait_for_timeout(200)
    ok('2月29日' in pg.inner_text('#hanaBody'), 'たんじょう日: 2月29日も 見られる')
    pg.select_option('#hanaM', '2'); pg.select_option('#hanaD', '31'); pg.click('#hanaGo'); pg.wait_for_timeout(200)
    ok('2月29日' in pg.inner_text('#hanaBody'), '2月31日は ないので そのまま')
    pg.select_option('#hanaM', '1'); pg.select_option('#hanaD', '1'); pg.click('#hanaGo'); pg.wait_for_timeout(200)
    pg.evaluate("HANA[hanaAt][4]='一年中みどりを絶やさない松は、変わらない元気と、長く続く幸せのしるし。';HANA[hanaAt][5]='新しい流れが、静かに、でも力強く始まる日です。松が冬の寒さの中でもみどりを保つように、あなたの中には、どんなときもぶれない強さがあります。今日は「これからやってみたいこと」をひとつ、心に決めてみましょう。大きな目標でなくてかまいません。小さな一歩が、時間をかけて大きな実りになっていくはずです。まわりの人にも、あたたかい言葉をひとつ。それが福を呼びこむ合図になります。';renderHana()")
    got = pg.evaluate("""new Promise(function(res){ window.shareOrDownload=function(b,n){ var u=URL.createObjectURL(b); res([b.size,n,u]); }; document.getElementById('hanaShare').click(); })""")
    ok(30000 < got[0] < 600000, '送る絵 ' + str(got[0] // 1024) + 'KB ' + got[1])
    data = pg.evaluate("""fetch(%s).then(r=>r.arrayBuffer()).then(a=>Array.from(new Uint8Array(a)))""" % json.dumps(got[2]))
    open(OUT/'share.jpg', 'wb').write(bytes(data))
    b.close()
srv.shutdown()
for e in errs: print('× ページのエラー', e)
print('ぜんぶ OK' if not ng and not errs else 'まちがいあり')
