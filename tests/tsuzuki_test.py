#!/usr/bin/env python3
"""「今まで遊んでいた人が、新しい版でも そのまま つづけられるか」を 確かめる(音は消す)。

  前の版(いま公開中 = main)を 取り出し、本物の 前の版で いろいろな 遊び方の 保存を 作る →
  同じ場所(同じ アドレス)で 新しい版に 入れかえて 開く → 前と 同じか 比べる。

  ~/.local/venvs/ryokoshi/bin/python3 tests/tsuzuki_test.py [前の版の フォルダ]
  (フォルダを 省くと、git の main を 取り出して 使う)
"""
import functools, http.server, json, socketserver, subprocess, sys, tempfile, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

NEW = Path(__file__).resolve().parent.parent
OUT = NEW / '_check' / 'tsuzuki'; OUT.mkdir(parents=True, exist_ok=True)
if len(sys.argv) > 1:
    OLD = Path(sys.argv[1])
else:
    OLD = Path(tempfile.mkdtemp(prefix='nanpure-old-'))
    subprocess.run(f'git -C "{NEW}" archive main | tar -x -C "{OLD}"', shell=True, check=True)

ROOT = {'dir': OLD}           # いま 配っている版(入れかえられる)
BLOCK = set()                 # わざと 読めなくする ファイル
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT['dir']), **k)
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(self):
        if self.path.split('?')[0].lstrip('/') in BLOCK: self.send_error(404); return
        super().do_GET()
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), H); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/'

def fake(y, m, d): return "(() => { const T = Date.UTC(%d,%d,%d,3,0,0); const R = Date; class F extends R { constructor(...a){ super(...(a.length?a:[T])); } static now(){ return T; } } window.Date = F; })();" % (y, m - 1, d)
errors, fails = [], []
RAWS = {}   # 前の版の 保存(iPhone と 同じ しくみでも 確かめる)
def check(c, m):
    print(('OK  ' if c else 'NG  ') + m)
    if not c: fails.append(m)

# 前の版・新しい版の どちらにも ある 数字(見た目の 進みぐあい)
METRICS = """() => ({ cleared: clearedCount(), tabi: tabiNow(), friends: friendsOwned(), unlocked: S.unlocked,
  stars: JSON.stringify(S.cleared), album: (S.album || []).length, ev: JSON.stringify(S.ev), hana: JSON.stringify(S.hanaGot),
  keys: Object.keys(S.keys || {}).length, round: S.round || 0, sound: S.sound, soundAsked: S.soundAsked,
  cur: S.cur ? JSON.stringify({ st: S.cur.stage, b: S.cur.board, n: S.cur.notes, m: S.cur.mistakes, h: S.cur.hints, d: S.cur.done }) : null,
  goMain: document.getElementById('goMain').textContent, goSub: document.getElementById('goSub').textContent })"""
RAW = "() => localStorage.getItem('nanpure-v1')"

# 前の版で 1面を 本当に 解く(まちがい・ヒントも 入れられる)
PLAY = """([st, miss, hints]) => { startStage(st);
  for (var k = 0; k < 81 && miss > 0; k++) if (!cur.board[k]) { select(k); input(((+cur.solution[k]) % 9) + 1); miss--; }
  for (var h = 0; h < hints; h++) hint();
  for (var k = 0; k < 81; k++) if (!cur.board[k]) { select(k); input(+cur.solution[k]); }
  document.getElementById('clear').classList.remove('on'); return cur.done; }"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless=True, args=['--mute-audio'])

    def ctx_at(date, sw=False):
        c = b.new_context(viewport={'width': 390, 'height': 760}, device_scale_factor=1, has_touch=True, is_mobile=True,
                          service_workers='allow' if sw else 'block')
        c.add_init_script(fake(*date)); return c
    def ctx_raw(raw, date=(2026, 12, 30)):   # 前の版の 保存を 入れた 端末
        c = ctx_at(date)
        c.add_init_script("(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('nanpure-v1', %s); localStorage.setItem('__seeded', '1'); } })()" % json.dumps(raw))
        return c
    def open_(c, ver, hash_='#noinstall'):
        ROOT['dir'] = OLD if ver == 'old' else NEW
        pg = c.new_page(); pg.on('pageerror', lambda e, v=ver: errors.append(f'{v}: {e}'))
        cdp = c.new_cdp_session(pg); cdp.send('Network.enable'); cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})   # ブラウザの 覚えを 使わない(版の 入れかえを 正しく 見るため)
        pg.goto(URL + hash_); pg.wait_for_function("() => typeof S !== 'undefined' && typeof show === 'function'", timeout=15000); pg.wait_for_timeout(300); return pg
    def tour(pg):   # ふつうの人が 見て回るように 画面を ひらく
        for s in ['map', 'tabi', 'event', 'niwa', 'seiza', 'home']:
            pg.evaluate(f"() => {{ try {{ show('{s}'); }} catch (e) {{ window.__err = String(e); }} }}"); pg.wait_for_timeout(150)
        return pg.evaluate("() => window.__err || ''")

    def compare(name, c, after_old=None):
        """前の版で 作った 保存を、新しい版で 開いて 比べる"""
        pg = open_(c, 'old'); tour(pg)
        if after_old: pg.evaluate(after_old)
        mo = pg.evaluate(METRICS); raw_old = pg.evaluate(RAW); pg.screenshot(path=str(OUT / f'{name}-old.png')); pg.close()
        pg = open_(c, 'new')
        mn0 = pg.evaluate(METRICS)
        err = tour(pg); mn = pg.evaluate(METRICS); raw_new = pg.evaluate(RAW)
        pg.evaluate("() => show('home')"); pg.wait_for_timeout(200); pg.screenshot(path=str(OUT / f'{name}-new.png'))
        check(not err, f'[{name}] 新しい版で どの画面も ひらける')
        for k in ['cleared', 'tabi', 'friends', 'unlocked', 'stars', 'album', 'ev', 'hana', 'keys', 'round', 'sound', 'soundAsked', 'cur', 'goMain', 'goSub']:
            check(mo[k] == mn0[k] == mn[k], f'[{name}] {k} が 前と 同じ ({str(mo[k])[:40]})')
        o, n = json.loads(raw_old or '{}'), json.loads(raw_new or '{}')
        lost = [k for k in o if k not in n]
        changed = [k for k in o if k in n and o[k] != n[k] and k not in ('niwaSeen',)]
        check(not lost, f'[{name}] 前の 保存の 項目が 1つも 消えていない {lost}')
        check(not changed, f'[{name}] 前の 保存の 中身が かわっていない {changed}')
        if raw_old: RAWS[name] = (raw_old, mo)
        if raw_old:
            bak = pg.evaluate("() => JSON.parse(localStorage.getItem('nanpure-v1-bak') || 'null')")
            check(bool(bak) and bak['data'] == raw_old, f'[{name}] 前の 保存の 写し(もしもの ため)が 残っている')
        return pg, mo

    # ── 1. はじめて 遊ぶ人
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'new')
    pg.evaluate("() => { S.soundAsked = true; save(); }")
    check(pg.evaluate(PLAY, [1, 0, 0]), '[はじめて] 1面を クリアできる')
    check(pg.evaluate("() => JSON.parse(localStorage.getItem('nanpure-v1')).cleared[1] === 3"), '[はじめて] クリアが 保存される')
    check(pg.evaluate("() => localStorage.getItem('nanpure-v1-bak') === null"), '[はじめて] 写しは 作らない(いらないので)')
    c.close()

    # ── 2. 面の 途中で やめた人(まちがい2・ヒント1、数字も 少し 入れてある)
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'old')
    pg.evaluate("() => { S.soundAsked = true; S.sound = false; save(); }")
    for st in [1, 2, 3]: pg.evaluate(PLAY, [st, 0, 0])
    pg.evaluate("""() => { startStage(4); var m = 2, f = 0;
      for (var k = 0; k < 81 && m > 0; k++) if (!cur.board[k]) { select(k); input(((+cur.solution[k]) % 9) + 1); m--; }
      hint(); for (var k = 0; k < 81 && f < 10; k++) if (!cur.board[k]) { select(k); input(+cur.solution[k]); f++; }
      toggleMemo(); for (var k = 80; k >= 0; k--) if (!cur.board[k]) { select(k); input(5); break; } toggleMemo(); show('home'); }""")
    pg.close()
    pg, mo = compare('途中', c)
    check(mo['goMain'] == 'つづける', '[途中] ホームの ボタンが「つづける」')
    pg.click('#btnGo'); pg.wait_for_timeout(400)
    st = pg.evaluate("() => ({ st: cur.stage, m: cur.mistakes, h: cur.hints, tr: cur.tr || null, onPlay: $('play').classList.contains('on') })")
    check(st['onPlay'] and st['st'] == 4 and st['m'] == 2 and st['h'] == 1, '[途中] 4面の つづきから(まちがい2・ヒント1 も そのまま)')
    check(json.loads(mo['cur'])['b'] == pg.evaluate("() => cur.board") and json.loads(mo['cur'])['n'] == pg.evaluate("() => cur.notes"), '[途中] 入れた数字と メモも そのまま')
    pg.evaluate("() => { for (var k = 0; k < 81; k++) if (!cur.board[k]) { select(k); input(+cur.solution[k]); } }"); pg.wait_for_timeout(1200)
    check(pg.evaluate("() => JSON.parse(localStorage.getItem('nanpure-v1')).cleared[4] === 2 && clearedCount() === 4"), '[途中] 4面を 最後まで 解くと クリアが 保存される(まちがい2+ヒント1 で ★2)')
    check(pg.evaluate("() => $('clear').classList.contains('on')"), '[途中] クリアの 画面が 出る')
    c.close()

    # ── 3. 40面 遊んだ人(クリスマスの ころに 遊び、年末に ひらく)
    c = ctx_at((2026, 12, 20)); pg = open_(c, 'old')
    pg.evaluate("() => { S.soundAsked = true; S.sound = true; save(); }")
    for st in range(1, 41): pg.evaluate(PLAY, [st, st % 4 == 0 and 1 or 0, st % 7 == 0 and 1 or 0])
    tour(pg); raw40 = pg.evaluate(RAW); pg.close(); c.close()
    # 同じ 保存を 年末の 日付で ひらく(前の版 → 新しい版)
    c2 = ctx_raw(raw40)
    pg, mo = compare('40面', c2)
    check(mo['cleared'] == 40, '[40面] 40面 クリアのまま')
    pg.evaluate(PLAY, [41, 0, 0]); pg.wait_for_timeout(300)
    m2 = pg.evaluate(METRICS)
    check(m2['cleared'] == 41 and json.loads(m2['stars'])['40'] == json.loads(mo['stars'])['40'], '[40面] 新しい版で 41面目を クリア(前の ★ も そのまま)')
    check(m2['album'] >= mo['album'], '[40面] 集めた 絵が へらない')
    pg.evaluate("() => show('niwa')"); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT / '40面-niwa.png'))
    c2.close()

    # ── 4. 300面 ぜんぶ クリアした人(世界遺産めぐり 完走)
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'old')
    pg.evaluate("() => { S.soundAsked = true; S.sound = false; S.intro = 2; for (var s = 1; s <= 300; s++) { S.cleared[s] = 1 + (s % 3); S.keys['k' + s] = 1; } S.unlocked = 301; save(); }")
    pg.close()
    pg, mo = compare('300面', c)
    check(mo['cleared'] == 300, '[300面] 300面 クリアのまま')
    c.close()

    # ── 5. ずっと前の版(6面で 1枚の ころ)から 久しぶりに ひらく人
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'old')
    pg.evaluate("() => { var d = { cleared: {}, unlocked: 151, soundAsked: true, sound: false, intro: 1 }; for (var s = 1; s <= 150; s++) d.cleared[s] = 2; localStorage.setItem('nanpure-v1', JSON.stringify(d)); }")
    pg.close()
    pg, mo = compare('ずっと前の版', c, after_old="() => { S.intro = 2; save(); }")
    check(mo['tabi'] == 25, f"[ずっと前の版] 旅の 絵はがきの 数が 同じ ({mo['tabi']}枚)")
    c.close()

    # ── 6. 1面から やりなおした人(2周目)
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'old')
    pg.evaluate("() => { S.soundAsked = true; S.intro = 2; for (var s = 1; s <= 60; s++) S.cleared[s] = 3; S.unlocked = 61; save(); S.round = 1; S.tabiBase = null; S.cleared = {}; S.unlocked = 1; S.variants = {}; S.cur = null; cur = null; S.niwaSeen = 0; S.ev = null; S.album = []; save(); }")
    for st in [1, 2, 3, 4, 5]: pg.evaluate(PLAY, [st, 0, 0])
    pg.close()
    pg, mo = compare('2周目', c)
    check(mo['round'] == 1 and mo['cleared'] == 5, '[2周目] 2周目の 5面 クリアのまま')
    a = pg.evaluate("() => JSON.stringify(makePuzzle(6).puzzle)"); pg.close()
    pg = open_(c, 'old'); check(a == pg.evaluate("() => JSON.stringify(makePuzzle(6).puzzle)"), '[2周目] 次に 出る問題も 前の版と 同じ'); pg.close()
    c.close()

    # ── 7. 庭の部品(niwa2.js)が 電波の具合で 読めなかったとき
    c = ctx_raw(raw40)
    BLOCK.add('niwa2.js'); errors_before = len(errors)
    pg = open_(c, 'new')
    check(pg.evaluate("() => Niwa2.stub === true"), '[読めない] 代わりの 部品で 動いている')
    err = tour(pg); check(not err, '[読めない] どの画面も ひらける(庭は 前の形)')
    check(pg.evaluate(PLAY, [41, 0, 0]) and pg.evaluate("() => JSON.parse(localStorage.getItem('nanpure-v1')).cleared[41] === 3"), '[読めない] クリアは ちゃんと 保存される')
    check(pg.evaluate("() => !JSON.parse(localStorage.getItem('nanpure-v1')).niwa2"), '[読めない] おためしの たねは まだ 配らない(読めたときに 配る)')
    pg.close(); BLOCK.clear()
    pg = open_(c, 'new'); tour(pg)
    v = pg.evaluate("() => ({ real: !Niwa2.stub, n: clearedCount(), n2: S.niwa2, tane: S.tane, tr: pickTreasure(41, makePuzzle(41).puzzle).length })")
    check(v['real'] and v['n'] == 41 and v['n2'] == 1 and v['tane'] == 3 + v['tr'], f"[読めない] 次に 読めたら 新しい庭に なり、クリアも 残っている(たね {v['tane']}こ = おためし3 + 読めない間に ひろった{v['tr']})")
    real_errs = [e for e in errors[errors_before:] if 'Failed to load' not in e]
    check(not real_errs, '[読めない] エラーで 止まらない')
    c.close()

    # ── 8. 保存が こわれていたとき(上書きする前に 別に 残す)
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'new')
    pg.evaluate("() => localStorage.setItem('nanpure-v1', '{\"cleared\":{\"1\":3')"); pg.close()
    pg = open_(c, 'new')
    check(pg.evaluate("() => localStorage.getItem('nanpure-v1-broken') === '{\"cleared\":{\"1\":3'"), '[こわれた保存] こわれた 保存を 別の名前で 残す')
    c.close()

    # ── 9. 端末の すきまが 足りないとき(写しを 消して、遊んだ分を 先に 保存)
    c = ctx_raw(raw40); pg = open_(c, 'new')
    pg.evaluate("""() => { var real = Storage.prototype.setItem, once = true;
      Storage.prototype.setItem = function (k, v) { if (k === 'nanpure-v1' && once && this.getItem('nanpure-v1-bak')) { once = false; var e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); }; }""")
    pg.evaluate(PLAY, [41, 0, 0])
    check(pg.evaluate("() => JSON.parse(localStorage.getItem('nanpure-v1')).cleared[41] === 3 && localStorage.getItem('nanpure-v1-bak') === null"), '[すきま不足] 写しを 消して クリアを 保存')
    c.close()

    # ── 10. ホーム画面に 入れて 使っている人(オフラインの しくみ)が 新しい版に 入れかわる
    c = ctx_at((2026, 12, 30), sw=True); pg = open_(c, 'old', '')
    pg.evaluate("() => navigator.serviceWorker.ready"); pg.wait_for_timeout(800)
    pg.evaluate("() => { S.soundAsked = true; S.sound = false; save(); }")
    for st in [1, 2, 3]: pg.evaluate(PLAY, [st, 0, 0])
    check(pg.evaluate("() => caches.keys()") == ['nanpure-v8'], '[ホーム画面] 前の版の しくみ(v8)で 動いている')
    ROOT['dir'] = NEW
    pg.reload(); pg.wait_for_timeout(1500); pg.reload(); pg.wait_for_timeout(1500)
    check(pg.evaluate("() => typeof Niwa2 !== 'undefined' && !Niwa2.stub"), '[ホーム画面] ひらきなおすと 新しい版に なる')
    SWV = __import__('re').search(r"VERSION = '([^']+)'", (NEW / 'sw.js').read_text()).group(1)
    check(pg.evaluate("() => caches.keys()") == [SWV], f'[ホーム画面] 古い 覚えは 捨てて 新しい しくみ({SWV})に')
    check(pg.evaluate("() => clearedCount()") == 3, '[ホーム画面] 3面 クリアのまま')
    c.set_offline(True); pg.reload(); pg.wait_for_timeout(1200)
    check(pg.evaluate("() => typeof Niwa2 !== 'undefined' && !Niwa2.stub && clearedCount() === 3"), '[ホーム画面] 電波が なくても 新しい版が ひらく')
    err = tour(pg); check(not err, '[ホーム画面] 電波なしで 庭も ひらける')
    c.close()

    # ── 11. もし 前の版に もどしたら(念のため): クリアは 消えない
    c = ctx_raw(raw40); pg = open_(c, 'new'); tour(pg); pg.evaluate(PLAY, [41, 0, 0]); pg.close()
    pg = open_(c, 'old'); tour(pg)
    check(pg.evaluate("() => clearedCount()") == 41, '[もどしたら] 前の版に もどしても 41面 クリアのまま')
    c.close()
    # ── 13. 星座めぐりの 出発点(12-31): はじめて ひらいた 日の クリア数から。勝手に かわらない
    SZ = "() => ({ base: S.seiza && S.seiza.base, now: seizaNow(), keep: JSON.parse(localStorage.getItem('nanpure-v1-seiza') || 'null'), saved: (JSON.parse(localStorage.getItem('nanpure-v1') || '{}').seiza || {}).base })"
    c = ctx_raw(raw40); pg = open_(c, 'new'); z = pg.evaluate(SZ)
    check(z['base'] == 40 and z['now'] == 0 and z['keep']['base'] == 40 and z['saved'] == 40, f"[星座] 40面の人は 出発点 40・星 0(さかのぼらない) {z}")
    pg.close(); pg = open_(c, 'new'); z = pg.evaluate(SZ)
    check(z['base'] == 40, '[星座] ひらきなおしても 出発点は 40 のまま')
    pg.evaluate(PLAY, [41, 0, 0]); z = pg.evaluate(SZ)
    check(z['base'] == 40 and z['now'] == 3, f"[星座] 41面目で 星が 3つ {z}")
    pg.close(); pg = open_(c, 'new'); z = pg.evaluate(SZ)
    check(z['base'] == 40 and z['now'] == 3, '[星座] ひらきなおしても 星 3つ・出発点 40')
    pg.evaluate("() => { window.save = function () {}; var b = JSON.parse(localStorage.getItem('nanpure-v1-bak')); localStorage.setItem('nanpure-v1', b.data); }")   # 写しから もどした(とじるときの 保存は 止める)
    pg.close(); pg = open_(c, 'new'); z = pg.evaluate(SZ)
    check(z['base'] == 40 and z['now'] == 0 and pg.evaluate("() => clearedCount()") == 40, f"[星座] 写し(nanpure-v1-bak)から もどしても 出発点は 40 のまま {z}")
    pg.evaluate(PLAY, [41, 0, 0]); z = pg.evaluate(SZ)
    check(z['now'] == 3, '[星座] もどしたあと 41面目で また 星 3つ')
    pg.evaluate("() => { S.seiza.base -= clearedCount(); S.round = (S.round || 0) + 1; S.cleared = {}; S.unlocked = 1; save(); seizaKeep(); }")
    pg.close(); pg = open_(c, 'new'); z = pg.evaluate(SZ)
    c0 = pg.evaluate("() => clearedCount()")
    check(z['now'] == 3 and c0 == 0, f"[星座] 1面から やりなおしても 星は そのまま {z}")
    c.close()
    c = ctx_at((2026, 12, 30)); pg = open_(c, 'new'); z = pg.evaluate(SZ)
    check(z['base'] == 0, '[星座] はじめての人は 出発点 0')
    pg.evaluate("() => { S.soundAsked = true; save(); }"); pg.evaluate(PLAY, [1, 0, 0]); z = pg.evaluate(SZ)
    check(z['now'] == 3 and z['saved'] == 0, '[星座] はじめての人は 1面目から 星 3つ')
    c.close()
    b.close()

    # ── 12. iPhone と 同じ しくみ(Safari の中身)でも、前の版の 保存が 同じに 見えるか
    wk = p.webkit.launch()
    for name, (raw, mo) in RAWS.items():
        c = wk.new_context(viewport={'width': 375, 'height': 667}, has_touch=True, is_mobile=True, service_workers='block')
        c.add_init_script(fake(2026, 12, 30))
        c.add_init_script("(() => { if (!localStorage.getItem('__seeded')) { localStorage.setItem('nanpure-v1', %s); localStorage.setItem('__seeded', '1'); } })()" % json.dumps(raw))
        ROOT['dir'] = NEW; pg = c.new_page(); pg.on('pageerror', lambda e: errors.append(f'iPhone: {e}'))
        pg.goto(URL + '#noinstall'); pg.wait_for_function("() => typeof S !== 'undefined'", timeout=15000); pg.wait_for_timeout(300)
        err = tour(pg); mn = pg.evaluate(METRICS)
        same = [k for k in ['cleared', 'tabi', 'friends', 'unlocked', 'stars', 'album', 'ev', 'cur', 'goMain', 'goSub'] if mo[k] != mn[k]]
        check(not err and not same, f'[iPhone のしくみ] {name}: 前と 同じに 見える {same}')
        if name == '40面': pg.evaluate("() => show('niwa')"); pg.wait_for_timeout(400); pg.screenshot(path=str(OUT / 'iphone-40面-niwa.png'))
        c.close()
    wk.close()

errors = [e for e in errors if 'Failed to load' not in e]
check(not errors, 'ページの エラー なし ' + ' / '.join(errors[:3]))
print('\n全部 OK' if not fails else f'\nNG {len(fails)}こ')
sys.exit(1 if fails else 0)
