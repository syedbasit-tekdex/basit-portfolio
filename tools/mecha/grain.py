# tileable noise, 512 px: R fractal (fBm) with hairline scratches, G ridged Musgrave, B Voronoi (distance to the cell wall)
import numpy as np
from scipy.ndimage import gaussian_filter as gf
from scipy.spatial import cKDTree
from PIL import Image
N=512;rng=np.random.default_rng(5);nn=lambda s:(lambda g:(g-g.mean())/g.std())(gf(rng.normal(size=(N,N)),s,mode='wrap'))
f=sum(nn(48/2**o)*.58**o for o in range(7));f=(f-f.mean())/f.std()
w=1.;m=np.zeros((N,N))
for o in range(6):
  s=(1-np.clip(np.abs(nn(40/2**o)),0,1))**2;s=s*w;m+=s*.6**o;w=np.clip(s*2,0,1)
m=(m-m.min())/(m.max()-m.min())
p=rng.random((900,2))*N;q=np.concatenate([p+[i*N,j*N] for i in(-1,0,1) for j in(-1,0,1)]);y,x=np.mgrid[0:N,0:N];D,_=cKDTree(q).query(np.stack([y,x],-1).reshape(-1,2),k=2);v=((D[:,1]-D[:,0])/14).reshape(N,N).clip(0,1)
sc=np.zeros((N,N))
for i in range(150):
  a=rng.normal(.5,.5) if i%3 else rng.random()*3.14;L=int(rng.uniform(30,220));t=np.arange(L);c=rng.random(2)*N;k=rng.normal(0,.0012);X=(c[0]+np.cos(a)*t-np.sin(a)*k*t*t)%N;Y=(c[1]+np.sin(a)*t+np.cos(a)*k*t*t)%N;sc[Y.astype(int),X.astype(int)]=np.maximum(sc[Y.astype(int),X.astype(int)],rng.uniform(.3,1)*np.sin(np.pi*t/L))
sc=gf(sc,.55,mode='wrap')*1.9
R=np.clip(.5+f*.15+sc*.45,0,1);Image.fromarray((np.stack([R,m,v],-1)*255).round().astype('u1')).save('grain.webp',quality=88,method=5)
