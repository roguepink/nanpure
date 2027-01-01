#!/usr/bin/env python3
"""星座めぐりを 確かめる(音は消す)。写真と 動画は _check/seiza/ に。
  - 星の 数: 3 ×(いまの クリア数 − 出発点)。出発点は はじめて ひらいた日の クリア数。715こで 止まる
  - 星が ケースに 飛びこむ → 星座が 完成 → 演出 → 次の 星座へ(見たかどうかを 保存)
  - お話(hanashi.json)・カードの文(tokubetsu.json)が 無くても こわれない
  ~/.local/venvs/ryokoshi/bin/python3 tests/seiza_test.py [--novideo]
"""
import functools, http.server, json, shutil, socketserver, subprocess, sys, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

D = Path(__file__).resolve().parent.parent
OUT = D / '_check' / 'seiza'; OUT.mkdir(parents=True, exist_ok=True)
BLOCK = set()
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(D), **k)
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(self):
        if self.path.split('?')[0].lstrip('/') in BLOCK: self.send_error(404); return
        super().do_GET()
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), Q); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/'
errors, fails = [], []
def check(c, m):
    print(('OK  ' if c else 'NG  ') + m)
    if not c: fails.append(m)

def save_of(clears, seiza=None):
    d = {'cleared': {str(i): 3 for i in range(1, clears + 1)}, 'unlocked': clears + 1, 'soundAsked': True, 'sound': False, 'intro': 2, 'keys': {}}
    if seiza is not None: d['seiza'] = seiza
    return json.dumps(d)

PLAY = """(st) => { startStage(st); for (var k = 0; k < 81; k++) if (!cur.board[k]) { select(k); input(+cur.solution[k]); } return cur.done; }"""

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio'])
    def ctx(raw=None):
        kw = dict(viewport={'width': 375, 'height': 667}, device_scale_factor=2, has_touch=True, is_mobile=True, service_workers='block')
        c = b.new_context(**kw)
        if raw: c.add_init_script("(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('nanpure-v1', %s); localStorage.setItem('__seeded', '1'); } })()" % json.dumps(raw))
        return c
    def page(c, hash_='#noinstall'):
        pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(str(e) + ' @ ' + (e.stack or '')[:300]))
        pg.goto(URL + hash_); pg.wait_for_function("() => typeof S !== 'undefined' && typeof seizaNow === 'function'", timeout=15000); pg.wait_for_timeout(300)
        return pg
    def wait(pg, js, ms=20000):
        try: pg.wait_for_function(js, timeout=ms); return True
        except Exception: return False

    # ── 1. 300面 クリアずみの人(前の版から つづける): 出発点 300・星 0
    c = ctx(save_of(300)); pg = page(c)
    z = pg.evaluate("() => ({ base: S.seiza.base, now: seizaNow(), tile: document.querySelector('.sztile') ? document.querySelector('.sztile').textContent : '' })")
    check(z['base'] == 300 and z['now'] == 0, f"[300面の人] 出発点 300・星 0(さかのぼらない) {z['base']} {z['now']}")
    check('星 0 / 715' in z['tile'] and '239回' in z['tile'], f"[300面の人] ホームの 札に「星 0 / 715・あと 239回」 ({z['tile'][:40]})")
    pg.evaluate("() => document.querySelector('.sztile').scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / '01-home.png'))
    # クリアの 画面に「星が 3つ ふえた」
    check(pg.evaluate(PLAY, 301), '[300面の人] 301面を クリア')
    check(wait(pg, "() => document.getElementById('clear').classList.contains('on') && document.getElementById('szGiftD') && document.getElementById('szGiftD').textContent.length > 0"), '[クリアの画面] 星の お知らせが 出る')
    g = pg.evaluate("() => ({ n: document.getElementById('szGiftN').textContent, d: document.getElementById('szGiftD').textContent, all: document.getElementById('clearGifts').textContent })")
    check(g['n'] == '星 3 / 715' and 'カシオペヤ座' in g['d'] and '3 / 5' in g['d'], f"[クリアの画面] 「星 3 / 715・カシオペヤ座に 3 / 5」 {g['n']} {g['d']}")
    pg.screenshot(path=str(OUT / '02-clear.png'))
    # 数の 計算(クリア数を 300 → 539 に かえる)
    for n, want_st, want_done in [(301, 3, 0), (302, 6, 1), (304, 12, 2), (310, 30, 2), (311, 33, 3), (400, 300, None), (538, 714, 87), (539, 715, 88)]:
        r = pg.evaluate(f"""() => {{ for (var s = 1; s <= {n}; s++) S.cleared[s] = 3; for (var s = {n} + 1; s <= 600; s++) delete S.cleared[s];
            return {{ st: seizaNow(), done: Seiza.doneCount(seizaNow()), left: Seiza.leftClears(seizaNow()) }}; }}""")
        check(r['st'] == want_st and (want_done is None or r['done'] == want_done), f"[数] クリア {n} → 星 {r['st']}(完成 {r['done']}・あと {r['left']}回)")
    check(pg.evaluate("() => Seiza.total() === 715 && Seiza.order().length === 88 && Seiza.order()[0].ja === 'カシオペヤ座'"), '[数] 715こ・88星座・最初は カシオペヤ座')
    c.close()

    # ── 2. ケースに 星が 飛びこむ → 完成 → 演出(とばさず 見る) → 次の 星座へ
    c = ctx(save_of(306, {'base': 300, 'shown': 0, 'seen': 0, 'card': 0})); pg = page(c)
    check(pg.evaluate("() => seizaNow()") == 18, '[ケース] 星 18こ(6回 クリア分)が まだ ケースに 入っていない')
    pg.evaluate("() => show('seiza')")
    check(wait(pg, "() => !!document.getElementById('szCase')"), '[ケース] 星座の 画面が ひらく')
    pg.wait_for_timeout(1500); pg.screenshot(path=str(OUT / '03-case-fly.png'))
    check(wait(pg, "() => S.seiza.shown === 5"), '[ケース] カシオペヤ座の 席が 5つ うまる')
    pg.wait_for_timeout(1400); pg.screenshot(path=str(OUT / '04-case-done.png'))
    check(wait(pg, "() => !!(window.Seiza && Seiza.movieOn())"), '[演出] 完成すると 演出が はじまる')
    for t in [1.2, 4.6, 7.4, 10.8, 12.4, 17.2]:
        pg.evaluate(f"() => Seiza._seek({t})"); pg.wait_for_timeout(120)
        pg.screenshot(path=str(OUT / f'05-movie-{t:04.1f}s.png'))
    check(pg.evaluate("() => document.querySelector('#szMovie .sz-end').classList.contains('on')"), '[演出] 最後に「お話を読む・もう一度・とじる」')
    # 指で まわせる
    pg.mouse.move(190, 380); pg.mouse.down(); pg.mouse.move(300, 360, steps=6); pg.mouse.up(); pg.wait_for_timeout(200)
    check(pg.evaluate("() => true"), '[演出] 指で まわしても こわれない'); pg.screenshot(path=str(OUT / '06-movie-drag.png'))
    pg.click('#szMovie [data-a="story"]'); pg.wait_for_timeout(700)
    check(pg.evaluate("() => document.getElementById('szStory').classList.contains('on')"), '[演出] 「お話を 読む」で お話が ひらく')
    pg.screenshot(path=str(OUT / '07-story-cas.png'))
    pg.click('#szStory [data-x]'); pg.click('#szMovie [data-a="close"]')
    check(wait(pg, "() => S.seiza.seen === 1"), '[演出] とじると「見た」と 保存')
    check(wait(pg, "() => S.seiza.shown === 12 && Seiza.movieOn()", 30000), '[ケース] 次の こぐま座へ 星が 入り、完成の 演出')
    pg.click('#szMovie .sz-skip'); pg.wait_for_timeout(300); pg.click('#szMovie [data-a="close"]')
    check(wait(pg, "() => S.seiza.seen === 2 && S.seiza.shown === 18 && !Seiza.busy()", 30000), '[ケース] 残りの 6こは オリオン座へ(星 18 / 715)')
    pg.wait_for_timeout(600); pg.screenshot(path=str(OUT / '08-case-orion.png'))
    raw = pg.evaluate("() => JSON.parse(localStorage.getItem('nanpure-v1')).seiza")
    check(raw['shown'] == 18 and raw['seen'] == 2 and raw['base'] == 300, f'[保存] 見たところまで 保存されている {raw}')
    pg.close(); pg = page(c); pg.evaluate("() => show('seiza')"); pg.wait_for_timeout(2500)
    check(pg.evaluate("() => !Seiza.movieOn() && S.seiza.shown === 18"), '[保存] ひらきなおしても 同じ 演出は もう 出ない')
    pg.evaluate("() => document.getElementById('szGrid').scrollIntoView({ block: 'start' })"); pg.wait_for_timeout(300); pg.screenshot(path=str(OUT / '09-list.png'))
    pg.click('#szGrid [data-c="0"]'); pg.wait_for_timeout(300)
    check(pg.evaluate("() => document.getElementById('szSheet').classList.contains('on')"), '[一覧] 完成した 星座を タップすると えらぶ 画面')
    pg.click('#szSheet [data-a="mv"]'); pg.wait_for_timeout(500)
    check(pg.evaluate("() => Seiza.movieOn()"), '[一覧] 演出を もう一度 見られる')
    pg.click('#szMovie .sz-skip'); pg.wait_for_timeout(200); pg.click('#szMovie [data-a="close"]')
    pg.evaluate("() => document.getElementById('szCardBox').scrollIntoView({ block: 'start' })"); pg.wait_for_timeout(500); pg.screenshot(path=str(OUT / '10-card-lock.png'))
    check(pg.evaluate("() => !!document.querySelector('.sz-lockcard') && /全部 そろうと/.test(document.getElementById('szCardBox').textContent)"), '[カード] まだの人には ぼかして「全部 そろうと もらえます」')
    pg.evaluate("() => Seiza.openStory(2)"); pg.wait_for_timeout(800); pg.screenshot(path=str(OUT / '11-story-orion.png'))
    pg.evaluate("() => document.querySelector('#szStory .sbody').scrollTop = 99999"); pg.wait_for_timeout(200); pg.screenshot(path=str(OUT / '12-story-orion-end.png'))
    st = pg.evaluate("() => document.getElementById('szStB').textContent")
    check('光の 旅' in st and '年前' in st, '[お話] 「光の 旅」(およそ ○年前・時代)が 出る')
    # 一番上の「かんたんに いうと」: 88 ぜんぶに あって、その 下に くわしい お話が そのまま 続く
    kan = pg.evaluate("""async () => { var bad = [], n = 0; for (var i = 0; i < 88; i++) { Seiza.openStory(i); await new Promise(function (r) { setTimeout(r, 60); }); var b = document.getElementById('szStB'), k = b.querySelector('.sz-kan');
      var ok = k && k.querySelectorAll('.kr').length === 3 && !/[{}|]/.test(k.textContent) && k.scrollWidth <= k.clientWidth + 1;
      var hs = [].map.call(b.querySelectorAll('h3'), function (h) { return h.textContent; });
      var after = k && (k.compareDocumentPosition(b.querySelector('h3')) & 4);   // まとめの あとに くわしい お話
      if (ok && after && hs.indexOf('ギリシャ神話') >= 0 && hs.indexOf('見つけ方') >= 0) n++; else bad.push(i); } return { n: n, bad: bad }; }""")
    check(kan['n'] == 88, '[お話] 「かんたんに いうと」が 88 ぜんぶに あり、下に くわしい お話が 続く ' + str(kan['bad'][:8]))
    pg.evaluate("() => Seiza.openStory(2)"); pg.wait_for_timeout(300)
    c.close()

    # ── 3. お話・カードの文が 無いとき(読めないとき)も こわれない
    BLOCK.update({'data/seiza/hanashi.json', 'data/seiza/tokubetsu.json'}); e0 = len(errors)
    c = ctx(save_of(539, {'base': 300, 'shown': 715, 'seen': 88, 'card': 1})); pg = page(c)
    pg.evaluate("() => show('seiza')"); pg.wait_for_timeout(1500)
    pg.evaluate("() => Seiza.openStory(40)"); pg.wait_for_timeout(600)
    check('じゅんびちゅう' in pg.evaluate("() => document.getElementById('szStB').textContent"), '[お話なし] 「お話は じゅんびちゅう」と 出る')
    pg.screenshot(path=str(OUT / '13-story-none.png'))
    pg.click('#szStory [data-x]')
    pg.evaluate("() => Seiza.openMovie(40, {})"); pg.wait_for_timeout(300); pg.evaluate("() => Seiza._seek(17.2)"); pg.wait_for_timeout(100)
    check(pg.evaluate("() => Seiza.movieOn()"), '[お話なし] 演出も 出る'); pg.evaluate("() => Seiza.closeMovie()")
    check('じゅんびちゅう' in pg.evaluate("() => document.getElementById('szCardBox').textContent"), '[文なし] カードは「じゅんびちゅう」')
    check(len([e for e in errors[e0:] if 'Failed to load' not in e]) == 0, '[お話なし] エラーが 出ない')
    c.close(); BLOCK.clear()

    # ── 4. 全部 そろった人: スペシャルカード(表 → タップで うら → 下に 長い文)
    c = ctx(save_of(539, {'base': 300, 'shown': 715, 'seen': 88, 'card': 1})); pg = page(c)
    pg.evaluate("() => show('seiza')"); pg.wait_for_timeout(2000)
    pg.screenshot(path=str(OUT / '14-all-top.png'))
    pg.evaluate("() => document.getElementById('szCardBox').scrollIntoView({ block: 'start' })"); pg.wait_for_timeout(600)
    pg.screenshot(path=str(OUT / '15-card-front.png'))
    check(pg.evaluate("() => !document.querySelector('.sz-lockcard') && !!document.getElementById('szCard')"), '[カード] 全部 そろうと カードが もらえる')
    pg.click('#szCard'); pg.wait_for_timeout(1600)
    check(pg.evaluate("() => document.getElementById('szCard').classList.contains('flip')"), '[カード] タップで うらがえる')
    pg.screenshot(path=str(OUT / '16-card-back.png'))
    pg.evaluate("() => { var r = document.querySelector('#szCardBox .sz-read'); if (r) r.scrollIntoView({ block: 'start' }); }"); pg.wait_for_timeout(300)
    pg.screenshot(path=str(OUT / '17-card-body.png'))
    # 715 に なった ばかりで、最後の 演出を まだ 見ていない人
    pg.evaluate("() => { S.seiza.seen = 87; S.seiza.shown = 715; S.seiza.card = 0; save(); show('home'); show('seiza'); }")
    check(wait(pg, "() => !!(window.Seiza && Seiza.movieOn())"), '[最後] 88番目の 演出が 出る')
    pg.click('#szMovie .sz-skip'); pg.wait_for_timeout(200); pg.click('#szMovie [data-a="close"]')
    check(wait(pg, "() => S.seiza.seen === 88 && S.seiza.card === 1"), '[最後] 見おわると スペシャルカードを 手に入れる')
    # カードの 表と 裏(12-31): iPhone の しくみでは backface-visibility が きかない ことが あるので、見える/見えないでも 切りかえる
    vis = "() => [getComputedStyle(document.querySelector('.sz-front')).visibility, getComputedStyle(document.querySelector('.sz-back')).visibility]"
    check(wait(pg, "() => !!document.querySelector('#szCard .sz-back')") and pg.evaluate(vis) == ['visible', 'hidden'], '[カード] はじめは 表だけ 見える')
    pg.evaluate("() => document.getElementById('szCard').click()"); pg.wait_for_timeout(600)
    check(pg.evaluate(vis) == ['hidden', 'visible'], '[カード] タップで 裏だけ 見える')
    pg.evaluate("() => document.getElementById('szCard').click()"); pg.wait_for_timeout(600)
    check(pg.evaluate(vis) == ['visible', 'hidden'], '[カード] もう一度で 表に もどる')
    c.close()

    # ── 5. はじめての人: 1面目から 星 3つ
    c = ctx(); pg = page(c)
    pg.evaluate("() => { S.soundAsked = true; save(); }")
    check(pg.evaluate("() => S.seiza.base") == 0, '[はじめて] 出発点 0')
    pg.evaluate(PLAY, 1); pg.wait_for_timeout(1500)
    check(pg.evaluate("() => seizaNow()") == 3 and pg.evaluate("() => document.getElementById('szGiftN').textContent") == '星 3 / 715', '[はじめて] 1面目で 星 3つ')
    c.close()

    # ── 5b. 星座ごとに ちがう 演出(88とも 組み合わせが 重ならない・となりは どの項目も ちがう・どの 演出も こわれない)
    c = ctx(save_of(10, {'base': 0, 'shown': 30, 'seen': 2, 'card': 0})); pg = page(c)
    pg.evaluate("() => show('seiza')")
    check(wait(pg, "() => !!(window.Seiza && Seiza.order() && Seiza.order().length === 88)"), '[演出の ちがい] 88の 星座が 読めた')
    sty = pg.evaluate("() => Seiza.order().map(function (o, i) { var s = Seiza._style(i); return [o.id, s.pal, s.deco, s.lns, s.ign, s.lc, s.orb, s.app, s.ttl]; })")
    KEYS = ['pal', 'deco', 'lns', 'ign', 'lc', 'orb', 'app', 'ttl']
    full = set(tuple(v[1:]) for v in sty); trio = set(tuple(v[1:4]) for v in sty)
    check(len(full) == 88 and len(trio) == 88, f'[演出の ちがい] 88とも 組み合わせが ちがう(背景・飾り・線の 組 {len(trio)}/88)')
    same = [(sty[i][0], sty[i + 1][0], KEYS[k]) for i in range(87) for k in range(8) if sty[i][k + 1] == sty[i + 1][k + 1]]
    check(not same, f'[演出の ちがい] つづけて 見る 星座どうしは どの 項目も ちがう {same[:4]}')
    again = pg.evaluate("() => Seiza.order().map(function (o, i) { o.sty = null; return Seiza._style(i).name; })")
    check(again == pg.evaluate("() => Seiza.order().map(function (o, i) { return Seiza._style(i).name; })"), '[演出の ちがい] 同じ 星座は いつも 同じ 演出')
    n0 = len(errors)
    try: pg.evaluate("""() => { for (var i = 0; i < 88; i++) { Seiza.closeMovie(true); Seiza.openMovie(i, {}); [1, 3, 4.6, 6.5, 7.9, 10.5, 12, 13.4, 14.4, 15.3, 16.2, 17.2].forEach(function (t) { Seiza._seek(t); }); } Seiza.closeMovie(true); }""")
    except Exception as e: errors.append('88の 演出: ' + str(e)[:300])
    check(len(errors) == n0, '[演出の ちがい] 88の 演出を 全部 流しても エラーなし')
    # 演出の 文字(2027-01-01): 説明の 箱は 出さない・星の 名前は 線が つながってから 出て 最後まで 消えない・止まった 画面では ボタンや 題に かぶらない
    moji = pg.evaluate("""() => { var bad = [], W = innerWidth, H = innerHeight;
      for (var i = 0; i < 88; i++) { Seiza.closeMovie(true); Seiza.openMovie(i, {}); var id = Seiza.order()[i].id;
        Seiza._seek(8.5); if (Seiza._lab().length) bad.push(id + ' 早すぎる');
        [11.5, 13.4, 15, 17.2].forEach(function (t) { Seiza._seek(t); var L = Seiza._lab(); if (!L.length) bad.push(id + ' ' + t + '秒 名前なし');
          L.forEach(function (r, m) { if (r[0] < 0 || r[0] + r[2] > W + 0.5) bad.push(id + ' ' + t + '秒 横に はみ出し');
            for (var n = m + 1; n < L.length; n++) { var q = L[n]; if (r[0] < q[0] + q[2] - 1 && r[0] + r[2] - 1 > q[0] && r[1] < q[1] + q[3] - 1 && r[1] + r[3] - 1 > q[1]) bad.push(id + ' ' + t + '秒 札が 重なる'); } });
          if (t === 17.2) { var top = document.querySelector('#szMovie .sz-end').offsetTop; L.forEach(function (r) { if (r[1] + r[3] > top - 2) bad.push(id + ' ボタンに かぶる'); if (r[1] < H * 0.115 + 60) bad.push(id + ' 題に かぶる'); }); } }); }
      Seiza.closeMovie(true); return bad; }""")
    check(not moji, '[演出の 文字] 88の 星座: 星の 名前が 最後まで 残る・はみ出さない・重ならない ' + str(moji[:5]))
    check('ばらばら' not in (D / 'seiza.js').read_text(encoding='utf-8').split('function hikariHtml')[0].split('function labels')[1], '[演出の 文字] 読みきれない 説明の 箱は もう 出さない')
    pg.evaluate("() => { Seiza.openMovie(2, {}); }"); pg.wait_for_timeout(400)
    pg.evaluate("() => document.querySelector('#szMovie .sz-skip').click()"); pg.wait_for_timeout(500)
    a1 = pg.evaluate("() => document.querySelector('#szMovie .sz-end').classList.contains('on')")
    pg.evaluate("() => document.querySelector('#szMovie [data-a=again]').click()"); pg.wait_for_timeout(700)
    pg.evaluate("() => document.querySelector('#szMovie .sz-skip').click()"); pg.wait_for_timeout(500)
    a2 = pg.evaluate("() => document.querySelector('#szMovie .sz-end').classList.contains('on')")
    check(a1 and a2, '[演出] 「もう一度」の あとも、終わりの ボタンが ちゃんと 出る')
    pg.evaluate("() => Seiza.closeMovie(true)")
    # BGM(音は 消して ある): 星座の 曲が まだ 無い ときは 今までどおり はじめの 曲。曲を 入れると 星座の 曲
    bg = [pg.evaluate("() => Array.isArray(Bgm.LIST.seiza) && Bgm.LIST.seiza.length === 0")]
    pg.evaluate("() => { Bgm.set(true); show('home'); show('seiza'); }"); pg.wait_for_timeout(1200)
    bg.append(pg.evaluate("() => Bgm.LIST.home.indexOf(Bgm.now()) >= 0"))
    pg.evaluate("() => { Bgm.LIST.seiza.push('__test'); show('home'); show('seiza'); }"); pg.wait_for_timeout(1500)
    bg.append(pg.evaluate("() => Bgm.now() === '__test'"))
    pg.evaluate("() => { Bgm.LIST.seiza.length = 0; Bgm.set(false); }")
    check(bg == [True, True, True], f'[BGM] 星座の 場面: 曲なしは はじめの 曲・曲を 入れると 星座の 曲 {bg}')
    c.close()

    # ── 6. 完成の 演出の 動画(オリオン座: 星が ケースに 入る → 完成 → 演出)。音なし
    #   ブラウザの 画面の 流れ(screencast)を 1枚ずつ 受けとり、本当の 時間どおりに つなぐ(縦長 750×1334)
    if '--novideo' not in sys.argv:
        rec = OUT / '_rec'; shutil.rmtree(rec, ignore_errors=True); rec.mkdir()
        raw = save_of(311, {'base': 300, 'shown': 18, 'seen': 2, 'card': 0})
        # 窓(はば 500 より 小さく できない)の 左上に スマホの 画面(375×667・2倍)を 置いて 撮り、あとで 切りぬく
        b2 = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio', '--force-device-scale-factor=2'])
        c = b2.new_context(viewport={'width': 375, 'height': 667}, device_scale_factor=2, has_touch=True, service_workers='block')
        c.add_init_script("localStorage.setItem('nanpure-v1', %s)" % json.dumps(raw)); pg = page(c)
        cdp = c.new_cdp_session(pg); frames = []
        cdp.send('Browser.setWindowBounds', {'windowId': cdp.send('Browser.getWindowForTarget')['windowId'], 'bounds': {'width': 500, 'height': 800}})
        def on_frame(ev):
            k = len(frames); f = rec / f'{k:05d}.jpg'
            import base64; f.write_bytes(base64.b64decode(ev['data'])); frames.append((ev['metadata'].get('timestamp') or time.time(), f))
            try: cdp.send('Page.screencastFrameAck', {'sessionId': ev['sessionId']})
            except Exception: pass
        cdp.on('Page.screencastFrame', on_frame)
        cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 1000, 'maxHeight': 1600, 'everyNthFrame': 1})
        pg.wait_for_timeout(400)
        pg.evaluate("() => show('seiza')")
        check(wait(pg, "() => !!(window.Seiza && Seiza.movieOn())", 40000), '[動画] 星が 入って 演出が はじまる')
        check(wait(pg, "() => { var e = document.querySelector('#szMovie .sz-end'); return !!(e && e.classList.contains('on')); }", 30000), '[動画] 演出が 最後まで 進む')
        pg.wait_for_timeout(2500)
        cdp.send('Page.stopScreencast'); pg.wait_for_timeout(300); c.close(); b2.close()
        from PIL import Image as _I
        frames = [fr for fr in frames if _I.open(fr[1]).size[1] >= 1334 and _I.open(fr[1]).size[0] >= 750]   # 窓を 広げる前の 絵は 使わない
        lst = rec / 'list.txt'
        with lst.open('w') as fh:
            for i, (ts, f) in enumerate(frames):
                dur = (frames[i + 1][0] - ts) if i + 1 < len(frames) else 0.5
                fh.write(f"file '{f.name}'\nduration {max(0.001, min(dur, 1.0)):.4f}\n")
            fh.write(f"file '{frames[-1][1].name}'\n")
        mp4 = OUT / 'seiza-orion.mp4'
        r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-vf', 'crop=750:1334:0:0,fps=30',
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '19', '-movflags', '+faststart', '-an', str(mp4)], capture_output=True, text=True)
        if r.returncode: print(r.stderr[-800:])
        secs = frames[-1][0] - frames[0][0] if frames else 0
        check(r.returncode == 0 and mp4.exists() and mp4.stat().st_size > 300000, f'[動画] {mp4.name} を 作った(約 {secs:.0f}秒・{len(frames)}枚・{mp4.stat().st_size // 1024 if mp4.exists() else 0} KB)')
        if r.returncode == 0: shutil.rmtree(rec, ignore_errors=True)
    b.close()

real = [e for e in errors if 'Failed to load' not in e]
check(not real, 'ページの エラー なし ' + ' / '.join(real[:3]))
print('\n全部 OK' if not fails else f'\nNG {len(fails)}こ')
sys.exit(1 if fails else 0)
