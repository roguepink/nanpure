#!/usr/bin/env python3
"""BGM の 曲を アプリ用に 軽くする。音の 大きさを そろえ(小さめ)、さいごを そっと 小さくして、m4a(80k)に。
  python3 tools/bgm_make.py "_bgm_src/元の曲.mp3" 名前   → media/bgm/名前.m4a
  元の曲は _bgm_src/(GitHub に 送らない)。音は 鳴らさない"""
import subprocess, sys, re, json
from pathlib import Path
D = Path(__file__).resolve().parent.parent
src, name = Path(sys.argv[1]), sys.argv[2]
out = D / 'media' / 'bgm' / f'{name}.m4a'
def dur(p):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(p)], capture_output=True, text=True).stderr
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', r).groups(); return int(h) * 3600 + int(m) * 60 + float(s)
L = dur(src)
af = f"loudnorm=I=-19:TP=-2:LRA=9,afade=t=in:d=0.4,afade=t=out:st={max(0, L - 2.5):.2f}:d=2.5,aresample=44100"
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(src), '-vn', '-map_metadata', '-1', '-af', af, '-c:a', 'aac', '-b:a', '80k', '-ac', '2', '-movflags', '+faststart', str(out)], check=True)
r = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(out), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
lu = re.findall(r'I:\s+(-?[\d.]+) LUFS', r)
print(f'{out.name}: {dur(out):.0f}秒 {out.stat().st_size/1e6:.2f}MB 大きさ {lu[-1] if lu else "?"} LUFS')
