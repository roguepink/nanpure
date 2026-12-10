#!/usr/bin/env python3
"""世界遺産めぐりの 順番を 組みかえる(ノブさん 12-10「同じ国が 続かない・似た絵が 重ならない・いろんな国を バランスよく」)。
  python3 tools/sekai_shuffle.py          → 案を作って 数字で 見せる(何も 変えない)
  python3 tools/sekai_shuffle.py --write  → sekai_list.py の 並びと img/sekai/NNN.jpg の 番号を 入れかえ、sekai.js を 作りなおす
決まり: 同じ国は なるべく 離す(数が 多い国ほど 等しい間かく)・似た絵(同じ絵文字)は 近くに 置かない・同じ地域が 続きすぎない。
種(SEED)を 固定しているので、何度 走らせても 同じ 並びになる。"""
import re, sys, random, collections, subprocess
from pathlib import Path
R = Path(__file__).resolve().parent.parent
SRC = R / 'tools/sekai_list.py'
SEED = 1210

def load():
    rows, reg = [], None
    for ln in SRC.read_text().split('\n'):
        m = re.match(r'# ── (.+?) ──', ln)
        if m: reg = m.group(1)
        if ln.startswith("('"):
            t = eval(ln.rstrip(','))
            rows.append({'line': ln, 'name': t[0], 'cn': t[1], 'emo': t[3], 'reg': reg, 'big': 'ヨーロッパ' if reg and 'ヨーロッパ' in reg else reg})
    return rows

def build(rows, rnd):
    # 国ごとに「等しい間かく」の 目標の位置を 決めて(はじめの位置は ばらばら)、ならべかえる
    n = len(rows); by = collections.defaultdict(list)
    for i, r in enumerate(rows): by[r['cn']].append(i)
    key = {}
    for c, ids in by.items():
        rnd.shuffle(ids); k = len(ids); u = rnd.random()
        for j, i in enumerate(ids): key[i] = (j + u) * n / k + rnd.uniform(-0.35, 0.35) * n / k * (0.5 if k > 3 else 1)
    order = sorted(range(n), key=lambda i: key[i])
    # 直し: 近すぎる 同じ国・となりの 同じ絵文字・となりの 同じ地域を、近くと 入れかえて なくす
    def bad(o, p):
        r = rows[o[p]]; b = 0
        for d in range(1, 6):
            if p - d >= 0 and rows[o[p - d]]['cn'] == r['cn']: b += 10
            if p + d < n and rows[o[p + d]]['cn'] == r['cn']: b += 10
        for d in (1, 2):
            if p - d >= 0 and rows[o[p - d]]['emo'] == r['emo']: b += 3
            if p + d < n and rows[o[p + d]]['emo'] == r['emo']: b += 3
        if p and rows[o[p - 1]]['reg'] == r['reg']: b += 2
        if p + 1 < n and rows[o[p + 1]]['reg'] == r['reg']: b += 2
        return b
    for _ in range(6):
        for p in range(n):
            if not bad(order, p): continue
            for q in sorted(range(max(0, p - 8), min(n, p + 9)), key=lambda q: rnd.random()):
                if q == p: continue
                before = bad(order, p) + bad(order, q)
                order[p], order[q] = order[q], order[p]
                if bad(order, p) + bad(order, q) < before: break
                order[p], order[q] = order[q], order[p]
    return order

def n_ideal(v): return 253 / len(v) * 0.6

def score(rows, order):
    pos = collections.defaultdict(list)
    for p, i in enumerate(order): pos[rows[i]['cn']].append(p)
    mingap = min((b - a for v in pos.values() for a, b in zip(v, v[1:])), default=999)
    near = sum(1 for v in pos.values() for a, b in zip(v, v[1:]) if b - a < 6)
    emo = sum(1 for p in range(1, len(order)) if rows[order[p]]['emo'] == rows[order[p - 1]]['emo'])
    reg = sum(1 for p in range(1, len(order)) if rows[order[p]]['reg'] == rows[order[p - 1]]['reg'])
    sp = sum(max(0, n_ideal(v) - (b - a)) for v in pos.values() for a, b in zip(v, v[1:]))
    return (near, emo, round(sp), reg, -mingap), mingap

rows = load()
rnd = random.Random(SEED); best = None
for t in range(400):
    o = build(rows, rnd); sc, mg = score(rows, o)
    if best is None or sc < best[0]: best = (sc, o)
sc, order = best
print('同じ国が 6面より 近い所:', sc[0], '/ 同じ絵文字が となり:', sc[1], '/ かたより:', sc[2], '/ 同じ地域が となり:', sc[3], '/ 同じ国の いちばん近い間かく:', -sc[4])
cn = [rows[i]['cn'] for i in order]
for c in ['中国', 'イタリア', 'インド', 'フランス', 'アメリカ']:
    print(' ', c, [p + 1 for p, x in enumerate(cn) if x == c])
print('はじめの30:', ' / '.join(rows[i]['name'] + '(' + rows[i]['cn'] + ')' for i in order[:30]))

if '--write' in sys.argv:
    # 1) 絵の 番号を 入れかえ(いったん 別の名前に してから)
    d = R / 'img/sekai'
    for p, i in enumerate(order): (d / f'{i + 1:03d}.jpg').rename(d / f'tmp-{p + 1:03d}.jpg')
    for p in range(len(order)): (d / f'tmp-{p + 1:03d}.jpg').rename(d / f'{p + 1:03d}.jpg')
    # 2) sekai_list.py の 並びを 書きかえ(地域の 見出しは 消して、地域は 行の うしろに メモ)
    txt = SRC.read_text().split('\n'); a = next(k for k, l in enumerate(txt) if l.startswith('W = ['))
    b = next(k for k in range(a, len(txt)) if txt[k].startswith(']'))
    new = ['# ── 12-10 組みかえ済み(tools/sekai_shuffle.py)。行の順 = 絵の番号。同じ国・似た絵が 続かない 並び ──'] + [rows[i]['line'] + '  # ' + rows[i]['reg'] for i in order]
    txt[a + 1:b] = new
    SRC.write_text('\n'.join(txt))
    subprocess.run([sys.executable, str(SRC)], check=True)
    print('組みかえました')
