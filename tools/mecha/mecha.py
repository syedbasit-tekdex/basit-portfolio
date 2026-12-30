# A mecha built like a kit: separate solid plates with thickness and bevels, bolted over dark machinery. x>=0 half, the page mirrors it. 1 unit = half a helmet.
import numpy as np,json,struct,sys,time
BLACK,GUN,STEEL,WHITE,RED,GLOW,CHROME,VISOR=range(8)
from skinny import armor,charts,pack
import zlib
parts={};FINE={'helm':(470,.055),'collar':(210,.09)};SEED=[0]
class P:
  def __init__(s,name,fly):s.t=[];s.c=[];s.n=[];s.q=[];s.name=name;parts[name]=s;s.fly=fly
  def add(s,tri,cls,nor=None,uv=None):   # tri: (k,3,3)
    tri=np.asarray(tri,'f8').reshape(-1,3,3);e=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);ok=np.linalg.norm(e,axis=1)>1e-9;tri=tri[ok];e=e[ok];Q=np.full((len(tri),3,3),-1.)
    if uv is not None:Q[...,0]=uv[0];Q[...,1:]=np.asarray(uv[1]).reshape(-1,3,2)[ok]
    s.q.append(Q)
    if nor is None:nor=np.repeat((e/np.linalg.norm(e,axis=1,keepdims=True))[:,None],3,1)
    else:nor=np.asarray(nor,'f8').reshape(-1,3,3)[ok]
    s.t.append(tri);s.n.append(nor);s.c.append(np.full(len(tri),cls))
nz=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def frame(p):
  c=p.mean(0);n=np.zeros(3)
  for i in range(len(p)):n+=np.cross(p[i]-c,p[(i+1)%len(p)]-c)
  return c,nz(n)
def inset(p,n,d):   # move every edge inwards by d
  k=len(p);out=[]
  for i in range(k):
    a,b,c=p[i-1],p[i],p[(i+1)%k];e1,e2=nz(b-a),nz(c-b);m1,m2=np.cross(n,e1),np.cross(n,e2);m=m1+m2;q=max(.35,1+m1@m2);out.append(b+m*d/q)
  return np.array(out)
def subdiv(tri,nor,h):
  while True:
    L=np.linalg.norm(tri-np.roll(tri,-1,1),axis=2);m=L.max(1)>h
    if not m.any():return tri,nor
    T,N=tri[m],nor[m];i=L[m].argmax(1);r=np.arange(len(T));a,b,c=T[r,i],T[r,(i+1)%3],T[r,(i+2)%3];na,nb,nc=N[r,i],N[r,(i+1)%3],N[r,(i+2)%3];d,nd=(a+b)/2,nz(na+nb)
    tri=np.concatenate([tri[~m],np.stack([a,d,c],1),np.stack([d,b,c],1)]);nor=np.concatenate([nor[~m],np.stack([na,nd,nc],1),np.stack([nd,nb,nc],1)])
def plate(o,pts,cls,th=.08,bv=.022,lift=.03,puff=.26,apex=None,trim=None,bolts=0,panel=None):
  E=getattr(pts,'E',None);p=np.array(pts,'f8');c,n=frame(p)
  if n[2]<0 and abs(n[2])>.05 and apex!='keep':p=p[::-1];c,n=frame(p)
  sz=np.linalg.norm(p-c,axis=1).mean()
  if sz>.085 and puff>0 and lift>0 and cls in (STEEL,WHITE,RED,GUN):
    SEED[0]+=1;den,ms=FINE.get(o.name,(160,.11));mid=abs(c[0])<1e-6 and p[:,0].min()<-1e-6;armor(o,p,c,n,cls,th,bv,lift,den,ms,trim,SEED[0]*7+3,mid,E);return c,n
  size=sz;q=inset(p,n,bv);top=q+n*bv*.9;k=len(p);ct=top.mean(0)*.72+top[0]*.28+n*lift*.55 if not isinstance(apex,(tuple,list)) else np.array(apex,'f8')
  fan=np.array([[ct,top[i],top[(i+1)%k]] for i in range(k)]);e=nz(np.cross(fan[:,1]-fan[:,0],fan[:,2]-fan[:,0]));N=np.repeat(e[:,None],3,1);fan,N=subdiv(fan,N,.10);d=fan-c;d-=(d@n)[...,None]*n;N=nz(N+puff*d/size);o.add(fan,cls,N)
  tc=cls if trim is None else trim
  for i in range(k):
    j=(i+1)%k;a,b=p[i],p[j];f,g=top[i],top[j];lo,lo2=a-n*th,b-n*th
    t,m=np.array([[a,b,g],[a,g,f]]),None;ee=nz(np.cross(b-a,f-a));t,m=subdiv(t,np.repeat(ee[None,None],3,1).repeat(2,0),.12);o.add(t,tc,m)
    t=np.array([[lo,lo2,b],[lo,b,a]]);ee=nz(np.cross(lo2-lo,a-lo));t,m=subdiv(t,np.repeat(ee[None,None],3,1).repeat(2,0),.12);o.add(t,tc,m)
  bk=p-n*th;o.add([[bk.mean(0),bk[(i+1)%k],bk[i]] for i in range(k)],GUN)
  if bolts:
    r=inset(p,n,bv+.055)
    for i in np.unique(np.linspace(0,k-1,bolts).round().astype(int)):bolt(o,r[i]+n*(bv*.9+.004),n)
  if panel is not None:
    r=inset(p,n,bv+.075*min(1,size/.35));r=r+n*(bv*.9+lift*.45);cc=r.mean(0);plate(o,cc+(r-cc)*.92,panel,.03,.012,lift*.8,puff)
  return c,n
def basis(n):
  n=nz(np.array(n,'f8'));u=nz(np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0]));return u,np.cross(n,u),n
def lathe(o,c,ax,prof,cls,seg=36,smooth=True):   # prof: list of (radius, height along axis[, class])
  u,v,n=basis(ax);a=np.linspace(0,2*np.pi,seg+1);R=np.cos(a)[:,None]*u+np.sin(a)[:,None]*v;c=np.array(c,'f8')
  for s in range(len(prof)-1):
    r0,h0=prof[s][:2];r1,h1=prof[s+1][:2];k=prof[s][2] if len(prof[s])>2 else cls;A,B=c+R*r0+n*h0,c+R*r1+n*h1;nn=nz(R*(h1-h0)-n*(r1-r0));T=np.concatenate([np.stack([A[:-1],A[1:],B[1:]],1),np.stack([A[:-1],B[1:],B[:-1]],1)]);N=np.concatenate([np.stack([nn[:-1],nn[1:],nn[1:]],1),np.stack([nn[:-1],nn[1:],nn[:-1]],1)]);o.add(T,k,N)
def rod(o,a,b,r,cls,caps=True,seg=20):
  a,b=np.array(a,'f8'),np.array(b,'f8');L=np.linalg.norm(b-a);e=min(r*.3,L*.2);lathe(o,a,b-a,[(0,0),(r-e,0),(r,e),(r,L-e),(r-e,L),(0,L)],cls,seg)
def piston(o,a,b,r):
  a,b=np.array(a,'f8'),np.array(b,'f8');m=a+(b-a)*.52;rod(o,a,m,r,GUN);rod(o,m-(b-a)*.03,m+(b-a)*.03,r*1.25,STEEL);rod(o,m,b,r*.55,CHROME);rod(o,a-(b-a)*.02,a+(b-a)*.06,r*1.3,STEEL);rod(o,b-(b-a)*.07,b,r*1.1,STEEL)
def hose(o,pts,r,cls=BLACK,seg=10,n=26,rib=.12):
  P_=np.array(pts,'f8');P_=np.concatenate([[2*P_[0]-P_[1]],P_,[2*P_[-1]-P_[-2]]]);C=[]
  for i in range(1,len(P_)-2):
    for t in np.linspace(0,1,n//(len(P_)-3),endpoint=False):
      a,b,c,d=P_[i-1:i+3];C.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
  C.append(P_[-2]);C=np.array(C);T=nz(np.gradient(C,axis=0));u=nz(np.cross(T,[.3,.2,1]));v=np.cross(T,u);a=np.linspace(0,2*np.pi,seg+1);R=np.cos(a)[None,:,None]*u[:,None]+np.sin(a)[None,:,None]*v[:,None];rr=r*(1+rib*(np.arange(len(C))%2))[:,None,None];X=C[:,None]+R*rr
  A,B,D,E=X[:-1,:-1],X[1:,:-1],X[1:,1:],X[:-1,1:];na,nb,nd,ne=R[:-1,:-1],R[1:,:-1],R[1:,1:],R[:-1,1:];o.add(np.concatenate([np.stack([A,D,B],2).reshape(-1,3,3),np.stack([A,E,D],2).reshape(-1,3,3)]),cls,np.concatenate([np.stack([na,nd,nb],2).reshape(-1,3,3),np.stack([na,ne,nd],2).reshape(-1,3,3)]))
def bolt(o,c,n,r=.020):lathe(o,c-np.array(n)*.012,n,[(r*1.0,0),(r*1.0,.020),(r*.75,.028),(r*.55,.028,BLACK),(r*.45,.018,BLACK),(0,.018)],STEEL,8)
def ellip(o,c,r,cls,nu=48,nv=28):
  u=np.linspace(0,2*np.pi,nu+1);v=np.linspace(-np.pi/2,np.pi/2,nv+1);U,V=np.meshgrid(u,v,indexing='ij');D=np.stack([np.cos(V)*np.sin(U),np.sin(V),np.cos(V)*np.cos(U)],-1);X=np.array(c)+D*np.array(r);N=nz(D/np.array(r));f=lambda A:np.concatenate([np.stack([A[:-1,:-1],A[1:,:-1],A[1:,1:]],2).reshape(-1,3,3),np.stack([A[:-1,:-1],A[1:,1:],A[:-1,1:]],2).reshape(-1,3,3)]);o.add(f(X),cls,f(N))
def disc(o,c,ax,r,glow=True):
  lathe(o,c,ax,[(r*.9,-.10),(r,-.06),(r,.05),(r*.90,.085),(r*.74,.085,GUN),(r*.70,.045,GUN),(r*.56,.045,GLOW if glow else GUN),(r*.46,.045,GUN),(r*.42,.075,STEEL),(r*.16,.095,STEEL),(0,.095)],STEEL,40)
def onE(E,pts,lift=0.):
  (cx,cy,cz),(rx,ry,rz)=E;out=[]
  for q in pts:
    if len(q)==3:out.append(q);continue
    x,y=q;d=1-((x-cx)/rx)**2-((y-cy)/ry)**2;z=cz+rz*np.sqrt(max(d,.015));n=nz(np.array([(x-cx)/rx**2,(y-cy)/ry**2,(z-cz)/rz**2]));out.append(np.array([x,y,z])+n*lift)
  L=Pts(out);L.E=(E,lift);return L
class Pts(list):E=None
full=lambda L:[(x,y) for x,y in L]+[(-x,y) for x,y in L[::-1] if x>1e-6]   # a centre piece, both halves
def strip(o,a,b,w,n=(0,0,1),cls=GLOW):   # a light let into a channel
  a,b,n=np.array(a,'f8'),np.array(b,'f8'),nz(np.array(n,'f8'));t=nz(b-a);s=np.cross(n,t)*w/2;plate(o,[a-s,b-s,b+s,a+s],cls,.03,.006,.0,0.)
def slats(o,a,b,k,w,h,n,cls=BLACK):
  a,b=np.array(a,'f8'),np.array(b,'f8');u=nz(b-a);n=nz(np.array(n,'f8'));v=np.cross(n,u)
  for i in range(k):
    c=a+(b-a)*(i+.5)/k;plate(o,[c-u*w/2-v*h/2,c+u*w/2-v*h/2,c+u*w/2+v*h/2,c-u*w/2+v*h/2],cls,.05,.008,0,0)
exec(open('build.py').read())
def finish(k,o):
  t=np.concatenate(o.t);n=np.concatenate(o.n);c=np.concatenate(o.c);q=np.concatenate(o.q)
  f=nz(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]));fl=(f*n.sum(1)).sum(1)<0
  for A in (t,n,q):A[fl]=A[fl][:,::-1]
  Q=q.reshape(-1,3);key=np.round(np.concatenate([t.reshape(-1,3)*4000,n.reshape(-1,3)*60,np.repeat(c,3)[:,None]*1000.,Q[:,:1]*10,Q[:,1:]*4],1)).astype('i8');_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);return t.reshape(-1,3)[ix],n.reshape(-1,3)[ix],np.repeat(c,3)[ix],inv.reshape(-1,3),Q[ix]
def trace(o,n,R,S,tri_c,tri_ao,tri_b,reach=.55):
  """follow real rays: how much of the hall a point sees, and the colour its neighbours throw back at it"""
  A=np.zeros(len(o));B=np.zeros((len(o),3))
  for d in S:
    w=nz(n*1.02+d);loc,ir,it=R.intersects_location(o+n*.006,w,multiple_hits=False);D=np.linalg.norm(loc-o[ir],axis=1);k=np.exp(-D/reach);np.add.at(A,ir,k) if False else A.__setitem__(ir,A[ir]+k)
    B[ir]+=(ALB[tri_c[it]]*(tri_ao[it][:,None]+(0 if tri_b is None else tri_b[it]))+EMI[tri_c[it]])*np.exp(-D/1.6)[:,None]
  return np.clip(1-A/len(S)*1.03,0,1),B/len(S)
ALB=np.array([[.02,.02,.022],[.07,.07,.077],[.14,.14,.15],[.55,.555,.58],[.52,.004,.014],[.1,0,0],[.9,.9,.92],[.5,.49,.5]]);EMI=np.zeros((8,3));EMI[5]=[5,.02,.02]
if __name__=='__main__':
  import trimesh;from trimesh.ray.ray_pyembree import RayMeshIntersector as RI;from PIL import Image
  t0=time.time();S2=2048;H2=pack(S2);HH=4096;print('charts',len(charts),'height',H2);assert H2<=HH,H2
  G={k:finish(k,o) for k,o in parts.items()};key=[k for k in G if k!='eyes'];allt=np.concatenate([np.concatenate([G[k][0][G[k][3]],(G[k][0][G[k][3]]*[-1,1,1])[:,::-1]]) for k in key]);M=trimesh.Trimesh(allt.reshape(-1,3),np.arange(len(allt)*3).reshape(-1,3),process=False);R=RI(M)
  tc=np.concatenate([np.tile(G[k][2][G[k][3][:,0]],2) for k in key]).astype(int);rng=np.random.default_rng(1);S=nz(rng.normal(size=(110,3)));ao={};bo={}
  one=np.ones(len(tc))
  for k in G:ao[k],_=trace(G[k][0],G[k][1],R,S,tc,one,None)
  tri=lambda D:np.concatenate([np.concatenate([D[k][G[k][3]].mean(1)]*2) for k in key])
  ta=tri(ao)
  for k in G:_,bo[k]=trace(G[k][0],G[k][1],R,S,tc,ta,None)
  tb=tri(bo)
  for k in G:_,bo[k]=trace(G[k][0],G[k][1],R,S,tc,ta,tb)     # the second bounce
  print('vertices lit',round(time.time()-t0,1))
  from scipy.ndimage import gaussian_filter as gf,zoom
  S3=nz(rng.normal(size=(40,3)))
  for c in charts:
    m=c['d'][::2,::2]>-.012;a=np.ones(m.shape);a[m]=trace(c['pos'][m],c['nor'][m],R,S3,tc,ta,None)[0];w=m*1.;a=gf(np.where(m,a,0),1.6)/np.maximum(gf(w,1.6),1e-3);a=np.where(gf(w,1.6)>.02,a,1);c['ao']=c['ao']*np.clip(zoom(a,(c['h']/a.shape[0],c['w']/a.shape[1]),order=1),0,1)
  print('texels lit',round(time.time()-t0,1))
  maps={m:np.full((HH,S2),v,'f4') for m,v in (('nx',0),('ny',0),('ao',1),('tone',0))}
  for c in charts:
    for m in maps:maps[m][c['y']:c['y']+c['h'],c['x']:c['x']+c['w']]=c[m]
  for m in('nx','ny'):maps[m]=np.sign(maps[m])*np.sqrt(np.abs(maps[m]))
  g8=lambda a:np.round(np.clip(a,0,1)*255).astype('u1')
  for m in maps:
    im=Image.fromarray(g8(maps[m] if m=='ao' else maps[m]*.5+.50196));im.save(f'big_{m}.webp',quality=92 if m[0]=='n' else 80,method=5);im.resize((S2//2,HH//2),Image.LANCZOS).save(f'small_{m}.webp',quality=90 if m[0]=='n' else 78,method=5)
  buf=b'';meta=[];tot=0;Q=6/32767;cx=np.array([[c['x'],c['y']] for c in charts]+[[0,0]]);b8=lambda x:np.round(np.clip(x,0,1)*255)
  for k,(v,n,c,f,q) in G.items():
    ht=np.zeros(len(v))
    for tip,l in HEAT:ht=np.maximum(ht,np.exp(-(np.linalg.norm(v-tip,axis=1)/l)**2*1.15)*np.where(c==7,1,.62))
    assert np.abs(v).max()<5.99,k;p=np.hstack([np.round(v/Q),np.zeros((len(v),1))]).astype('<i2').tobytes();nn=np.round(np.hstack([n,np.zeros((len(n),1))])*32767).astype('<i2').tobytes();has=q[:,0]>=0;A=np.stack([c*32,has*255,ao[k]*255,ht*255],1).round().astype('u1').tobytes();B=np.concatenate([b8(np.sqrt(bo[k]/1.2)),np.zeros((len(v),1))],1).astype('u1').tobytes()
    uv=(q[:,1:]+.5+cx[q[:,0].astype(int)])/[S2,HH];uv[~has]=0;U=np.round(np.clip(uv,0,1)*65535).astype('<u2').tobytes();I=f.astype('<u2' if len(v)<65536 else '<u4').tobytes();I+=b'\0'*(-len(I)%4)
    L=np.cumsum([len(buf),len(p),len(nn),len(A),len(B),len(U)]);meta.append(dict(k=k,c=len(v),p=int(L[0]),n=int(L[1]),a=int(L[2]),b=int(L[3]),q=int(L[4]),i=int(L[5]),t=int(f.size),w=2 if len(v)<65536 else 4,fly=parts[k].fly,mid=[float(x) for x in (v.min(0)+v.max(0))/2]));buf+=p+nn+A+B+U+I;tot+=len(f)
  h=json.dumps(meta).encode();h+=b' '*(-len(h)%4);open('mecha.bin','wb').write(struct.pack('<I',len(h))+h+buf);print(tot,len(buf)//1024,'KB',round(time.time()-t0,1))
