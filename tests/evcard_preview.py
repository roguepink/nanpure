# 完成カードの 見本(3つの 柄)を 画像に する
import threading, http.server, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
R = Path.home()/'claude-work/nanpure'; O = R/'_check/evcard'; O.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=str(R), **k)
    def log_message(s, *a): pass
sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=sv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--mute-audio']); pg = b.new_page()
    pg.goto(f'http://127.0.0.1:{sv.server_address[1]}/index.html#noinstall'); pg.wait_for_timeout(500)
    pg.add_script_tag(url='evcard.js?' + str(id(pg)))
    for mode, tag in [(True, ''), (False, '-kaku')]:
        pg.evaluate("m => { EvCard.MODE.flow = m }", mode)
        for k in range(3):
            if not mode and k == 2: continue
            u = pg.evaluate("k => new Promise(res => EvCard.draw(Rewards.byId('xmas2026'), k, '2026-12-20', c => res(c.toDataURL('image/jpeg', .9))))", k)
            (O/f'card{k+1}{tag}.jpg').write_bytes(base64.b64decode(u.split(',')[1]))
    b.close()
sv.shutdown()
print('ok')
