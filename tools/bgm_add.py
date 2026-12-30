#!/usr/bin/env python3
"""Flow Music から 保存した 曲を 取りこむ: ~/Downloads/題名.mp3 → _bgm_src/ → media/bgm/名前.m4a → bgm.js の 組に 足す。
  python3 tools/bgm_add.py "Quiet Focus" play"""
import sys, re, shutil, subprocess
from pathlib import Path
D = Path(__file__).resolve().parent.parent
title, group = sys.argv[1], sys.argv[2]
src = Path.home() / 'Downloads' / f'{title}.mp3'
slug = sys.argv[3] if len(sys.argv) > 3 else re.sub(r'[^a-z0-9]+', '-', title.lower()).strip('-')
n = 2
while (D / 'media' / 'bgm' / f'{slug}.m4a').exists() and len(sys.argv) <= 3: slug = re.sub(r'-\d+$', '', slug) + f'-{n}'; n += 1
dst = D / '_bgm_src' / f'{slug}.mp3'
if src.exists(): shutil.move(str(src), dst)
subprocess.run([sys.executable, str(D / 'tools' / 'bgm_make.py'), str(dst), slug], check=True)
js = (D / 'bgm.js').read_text()
m = re.search(r"(\n    '?%s'?: \[)([^\]]*)\]" % re.escape(group), js)
items = [x for x in re.findall(r"'([^']+)'", m.group(2))]
if slug not in items: items.append(slug)
js = js[:m.start()] + m.group(1) + ', '.join(f"'{x}'" for x in items) + ']' + js[m.end():]
(D / 'bgm.js').write_text(js)
print(group, len(items), '曲:', items)
