/** The trip between the two worlds. A tunnel at light speed that starts real (dark metal, burning light) and is redrawn in ink from the far end towards you. */
export const WARP_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec2 res,hole,ex; uniform float t,trip,w,rad,exitR,dpr;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=mod(i.y,per),b=mod(i.y+1.,per); return mix(mix(h2(vec2(i.x,a)),h2(vec2(i.x+1.,a)),f.x),mix(h2(vec2(i.x,b)),h2(vec2(i.x+1.,b)),f.x),f.y); }
// depth and angle of a pipe of radius R whose far end drifts to ex
vec2 pipe(vec2 q,float R){ float z=R/max(length(q),1e-4); vec2 d=q; for(int i=0;i<4;i++){ d=q-ex*z/(z+5.); z=mix(z,R/max(length(d),1e-4),.8); } return vec2(z,atan(d.y,d.x)/6.2831853+.5); }
void main(){
  vec2 px=vec2(uv.x,1.-uv.y)*res,q=(px-hole)/res.y; float r=length(q),an=atan(q.y,q.x),cover=1.,edge=0.;
  if(rad<4.){ float wob=(sin(an*5.+t*3.)+sin(an*9.-t*4.3)*.6+sin(an*14.+t*6.)*.3)*.007*(1.+rad*2.),R=rad+wob,e=1.6/res.y; cover=1.-smoothstep(R-e,R+e,r); edge=smoothstep(R-.014-.05*rad,R-.004,r)*cover; if(cover<=0.)discard; }
  float speed=smoothstep(.0,.30,w)*(1.-.4*smoothstep(.85,1.,w)); vec2 far=q-ex; float fd=length(far);
  vec2 P=pipe(q,.62); float z=P.x,a=P.y,s=z+trip; float swirl=a+z*.006;
  // real: smoked metal wall, ribs of light, burning gas stretched along the way
  float fog=exp(-z*.075),gas=ns(vec2(s*.16,swirl*14.),14.)*.6+ns(vec2(s*.42,swirl*34.),34.)*.4; vec3 c=vec3(.012,.004,.006)+vec3(.50,.0,.012)*pow(gas,4.5)*(.5+.9*speed);
  float rb=abs(fract(s/9.)-.5)*9.; float rib=exp(-rb*rb*3.); c+=vec3(1.5,.0,.03)*rib*.42; c*=fog; 
  // ink: flat red, dark hoops, hard white and black strokes
  float cut=mix(64.,-1.,smoothstep(.34,.66,w)); float ragged=(h1(floor(a*70.))-.5)*z*.55; float ink=step(cut,z+ragged); float hoop=step(.5,fract(s/9.)); vec3 k=mix(vec3(.894,.0,.165),vec3(.56,.0,.10),hoop); k=mix(k,vec3(.035,.02,.03),step(4.35,rb+.0)*step(rb,4.5)); k=mix(k,vec3(.30,.0,.055),smoothstep(5.,26.,z));
  vec3 kk=k; 
  for(int i=0;i<4;i++){ float f=float(i),R=.20+f*.24+f*f*.05,n=38.+f*26.; vec2 b=pipe(q,R); float ca=b.y*n+f*.37,id=floor(ca),rn=h1(id*1.7+f*41.); float L=16.+rn*22.,sp=1.+h1(id+f*9.)*.9,u=fract((b.x+trip*sp)/L+rn*7.); float len=mix(.05,.62,speed)*(.5+.5*h1(id*2.3)); float on=step(.42,h1(id*3.1+f*5.));
    float body=smoothstep(0.,.02,u)*(1.-smoothstep(len*.25,len,u)); float across=abs(fract(ca)-.5)/n*6.2831853*length(q-ex*b.x/(b.x+5.)); float wd=(.0011+.0016*rn)*(1.+2.2*smoothstep(4.,.4,b.x)); float near=smoothstep(.16,.5,b.x),fz=exp(-b.x*.035);
    float core=smoothstep(wd,wd*.25,across),halo=wd/(across+wd); halo*=halo; vec3 hue=mix(vec3(1.9,.012,.045),vec3(1.7,1.45,1.5),step(.55,h1(id*5.7+f))); c+=(core*hue*1.5+halo*hue*.55)*body*on*fz*near*(.35+1.1*speed);
    float hard=step(across,wd*2.6*(.35+smoothstep(0.,.25,u)*(1.-u/len)))*step(u,len)*on*near; kk=mix(kk,h1(id*5.7+f)>.45?vec3(1.):vec3(.035,.02,.03),hard); }
  // the way out, seen from inside
  float g=exitR/max(fd,exitR); c+=vec3(1.6,.015,.05)*pow(g,1.7)*.9+vec3(1.4,1.3,1.32)*pow(g,5.)*.9; float burst=.5+.5*sin(atan(far.y,far.x)*22.+floor(t*12.)*2.1); kk=mix(kk,vec3(1.),step(fd,exitR*(1.35+.55*burst)));
  c=1.-exp(-c*1.35); c=pow(c,vec3(1./1.5)); float line=1.-smoothstep(.0,.9,abs(z+ragged-cut)); c=mix(c,kk,ink); c=mix(c,vec3(1.),line*step(.36,w)*step(w,.68));
  c=mix(c,vec3(1.),edge>.55?1.:edge*.9); float vg=smoothstep(1.25,.35,r); c*=mix(mix(.55,1.,vg),1.,ink);
  float grain=(h2(px+fract(t)*91.)-.5)*.03; o=vec4(c+grain*(1.-ink),cover); }`;
