#!/usr/bin/env python3
"""白い背景の 絵から 人物を 切り抜いて すき通った PNG に する(ふちから つながった 白だけを 消す。中の 白は 残る)。
  ~/.local/venvs/ryokoshi/bin/python3 tools/kirinuki.py 入力.jpg 出力.png [高さ]"""
import sys
import numpy as np, cv2
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
H = int(sys.argv[3]) if len(sys.argv) > 3 else 600
im = np.array(Image.open(src).convert('RGB'))
h, w = im.shape[:2]
# 白に 近い ところ(明るくて 色が うすい)
mx, mn = im.max(2).astype(int), im.min(2).astype(int)
white = ((mn > 228) & (mx - mn < 22)).astype(np.uint8)
# ふちから つながった 白だけ = 背景
n, lab = cv2.connectedComponents(white, connectivity=4)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(edge)) & (white > 0)
alpha = np.where(bg, 0, 255).astype(np.uint8)
# ふちを なめらかに(1〜2ドット やわらかく)、小さな ゴミを 消す
alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
out = np.dstack([im, alpha])
ys, xs = np.where(alpha > 10)
out = out[max(0, ys.min() - 4):ys.max() + 5, max(0, xs.min() - 4):xs.max() + 5]
img = Image.fromarray(out, 'RGBA')
img = img.resize((round(img.width * H / img.height), H), Image.LANCZOS)
img.save(dst, optimize=True)
print(dst, img.size, round(__import__('os').path.getsize(dst) / 1024), 'KB')
