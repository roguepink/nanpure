#!/usr/bin/env python3
"""宝さがしマス と 庭 その2(たね・育つ・生きもの図鑑・季節)を 確かめる。音は消す。
  ~/.local/venvs/ryokoshi/bin/python3 tests/niwa2_test.py"""
import functools, http.server, socketserver, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).resolve().parent.parent
OUT = D / '_check' / 'niwa2'; OUT.mkdir(parents=True, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(D)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/#noinstall'
def fake(y, m, d): return "(() => { const T = Date.UTC(%d,%d,%d,3,0,0); const R = Date; class F extends R { constructor(...a){ super(...(a.length?a:[T])); } static now(){ return T; } } window.Date = F; })();" % (y, m - 1, d)
errors, fails = [], []
def check(c, m):
    print(('OK  ' if c else 'NG  ') + m)
    if not c: fails.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless=True, args=['--mute-audio'])
    def page(date=(2026, 12, 30), vw=390):
        ctx = b.new_context(viewport={'width': vw, 'height': 760}, device_scale_factor=2, has_touch=True, is_mobile=True)
        ctx.add_init_script(fake(*date))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(url); pg.wait_for_timeout(300); return ctx, pg

    # 1. 宝さがしマス: 光る マスが あり、正しく 埋めると たねを ひろう → クリアで たねの おしらせ
    ctx, pg = page()
    pg.evaluate("() => { S.soundAsked = true; S.sound = false; save(); startStage(1); }"); pg.wait_for_timeout(300)
    tr = pg.evaluate("() => cur.tr")
    check(1 <= len(tr) <= 2, f'1面目の 宝さがしマス {len(tr)}マス')
    check(pg.evaluate("() => document.querySelectorAll('#board .c.tr').length") == len(tr), '光る マスが 盤に 出る')
    check(pg.evaluate("() => pickTreasure(10, makePuzzle(10).puzzle).length") == 3, '10面ごとの がんばり面は 3マス')
    check(pg.evaluate("() => JSON.stringify(pickTreasure(7, makePuzzle(7).puzzle)) === JSON.stringify(pickTreasure(7, makePuzzle(7).puzzle))"), '同じ面なら いつも 同じ マス')
    pg.locator('#board').screenshot(path=str(OUT / 'board.png'))
    # 宝の マスを 先に 埋める
    i = tr[0]
    pg.evaluate(f"() => {{ select({i}); input(+cur.solution[{i}]); }}"); pg.wait_for_timeout(200)
    check(pg.evaluate("() => cur.trGot") == 1, '宝の マスを 埋めると たね 1こ')
    check(pg.evaluate(f"() => !cells[{i}].classList.contains('tr')"), '埋めた マスは もう 光らない')
    pg.evaluate("() => { for (var k = 0; k < 81; k++) if (!cur.board[k]) { select(k); input(+cur.solution[k]); } }"); pg.wait_for_timeout(1500)
    gifts = pg.inner_text('#clearGifts')
    check('たねを' in gifts and 'ひろった' in gifts, 'クリア画面に「たねを ひろったよ」')
    check(pg.evaluate("() => S.tane") == len(tr), f'たねが {len(tr)}こ たまる')
    pg.locator('#clear .card').first.screenshot(path=str(OUT / 'clear.png'))
    ctx.close()

    # 2. 今までの人(124面)が 新しい庭を はじめて 開く(冬)
    ctx, pg = page((2026, 12, 30))
    pg.evaluate("() => { S.soundAsked = true; for (var s = 1; s <= 124; s++) S.cleared[s] = 3; S.unlocked = 125; S.niwaSeen = 124; save(); show('niwa'); }"); pg.wait_for_timeout(600)
    body = pg.inner_text('#niwaBody')
    check('庭が 新しく なったよ' in body, 'はじめて 開くと「庭が 新しく なったよ」')
    check(pg.evaluate("() => S.tane") == 3, 'おためしの たね 3こ')
    nv = pg.evaluate("() => Object.keys(S.visit).length")
    check(nv >= 5, f'今までの分で 生きものが {nv}しゅるい 図鑑に のる')
    check(pg.evaluate("() => $('niwaWorld').classList.contains('fuyu')"), '12月は 冬の 庭')
    check(pg.evaluate("() => document.querySelectorAll('.kisetsu.fuyu i').length") == 14, '雪が 14こ')
    check(pg.evaluate("() => !Object.keys(S.visit).some(function (k) { var v = Niwa2.byKey(k); return v.s && v.s.indexOf('fuyu') < 0; })"), '冬に 来ない 生きものは のらない')
    pg.screenshot(path=str(OUT / 'niwa-fuyu-top.png'))
    pg.locator('#btnPlant').tap(force=True); pg.wait_for_timeout(900)
    check(pg.evaluate("() => S.plants.length") == 3 and pg.evaluate("() => S.tane") == 0, 'たねを 植えると 3こ 植わる')
    check(pg.evaluate("() => document.querySelectorAll('#niwaWorld .pl.s0').length") == 3, '植えたばかりは 芽(🌱)')
    pg.locator('#niwaWrap').screenshot(path=str(OUT / 'niwa-planted.png'))
    # 3面 クリアしたら 育つ
    pg.evaluate("() => { for (var s = 125; s <= 127; s++) S.cleared[s] = 3; save(); show('niwa'); }"); pg.wait_for_timeout(500)
    check(pg.evaluate("() => document.querySelectorAll('#niwaWorld .pl.s2').length") == 3, '3面で 3こ とも 育つ')
    check(pg.evaluate("() => Niwa2.justGrown(S, 127).length") == 3, '127面目の クリアで「育ったよ」')
    pg.evaluate("() => { var w = $('niwaWrap'); w.scrollLeft = 1200; w.scrollTop = 200; }"); pg.wait_for_timeout(300)
    pg.locator('#niwaWrap').screenshot(path=str(OUT / 'niwa-grown.png'))
    pg.evaluate("() => $('niwaBody').querySelector('.zukan').scrollIntoView()"); pg.wait_for_timeout(200)
    pg.screenshot(path=str(OUT / 'zukan.png'))
    # 生きものを タップすると 名前
    if pg.evaluate("() => !!document.querySelector('[data-vi]')"):
        pg.evaluate("() => { var v = document.querySelector('[data-vi]'); v.scrollIntoView({block:'center', inline:'center'}); }"); pg.wait_for_timeout(200)
        pg.locator('[data-vi]').first.tap(force=True); pg.wait_for_timeout(300)
        check(pg.evaluate("() => !!document.querySelector('.vname')"), '生きものを タップすると 名前が 出る')
    ctx.close()

    # 3. 季節: 春・夏・秋
    for date, se in (((2027, 4, 10), 'haru'), ((2027, 7, 20), 'natsu'), ((2027, 10, 15), 'aki')):
        ctx, pg = page(date)
        pg.evaluate("() => { S.soundAsked = true; for (var s = 1; s <= 200; s++) S.cleared[s] = 3; S.unlocked = 201; S.niwaSeen = 200; S.niwa2 = 1; save(); show('niwa'); }"); pg.wait_for_timeout(500)
        check(pg.evaluate(f"() => $('niwaWorld').classList.contains('{se}')"), f'{date[1]}月は {se} の 庭')
        pg.locator('#niwaWrap').screenshot(path=str(OUT / f'niwa-{se}.png'))
        ctx.close()

    # 4. クリアで 新しい 生きものは 1回に 1しゅるい
    ctx, pg = page((2027, 7, 20))
    pg.evaluate("() => { S.soundAsked = true; for (var s = 1; s <= 200; s++) S.cleared[s] = 3; S.niwa2 = 1; S.visit = {}; save(); }")
    g = pg.evaluate("() => niwaClear(0, 200).vis.length")
    check(g == 1, 'クリア1回で 新しい 生きものは 1しゅるい')
    ctx.close()
    b.close()
print('エラー:', errors or 'なし')
sys.exit(1 if fails or errors else 0)
