#!/usr/bin/env python3
"""花うらないの花の絵: Flow で作った 3x3(9つの花)の絵を 1つずつ 320x320 に切り分ける。
  ~/.local/venvs/ryokoshi/bin/python tools/hana_split.py <グループ番号> <ダウンロードした絵> [番号,番号(その日だけ差しかえ)]
  グループ g は 1年の (g-1)*9+1 〜 g*9 日目(1/1 が 1)。366日 → g1〜g41(g41 は 6つ。3x3 の 残りは すてる)
  1つの絵を 1日に: --one <月-日> <絵>(例 --one 3-18 x.png)
  一覧: python3 tools/hana_split.py --list <g> → その回の 9つの 花の名前
元の絵は _check/flow-src/hana/gNN.jpg、見本の一覧は _check/flow-src/hana/sheetNN.jpg"""
import json, os, shutil, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DAYS = [r for m in range(1, 13) for r in json.load(open(os.path.join(D, 'data/hana/out-%02d.json' % m)))]
def out(r): return os.path.join(D, 'img/hana/%02d%02d.jpg' % (r['m'], r['d']))
def fit(q):
    from PIL import Image, ImageOps
    g = ImageOps.invert(q.convert('L')).point(lambda v: 255 if v > 18 else 0); bb = g.getbbox()
    if bb:
        q = q.crop(bb)
    w, h = q.size; side = int(max(w, h) * 1.12)
    c = Image.new('RGB', (side, side), 'white'); c.paste(q, ((side - w) // 2, (side - h) // 2))
    return c.resize((320, 320), Image.LANCZOS)
def save(q, r):
    p = out(r); fit(q).save(p, quality=80, optimize=True, progressive=True); return os.path.getsize(p) // 1024
def do(g, src, only=None):
    from PIL import Image
    keep = os.path.join(D, '_check/flow-src/hana/g%02d.jpg' % g)
    if os.path.abspath(src) != os.path.abspath(keep): shutil.copy(src, keep)
    im = Image.open(keep).convert('RGB'); W, H = im.size; res = []
    for k in range(9):
        i = (g - 1) * 9 + k
        if i >= len(DAYS): break
        r = DAYS[i]
        if only and '%d-%d' % (r['m'], r['d']) not in only: continue
        x, y = k % 3, k // 3; m = 0.02
        box = (int(W * (x / 3 + m / 3)), int(H * (y / 3 + m / 3)), int(W * ((x + 1) / 3 - m / 3)), int(H * ((y + 1) / 3 - m / 3)))
        res.append('%d/%d %s %dKB' % (r['m'], r['d'], r['name'], save(im.crop(box), r)))
    sheet = Image.new('RGB', (990, 990 * 1 + 0), 'white')
    for k in range(9):
        i = (g - 1) * 9 + k
        if i < len(DAYS) and os.path.exists(out(DAYS[i])): sheet.paste(Image.open(out(DAYS[i])), ((k % 3) * 335, (k // 3) * 335))
    sheet.save(os.path.join(D, '_check/flow-src/hana/sheet%02d.jpg' % g), quality=75)
    print('\n'.join(res))
if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--list':
        g = int(a[1]); print('\n'.join('%d. %d/%d %s' % (k + 1, DAYS[i]['m'], DAYS[i]['d'], DAYS[i]['name']) for k, i in enumerate(range((g - 1) * 9, min(g * 9, len(DAYS))))))
    elif a[0] == '--one':
        from PIL import Image
        m, d = map(int, a[1].split('-')); r = [x for x in DAYS if x['m'] == m and x['d'] == d][0]
        print(a[1], r['name'], save(Image.open(a[2]).convert('RGB'), r), 'KB')
    else:
        do(int(a[0]), a[1], set(a[2].split(',')) if len(a) > 2 else None)
