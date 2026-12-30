# One armour plate, made the way a real one is: a curved pressing with a broad chamfer, a rolled edge, and machined detail that lives in a texture.
import numpy as np,zlib
from scipy.ndimage import gaussian_filter,map_coordinates
from scipy.interpolate import RBFInterpolator
from scipy.spatial import Delaunay,cKDTree
nz=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
charts=[]   # dict(den,w,h,nx,ny,ao,tone, uvref list)
def sdf(P,X):  # signed distance, + inside. P (k,2), X (...,2)
  d=np.full(X.shape[:-1],1e9);ins=np.zeros(X.shape[:-1],bool)
  for i in range(len(P)):
    a,b=P[i],P[(i+1)%len(P)];e=b-a;w=X-a;t=np.clip((w@e)/(e@e+1e-18),0,1);d=np.minimum(d,np.linalg.norm(w-t[...,None]*e,axis=-1))
    c=((a[1]>X[...,1])!=(b[1]>X[...,1]));xx=(b[0]-a[0])*(X[...,1]-a[1])/(b[1]-a[1]+1e-18)+a[0];ins^=c&(X[...,0]<xx)
  return np.where(ins,d,-d)
def roundpoly(P,Z,r):   # soften corners; Z is the height at each corner
  k=len(P);out=[]
  for i in range(k):
    a,b,c=P[i-1],P[i],P[(i+1)%k];la,lc=np.linalg.norm(a-b),np.linalg.norm(c-b);s=min(r,la*.28,lc*.28);p0=b+(a-b)/la*s;p2=b+(c-b)/lc*s;z0=Z[i]+(Z[i-1]-Z[i])*s/la;z2=Z[i]+(Z[(i+1)%k]-Z[i])*s/lc
    for t in np.linspace(0,1,7):
      q=(1-t)**2*p0+2*t*(1-t)*b+t*t*p2;out.append((*q,(1-t)**2*z0+2*t*(1-t)*Z[i]+t*t*z2))
  return np.array(out)
def resample(Q,h):
  o=[]
  for i in range(len(Q)):
    a,b=Q[i],Q[(i+1)%len(Q)];n=max(1,int(np.ceil(np.linalg.norm((b-a)[:2])/h)));o+= [a+(b-a)*j/n for j in range(n)]
  return np.array(o)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def noise(shape,rng,s):
  g=gaussian_filter(rng.normal(size=shape),s,mode='wrap');return g/(g.std()+1e-9)
def armor(o,p,c,n,cls,th,bv,lift,den,mesh,trim,seed,centre,E=None):
  rng=np.random.default_rng(seed);k=len(p)
  u=nz(np.cross([0,1,0] if abs(n[1])<.92 else [0,0,-1],n));v=np.cross(n,u);P=np.stack([(p-c)@u,(p-c)@v],1);Z=(p-c)@n
  if centre:P[:,0]+=(c@u)*1.
  ox=c-(u*(c@u) if centre else 0)
  R=roundpoly(P,Z,.055);B=resample(R,mesh*.8)
  lo,hi=R[:,:2].min(0),R[:,:2].max(0)
  if centre:m=max(-lo[0],hi[0]);lo[0],hi[0]=-m,m
  pad=th+.03;lo=lo-pad;hi=hi+pad;W,H=np.ceil((hi-lo)*den).astype(int)+1
  if centre:W|=1;lo[0]=-(W-1)/2/den
  gx,gy=lo[0]+np.arange(W)/den,lo[1]+np.arange(H)/den;X=np.stack(np.meshgrid(gx,gy),-1);d=sdf(R[:,:2],X);D=d.max()
  bv=min(max(bv*.62,.013),D*.3);L=max(lift,.02)
  # the pressing: a wide chamfer up to a gently crowned face
  wd=np.clip(D*.40,.035,.11);q=np.clip((d-bv)/wd,0,1);Hm=L*1.0*q+L*.22*np.clip((d-bv)/max(D-bv,1e-3),0,1)**.8;Hm=gaussian_filter(np.where(d>0,Hm,0),max(1.,den*.0065))
  # machined detail
  px=1/den;gw=max(.0046,2.1*px);Hd=np.zeros_like(d);tone=np.zeros_like(d)
  def groove(dist,w=gw,dep=.0052,mask=1.):
    nonlocal Hd,tone;g=np.exp(-(dist/w)**2*1.3)*mask;Hd=Hd-dep*g*(1 if den>400 else 1.3);tone=np.minimum(tone,-.72*g)
  A=np.abs(X[...,0]) if centre else X[...,0];Y=X[...,1]
  cov=np.array([P[:,0].std(),P[:,1].std()]);ang=.5*np.arctan2(2*((P[:,0]-P[:,0].mean())*(P[:,1]-P[:,1].mean())).mean(),(P[:,0].var()-P[:,1].var())) if not centre else np.pi/2
  mx,my=(0,P[:,1].mean()) if centre else P.mean(0);al=(X[...,0]-mx)*np.cos(ang)+(Y-my)*np.sin(ang);ac=-(X[...,0]-mx)*np.sin(ang)+(Y-my)*np.cos(ang)
  if centre:ac=np.abs(ac)
  span=np.ptp(al[d>0]);inner=np.zeros_like(d,bool)
  if D>.075:
    e=min(D*.40+.008,.075);groove(d-e);inner=d>e      # inset panel
    Hd+=.0045*sst(e,e+.012,d)
    if span>.5 and rng.random()<.62:
      for f in ([rng.uniform(-.24,-.12),rng.uniform(.10,.26)] if span>1.1 else [rng.uniform(-.12,.16)]):
        sk=rng.choice([0,0,-.45,.45]);j=al-f*span-sk*ac;groove(j/np.hypot(1,sk),mask=(d>.004)*1.)
        if rng.random()<.6:tone=np.where((j>0)&inner&(tone>-.2),-.22,tone)           # one bay in a darker tone
    if D>.15 and rng.random()<.6:   # a recessed hatch or a row of slots in the clear middle
      a0,b0=np.unravel_index(np.argmax(d*(1 if not centre else (np.abs(X[...,0])<px*2))),d.shape);cx,cy=X[a0,b0];s=D*.27;la=(X[...,0]-cx)*np.cos(ang)+(Y-cy)*np.sin(ang);lb=-(X[...,0]-cx)*np.sin(ang)+(Y-cy)*np.cos(ang)
      if rng.random()<.55:
        for i in (-1,0,1):
          r=np.hypot(np.maximum(np.abs(lb)-s*.62,0),la-i*s*.42)-s*.10;m=sst(.006,-.004,r);Hd-=.016*m;tone=np.minimum(tone,-1.*m)
      else:
        r=np.maximum(np.abs(la)+.35*np.abs(lb)-s*1.0,np.abs(lb)-s*.62);groove(r,mask=1.);Hd+=.005*sst(.004,-.008,r)
        r=np.hypot(la,lb)-s*.17;m=sst(.004,-.004,r);Hd-=.010*m;tone=np.minimum(tone,-.9*m)
    # screws, sat in their own cups
    I=[] if rng.random()<.35 else [i for i in range(0,k,2)];spots=[]
    for i in I:
      a,b,c2=P[i-1],P[i],P[(i+1)%k];bi=nz(nz(a-b)+nz(c2-b));
      for t in np.linspace(.03,.4,30):
        s=b+bi*t
        if sdf(R[:,:2],s[None])[0]>e*.52:spots.append(s);break
    r0=min(.0100,e*.24)
    for s in spots:
      if centre and s[0]<-1e-6:continue
      rr=np.hypot(A-abs(s[0]) if centre else X[...,0]-s[0],Y-s[1]);cup=sst(r0*1.45,r0*1.2,rr);Hd=Hd*(1-cup)-.007*cup+.006*sst(r0*1.05,r0*.8,rr)-.008*sst(r0*.5,r0*.36,rr);tone=np.where(rr<r0*1.45,np.where(rr<r0*.42,-1,np.where(rr<r0*1.0,.55,-.9)),tone)
  # curvature of the finished surface decides where paint wears off (convex) and where dirt stays (concave); ridged and fractal noise break it up
  bb=np.clip(bv-d,0,bv);Ht=Hm+Hd-(bv-np.sqrt(np.maximum(bv*bv-bb*bb,0)))
  Ht=np.where(d>0,Ht,-bv);K=(Ht-gaussian_filter(Ht,den*.010))/.0042;K2=(Ht-gaussian_filter(Ht,den*.022))/.012
  sy=(lambda a:(a+a[:,::-1])*.7071) if centre else (lambda a:a)
  fb=sy(sum(noise(d.shape,rng,max(.7,den*.05/2**o))*.55**o for o in range(5)));rm=sy(1-np.abs(noise(d.shape,rng,den*.020)))+.5*sy(1-np.abs(noise(d.shape,rng,max(.7,den*.007))))
  wearm=np.clip(K,0,2)*.62+np.clip(K2,0,2)*.35+fb*.13+(rm-.7)*.20;chip=sst(.98,1.22,wearm)*(d>0)
  dirt=np.clip(-K*.8-K2*.35,0,1)*(.7+.3*np.clip(fb,-1,1));tone=np.minimum(tone,-.62*np.clip(dirt,0,1));tone=np.where(tone>-.22,np.maximum(tone,chip*.9),tone)
  hb=gaussian_filter(Hd,den*.02);ao=np.clip(1-np.maximum(hb-Hd,0)*70,.25,1)
  Hs=gaussian_filter(Hd,1.0)+np.where(d>-.01,Hm,0);gyy,gxx=np.gradient(Hs,px);nx,ny=-gxx,-gyy;q=1/np.sqrt(1+nx*nx+ny*ny);nx,ny=nx*q,ny*q;fade=sst(0,bv,d);nx=nx*fade;ny=ny*fade
  ch=dict(w=W,h=H,nx=nx,ny=ny,ao=ao,tone=tone,d=d);cid=len(charts);charts.append(ch)
  # --- the solid
  bz=B if len(B)<400 else B[::len(B)//400+1];
  if E is not None:   # ask the ellipsoid underneath where its skin is
    (ec,er),lf=E;ec=np.array(ec);er=np.array(er)+lf;gq=np.stack(np.meshgrid(np.linspace(lo[0],hi[0],13),np.linspace(lo[1],hi[1],13)),-1).reshape(-1,2);gq=gq[sdf(R[:,:2],gq)>.05];O=ox+u*gq[:,:1]+v*gq[:,1:]
    if len(gq):
      a_=((n/er)**2).sum();b_=2*((O-ec)/er*(n/er)).sum(1);c_=(((O-ec)/er)**2).sum(1)-1;D_=b_*b_-4*a_*c_;k_=D_>0;zz=(-b_[k_]+np.sqrt(D_[k_]))/(2*a_);bz=np.concatenate([bz,np.column_stack([gq[k_],zz])])
  rbf=RBFInterpolator(bz[:,:2]+rng.normal(size=(len(bz),2))*1e-6,bz[:,2],kernel='thin_plate_spline',smoothing=1e-6)
  gz=8;cu=X[::gz,::gz];base=rbf(cu.reshape(-1,2)).reshape(cu.shape[:2])
  hy,hx=np.mgrid[0:H:2,0:W:2];bs=map_coordinates(base,[hy/gz,hx/gz],order=1,mode='nearest')+Hm[::2,::2]+Hd[::2,::2]*.5;xx=X[::2,::2]
  ch['pos']=ox+u*xx[...,:1]+v*xx[...,1:]+n*bs[...,None];g1,g0=np.gradient(gaussian_filter(bs,1.2),2/den);ch['nor']=nz(n-u*g0[...,None]-v*g1[...,None])
  def smp(F,q,s=1.):return map_coordinates(F,[(q[:,1]-lo[1])*den/s,(q[:,0]-lo[0])*den/s],order=3 if s>1 else 1,mode='nearest')
  zf=lambda q:rbf(q)+smp(Hm,q)
  def nor(q):
    e=.006;e=.02;ax=(rbf(q+[e,0])-rbf(q-[e,0]))/(2*e);ay=(rbf(q+[0,e])-rbf(q-[0,e]))/(2*e);return nz(n-u*ax[:,None]-v*ay[:,None])
  Bd=B[:,:2];tg=nz(np.roll(Bd,-1,0)-np.roll(Bd,1,0));out=np.stack([tg[:,1],-tg[:,0]],1)
  if (sdf(R[:,:2],Bd+out*.004)>0).mean()>.5:out=-out
  bw=np.full(len(Bd),bv)     # near a sharp tip the edge radius has to shrink or the plate folds over itself
  for _ in range(7):
    bad=sdf(R[:,:2],Bd-out*bw[:,None])<bw*.72;bw=np.where(bad,bw*.6,bw)
  for _ in range(6):bw=np.minimum(bw,(np.roll(bw,1)+bw+np.roll(bw,-1))/3+1e-9)
  O3=out[:,:1]*u+out[:,1:]*v;rings=[];ths=np.linspace(0,np.pi/2,4)
  pos=lambda q,z:ox+u*q[:,:1]+v*q[:,1:]+n*z[:,None]
  for t in ths:   # from the face round to the wall
    ins=bw*(1-np.sin(t));q=Bd-out*ins[:,None];nf=nor(Bd-out*bw[:,None]*1.2);zz=zf(Bd-out*bw[:,None])-bw*(1-np.cos(t));rings.append((pos(q,zz),nz(nf*np.cos(t)+O3*np.sin(t)),q))
  zw=zf(Bd-out*bw[:,None])-bw;dp=max(th-bv,.01);rings.append((pos(Bd-out*.0,zw-dp),O3,Bd+out*dp*.9));m=len(Bd)
  keep=lambda tri2:(tri2.mean(1)[:,0]>=-1e-7) if centre else np.ones(len(tri2),bool)
  for (a,na,qa),(b,nb,qb) in zip(rings[:-1],rings[1:]):
    i=np.arange(m);j=(i+1)%m;T=np.concatenate([np.stack([a[i],b[i],b[j]],1),np.stack([a[i],b[j],a[j]],1)]);N=np.concatenate([np.stack([na[i],nb[i],nb[j]],1),np.stack([na[i],nb[j],na[j]],1)]);Q=np.concatenate([np.stack([qa[i],qb[i],qb[j]],1),np.stack([qa[i],qb[j],qa[j]],1)]);w=keep(Q);o.add(T[w]-(np.minimum(T[w]@u,0)[...,None]*u if centre else 0),trim if (trim is not None and b is rings[-1][0]) else cls,N[w],(cid,(Q[w]-lo)*den))
  q0=rings[0][2];g=np.stack(np.meshgrid(np.arange(np.floor(lo[0]/mesh),np.ceil(hi[0]/mesh)+1)*mesh,np.arange(np.floor(lo[1]/mesh),np.ceil(hi[1]/mesh)+1)*mesh),-1);
  g=g.reshape(-1,2);dg=sdf(R[:,:2],g);br=[bv+wd*.04,bv+wd*.5,bv+wd];ok=dg>bv+mesh*.30
  for b_ in br:ok&=np.abs(dg-b_)>mesh*.30
  g=g[ok];fine=resample(R,mesh*.45)[:,:2];t2=nz(np.roll(fine,-1,0)-np.roll(fine,1,0));o2=np.stack([t2[:,1],-t2[:,0]],1);o2=-o2 if (sdf(R[:,:2],fine+o2*.004)>0).mean()>.5 else o2
  for b_ in br:       # real corners along the fold of the chamfer
    if b_<D*.97:
      cc=fine-o2*b_;cc=cc[np.abs(sdf(R[:,:2],cc)-b_)<b_*.04+.0015]
      if len(cc):
        kp=[]
        for z_ in cc:
          if all(np.hypot(*(z_-w_))>mesh*.22 for w_ in kp[-3:]+kp[:2]):kp.append(z_)
        g=np.concatenate([g,np.array(kp)])
  if centre:
    ax=np.arange(R[:,1].min(),R[:,1].max(),mesh*.4);ax=np.stack([ax*0,ax],1);g=np.concatenate([g[np.abs(g[:,0])>mesh*.35],ax[sdf(R[:,:2],ax)>bv*1.3]])
  V=np.concatenate([q0,g])
  if len(g):   # follow the chamfer break so its crease is held by real corners
    pass
  tr=Delaunay(V+rng.normal(size=V.shape)*1e-7).simplices;cen=V[tr].mean(1);a=V[tr];ar=np.abs((a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0]));tr=tr[(sdf(q0,cen)>0)&(ar>1e-8)];tr=tr[keep(V[tr])]
  zz=zf(V);zz[:m]=zf(q0);p3=pos(V,zz);nn3=nor(V);nn3[:m]=rings[0][1];flat=lambda T:T-np.minimum(T@u,0)[...,None]*u if centre else T
  o.add(flat(p3[tr]),cls,nn3[tr],(cid,(V[tr]-lo)*den))
  bk=rings[-1][0];cb=bk.mean(0);i=np.arange(m);j=(i+1)%m;o.add(np.stack([np.repeat(cb[None],m,0),bk[j],bk[i]],1),1)
def pack(size):
  idx=sorted(range(len(charts)),key=lambda i:-charts[i]['h']);x=y=2;row=0
  for i in idx:
    c=charts[i]
    if x+c['w']+3>size:x=2;y+=row+3;row=0
    c['x'],c['y']=x,y;x+=c['w']+3;row=max(row,c['h'])
  return y+row+2
