/** Small stable-fluids solver on the GPU. One dye channel: how much "liquid" sits on each pixel. */
type FBO = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
type Dbl = { a: FBO; b: FBO; swap(): void };

export const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D a,b; uniform vec2 px; uniform float dt,k,asp; uniform vec2 pt; uniform vec3 val; uniform float r;`;
const FS = {
  splat: `void main(){ vec2 d=uv-pt; d.x*=asp; o=texture(a,uv)+vec4(val,0.)*exp(-dot(d,d)/r); o.w=1.; }`,
  advect: `void main(){ vec2 c=uv-dt*texture(b,uv).xy*px; o=texture(a,c)/(1.+k*dt); }`,
  div: `void main(){ float l=texture(a,uv-vec2(px.x,0.)).x,e=texture(a,uv+vec2(px.x,0.)).x,d=texture(a,uv-vec2(0.,px.y)).y,t=texture(a,uv+vec2(0.,px.y)).y; o=vec4(.5*(e-l+t-d)); }`,
  curl: `void main(){ float l=texture(a,uv-vec2(px.x,0.)).y,e=texture(a,uv+vec2(px.x,0.)).y,d=texture(a,uv-vec2(0.,px.y)).x,t=texture(a,uv+vec2(0.,px.y)).x; o=vec4(.5*(e-l-t+d)); }`,
  vort: `void main(){ float l=texture(b,uv-vec2(px.x,0.)).x,e=texture(b,uv+vec2(px.x,0.)).x,d=texture(b,uv-vec2(0.,px.y)).x,t=texture(b,uv+vec2(0.,px.y)).x,c=texture(b,uv).x; vec2 f=.5*vec2(abs(t)-abs(d),abs(e)-abs(l)); f/=length(f)+1e-4; f*=k*c; f.y*=-1.; o=vec4(clamp(texture(a,uv).xy+f*dt,-900.,900.),0.,1.); }`,
  press: `void main(){ float l=texture(a,uv-vec2(px.x,0.)).x,e=texture(a,uv+vec2(px.x,0.)).x,d=texture(a,uv-vec2(0.,px.y)).x,t=texture(a,uv+vec2(0.,px.y)).x; o=vec4((l+e+d+t-texture(b,uv).x)*.25); }`,
  grad: `void main(){ float l=texture(b,uv-vec2(px.x,0.)).x,e=texture(b,uv+vec2(px.x,0.)).x,d=texture(b,uv-vec2(0.,px.y)).x,t=texture(b,uv+vec2(0.,px.y)).x; o=vec4(texture(a,uv).xy-vec2(e-l,t-d),0.,1.); }`,
};

export function program(gl: WebGL2RenderingContext, fs: string) {
  const p = gl.createProgram()!;
  for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]] as const) {
    const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
    gl.attachShader(p, sh);
  }
  gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
  const u: Record<string, WebGLUniformLocation> = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n)!; }
  return { p, u };
}

export class Fluid {
  private prog: Record<string, ReturnType<typeof program>> = {};
  private vel: Dbl; private dye: Dbl; private prs: Dbl; private dv: FBO; private cu: FBO;
  private asp = 1;
  constructor(private gl: WebGL2RenderingContext, private quad: () => void, asp: number, dyeRes: number) {
    this.asp = asp;
    for (const [k, v] of Object.entries(FS)) this.prog[k] = program(gl, HEAD + v);
    const size = (n: number): [number, number] => asp > 1 ? [Math.round(n * asp), n] : [n, Math.round(n / asp)];
    const [sw, sh] = size(112), [dw, dh] = size(dyeRes);
    this.vel = this.dbl(sw, sh); this.prs = this.dbl(sw, sh); this.dv = this.fbo(sw, sh); this.cu = this.fbo(sw, sh); this.dye = this.dbl(dw, dh);
  }
  get texture() { return this.dye.a.tex; }
  private fbo(w: number, h: number): FBO {
    const g = this.gl, tex = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, tex);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null);
    const fb = g.createFramebuffer()!; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
    g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); return { tex, fb, w, h };
  }
  private dbl(w: number, h: number): Dbl { return { a: this.fbo(w, h), b: this.fbo(w, h), swap() { const t = this.a; this.a = this.b; this.b = t; } }; }
  private run(name: string, out: FBO, a: FBO, b: FBO | null, f: Record<string, number | number[]> = {}, px = a) {
    const g = this.gl, { p, u } = this.prog[name]; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, out.fb); g.viewport(0, 0, out.w, out.h);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, a.tex); g.uniform1i(u.a, 0);
    if (b) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, b.tex); g.uniform1i(u.b, 1); }
    if (u.px) g.uniform2f(u.px, 1 / px.w, 1 / px.h); if (u.asp) g.uniform1f(u.asp, this.asp);
    for (const [k, v] of Object.entries(f)) if (u[k]) typeof v === "number" ? g.uniform1f(u[k], v) : v.length === 2 ? g.uniform2f(u[k], v[0], v[1]) : g.uniform3f(u[k], v[0], v[1], v[2]);
    this.quad();
  }
  /** x,y in 0..1 with y up; dx,dy in screens per second */
  splat(x: number, y: number, dx: number, dy: number, size: number, amount: number) {
    this.run("splat", this.vel.b, this.vel.a, null, { pt: [x, y], val: [dx * 95, dy * 95, 0], r: size * 1.3 }); this.vel.swap();
    this.run("splat", this.dye.b, this.dye.a, null, { pt: [x, y], val: [amount, 0, 0], r: size }); this.dye.swap();
  }
  step(dt: number, fade: number) {
    const v = this.vel;
    this.run("curl", this.cu, v.a, null); this.run("vort", v.b, v.a, this.cu, { dt, k: 6 }); v.swap();
    this.run("div", this.dv, v.a, null);
    for (let i = 0; i < 14; i++) { this.run("press", this.prs.b, this.prs.a, this.dv); this.prs.swap(); }
    this.run("grad", v.b, v.a, this.prs.a); v.swap();
    this.run("advect", v.b, v.a, v.a, { dt, k: 1.1 }); v.swap();
    this.run("advect", this.dye.b, this.dye.a, v.a, { dt, k: fade }, v.a); this.dye.swap();
  }
  dispose() { for (const f of [this.vel.a, this.vel.b, this.dye.a, this.dye.b, this.prs.a, this.prs.b, this.dv, this.cu]) { this.gl.deleteTexture(f.tex); this.gl.deleteFramebuffer(f.fb); } for (const p of Object.values(this.prog)) this.gl.deleteProgram(p.p); }
}
