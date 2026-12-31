import json, csv, sys, math
D = sys.argv[1]
idx = json.load(open(D + '/stellarium-modern-index.json'))
cons = idx['constellations']
print(len(cons), cons[0].keys())
hip = {}
bg = []
with open(D + '/hyg.csv') as f:
    for r in csv.DictReader(f):
        try: mag = float(r['mag'])
        except: continue
        if r['hip']:
            hip[int(r['hip'])] = r
        if mag <= 5.2 and r['proper'] != 'Sol':
            ci = float(r['ci']) if r['ci'] else 0.6
            bg.append([round(float(r['ra']) * 15, 3), round(float(r['dec']), 3), round(mag, 2), round(ci, 2)])
out = {}
tot = 0
for c in cons:
    ab = c['id'].split()[-1]
    hs = []
    for ln in c['lines']:
        for h in ln:
            if isinstance(h, int) and h not in hs: hs.append(h)
    stars = []
    miss = 0
    for h in hs:
        r = hip.get(h)
        if not r: miss += 1; stars.append(None); continue
        dpc = float(r['dist']); ly = dpc * 3.26156 if 0 < dpc < 100000 else 0
        ci = float(r['ci']) if r['ci'] else 0.6
        nm = r['proper'] or ((r['bayer'] or '') + ('' if r['bayer'] else (r['flam'] or '')))
        stars.append([round(float(r['ra']) * 15, 4), round(float(r['dec']), 4), round(ly, 1), round(float(r['mag']), 2), round(ci, 2), nm, h])
    lines = [[hs.index(h) for h in ln if isinstance(h, int)] for ln in c['lines']]
    out[ab] = {'en': c.get('common_name', {}).get('english', ''), 'stars': stars, 'lines': lines}
    tot += len(hs)
    if miss: print('miss', ab, miss)
print('星の合計', tot, '背景の星', len(bg))
json.dump({'cons': out, 'bg': bg}, open(D + '/seiza-raw.json', 'w'), ensure_ascii=False, separators=(',', ':'))
cnt = sorted((len(v['stars']), k) for k, v in out.items())
print(cnt[:5], cnt[-5:])
