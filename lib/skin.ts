import * as T from "three";
/** The agent is a kit of separate plates (see README). Each corner carries its material, how much light reaches it, and where it sits on the detail maps. */
export type PartMeta = { k: string; c: number; p: number; n: number; a: number; b: number; q: number; i: number; t: number; w: number; fly: number[]; mid: number[] };
export function partGeometry(b: ArrayBuffer, o: number, m: PartMeta) {
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Int16Array(b, o + m.p, m.c * 4), 4, true)); g.setAttribute("normal", new T.BufferAttribute(new Int16Array(b, o + m.n, m.c * 4), 4, true)); g.setAttribute("mark", new T.BufferAttribute(new Uint8Array(b, o + m.a, m.c * 4), 4, true)); g.setAttribute("thrown", new T.BufferAttribute(new Uint8Array(b, o + m.b, m.c * 4), 4, true)); g.setAttribute("chart", new T.BufferAttribute(new Uint16Array(b, o + m.q, m.c * 2), 2, true)); g.setIndex(new T.BufferAttribute(m.w === 4 ? new Uint32Array(b, o + m.i, m.t) : new Uint16Array(b, o + m.i, m.t), 1)); return g;
}
/** baked pictures of the machined detail: slope across, slope up, ray traced shade, worn or dirty, and a tile of fractal, ridged and Voronoi noise */
export type Detail = { value: T.Texture }[];
export function detail(small = false): Detail {
  return ["nx", "ny", "ao", "tone", "grain"].map((n) => { const g = n === "grain", v = n === "ao" ? 255 : 128, u: { value: T.Texture } = { value: g ? new T.DataTexture(new Uint8Array([v, v, v, 255]), 1, 1) : new T.DataTexture(new Uint8Array([v]), 1, 1, T.RedFormat) }; u.value.needsUpdate = true;
    new T.TextureLoader().load(g ? "model/grain.webp" : `model/${small ? "small" : "big"}_${n}.webp`, (t) => { if (g) t.wrapS = t.wrapT = T.RepeatWrapping; else { t.format = T.RedFormat; t.unpackAlignment = 1; } t.flipY = false; t.anisotropy = small ? 2 : 6; t.needsUpdate = true; u.value = t; }); return u; });
}
/** a photographer's hall: big soft boxes that fade at the rim, a few thin tubes, one red wall */
export function hall(r: T.WebGLRenderer) {
  const s = new T.Scene(); s.background = new T.Color(.010, .009, .011);
  const pn = (w: number, h: number, p: [number, number, number], c: [number, number, number], roll = 0, soft = .45) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(...c) }, s: { value: soft } }, vertexShader: "varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: "varying vec2 u; uniform vec3 c; uniform float s; void main(){ vec2 e=min(u,1.-u)*2.; vec2 q=smoothstep(0.,s,e); gl_FragColor=vec4(c*q.x*q.y,1.); }" })); m.position.set(...p); m.lookAt(0, 0, 0); m.rotateZ(roll); s.add(m); };
  pn(5.5, 11, [-8, 3, 4], [7.5, 7.5, 7.7], 0, .7); pn(12, 5, [0, 9, 2], [5.2, 5.2, 5.4], 0, .8); pn(.55, 10, [-3.4, 1.6, 9], [6, 6, 6.2], .32, .5); pn(8, .6, [1.5, 5.4, 8], [5, 5, 5.1], .10, .5); pn(3.6, 9, [6.6, 2.4, 6.6], [.8, .8, .86], -.2, .9); pn(4, 11, [9, 0, -2], [8, 0, 0], 0, .6); pn(.8, 8, [7.6, -2.4, 4.6], [5, 0, 0], .3, .5); pn(18, 6, [0, -8, 4], [.40, .39, .42], 0, .8); pn(3, 9, [-6, -1, -7], [3, 3, 3.1], 0, .6);
  // the hall itself: rows of roof lamps, steel ribs and a floor that catches them, so there is always something small to reflect
  s.add(new T.Mesh(new T.SphereGeometry(24, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: "varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `varying vec3 d; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } void main(){ vec3 v=normalize(d); vec3 c=vec3(.012,.011,.013)+vec3(.022,.022,.024)*smoothstep(-.1,.5,v.y);
    if(v.y>.12){ vec2 p=v.xz/v.y*2.2,i=floor(p),f=abs(fract(p)-.5); c+=vec3(3.2,3.2,3.3)*step(f.x,.07)*step(f.y,.34)*step(.35,h(i))*smoothstep(.12,.4,v.y); c+=vec3(.05)*step(.46,f.x); } else if(v.y<-.12){ vec2 p=v.xz/-v.y; float n=h(floor(p*3.)); c+=vec3(.10,.10,.105)*exp(-dot(p,p)*.12)*(.7+.6*n)+vec3(.35,0.,0.)*exp(-pow(p.x-3.2,2.)*.6); } else { float a=atan(v.x,v.z)*9.; c+=vec3(.16,.16,.17)*step(.86,fract(a))*(.4+.6*h(vec2(floor(a),1.))); } gl_FragColor=vec4(c,1.); }` })));
  const g = new T.PMREMGenerator(r), t = g.fromScene(s, .004).texture; g.dispose(); return t;
}
/** 0 rubber, 1 gun metal, 2 dark titanium, 3 satin titanium, 4 candy red with metal flake under lacquer, 5 red lens, 6 chrome, 7 bare exhaust titanium that heat has coloured */
export function armour(clock: { value: number }, maps: Detail, dimmer = { value: 1 }) {
  const m = new T.MeshPhysicalMaterial({ roughness: .4, metalness: 1, clearcoat: 1, clearcoatRoughness: .07 });
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, { beat: clock, dimmer, mNx: maps[0], mNy: maps[1], mAo: maps[2], mTone: maps[3], mGrain: maps[4] });
    q.vertexShader = q.vertexShader.replace("void main() {", "attribute vec4 mark,thrown; attribute vec2 chart; varying vec4 vM; varying vec3 vP,vB; varying vec2 vC; void main() {").replace("#include <color_vertex>", "vM=mark; vB=thrown.rgb*thrown.rgb*1.2; vP=position*6.; vC=chart;");
    q.fragmentShader = q.fragmentShader.replace("void main() {", `varying vec4 vM; varying vec3 vP,vB; varying vec2 vC; uniform float beat,dimmer; uniform sampler2D mNx,mNy,mAo,mTone,mGrain; float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      vec3 temper(float h){ vec3 c=mix(vec3(1.),vec3(.93,.84,.78),smoothstep(.10,.28,h)); c=mix(c,vec3(.74,.20,.42),smoothstep(.26,.44,h)); c=mix(c,vec3(.30,.16,.62),smoothstep(.44,.58,h)); c=mix(c,vec3(.10,.30,.78),smoothstep(.56,.70,h)); c=mix(c,vec3(.46,.66,.80),smoothstep(.72,.88,h)); return mix(c,vec3(.13,.12,.13),smoothstep(.93,1.,h)); }
      void main() {`)
      .replace("#include <color_fragment>", `float c=floor(vM.r*255./32.+.5),lamp=step(4.5,c)*step(c,5.5),has=step(.5,vM.g),pipe=step(6.5,c); vec2 gu=has>.5?vC*vec2(1.,2.):vec2(abs(vP.x)+vP.z*.8,vP.y+vP.z*.3)*.22; vec3 big=texture2D(mGrain,gu*2.3).rgb,fine=texture2D(mGrain,gu*9.+.37).rgb;
        float occ=mix(vM.b,texture2D(mAo,vC).r,has),tone=(texture2D(mTone,vC).r-.50196)*2.*has;
        vec4 mt=c<.5?vec4(.020,.020,.023,.60):c<1.5?vec4(.070,.070,.077,.42):c<2.5?vec4(.135,.137,.148,.36):c<3.5?vec4(.55,.555,.58,.29):c<4.5?vec4(.54,.004,.006,.34):c<5.5?vec4(.02,.0,.0,.22):c<6.5?vec4(.90,.90,.92,.12):vec4(.56,.55,.55,.27); float metal=c<.5?.0:c<3.5?1.:c<4.5?.80:c<5.5?0.:1.,coat=c<2.5?0.:c<3.5?.30:c<4.5?1.:c<5.5?1.:0.;
        float bare=smoothstep(.15,.6,tone+(fine.g-.4)*.25*step(.05,tone)),dirt=smoothstep(.05,.95,-tone)*(.75+.5*big.g),grime=smoothstep(.75,.15,occ)*(.45+.5*big.g);
        float heat=clamp(vM.a+(big.r-.5)*.16+(fine.r-.5)*.05,0.,1.)*step(.06,vM.a)*(pipe>.5?1.:step(1.5,c)*step(c,3.5)); mt.rgb*=temper(heat); mt.a+=.10*smoothstep(.9,1.,heat);
        mt.rgb*=mix(1.,.40,clamp(grime,0.,1.))*mix(1.,.12,clamp(dirt,0.,1.)); mt.rgb=mix(mt.rgb,vec3(.50,.49,.485)*(.7+.5*fine.r),bare); metal=mix(metal,1.,bare); coat*=(1.-bare)*(1.-min(dirt,1.))*(1.-min(grime,1.)*.5);
        mt.a=mix(mt.a,.42,bare)+dirt*.22+grime*.16+(big.r-.5)*.09+(fine.r-.5)*.17+(fine.b-.5)*.05*step(c,.5); float smear=smoothstep(.55,.85,big.g)*.06; mt.a+=smear; diffuseColor.rgb=mt.rgb;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor=clamp(mt.a,.08,.9);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=metal;")
      .replace("#include <normal_fragment_maps>", `if(has>.5){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vC),s1=dFdy(vC); vec3 N=normal,a1=cross(q1,N),a0=cross(N,q0),tT=a1*s0.x+a0*s1.x,tB=a1*s0.y+a0*s1.y; tT*=vec3(1.); float dd=max(dot(tT,tT),dot(tB,tB)); if(dd>0.){ float k=inversesqrt(dd)*faceDirection; vec2 d2=(vec2(texture2D(mNx,vC).r,texture2D(mNy,vC).r)-.50196)*2.; d2*=abs(d2); float hand=sign(dot(cross(q0,q1),N)); normal=normalize(tT*d2.x*k*hand+tB*d2.y*k*hand+N*sqrt(max(.05,1.-dot(d2,d2)))); } }`)
      .replace("#include <clearcoat_normal_fragment_maps>", `clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.8));
        { vec2 fu=(has>.5?vC*vec2(2048.,4096.):gu*3000.)*.8; float px=max(length(dFdx(fu)),length(dFdy(fu))),near=1.-smoothstep(.5,1.6,px); if(near>0.&&c>2.5&&c<4.5){ vec2 b=floor(fu),q=fract(fu); float m=9.; vec2 id=b; for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){ vec2 g=vec2(i,j),o=g+vec2(h1(b+g),h1(b+g+7.3))-q; float d=dot(o,o); if(d<m){ m=d; id=b+g; } } vec3 fl=vec3(h1(id+3.1),h1(id+5.7),h1(id+9.2))-.5; normal=normalize(normal+fl*near*(c>3.5?.09:.03)*(1.-bare)); } }`)
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.clearcoat*=coat; material.clearcoatRoughness=clamp(.05+(big.r-.5)*.10+smear*.8+grime*.2,.03,.5);")
      // light travels inside the red lenses before it leaves: brightest where they are thick, deep red at the rim
      .replace("#include <emissivemap_fragment>", "float thick=pow(clamp(dot(normal,normalize(vViewPosition)),0.,1.),1.6); totalEmissiveRadiance+=mix(vec3(.40,.0,.004),vec3(1.5,.0,.02),thick)*lamp*dimmer*(.85+.30*sin(vP.y*1.7+beat*2.4)); totalEmissiveRadiance+=vec3(1.6,.05,.03)*pipe*step(c,7.5)*smoothstep(.985,1.,vM.a)*0.;")
      // traced beforehand: how much of the hall reaches this point, and what its neighbours throw back
      .replace("#include <aomap_fragment>", "float A=pow(occ,2.6)*dimmer*(1.-.85*lamp),so=clamp(pow(saturate(dot(normal,normalize(vViewPosition)))+occ,exp2(-16.*roughnessFactor-1.))-1.+occ,0.,1.)*dimmer*(1.-.6*lamp),rim=smoothstep(.02,.30,dot(nonPerturbedNormal,normalize(vViewPosition))),L1=mix(.12,1.,occ)*mix(.25,1.,rim)*dimmer; so*=mix(.30,1.,rim); reflectedLight.indirectDiffuse*=A; reflectedLight.indirectSpecular*=so*smoothstep(-.05,.85,occ); reflectedLight.indirectSpecular+=vB*mix(vec3(.04),diffuseColor.rgb,metal)*(1.-occ*.4)*1.5*dimmer; reflectedLight.indirectDiffuse+=vB*diffuseColor.rgb*(1.-metal)*dimmer; reflectedLight.directSpecular*=L1; reflectedLight.directDiffuse*=L1; clearcoatSpecularDirect*=L1; clearcoatSpecularIndirect*=so*smoothstep(0.,.8,occ);");
  }; return m;
}
/** the visor: dark curved glass that mirrors the room, with one thin hot line of light burning behind it. Its colour is how brightly it burns. */
export function visor(clock: { value: number }) {
  const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .07, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, ior: 1.7 });
  m.onBeforeCompile = (q) => { q.uniforms.beat = clock; q.vertexShader = q.vertexShader.replace("void main() {", "varying vec3 vP; void main() { vP=position*6.;"); q.fragmentShader = q.fragmentShader.replace("void main() {", "varying vec3 vP; uniform float beat; void main() {")
    .replace("#include <color_fragment>", "float burn=diffuse.r; diffuseColor.rgb=vec3(.012,.001,.002);")
    .replace("#include <emissivemap_fragment>", `vec2 q=vec2(abs(vP.x),vP.y); float ax=q.x; // the light is a wedge: full in the middle, running out to a point at the temple
      float top=ax<.25?mix(.010,.062,ax/.25):mix(.062,.235,(ax-.25)/.42),bot=ax<.25?mix(-.160,-.128,ax/.25):ax<.36?mix(-.128,-.015,(ax-.25)/.11):mix(-.015,.215,(ax-.36)/.31),in_=min(top-q.y,q.y-bot)*.86,on=smoothstep(.70,.66,ax),d=max(-in_,(ax-.67)*.9);
      #define SEG(a,b,w) smoothstep(w,w*.25,length(q-(a)-((b)-(a))*clamp(dot(q-(a),(b)-(a))/dot((b)-(a),(b)-(a)),0.,1.)))
      float line=max(max(SEG(vec2(.735,.30),vec2(.70,.06),.016),SEG(vec2(.70,.06),vec2(.60,-.07),.016)),SEG(vec2(.60,-.07),vec2(.255,-.31),.016)); line=max(line,.35*max(SEG(vec2(.0,-.385),vec2(.17,-.325),.007),SEG(vec2(.17,-.325),vec2(.24,-.33),.007)));
      float tube=smoothstep(-.004,.010,in_)*on,core=smoothstep(.018,.085,in_)*on,near=exp(-max(d,0.)/.040),far=exp(-max(d,0.)/.16),run=.93+.07*sin(ax*9.-beat*3.),view=pow(clamp(dot(normal,normalize(vViewPosition)),0.,1.),.7);
      vec3 lit=vec3(2.8,.02,.05)*tube+vec3(3.0,2.3,2.25)*core+vec3(1.0,.0,.008)*near+vec3(.24,.0,.002)*far*view+vec3(1.5,.0,.01)*line; totalEmissiveRadiance+=lit*run*burn;`); };
  return m;
}
