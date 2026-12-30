import { WIND } from "./wind.glsl";
/** 200 straight threads, one for each interview. They let go one at a time. The middle one holds. */
export const LINES_VS = `#version 300 es
precision highp float; precision highp int; uniform float t,q,N,M,dpr,energy,mx_; uniform vec2 res; out float side; out vec2 lit; out float wpx;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
vec3 at(float id,float u,out vec2 l,out float w){ float mid=floor(N*.5); bool last=id==mid; float rk=h1(id*3.7+1.); float s=last?0.:max(0.,(q*1.10-.02-rk*.80)/.10); float asp=res.x/res.y;
  vec2 p=vec2(((id+.5)/N*2.-1.)*asp*1.04,1.12-u*2.24); float d=(p.x-mx_*asp)/.07; p.x+=exp(-d*d)*sin(u*3.14159)*.05*sin(t*11.+id*.3)*energy; float near=last?0.:smoothstep(.0,.5,s)*(1.-smoothstep(.5,1.,s)); float f=max(0.,s-.5); p.y-=f*f*3.2; p.x+=sin(u*5.+id)*f*.012;
  float open=last?smoothstep(.70,.95,q):0.; l=vec2(last?1.:mix(.30,1.,near)*(1.-smoothstep(1.2,1.7,s)),last?smoothstep(.55,.9,q):near); w=last?1.3+5.*open:1.; return vec3(p,0.); }
void main(){ float u=float(gl_VertexID>>1)/(M-1.); side=float(gl_VertexID&1)*2.-1.; float w; vec3 p=at(float(gl_InstanceID),u,lit,w); w=w*.9*dpr+.5; wpx=w; gl_Position=vec4(p.x*res.y/res.x+side*w/res.x*2.,p.y,0.,1.); }`;
export const LINES_FS = `#version 300 es
precision highp float; in float side; in vec2 lit; in float wpx; out vec4 o; void main(){ float a=clamp((1.-abs(side))*wpx,0.,1.)*lit.x; o=vec4(mix(vec3(.80,.78,.80),vec3(.80,.0,.022),lit.y)*a*(1.+lit.y*.5),a); }`;
export const BLUR_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D a; uniform vec2 dir;
void main(){ vec4 c=texture(a,uv)*.2; float w[4]=float[4](.18,.12,.07,.03); for(int i=0;i<4;i++){ vec2 d=dir*(float(i)+.7)*1.4; c+=(texture(a,uv+d)+texture(a,uv-d))*w[i]; } o=c; }`;
const COMMON = `
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float cutAt(vec2 p){ if(mx<=0.)return 0.; if(mx>=1.)return 1.; float wob=vn(p/res.y*2.6+vec2(t*.12,-t*.08))*.42+vn(p/res.y*6.-t*.1)*.07; float rad=length((p-centre)/length(res)*2.); return smoothstep(0.,.02,mx*1.78-.10-rad*.9-wob*.9+.06); }`;
/** picks the right object on each side of the liquid cut, before blurring */
export const PRE_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D oa,ob; uniform vec2 res,centre; uniform float t,mx;${COMMON}
void main(){ vec2 p=vec2(uv.x,1.-uv.y)*res; o=mix(texture(oa,uv),texture(ob,uv),cutAt(p)); }`;
export const SHOW_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D obj,b1,b2,dye,wdA,wdB; uniform vec4 rA,rB,calm; uniform vec3 wA,wB; uniform vec2 res,look,centre; uniform float t,mx,black,dpr,qA,qB,dim,wind;
const vec3 RED=vec3(.894,.0,.165);${COMMON}${WIND}
float word(sampler2D s,vec4 r,vec2 p,float q){ if(r.z<=0.)return 0.; vec2 w=(p-look*6.*dpr-r.xy)/r.zw; w.x+=(q-.5)*.05; float k=(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.)?1.:0.; return textureLod(s,clamp(w,0.,1.),max(0.,log2(1024./r.z)-.5)).r*k; }
vec3 film(vec3 c){ c=max(c,0.); c=c*(1.+c*.10)/(1.+c*.52)*1.18; return pow(clamp(c,0.,1.),vec3(1./2.2)); }
void main(){
  vec2 p=vec2(uv.x,1.-uv.y)*res; vec2 e=1.5/vec2(textureSize(dye,0));
  float keep=1.-smoothstep(0.,.10,min(min(uv.x-calm.x,calm.z-uv.x),min(1.-uv.y-calm.y,calm.w-1.+uv.y)));
  float d=texture(dye,uv).x*keep; vec2 g=vec2(texture(dye,uv+vec2(e.x,0.)).x-texture(dye,uv-vec2(e.x,0.)).x,texture(dye,uv+vec2(0.,e.y)).x-texture(dye,uv-vec2(0.,e.y)).x)*keep;
  float fw=clamp(fwidth(d)*1.1,.004,.05); float liq=smoothstep(.24-fw,.24+fw,d); float rim=smoothstep(.14,.24,d)*(1.-smoothstep(.24,.42,d));
  float cut=cutAt(p); float cr=cut*(1.-cut)*4.; vec2 u2=uv-g*.012*(1.-smoothstep(.3,.9,d)); p+=vec2(-g.x,g.y)*14.*dpr;
  vec3 W=mix(wA,wB,cut); W=mix(W,vec3(W.y+W.z,W.x,0.),liq); float ink=mix(word(wdA,rA,p,qA),word(wdB,rB,p,qB),cut);
  vec4 O=texture(obj,u2),B1=texture(b1,u2),B2=texture(b2,u2); vec4 Bs=texture(b2,u2+vec2(.030*res.y/res.x,.055)); vec2 n=p/res; vec2 cw=(p-centre)/res.y;
  float lv=aroundDisc(cw,.36)*13.; float ln=hairline(lv,1.1*dpr)*wind*smoothstep(.27,.40,length(cw)); float gu=gust(cw.x*.8,floor(lv+.5),t); float beam=smoothstep(.75,.0,abs((n.x-.30-look.x*.02)+(n.y-.5)*.42)); float s=length(cw*vec2(.8,1.));
  vec3 N=vec3(.022,.018,.024)+RED*.17*exp(-s*2.4)+ln*(vec3(.085)+RED*gu*1.5); N=mix(N,RED*(.26+.20*beam-.06*n.y),ink);
  vec3 D=mix(vec3(.70,.705,.725),vec3(.965,.965,.97),clamp(beam*.75+.32-.28*n.y,0.,1.)); D-=ln*vec3(.13,.127,.12); D=mix(D,RED,ln*gu*.8); D=mix(D,RED*(.80+.30*beam)-.05*n.y,ink);
  vec3 R=RED*(.62+.46*beam-.18*n.y); R-=ln*vec3(.17,.0,.026); R+=ln*gu*.6; R=mix(R,vec3(.15,.0,.028),ink*.94);
  vec3 bg=N*W.x+D*W.y+R*W.z; bg*=1.-(.30*W.x+.46*W.y+.50*W.z)*clamp(Bs.a*1.05,0.,1.);
  vec3 c=O.rgb/max(O.a,1e-3); vec3 f=film(c); float lu=dot(f,vec3(.35,.5,.15)); f=clamp(mix(vec3(lu),f,1.22),0.,1.); f=mix(f,mix(vec3(.05,.0,.012),RED*1.05,smoothstep(.02,.55,lu))+smoothstep(.6,1.,lu)*.6,liq);
  vec3 col=mix(bg,f,clamp(O.a,0.,1.)); col+=max(B1.rgb-.5*B1.a,0.)*.10*(W.x*1.4+.35); col*=dim;
  float spec=pow(clamp(dot(normalize(vec3(-g*7.,.35)),normalize(vec3(-.5,.65,.55))),0.,1.),18.); col+=rim*(spec*.7+.04); col+=cr*vec3(1.,.62,.66)*.42;
  col*=1.-.22*pow(length(n-.5)*1.25,2.4); col+=(h2(gl_FragCoord.xy+fract(t)*61.)-.5)*.020; col=mix(col,vec3(.027,.025,.03),black); o=vec4(max(col,0.),1.);
}`;
