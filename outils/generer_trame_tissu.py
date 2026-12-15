# Génère toile_tissu.png : trame textile (toile simple) en carte de normales répétable, 512 px.
# Usage : python3 outils/generer_trame_tissu.py  (écrit toile_tissu.png dans le dossier courant)
import numpy as np
from PIL import Image
N=512; T=32                      # 512 px, 32 fils par motif (tuile répétable)
c=N/T
y,x=np.mgrid[0:N,0:N].astype(np.float64)+0.5
ix=np.floor(x/c); iy=np.floor(y/c)
fx=x/c-ix; fy=y/c-iy
prof=lambda f: np.sqrt(np.clip(1-(2*f-1)**2,0,1))     # section ronde d'un fil
# chaîne (fils verticaux) et trame (fils horizontaux) qui passent dessus / dessous en alternance
# chaîne dessus quand (ix+iy) pair, trame dessus quand impair ; ondulation de période 2 fils
sw=np.where(ix%2==0,1.0,-1.0); sf=np.where(iy%2==0,-1.0,1.0)
und_w=0.5+0.5*sw*np.cos(np.pi*(y/c-0.5))
und_f=0.5+0.5*sf*np.cos(np.pi*(x/c-0.5))
hw=0.45*prof(fx)+0.55*und_w*(prof(fx)>0)
hf=0.45*prof(fy)+0.55*und_f*(prof(fy)>0)
h=np.maximum(hw,hf)
# fibres : fin bruit allongé dans le sens de chaque fil (périodique)
rng=np.random.default_rng(3)
def bruit_periodique(n,ech):
    f=np.fft.fftfreq(n)
    kx,ky=np.meshgrid(f,f)
    spec=(rng.normal(size=(n,n))+1j*rng.normal(size=(n,n)))*np.exp(-(kx**2*ech[0]+ky**2*ech[1]))
    b=np.real(np.fft.ifft2(spec)); return (b-b.mean())/b.std()
fib_w=bruit_periodique(N,(2e3,3e5)); fib_f=bruit_periodique(N,(3e5,2e3))
h=h+np.where(hw>=hf,0.03*fib_w,0.03*fib_f)
# normales (différences finies périodiques)
k=4.0
dx=(np.roll(h,-1,1)-np.roll(h,1,1))*0.5*k
dy=(np.roll(h,-1,0)-np.roll(h,1,0))*0.5*k
n=np.dstack([-dx,dy,np.ones_like(h)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
img=((n*0.5+0.5)*255).round().astype(np.uint8)
Image.fromarray(img).save('toile_tissu.png')
Image.fromarray(img).crop((0,0,128,128)).resize((384,384),Image.NEAREST).save('zoom.png')
print(img.mean((0,1)))
