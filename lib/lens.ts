import * as T from "three";
/** What a real lens does to the agents: things off the focal plane go soft, bright things bleed, and the air around a light glows. */
const VS = "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }";
export class Lens {
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); private quad = new T.Mesh(new T.PlaneGeometry(2, 2)); private scene = new T.Scene(); private full: T.WebGLRenderTarget; private q: T.WebGLRenderTarget[]; private e: T.WebGLRenderTarget[]; private focus: T.ShaderMaterial; private bright: T.ShaderMaterial; private blur: T.ShaderMaterial;
  constructor(private r: T.WebGLRenderer, w: number, h: number, small: boolean) {
    const o = { type: T.HalfFloatType, depthBuffer: false }, d = (n: number) => [0, 1].map(() => new T.WebGLRenderTarget(Math.max(2, w / n | 0), Math.max(2, h / n | 0), o)); this.full = new T.WebGLRenderTarget(w, h, o); this.q = d(4); this.e = d(12); this.scene.add(this.quad); this.quad.frustumCulled = false; const mk = (f: string, u: Record<string, T.IUniform>) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.focus = mk(`varying vec2 u; uniform sampler2D c,z; uniform vec2 px; uniform float at,k; float vz(vec2 p){ float d=texture2D(z,p).r; return d>=1.?1e3:.1*60./(60.-d*59.9); } float coc(float v){ return v>900.?0.:clamp(abs(v-at)-.55,0.,3.)/v*k; }
      void main(){ float me=coc(vz(u)),big=me; for(int i=0;i<6;i++){ float a=float(i)*1.0472; big=max(big,coc(vz(u+vec2(cos(a),sin(a))*px*k*.05))); } vec4 s=texture2D(c,u),s0=s; float n=1.; if(big>.35){ for(int i=0;i<${small ? 14 : 26};i++){ float f=float(i)+.5,rr=sqrt(f/${small ? "14." : "26."})*big,a=f*2.39996; vec2 p=u+vec2(cos(a),sin(a))*rr*px; float v=vz(p),cc=v>900.?big:coc(v),w=smoothstep(rr-1.,rr+1.,max(cc,.0)+.5); vec4 t=min(texture2D(c,p),6.); w*=1.+.35*max(t.r,max(t.g,t.b)); s+=t*w; n+=w; } } gl_FragColor=mix(s0,s/n,smoothstep(.35,1.3,big)); }`, { c: { value: null }, z: { value: null }, px: { value: new T.Vector2() }, at: { value: 13 }, k: { value: 0 } });
    this.bright = mk("varying vec2 u; uniform sampler2D c; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int i=0;i<4;i++)for(int j=0;j<4;j++){ vec3 t=min(texture2D(c,u+(vec2(i,j)-1.5)*px).rgb,8.); float l=max(t.r,max(t.g,t.b)); s+=t*smoothstep(1.8,4.5,l); } gl_FragColor=vec4(s/16.,1.); }", { c: { value: null }, px: { value: new T.Vector2() } });
    this.blur = mk("varying vec2 u; uniform sampler2D c; uniform vec2 d; void main(){ vec3 s=texture2D(c,u).rgb*.1964; float w[4]; w[0]=.1747;w[1]=.1210;w[2]=.0676;w[3]=.0385; for(int i=0;i<4;i++){ vec2 o=d*(float(i)*1.5+1.2); s+=(texture2D(c,u+o).rgb+texture2D(c,u-o).rgb)*w[i]; } gl_FragColor=vec4(s,1.); }", { c: { value: null }, d: { value: new T.Vector2() } });
  }
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }
  private soften(p: T.WebGLRenderTarget[], from: T.Texture, k = 1) { this.blur.uniforms.c.value = from; this.blur.uniforms.d.value.set(k / p[0].width, 0); this.pass(this.blur, p[1]); this.blur.uniforms.c.value = p[1].texture; this.blur.uniforms.d.value.set(0, k / p[0].height); this.pass(this.blur, p[0]); }
  /** at: distance that is sharp. k: how wide the lens is open, in pixels. */
  shoot(src: T.WebGLRenderTarget, at: number, k: number) {
    const f = this.focus.uniforms; f.c.value = src.texture; f.z.value = src.depthTexture; f.px.value.set(1 / src.width, 1 / src.height); f.at.value = at; f.k.value = k; this.pass(this.focus, this.full);
    this.bright.uniforms.c.value = this.full.texture; this.bright.uniforms.px.value.set(1 / src.width, 1 / src.height); this.pass(this.bright, this.q[0]); this.soften(this.q, this.q[0].texture); this.soften(this.e, this.q[0].texture); this.soften(this.e, this.e[0].texture, 2.2);
    return { image: this.full.texture, glow: this.q[0].texture, haze: this.e[0].texture };
  }
  dispose() { [this.full, ...this.q, ...this.e].forEach((t) => t.dispose()); [this.focus, this.bright, this.blur].forEach((m) => m.dispose()); this.quad.geometry.dispose(); }
}
