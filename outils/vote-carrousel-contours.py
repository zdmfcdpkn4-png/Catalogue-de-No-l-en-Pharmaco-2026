"""Contours des boîtes de jeu pour vote-carrousel.js : python3 outils/vote-carrousel-contours.py [planche.png]
Lit G dans index.html et les images de img/, réécrit la ligne « const CONTOURS = » de vote-carrousel.js.
Par image : [largeur/hauteur, couleur dominante, x1, y1, x2, y2…] en % (enveloppe convexe de ce qui n'est pas blanc).
À relancer quand un jeu ou une image change ; un jeu absent garde son image entière, arrondie. Demande Pillow et numpy."""
import json,re,sys,colorsys
import numpy as np
from PIL import Image,ImageDraw
def hull(P):
    P=sorted(set(map(tuple,P)))
    def h(L):
        o=[]
        for p in L:
            while len(o)>1 and (o[-1][0]-o[-2][0])*(p[1]-o[-2][1])-(o[-1][1]-o[-2][1])*(p[0]-o[-2][0])<=0:o.pop()
            o.append(p)
        return o
    a=h(P);b=h(P[::-1]);return a[:-1]+b[:-1]
def tri(a,b,c):return abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
def simp(H,n,w,h):
    H=list(H)
    while len(H)>4:
        t=[tri(H[i-1],H[i],H[(i+1)%len(H)]) for i in range(len(H))];i=int(np.argmin(t))
        if len(H)<=n and t[i]>w*h*.0009:break
        H.pop(i)
    return H
s=open('index.html').read();G=json.loads(re.search(r'^const G=(\[.*\]);?\s*$',s,re.M).group(1))
# contours tracés à la main : photo où la boîte n'est pas seule
MAIN={'capy-cabana.webp':[41.3,1.6,76.8,1.6,77,45,41.3,45]}
out={};tiles=[]
for g in G:
    im=Image.open('img/'+g['img']).convert('RGB');A=np.asarray(im).astype(int);h,w=A.shape[:2]
    m=A.min(2)<236
    # points isoles ecartes : une ligne ou colonne doit porter au moins 3 pixels
    m&=(m.sum(1)>2)[:,None]&(m.sum(0)>2)[None,:]
    pts=[]
    for y in range(h):
        xs=np.flatnonzero(m[y])
        if len(xs):pts+=[(xs[0],y),(xs[-1]+1,y),(xs[0],y+1),(xs[-1]+1,y+1)]
    H=hull([(int(a),int(b)) for a,b in pts]);H=simp(H,12,w,h)
    # retrait d'un demi pour cent vers le centre : pas de lisere blanc
    cx=sum(p[0] for p in H)/len(H);cy=sum(p[1] for p in H)/len(H)
    H=[(p[0]+(cx-p[0])*.012,p[1]+(cy-p[1])*.012) for p in H]
    # couleur dominante : teinte la plus présente parmi les pixels vifs, ramenée à une clarté lisible en halo
    P=np.asarray(im.resize((48,48))).reshape(-1,3)/255;HS=np.array([colorsys.rgb_to_hls(*p) for p in P]);ok=(HS[:,2]>.3)&(HS[:,1]>.15)&(HS[:,1]<.88)
    if ok.sum()>40:
        n,b=np.histogram(HS[ok,0],24,(0,1),weights=HS[ok,2]);t=(b[int(np.argmax(n))]+1/48)
        coul='#%02X%02X%02X'%tuple(round(v*255) for v in colorsys.hls_to_rgb(t,.6,.85))
    else:coul='#B9A6F0'
    out[g['img']]=[round(w/h,3),coul]+[round(v,1) for p in H for v in (p[0]/w*100,p[1]/h*100)]
    if g['img'] in MAIN:
        c=MAIN[g['img']];out[g['img']]=out[g['img']][:2]+c;H=[(c[i]*w/100,c[i+1]*h/100) for i in range(0,len(c),2)]
    M=Image.new('L',(w*2,h*2));ImageDraw.Draw(M).polygon([(p[0]*2,p[1]*2) for p in H],fill=255);M=M.resize((w,h))
    im.putalpha(M);im.thumbnail((144,144));tiles.append(im)
J='  const CONTOURS = '+json.dumps(out,separators=(',',':'))+';'
f='vote-carrousel.js';t=open(f).read();t,n=re.subn(r'^  const CONTOURS = .*$',lambda m:J,t,flags=re.M);assert n==1
open(f,'w').write(t);print(len(out),'contours,',len(J),'octets')
if len(sys.argv)>1:
    W=Image.new('RGB',(1800,1500),(70,40,160))
    for i,t in enumerate(tiles):W.paste(t,(i%12*150+3,i//12*150+3),t)
    W.save(sys.argv[1])
