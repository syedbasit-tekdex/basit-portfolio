/** Two worlds on one wall. Day: studio photograph. Night: the same man as contour lines. `dye` decides which one a pixel shows. */
import { STATUE, WIND } from "./wind.glsl";
export const SCENE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D me,nrm,aux,lid,word,dye,rel;
uniform vec2 res,look,org,canvas,focus; uniform float t,sc,zoom,blink,night,grow,flood,black,dpr,rise,lineup,hasbot; uniform vec4 wr,er;
const vec3 RED=vec3(.894,.0,.165);
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
${WIND}${STATUE}
uniform sampler2D bot; uniform sampler2D glow,haze; vec3 film(vec3 c){ c=max(c,0.)*.40; c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
vec2 cam(vec2 p,float z){ return focus+(p-focus)/z; }
uniform sampler2D syed,ali; uniform vec4 sr,ar; uniform float dawn;
// letters that belong to the wall: the same plaster, raised a little, only light and shadow give them away
void plaster(sampler2D T,vec4 R,vec2 p,vec3 wall,inout vec3 day,inout vec3 nit){
  vec2 w=(cam(p,pow(zoom,.40))-look*3.*dpr-R.xy)/R.zw; if(w.x<-.08||w.x>1.10||w.y<-.10||w.y>1.18)return; float on=smoothstep(.45,1.,rise); vec2 a=vec2(.006,.006*R.z/R.w);
  #define TX(q) ((q).x>0.&&(q).x<1.&&(q).y>0.&&(q).y<1.?texture(T,q).xy:vec2(0.))
  vec2 c=TX(w); float sh=0.; for(int k=0;k<6;k++){ float f=float(k)+.5,an=f*2.39996; sh+=TX(w-vec2(.016,.016*R.z/R.w)+vec2(cos(an),sin(an)*R.z/R.w)*sqrt(f/6.)*.016).x; } sh/=6.;
  vec2 g=vec2(TX(w+vec2(a.x,0.)).y-TX(w-vec2(a.x,0.)).y,TX(w+vec2(0.,a.y)).y-TX(w-vec2(0.,a.y)).y)*(1.-smoothstep(.25,.75,c.y)); float l=dot(-g,normalize(vec2(-.6+look.x*.4,-.8+look.y*.3)));
  day*=1.-.55*sh*(1.-c.x)*on; vec3 f=wall*vec3(.875,.88,.895)-.05*w.y+max(l,0.)*vec3(.95)-max(-l,0.)*vec3(.72); day=mix(day,f,c.x*on); nit=mix(nit,nit+RED*(.10+.55*(1.-smoothstep(.05,.22,c.y))),c.x*on);
}
vec2 letters(vec2 w,float up){ w.y-=(1.-rise)*1.12; if(w.x<=0.||w.x>=1.||w.y<=0.||w.y>=1.||w.y+(1.-rise)*1.12>1.02)return vec2(0.); return texture(word,w).xy; }
void main(){
  vec2 p=vec2(uv.x,1.-uv.y)*res;
  // --- liquid
  vec2 e=1.5/vec2(textureSize(dye,0));
  float d=texture(dye,uv).x; vec2 g=vec2(texture(dye,uv+vec2(e.x,0.)).x-texture(dye,uv-vec2(e.x,0.)).x,texture(dye,uv+vec2(0.,e.y)).x-texture(dye,uv-vec2(0.,e.y)).x);
  float wob=vn(p/res.y*3.2+vec2(t*.12,-t*.08))*.42+vn(p/res.y*8.-t*.1)*.1;
  float rad=length((p-vec2(res.x*.5,res.y*.5))/length(res)*2.);
  float fl=smoothstep(0.,.16,flood*1.75-.16-rad*.9-wob*.9+.12); if(flood<=0.)fl=0.; if(flood>=1.)fl=1.;
  float fw=clamp(fwidth(d)*1.1,.004,.05); float m=smoothstep(.24-fw,.24+fw,d); m=max(m,1.-fl); m=max(m,night);
  float rim=smoothstep(.14,.24,d)*(1.-smoothstep(.24,.42,d))*fl*(1.-night);
  rim+=fl*(1.-fl)*4.*.6;
  vec2 bend=vec2(g.x,-g.y)*(1.-smoothstep(.3,.9,d))*26.*dpr*(1.-night);
  p+=bend;
  // --- wall
  vec2 q=cam(p,pow(zoom,.3)); vec2 c=(q-org)/sc; vec2 cw=c-look*26.;
  float s=length(vec2(cw.x-812.,(cw.y-700.)*.8))-420.; float lv=overMan(cw)/128.; float ln=hairline(lv,1.15*dpr); float gu=gust(cw.x/1500.,floor(lv+.5),t); float far=smoothstep(3000.,300.,s);
  vec2 n=p/res; 
  float beam=smoothstep(.62,.0,abs((n.x-.30-look.x*.02)+(n.y-.5)*.42)); 
  vec3 day=mix(vec3(.70,.705,.725),vec3(.965,.965,.97),clamp(beam*.75+.32-.28*n.y,0.,1.));
  vec3 wall=day; day-=ln*vec3(.19,.185,.175)*(.45+.55*far); day=mix(day,RED,ln*gu*.85);
  vec3 nit=vec3(.018,.016,.02)+RED*.20*exp(-max(s,0.)/520.)*vec3(1.,1.,1.);
  nit+=ln*(vec3(.15,.145,.155)*(.4+.6*far)+RED*gu*1.6)*smoothstep(0.,.5,grow*1.5-s/2600.);
  plaster(syed,sr,p,wall,day,nit); plaster(ali,ar,p,wall,day,nit);
  // --- his name
  vec2 w=(cam(p,pow(zoom,.45))-look*7.*dpr-wr.xy)/wr.zw; w.y-=(1.-rise)*1.12;
  vec2 w0=w; w.y+=(1.-rise)*1.12; vec2 box=step(vec2(-.06,-.10),w)*step(w,vec2(1.08,1.22)); float ink=0.,bev=0.;
  if(box.x*box.y>0.&&lineup<.5||box.x*box.y>0.&&night<1.){
    vec2 L0=letters(w,0.); ink=L0.x; bev=L0.y; vec2 vp=(vec2(res.x*(.5+look.x*.10),res.y*(.62+look.y*.06))-wr.xy)/wr.zw; 
    // shadow thrown on the wall, then the sides running back towards it, then the face
    float shade=0.; if(rise>.98&&ink<.99&&m<.999){ float ar=wr.z/wr.w; for(int k=0;k<9;k++){ float f=float(k)+.5,an=f*2.39996,rr=sqrt(f/9.); shade+=letters(w+vec2(-.013-look.x*.006,-.045)+vec2(cos(an),sin(an)*ar)*rr*.020,0.).x; } shade/=9.; } day*=1.-.34*shade*vec3(.86,1.,.98);
    if(ink<.99&&m<.999){ float hit=0.,mxc=0.; vec2 at=w; for(int k=1;k<=10;k++){ float z=float(k)/10.; vec2 b=vp+(w-vp)*(1.+z*.048); float cv=letters(b,0.).x; if(cv>mxc){ mxc=cv; at=b; } if(cv>.9)break; } hit=smoothstep(.15,.85,mxc);
      if(hit>0.){ vec2 e2=vec2(.0035,.0035*wr.z/wr.w); vec2 gd=vec2(letters(at+vec2(e2.x,0.),0.).x-letters(at-vec2(e2.x,0.),0.).x,letters(at+vec2(0.,e2.y),0.).x-letters(at-vec2(0.,e2.y),0.).x); vec2 sn=-gd/max(length(gd),1e-3); float lit=.30+.34*max(0.,dot(sn,normalize(vec2(-.55,-.8))))+.10*max(0.,sn.x*look.x); day=mix(day,RED*lit*vec3(.92,1.,.85),(1.-ink)*hit); } }
    if(ink>0.&&m<.999){ vec2 px1=vec2(.0026,.0026*wr.z/wr.w); vec2 gb=vec2(letters(w+vec2(px1.x,0.),0.).y-letters(w-vec2(px1.x,0.),0.).y,letters(w+vec2(0.,px1.y),0.).y-letters(w-vec2(0.,px1.y),0.).y); float slope=1.-smoothstep(.18,.62,bev); vec3 N=normalize(vec3(-gb*2.3*slope,1.)); vec3 V=normalize(vec3((p-res*.5)/res.y*.62-look*.16,1.)); vec3 R=reflect(-V,N); R.y=-R.y;
      vec3 Ld=normalize(vec3(-.50+look.x*.35,-.72+look.y*.25,.62)); float df=clamp(dot(N,Ld),0.,1.); vec3 face=RED*(.74+.40*df)+RED*.10*beam;
      float a1=dot(R.xy,normalize(vec2(.90,.44))); float box1=smoothstep(.030,.0,abs(a1-.10-look.x*.22)-.055),box2=smoothstep(.02,.0,abs(a1-.245-look.x*.22)-.012); float top=smoothstep(.50,.80,R.y);
      face+=vec3(1.,.80,.82)*(box1*.13+box2*.10)*(1.-.35*slope)+vec3(1.,.72,.76)*top*.55+vec3(1.,.86,.88)*pow(clamp(dot(N,normalize(Ld+vec3(0,0,1))),0.,1.),46.)*slope*.75; face*=1.-.10*n.y; day=mix(day,face,ink); }
  }
  float wl=hairline((p.y-look.y*7.*dpr)/(wr.w/30.),1.2*dpr); nit=mix(nit,RED*(.30+.12*beam)+RED*wl*.42+RED*.62*(1.-smoothstep(.04,.13,bev)),ink);
  nit*=dawn;
  // --- the agents, real geometry rendered a moment ago. In the finale they stand on the wall side of him.
  vec4 bt=texture(bot,vec2(p.x/res.x,1.-p.y/res.y))*hasbot; vec3 bc=film(bt.rgb/max(bt.a,1e-3)); vec2 gq=vec2(p.x/res.x,1.-p.y/res.y); float smoke=.35+1.1*vn(p/res.y*3.1+vec2(t*.05,t*.09))*vn(p/res.y*7.3-vec2(t*.07,-t*.06))+.45*vn(p/res.y*1.3-t*.04); vec3 air=(texture(glow,gq).rgb*.09+texture(haze,gq).rgb*.22*smoke)*hasbot; air=air/(1.+air*.55); if(lineup>.5)nit=mix(nit,bc,bt.a)+air;
  // --- his shadow on both
  vec2 pc=(cam(p,zoom)-org)/sc/canvas; 
  float sh=texture(aux,clamp(pc+vec2(.055,-.022)+look*.012,0.,1.)).b*step(pc.y,1.); day*=1.-.42*sh; if(lineup>.5)nit*=1.-.5*sh; 
  // --- him
  vec2 v=pc; for(int i=0;i<4;i++){ float z=texture(aux,clamp(v,0.,1.)).r; v=pc-look*vec2(.034,.018)*(z-.34)*vec2(1.,1.); }
  v.y+=sin(t*.9)*.0011*smoothstep(.9,.4,v.y);
  vec4 ph=texture(me,clamp(v,0.,1.)); float al=ph.a*step(0.,v.x)*step(v.x,1.)*step(0.,v.y)*step(v.y,1.);
  float lum=ph.r; vec2 ev=(v-er.xy)/(er.zw-er.xy);
  if(blink>0.&&ev.x>0.&&ev.x<1.&&ev.y>0.&&ev.y<1.){ float ed=smoothstep(0.,.14,ev.x)*smoothstep(1.,.86,ev.x)*smoothstep(0.,.2,ev.y)*smoothstep(1.,.78,ev.y); lum=mix(lum,texture(lid,ev).r,ed*smoothstep(ev.y-.18,ev.y+.05,blink*1.15)); }
  vec3 man=vec3(lum)*mix(vec3(.93,.95,1.),vec3(1.02,1.,.985),lum);
  day=mix(day,man,al);
  // --- under the skin: him, carved from polished stone
  vec2 vc=clamp(v,0.,1.); vec3 rl=texture(rel,vc).rgb; float T=texture(aux,vc).g; float Z=rl.r*1000.-500.; float on=smoothstep(0.,.10,grow*1.25-T);
  vec2 nx=vec2(texture(nrm,vec2(clamp(vc.x*.5,.001,.499),vc.y)).r,texture(nrm,vec2(clamp(.5+vc.x*.5,.501,.999),vc.y)).r)*2.-1.; nx*=.62; vec3 Nn=normalize(vec3(nx,sqrt(max(0.,1.-dot(nx,nx)))+.02));
  Nn=normalize(Nn+vec3(look.x*.22,-look.y*.16,0.)); float body=smoothstep(.40,.46,v.y);
  float shirt=smoothstep(.40,.45,v.y)*(1.-smoothstep(.22,.34,lum)); float inner=min(texture(me,clamp(vc+vec2(.013,-.003),0.,1.)).a,texture(me,clamp(vc+vec2(.006,-.0015),0.,1.)).a); float edge=(1.-inner)*al;
  vec3 cir=lowkey(Nn,vec3(0.,0.,1.),lum,rl.b,edge,RED)*on;
  float wf=exp(-pow((grow*1.25-T)*15.,2.))*step(grow,.999); cir+=RED*wf*.55; 
  // --- wiped away, the agent stands in his place. In the finale he is simply himself.
  if(lineup<.5)nit=mix(nit,bc,bt.a)+air;
  else { float so=0.; for(int i=1;i<=6;i++)so+=1.-texture(me,clamp(vc+vec2(.0045,-.001)*float(i),0.,1.)).a; so=so/6.; vec3 me_=man*(.80+.20*smoothstep(.75,.35,v.y))+RED*so*so*al*lum*.9; nit=mix(nit,me_,al); }
  vec3 col=mix(day,nit,m);
  float spec=pow(clamp(dot(normalize(vec3(-g*7.,.35)),normalize(vec3(-.5,.65,.55))),0.,1.),18.);
  col+=rim*(1.-m*.5)*(spec*.8+.05); col=mix(col,col*.72,rim*(1.-spec)*.5);
  col*=1.-.20*pow(length(n-.5)*1.25,2.4);
  col+=(h2(gl_FragCoord.xy+fract(t)*61.)-.5)*.022;
  col=mix(col,vec3(.027,.025,.03),black);
  o=vec4(max(col,0.),1.);
}`;
