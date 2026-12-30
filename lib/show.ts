import { program } from "./fluid";
import { Objects, type Bot } from "./objects";
import { ANIME_FS } from "./anime.glsl";
import { WARP_FS } from "./warp.glsl";
import { BLUR_FS, LINES_FS, LINES_VS, PRE_FS, SHOW_FS } from "./show.glsl";

export type World = "night" | "day" | "red";
export type Cue = { a: number; b: number; mix: number; qa: number; qb: number; dim: number; black: number };
/** open: portal radius in screen heights (9+ means fully inside). s: which stop of the journey. shut: iris at the end. */
export type Anime = { open: number; s: number; rush: number; shut: number; grow: number; /** 0 to 1 through the tunnel, 1 = arrived */ warp: number; /** how many layers of the stack have dropped, and which one is pulled out */ stack: number; pick: number };
export type Scene = { word: string; world: World };
type Target = { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number };
const W: Record<World, [number, number, number]> = { night: [1, 0, 0], day: [0, 1, 0], red: [0, 0, 1] };

const clampA = (x: number) => Math.min(1, Math.max(0, x));

export class Show {
  private line; private blur; private pre; private out; private ani; private tun; private trip = 0; private last = 0; private objects: Objects; private words: { tex: WebGLTexture; ratio: number }[] = []; private rt: Target[] = []; private vao: WebGLVertexArrayObject;
  constructor(private gl: WebGL2RenderingContext, private quad: () => void, private scenes: Scene[], font: string, private small: boolean, canvas: HTMLCanvasElement) {
    this.line = Show.link(gl, LINES_VS, LINES_FS); this.blur = program(gl, BLUR_FS); this.pre = program(gl, PRE_FS); this.out = program(gl, SHOW_FS); this.ani = program(gl, ANIME_FS); this.tun = program(gl, WARP_FS); this.vao = gl.createVertexArray()!;
    for (const s of scenes) this.words.push(this.word(s.word, font));
    this.objects = new Objects(gl, canvas, scenes.map((x) => x.world), small);
  }
  private static link(gl: WebGL2RenderingContext, vs: string, fs: string) {
    const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader"); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    const u: Record<string, WebGLUniformLocation> = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n)!; } return { p, u };
  }
  private word(text: string, font: string) {
    const g = this.gl, c = document.createElement("canvas"), x = c.getContext("2d")!; const size = 400; x.font = `400 ${size}px ${font}`; const m = x.measureText(text || " ");
    const w = Math.max(8, Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) + 16, h = Math.max(8, Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) + 16, k = Math.min(1, 1600 / w);
    c.width = Math.round(w * k); c.height = Math.round(h * k); x.scale(k, k); x.font = `400 ${size}px ${font}`; x.fillStyle = "#fff"; if (text) x.fillText(text, m.actualBoundingBoxLeft + 8, m.actualBoundingBoxAscent + 8);
    const tex = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); this.params(true); return { tex, ratio: text ? c.width / c.height : 0 };
  }
  private params(mip = false) { const g = this.gl; for (const [a, v] of [[g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, v); }
  private target(w: number, h: number): Target { const g = this.gl, tex = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null); this.params(); const fb = g.createFramebuffer()!; g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); return { tex, fb, w, h }; }
  resize(w: number, h: number) {
    if (this.rt[0]?.w === w && this.rt[0]?.h === h) return; for (const r of this.rt) { this.gl.deleteTexture(r.tex); this.gl.deleteFramebuffer(r.fb); }
    const q = (n: number): [number, number] => [Math.max(8, w >> n), Math.max(8, h >> n)]; this.objects.resize(w, h); this.gl.pixelStorei(this.gl.UNPACK_FLIP_Y_WEBGL, false); this.rt = [this.target(w, h), this.target(...q(2)), this.target(...q(2)), this.target(...q(4)), this.target(...q(4)), this.target(w, h), this.target(8, 8)]; this.gl.clearColor(0, 0, 0, 0); this.gl.clear(this.gl.COLOR_BUFFER_BIT);
  }
  private bind(unit: number, tex: WebGLTexture, loc: WebGLUniformLocation) { const g = this.gl; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, tex); g.uniform1i(loc, unit); }
  private pass(from: Target, to: Target, dx: number, dy: number) { const g = this.gl; g.useProgram(this.blur.p); g.bindFramebuffer(g.FRAMEBUFFER, to.fb); g.viewport(0, 0, to.w, to.h); this.bind(0, from.tex, this.blur.u.a); g.uniform2f(this.blur.u.dir, dx / to.w, dy / to.h); this.quad(); }

  /** where each object sits and how big it is, for wide and for tall screens */
  private frame(k: number, w: number, h: number): [number, number, number] {
    const a = w / h, tall = a < .85; const T: Record<number, [number, number]> = { 1: [.42, .19], 2: [.44, .19], 3: [.375, .16], 4: [.55, .19], 5: [.42, .16], 6: [.375, .17], 7: [.42, .19], 8: [.52, .12] }; const D: Record<number, [number, number]> = { 1: [.48, .12], 2: [.40, .10], 3: [.36, .12], 4: [.44, .08], 5: [.40, .06], 6: [.36, .10], 7: [.40, .10], 8: [.42, .14] };
    if (!k || k > 8) return [1, 0, 0]; const [s, y] = (tall ? T : D)[k]; return tall ? [s * a, 0, y] : [s * Math.min(1, a / 1.5), 0, y];
  }
  private get empty() { return this.rt[6].tex; }
  draw(cue: Cue, t: number, look: { x: number; y: number }, energy: number, dye: WebGLTexture, dpr: number, grow = 1) {
    const g = this.gl, w = this.rt[0].w, h = this.rt[0].h, tall = w / h < .85, [r0, a1, b1, a2, b2, ln] = this.rt, mx = cue.mix;
    const f1 = (o: Record<string, WebGLUniformLocation>, n: string, v: number) => o[n] && g.uniform1f(o[n], v), f2 = (o: Record<string, WebGLUniformLocation>, n: string, a: number, b: number) => o[n] && g.uniform2f(o[n], a, b);
    const one = (k: number, slot: 0 | 1, q: number) => {
      if (k > 8) return this.empty; if (k) { const [s, x, y] = this.frame(k, w, h); return this.objects.render(k, slot, { q, t, x: look.x, y: look.y, tall }, k === 8 ? s * grow : s, x, y); }
      g.bindFramebuffer(g.FRAMEBUFFER, ln.fb); g.viewport(0, 0, w, h); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); const { p, u } = this.line, n = tall ? 100 : 200; g.useProgram(p); g.bindVertexArray(this.vao); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      f1(u, "t", t); f1(u, "q", q); f1(u, "N", n); f1(u, "M", 48); f1(u, "dpr", dpr); f1(u, "energy", energy); f1(u, "mx_", look.x); f2(u, "res", w, h); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 96, n); g.disable(g.BLEND); g.bindVertexArray(null); return ln.tex;
    };
    const ta = mx < 1 ? one(cue.a, 0, cue.qa) : null, tb = mx > 0 ? one(cue.b, 1, cue.qb) : null; const [, ax, ay] = this.frame(cue.a, w, h), [, bx, by] = this.frame(cue.b, w, h), ox = ax + (bx - ax) * mx, oy = ay + (by - ay) * mx, cx = w * .5 + ox * h * .5, cy = h * (.5 - oy * .5);
    g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.disable(g.SCISSOR_TEST); g.disable(g.BLEND); g.colorMask(true, true, true, true);
    g.useProgram(this.pre.p); g.bindFramebuffer(g.FRAMEBUFFER, r0.fb); g.viewport(0, 0, w, h); this.bind(0, (ta ?? tb)!, this.pre.u.oa); this.bind(1, (tb ?? ta)!, this.pre.u.ob); f2(this.pre.u, "res", w, h); f2(this.pre.u, "centre", cx, cy); f1(this.pre.u, "t", t); f1(this.pre.u, "mx", mx); this.quad();
    this.pass(r0, a1, 1, 0); this.pass(a1, b1, 0, 1); this.pass(b1, a1, 2, 0); this.pass(a1, b1, 0, 2); this.pass(b1, a2, 1.4, 0); this.pass(a2, b2, 0, 1.4); this.pass(b2, a2, 2.2, 0); this.pass(a2, b2, 0, 2.2);
    const o = this.out; g.useProgram(o.p); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, h); const wa = this.words[cue.a], wb = this.words[cue.b], last = this.scenes.length - 1, f = cue.a === last ? 1 : cue.b === last ? mx : 0;
    this.bind(0, r0.tex, o.u.obj); this.bind(1, b1.tex, o.u.b1); this.bind(2, b2.tex, o.u.b2); this.bind(3, dye, o.u.dye); this.bind(4, wa.tex, o.u.wdA); this.bind(5, wb.tex, o.u.wdB);
    const rect = (r: number): [number, number, number, number] => { if (!r) return [0, 0, 0, 0]; const ww = Math.min(w * .93, h * (tall ? .5 : .56) * r), hh = ww / r; return [(w - ww) / 2, (tall ? h * .185 : h * .43) - hh / 2, ww, hh]; };
    g.uniform4f(o.u.rA, ...rect(wa.ratio)); g.uniform4f(o.u.rB, ...rect(wb.ratio)); g.uniform4f(o.u.calm, ...(f > .5 ? [-1, -1, 2, 2] : tall ? [-1, .60, 2, 2] : [-1, .72, 2, 2]) as [number, number, number, number]);
    g.uniform3f(o.u.wA, ...W[this.scenes[cue.a].world]); g.uniform3f(o.u.wB, ...W[this.scenes[cue.b].world]); f2(o.u, "res", w, h); f2(o.u, "look", look.x, look.y); f2(o.u, "centre", cx, cy); f1(o.u, "t", t); f1(o.u, "mx", mx); f1(o.u, "black", cue.black); f1(o.u, "dpr", dpr); f1(o.u, "qA", cue.qa); f1(o.u, "qB", cue.qb); f1(o.u, "dim", cue.dim); f1(o.u, "wind", cue.a === 0 ? mx : 1); this.quad();
  }
  loadBots(full: ArrayBuffer, lite: ArrayBuffer) { this.objects.loadBots(full, lite); }
  bots(list: Bot[], t: number) { return this.objects.renderBots(list, t); }
  /** screen position and radius of the hole in the gate */
  hole(w: number, h: number, grow: number) { const [s, , y] = this.frame(8, w, h); return { x: w / 2, y: h * (.5 - y * .5), r: 1.335 * s * grow * .5 }; }
  /** the light-speed tunnel. Returns where its far end is and how wide it is open. */
  warp(k: number, rad: number, t: number, look: { x: number; y: number }, dpr: number) {
    const g = this.gl, w = this.rt[0].w, h = this.rt[0].h, dt = Math.min(.05, Math.max(0, t - this.last)), hole = this.hole(w, h, 1), out = clampA((k - .74) / .26), go = Math.sin(Math.min(1, k * 1.25) * Math.PI * .5); this.last = t; this.trip = (this.trip + dt * (5 + 62 * go * (1 - .5 * out))) % 20000;
    const calm = 1 - out, x = (Math.sin(t * .8) * .11 + look.x * .05) * calm * go, y = (Math.cos(t * .63) * .07 + look.y * .04) * calm * go, exit = .034 + .03 * k + 1.75 * out * out * out, { p, u } = this.tun, f = (n: string, v: number) => u[n] && g.uniform1f(u[n], v);
    g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.colorMask(true, true, true, true); g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, h);
    const cy = hole.y + (h * .5 - hole.y) * go; g.uniform2f(u.res, w, h); g.uniform2f(u.hole, hole.x, cy); g.uniform2f(u.ex, x, y); f("t", t); f("trip", this.trip); f("w", k); f("rad", rad); f("exitR", exit); f("dpr", dpr); this.quad(); g.disable(g.BLEND);
    return { x: hole.x + x * h, y: cy + y * h, r: exit };
  }
  hit(x: number, y: number) { return this.objects.hit(x, y); }
  anime(a: Anime, t: number, look: { x: number; y: number }, dpr: number, at?: { x: number; y: number }) {
    const g = this.gl, w = this.rt[0].w, h = this.rt[0].h, tall = w / h < .85, asp = w / h; const hole = at ?? this.hole(w, h, 1), inside = a.open >= 9 ? 1 : clampA((a.open - .2) / 1.4);
    const [tone, nrm] = this.objects.renderAnime(a.s, t, look.x, look.y, tall, (tall ? asp * .345 : Math.min(.33, asp * .20)) * (.42 + .58 * inside), tall ? .20 : .17, a.stack, a.pick); g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.colorMask(true, true, true, true);
    const { p, u } = this.ani; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, h); this.bind(0, tone, u.tone); this.bind(1, nrm, u.nrm); const f = (n: string, v: number) => u[n] && g.uniform1f(u[n], v);
    g.uniform2f(u.res, w, h); g.uniform2f(u.look, look.x, look.y); g.uniform2f(u.hole, hole.x, hole.y); f("t", t); f("s", Math.min(5.99, a.s)); f("fly", a.s * 6); f("open", a.open); f("dpr", dpr); f("shut", a.shut); f("flash", a.rush); this.quad(); g.disable(g.BLEND);
  }
  dispose() { for (const r of this.rt) { this.gl.deleteTexture(r.tex); this.gl.deleteFramebuffer(r.fb); } for (const x of this.words) this.gl.deleteTexture(x.tex); this.objects.dispose(); }
}
