# Planche sonore de la natation : extraits découpés, filtrés et superposés de deux enregistrements choisis par le pharmacien (27 décembre).
# Sources, jamais déposées ici : meet.wav = « Swim Meet », megmcduffee (Freesound 342376, CC0 ; Pixabay 60921) ; dive.wav = « Dive and swim », Printerrlee (Pixabay 593345, Pixabay Content License : pas de rediffusion en l’état).
# Usage : dans un dossier contenant meet.wav et dive.wav (mono, 44,1 kHz), python3 natation-planche.py ; il écrit natation.mp3 et carte.json (découpes à reporter dans arcade/sons.js, champ reel).
import wave,numpy as np,subprocess,json
SR=44100
def lire(f):
    w=wave.open(f);return np.frombuffer(w.readframes(-1),np.int16).astype(float)/32768
def filtre(x,bas=0,haut=0,pente=2):  # filtre en frequence, phase nulle
    X=np.fft.rfft(x,len(x)+4096);f=np.fft.rfftfreq(len(x)+4096,1/SR);H=np.ones_like(f)
    if bas:H*=1/(1+(bas/np.maximum(f,1))**(2*pente))
    if haut:H*=1/(1+(f/haut)**(2*pente))
    return np.fft.irfft(X*H)[:len(x)]
def fondu(x,a,b):
    x=x.copy();n=int(a*SR);m=int(b*SR)
    if n:x[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2
    if m:x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2
    return x
def moy(x,n):
    c=np.cumsum(np.concatenate([np.zeros(n//2+1),x,np.zeros(n-n//2)]));return np.maximum(c[n:]-c[:-n],0)[:len(x)]/n
def norme(x,db):
    n=int(.08*SR);r=np.sqrt(moy(x*x,n).max());x=x*10**(db/20)/r;p=abs(x).max();return x*min(1,.89/p)
D=lire('dive.wav');M=lire('meet.wav')
seg=lambda x,a,b:x[int(a*SR):int(b*SR)]
out=[];pos=.1;carte={}
def poser(nom,x):
    global pos
    out.append((pos,x));carte.setdefault(nom,[]).append([round(pos,3),round(len(x)/SR,3)]);pos+=len(x)/SR+.12
# 1. ambiance du bassin : deux passages du meme enregistrement superposes, pour une eau plus dense et un raccord qui ne se remarque pas
L=int(8.6*SR);a=seg(M,4.6,14)[:L];b=seg(M,17.2,27)[:L]*1.35
amb=filtre(.8*a+.6*b,110,7500);env=np.sqrt(moy(amb*amb,SR//2));amb=amb/np.maximum(env,env.mean()*.6)*env.mean()
poser('lieu',fondu(norme(amb,-19),.01,.01))
# 2. plongeon : l'impact du second fichier, corps grave ajoute par le remous du premier
d=seg(D,.98,2.45);c=filtre(d,190,9000)
e=np.exp(-np.linspace(0,4.2,len(d)));r=filtre(seg(M,8,12)[:len(d)],90,2600)*e
pl=norme(c,-14)*(.35+.65*np.exp(-np.linspace(0,3,len(d))))+norme(r,-15)
poser('plongeon',fondu(norme(pl,-13),.004,.45))
# 3. bras : sept passages de main dans l'eau, debarrasses des chocs de micro
for t,l in[(4.33,.40),(4.71,.38),(5.09,.38),(5.46,.44),(5.91,.36),(6.56,.42),(7.04,.36)]:
    x=filtre(seg(D,t,t+l),170,8000);k=len(x);h=np.exp(-np.linspace(0,2.6,k));m=filtre(seg(M,10+t/3,14+t/3)[:k],300,5000)*np.exp(-np.linspace(0,4,k))
    poser('bras',fondu(norme(norme(x,-14)*h+.45*norme(m,-14),-14),.012,.16))
n=int((pos+.1)*SR);y=np.zeros(n)
for p,x in out:i=int(round(p*SR));y[i:i+len(x)]+=x
print('crete',abs(y).max(),'duree',n/SR);json.dump(carte,open('carte.json','w'));print(json.dumps(carte))
w=wave.open('sprite.wav','w');w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR);w.writeframes((np.clip(y,-1,1)*32767).astype(np.int16).tobytes());w.close()
subprocess.run('ffmpeg -y -v error -i sprite.wav -map_metadata -1 -ac 1 -ar 44100 -c:a libmp3lame -b:a 72k natation.mp3 && ls -la natation.mp3 && ffmpeg -y -v error -i natation.mp3 -ar 44100 ret.wav',shell=True)
z=lire('ret.wav');q=y[:len(z)];c=[(np.dot(q[4000:200000],z[4000+k:200000+k]),k) for k in range(-10,2400,3) if 200000+k<len(z)];print('decalage',max(c)[1]/SR)
