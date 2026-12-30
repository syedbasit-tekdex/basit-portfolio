/** The other dimension. Sky, clouds and weather are painted in flat tones; 3D objects arrive as flat colour plus normals and get inked. */
export const ANIME_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D tone,nrm; uniform vec2 res,look,hole; uniform float t,s,fly,open,dpr,shut,flash;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
float puff(vec2 p){ vec2 i=floor(p),f=fract(p); float d=1.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),q=g+.5+(h2(i+g)-.5)*.8-f; d=min(d,dot(q,q)); } return 1.-sqrt(d); }
float mass(vec2 p){ return puff(p)*.60+puff(p*2.3+7.)*.27+puff(p*5.1+3.)*.13; }
struct Pal{ vec3 top,mid,low,lit,sha,deep; };
// only his colours: white, black, bright red and the greys and dark reds between them
Pal pal(int i){ if(i<=0)return Pal(vec3(.80,.80,.82),vec3(.90,.90,.915),vec3(.97),vec3(1.),vec3(.80,.80,.82),vec3(.60,.60,.63)); if(i==1||i==6)return Pal(vec3(.80,.0,.13),vec3(.90,.0,.165),vec3(1.,.16,.28),vec3(1.),vec3(1.,.72,.76),vec3(.62,.0,.11));
  if(i==2)return Pal(vec3(.02,.015,.025),vec3(.07,.02,.035),vec3(.38,.0,.07),vec3(.30,.27,.30),vec3(.13,.10,.13),vec3(.05,.03,.05)); if(i==3)return Pal(vec3(.22,.0,.04),vec3(.55,.0,.09),vec3(.95,.05,.18),vec3(1.,.90,.92),vec3(.95,.34,.44),vec3(.42,.0,.08)); return Pal(vec3(.86,.86,.88),vec3(.94,.94,.95),vec3(1.),vec3(1.),vec3(.84,.84,.86),vec3(.66,.66,.69)); }
Pal mixp(Pal a,Pal b,float k){ return Pal(mix(a.top,b.top,k),mix(a.mid,b.mid,k),mix(a.low,b.low,k),mix(a.lit,b.lit,k),mix(a.sha,b.sha,k),mix(a.deep,b.deep,k)); }
vec3 cloud(vec3 c,vec2 p,float thr,Pal P,float soft){ float m=mass(p)-thr; if(m<0.)return c; float l=mass(p+vec2(-.16,.20))-thr; vec3 k=l<m-.015?P.lit:(m>.16?P.deep:P.sha); if(m<.018)k=P.lit; return mix(c,k,soft); }
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*res; float asp=res.x/res.y; vec2 q=(px-hole)/res.y; float r=length(q),an=atan(q.y,q.x);
  // the mouth of the portal: round, but it boils
  float cover=1.; float edge=0.; if(open<9.){ float wob=(sin(an*5.+t*3.)+sin(an*9.-t*4.3)*.6+sin(an*14.+t*6.)*.3)*.007*(1.+open*2.); float R=open+wob; float w=1.6/res.y; cover=1.-smoothstep(R-w,R+w,r); edge=smoothstep(R-.030-.05*open,R-.004,r)*cover; if(cover<=0.)discard; }
  float th=floor(t*12.)/12.; int i=int(floor(s)); Pal P=mixp(pal(i),pal(i+1),smoothstep(.62,1.,fract(s))); float storm=smoothstep(1.7,2.,s)*(1.-smoothstep(2.7,3.,s));
  vec2 v=vec2((uv.x-.5)*asp,uv.y-.5)-look*vec2(.018,-.012); float swirl=open<9.?(1.-smoothstep(0.,1.6,open))*1.2*exp(-r*2.):0.; v=mat2(cos(swirl),sin(swirl),-sin(swirl),cos(swirl))*v; float hz=-.12; float y=v.y-hz;
  // sky in painted bands
  float g=clamp(y/.64,0.,1.); g=mix(g,floor(g*9.+.5)/9.,.55); vec3 c=g<.5?mix(P.low,P.mid,g*2.):mix(P.mid,P.top,g*2.-1.);
  vec2 sun=vec2(.36*min(asp,1.3),.30); float sd=length(v-sun); if(storm<.9){ float redsky=smoothstep(.5,.2,P.mid.g); vec3 sc_=mix(vec3(.894,.0,.165),vec3(1.),redsky); c=mix(c,sc_,(1.-storm)*(smoothstep(.088,.086,sd)+.13*smoothstep(.150,.148,sd)+.08*smoothstep(.225,.223,sd))); }
  if(y>0.){ // towers of cumulus standing on the horizon
    for(int k=0;k<3;k++){ float f=float(k); float sc=1.6+f*.95; vec2 p=vec2(v.x*sc+f*5.3+t*.012*(f+1.)+fly*.020*(f+1.),y*sc*1.05); float tall_=.34-f*.095+.20*puff(vec2(p.x*.55+f*3.,1.5)); float thr=.40+smoothstep(0.,1.,y/tall_)*.62; c=cloud(c,p*1.9,thr,P,1.); } }
  else { // and a floor of cloud rushing underneath
    float d=.16/(-y+.010); vec2 p=vec2(v.x*d*2.2,d*1.4+fly*.62+t*.10); float far=smoothstep(9.,1.5,d); vec3 sea=mix(P.low,mix(P.sha,P.deep,.45),far); float m=mass(p*.85); float l=mass(p*.85+vec2(-.14,.20)); vec3 k=m>.60?(l<m-.012?P.lit:P.sha):sea; if(m>.60&&m<.612)k=P.lit; c=mix(P.low,k,smoothstep(14.,5.,d)); }
  if(storm>0.){ vec2 rp=vec2(v.x*1.+v.y*.22,v.y); for(int k=0;k<2;k++){ float f=float(k); float id=floor(rp.x*(46.+f*34.)); float ry=fract(rp.y*(1.1+f*.5)+th*(3.2+f)+h1(id+f*9.)*7.); float on=step(.70,h1(id*3.1+f)); float ln=smoothstep(.10,.0,abs(fract(rp.x*(46.+f*34.))-.5))*step(ry,.16)*on; c=mix(c,vec3(1.,.72,.80),ln*.50*storm); }
    float fl=step(.965,h1(floor(t*8.)))*storm; float bx=.32*sin(floor(t*2.)*7.); float zig=bx+(abs(fract(v.y*3.4)-.5)-.25)*.20+(abs(fract(v.y*9.+.3)-.5)-.25)*.06; c=mix(c,vec3(1.,.86,.90),fl*(.42+smoothstep(.009,.004,abs(v.x-zig))*step(0.,y))); }
  // objects: flat paint first, then the ink
  vec4 T=texture(tone,uv); vec3 pc=pow(clamp(T.rgb/max(T.a,1e-3),0.,1.),vec3(1./2.2)); vec2 e=vec2(1.35*dpr)/res; vec4 n0=texture(nrm,uv),nx=texture(nrm,uv+vec2(e.x,0.)),ny=texture(nrm,uv+vec2(0.,e.y)),nl=texture(nrm,uv-vec2(e.x,0.)),nd=texture(nrm,uv-vec2(0.,e.y));
  float ink=max(length(nx-nl),length(ny-nd)); ink=smoothstep(.34,.52,ink); c=mix(c,pc,clamp(T.a,0.,1.)); c=mix(c,vec3(.035,.02,.03),ink);
  // speed lines while travelling
  float go=clamp(flash,0.,1.); if(go>.01){ float a=floor(an*46.); float rr=h1(a+floor(th*12.)*13.); float ln=step(.60,rr)*smoothstep(.30+rr*.35,.95,r*1.35)*smoothstep(.5,.18,abs(fract(an*46.)-.5)); c=mix(c,mix(vec3(.894,.0,.165),vec3(1.),step(P.mid.g,.5)),ln*go*.92); }
  c=mix(c,vec3(1.,.86,.90),edge*.9); if(edge>.55)c=vec3(1.); 
  // iris out, the way old episodes end
  if(shut>0.){ float R=(1.-shut)*1.25; float w=1.5/res.y; c=mix(c,vec3(.027,.025,.03),smoothstep(R-w,R+w,length(vec2(v.x,v.y+.0)))); }
  o=vec4(c,cover); }`;
