"""世界遺産の絵はがき: Flow で作った 2x2 の絵(4枚まとめて)を 1枚ずつ 640x480 に切り分ける。
  ~/.local/venvs/ryokoshi/bin/python tools/sekai_split.py <グループ番号> [ダウンロードした絵のパス | -] [番号,番号(この番号だけ作り直す)]
  グループ g は 絵はがき (g-1)*4+1 〜 g*4。元の絵は _check/flow-src/sekai/gNN.jpg に置く。見本の一覧 _check/flow-src/sheetNN.jpg
  1枚の絵(2x2 でない)を 1つの番号に: --one <番号|goal> <絵のパス>(goal は img/goal-world.jpg)
"""
import sys, os, shutil
from PIL import Image, ImageStat
SRC='/Users/nobu/claude-work/nanpure/_check/flow-src/sekai'
OUT='/Users/nobu/claude-work/nanpure/img/sekai'
def trim_white(q):
    g=q.convert('L'); w,h=g.size; px=g.load()
    def rowwhite(y): return sum(1 for x in range(0,w,4) if px[x,y]>232)/len(range(0,w,4))>0.35
    def colwhite(x): return sum(1 for y in range(0,h,4) if px[x,y]>232)/len(range(0,h,4))>0.35
    t=0
    while t<h*0.15 and rowwhite(t): t+=1
    b=h-1
    while b>h*0.85 and rowwhite(b): b-=1
    l=0
    while l<w*0.15 and colwhite(l): l+=1
    r=w-1
    while r>w*0.85 and colwhite(r): r-=1
    return q.crop((l,t,r+1,b+1))
def do(g, dl=None, only=None):
    src=os.path.join(SRC,f'g{g:02d}.jpg')
    if dl: shutil.move(dl,src)
    im=Image.open(src).convert('RGB'); W,H=im.size
    boxes=[(0,0,W//2,H//2),(W//2,0,W,H//2),(0,H//2,W//2,H),(W//2,H//2,W,H)]
    outs=[]
    for i,bx in enumerate(boxes):
        n=(g-1)*4+i+1
        if only and n not in only: continue
        q=trim_white(im.crop(bx)); w,h=q.size
        m=0.025; q=q.crop((int(w*m),int(h*m),int(w*(1-m)),int(h*(1-m)))); w,h=q.size
        # 4:3 center crop
        if w/h>4/3: nw=int(h*4/3); q=q.crop(((w-nw)//2,0,(w-nw)//2+nw,h))
        else: nh=int(w*3/4); q=q.crop((0,(h-nh)//2,w,(h-nh)//2+nh))
        q=q.resize((640,480),Image.LANCZOS)
        p=os.path.join(OUT,f'{n:03d}.jpg'); q.save(p,quality=75,optimize=True,progressive=True)
        outs.append((n,os.path.getsize(p)//1024))
    # contact sheet
    sheet=Image.new('RGB',(1290,970),'black')
    for i in range(4):
        n=(g-1)*4+i+1; p=os.path.join(OUT,f'{n:03d}.jpg')
        if os.path.exists(p): sheet.paste(Image.open(p),((i%2)*650,(i//2)*490))
    sheet=sheet.resize((1000,752),Image.LANCZOS)
    sheet.save(f'/Users/nobu/claude-work/nanpure/_check/flow-src/sheet{g:02d}.jpg',quality=70)
    print(outs)
def one(key, path):
    im=Image.open(path).convert('RGB'); w,h=im.size
    if w/h>4/3: nw=int(h*4/3); im=im.crop(((w-nw)//2,0,(w-nw)//2+nw,h))
    else: nh=int(w*3/4); im=im.crop((0,(h-nh)//2,w,(h-nh)//2+nh))
    im=im.resize((800,600) if key=='goal' else (640,480),Image.LANCZOS)
    out=os.path.join(os.path.dirname(OUT),'goal-world.jpg') if key=='goal' else os.path.join(OUT,f'{int(key):03d}.jpg')
    im.save(out,quality=75 if key!='goal' else 85,optimize=True,progressive=True); print(out, os.path.getsize(out)//1024,'KB')
if __name__=='__main__':
    if sys.argv[1]=='--one': one(sys.argv[2], sys.argv[3]); sys.exit()
    g=int(sys.argv[1]); dl=sys.argv[2] if len(sys.argv)>2 and sys.argv[2]!='-' else None
    only=set(map(int,sys.argv[3].split(','))) if len(sys.argv)>3 else None
    do(g,dl,only)
