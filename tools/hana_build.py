#!/usr/bin/env python3
"""花うらない: data/hana/out-MM.json(なければ in-MM.json)→ hana.js(アプリが読む)。
python3 tools/hana_build.py
"""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
rows = []
for m in range(1, 13):
    p = os.path.join(D, 'data/hana/out-%02d.json' % m)
    src = p if os.path.exists(p) else os.path.join(D, 'data/hana/in-%02d.json' % m)
    for r in json.load(open(src)):
        rows.append([r['m'], r['d'], r['name'], r.get('kotoba') or r.get('kotoba_draft', ''), r.get('kotoba_text', ''),
                     r.get('uranai', ''), r.get('hint', ''), r.get('color', '')])
assert len(rows) == 366, len(rows)
js = '/* 花うらない 366日(tools/hana_build.py が data/hana から作る。手で直さない) */\nvar HANA = ' + json.dumps(rows, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n[') + ';\n'
open(os.path.join(D, 'hana.js'), 'w').write(js)
print('hana.js', len(rows), '日', len(js.encode()) // 1024, 'KB')
