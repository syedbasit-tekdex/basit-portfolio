import { Fluid, program } from "./fluid";
import type { Bot } from "./objects";
import { SCENE } from "./scene.glsl";
import { Show, type Anime, type Cue, type Scene } from "./show";

/** end: -1 away from the last scene, 0..1 while the real face floods back in */
export type Control = { dive: number; end: number; cue: Cue | null; anime: Anime | null };
type TiltEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

const CW = 1632, CH = 2150;
const EYES = [0.39338, 0.21721, 0.60172, 0.27674];
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

async function image(src: string) { const r = await fetch(src); if (!r.ok) throw new Error(src); return createImageBitmap(await r.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }

const tallUi = (c: HTMLCanvasElement) => c.width / c.height < .85;

/** seconds of darkness before the opening: only the visor, lighting up right in your face */
const PRE = 3;
export class Stage {
  private waking = true;
  /** play the opening again, from the moment the name rises */
  replay() { if (!this.calm) this.born = performance.now() - (2.3 + PRE) * 1000; }
  /** set while something opaque covers the whole canvas */
  asleep = false;
  /** which layer of the stack is under this point, or -1 */
  hit(x: number, y: number) { const r = this.canvas.getBoundingClientRect(); return this.show && this.control.anime ? this.show.hit((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2) : -1; }
  control: Control = { dive: 0, end: -1, cue: null, anime: null };
  private show!: Show; energy = 0;
  onTilt?: () => void;
  private gl: WebGL2RenderingContext; private pr!: ReturnType<typeof program>; private fluid!: Fluid;
  private tex: Record<string, WebGLTexture> = {}; private wordRatio = 2.6; private shape = 1; private syed = 2; private ali = 1.4; private raf = 0; private last = 0; private clock = 0; private born = 0; private dead = false;
  private look = { x: 0, y: 0, tx: 0, ty: 0 }; private pointer = { x: 0, y: 0, on: false, at: -9 };
  private tilt = { on: false, x: 0, y: 0, bx: 0, by: 0, n: 0 }; private ball = { x: .5, y: .62, vx: 0, vy: 0 };
  private ui = ""; private blinkAt = 6; private quality = 1; private slow = 0; private off: (() => void)[] = [];
  private touch = matchMedia("(pointer: coarse)").matches; private calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private canvas: HTMLCanvasElement, private scenes: Scene[]) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no webgl2");
    this.gl = gl;
  }

  async start(font: string, base = "tex/") {
    const gl = this.gl, b = gl.createBuffer(); this.tri = gl.createVertexArray()!; gl.bindVertexArray(this.tri); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.pr = program(gl, SCENE);
    const [me, nrm, aux, lid, rel] = await Promise.all(["me.webp", "normal.webp", "aux.png", "blink.webp", "rel.png"].map((f) => image(base + f)));
    await document.fonts.load(`400 200px ${font}`, "SYED BASIT ALI");
    if (this.dead) return;
    this.upload("me", me, true); this.upload("nrm", nrm, true); this.upload("rel", rel); this.upload("aux", aux); this.upload("lid", lid); this.upload("word", this.word(font), true); this.wordRatio = this.shape; this.upload("syed", this.word(font, "SYED"), true); this.syed = this.shape; this.upload("ali", this.word(font, "ALI"), true); this.ali = this.shape;
    this.show = new Show(gl, this.quad, this.scenes, font, this.touch, this.canvas);
    const kit = await fetch("model/mecha.json").then((r) => { if (!r.ok) throw new Error("mecha"); return r.json(); }).then((s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer as ArrayBuffer); if (this.dead) return; this.show.loadBots(kit, kit);
    this.resize(); this.listen(); this.born = performance.now(); this.last = this.born; this.raf = requestAnimationFrame(this.frame);
  }

  /** Hosted inside Claude, the page has to ask its host for motion first. On a normal domain this does nothing. */
  private static async host() {
    const c = (window as unknown as { claude?: { use(n: string): Promise<{ state(n: string): unknown; request(n: string[]): Promise<unknown> } | null> } }).claude;
    if (!c?.use) return null; try { return await c.use("permissions"); } catch { return null; }
  }
  static async hostState() { const h = await Stage.host(); return h ? String(await h.state("motion")) : "none"; }

  /** iOS only hands over motion data after a tap */
  async askTilt() {
    const D = (typeof DeviceOrientationEvent === "undefined" ? undefined : DeviceOrientationEvent) as TiltEvent | undefined;
    if (!D) return false;
    const h = (window as unknown as { claude?: unknown }).claude ? await Stage.host() : null;
    if (h && String(await h.state("motion")) !== "granted") { try { await h.request(["motion"]); } catch { return false; } }
    const M = (typeof DeviceMotionEvent === "undefined" ? undefined : DeviceMotionEvent) as unknown as TiltEvent | undefined;
    if (M?.requestPermission) { try { await M.requestPermission(); } catch { /* shake is a bonus */ } }
    if (D.requestPermission) { try { if (await D.requestPermission() !== "granted") return false; } catch { return false; } }
    addEventListener("deviceorientation", this.oriented); addEventListener("devicemotion", this.shaken);
    this.off.push(() => { removeEventListener("deviceorientation", this.oriented); removeEventListener("devicemotion", this.shaken); });
    // some hosts say yes and then never send a reading
    await new Promise((r) => setTimeout(r, 900)); return this.tilt.n > 0;
  }
  static tiltNeedsTap() { return typeof DeviceOrientationEvent !== "undefined" && typeof (DeviceOrientationEvent as TiltEvent).requestPermission === "function"; }

  private word(font: string, text = "BASIT") {
    const c = document.createElement("canvas"), x = c.getContext("2d")!; const size = 760; x.font = `400 ${size}px ${font}`; const m = x.measureText(text);
    const w = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight), h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    const k = Math.min(1, 2048 / (w + 8)); c.width = Math.round((w + 8) * k); c.height = Math.round((h + 8) * k); x.scale(k, k); x.font = `400 ${size}px ${font}`; x.fillStyle = "#fff"; x.fillText(text, m.actualBoundingBoxLeft + 4, m.actualBoundingBoxAscent + 4); this.shape = c.width / c.height; return this.carve(c);
  }
  /** red channel: the letters. green: how far each point is from the nearest edge, which is what gives them a bevel. */
  private carve(c: HTMLCanvasElement) {
    const W = Math.min(1100, c.width), H = Math.round(c.height * W / c.width), a = document.createElement("canvas"); a.width = W; a.height = H; const ax = a.getContext("2d", { willReadFrequently: true })!; ax.drawImage(c, 0, 0, W, H); const im = ax.getImageData(0, 0, W, H), n = W * H, f = new Float64Array(n); for (let i = 0; i < n; i++) { const v = im.data[i * 4 + 3] / 255; f[i] = v > .5 ? 1e9 : 0; }
    const N = Math.max(W, H), v = new Int32Array(N), z = new Float64Array(N + 1), g = new Float64Array(N), line = (o: number, st: number, len: number) => { for (let q = 0; q < len; q++) g[q] = f[o + q * st]; let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < len; q++) { let s = 0; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; f[o + q * st] = d * d + g[v[k]]; } };
    for (let x = 0; x < W; x++) line(x, W, H); for (let y = 0; y < H; y++) line(y * W, 1, W);
    for (let i = 0; i < n; i++) { im.data[i * 4] = 0; im.data[i * 4 + 1] = Math.min(255, Math.sqrt(f[i]) / (W * .022) * 255); im.data[i * 4 + 2] = 0; im.data[i * 4 + 3] = 255; } ax.putImageData(im, 0, 0);
    const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const x = o.getContext("2d")!; const red = document.createElement("canvas"); red.width = c.width; red.height = c.height; const rx = red.getContext("2d")!; rx.drawImage(c, 0, 0); rx.globalCompositeOperation = "source-in"; rx.fillStyle = "#f00"; rx.fillRect(0, 0, red.width, red.height); x.fillStyle = "#000"; x.fillRect(0, 0, o.width, o.height); x.filter = "blur(3px)"; x.imageSmoothingQuality = "high"; x.drawImage(a, 0, 0, o.width, o.height); x.filter = "none"; x.globalCompositeOperation = "lighter"; x.drawImage(red, 0, 0); return o;
  }
  private upload(k: string, src: TexImageSource, mip = false) {
    const g = this.gl, t = g.createTexture()!; g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
    if (mip) g.generateMipmap(g.TEXTURE_2D);
    for (const [a, v] of [[g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, v);
    this.tex[k] = t;
  }
  private tri: WebGLVertexArrayObject | null = null;
  private quad = () => { this.gl.bindVertexArray(this.tri); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); this.gl.bindVertexArray(null); };

  private resize = () => {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, d = Math.min(devicePixelRatio || 1, this.touch ? 2 : 1.5) * this.quality;
    const W = Math.round(w * d), H = Math.round(h * d); if (!W || !H || (this.canvas.width === W && this.canvas.height === H && this.fluid)) return;
    const old = this.canvas.width / this.canvas.height; this.canvas.width = W; this.canvas.height = H;
    this.show.resize(W, H);
    if (!this.fluid || Math.abs(old - W / H) > .02) { this.fluid?.dispose(); this.fluid = new Fluid(this.gl, this.quad, W / H, this.touch ? 300 : 440); }
  };

  private listen() {
    const on = (t: EventTarget, e: string, f: (e: never) => void) => { t.addEventListener(e, f as EventListener, { passive: true }); this.off.push(() => t.removeEventListener(e, f as EventListener)); };
    on(window, "resize", this.resize);
    const move = (x: number, y: number) => {
      const r = this.canvas.getBoundingClientRect(), nx = (x - r.left) / r.width, ny = (y - r.top) / r.height, now = this.clock;
      if (this.pointer.on && now - this.pointer.at < .25) {
        const dt = Math.max(1 / 120, now - this.pointer.at), dx = nx - this.pointer.x, dy = ny - this.pointer.y, n = Math.min(8, Math.ceil(Math.hypot(dx, dy) / .02));
        for (let i = 1; i <= n; i++) this.fluid.splat(this.pointer.x + dx * i / n, 1 - (this.pointer.y + dy * i / n), clamp(dx / dt, -4, 4) / n * 1.5, clamp(-dy / dt, -4, 4) / n * 1.5, this.touch ? .0034 : .0042, .55 / Math.sqrt(n));
      }
      this.energy = Math.min(1.5, this.energy + Math.hypot(nx - this.pointer.x, ny - this.pointer.y) * 6);
      this.pointer = { x: nx, y: ny, on: true, at: now }; if (!this.tilt.on) { this.look.tx = nx * 2 - 1; this.look.ty = ny * 2 - 1; }
    };
    on(window, "pointermove", (e: PointerEvent) => { if (e.pointerType !== "touch") move(e.clientX, e.clientY); });
    on(window, "touchstart", () => { this.pointer.on = false; });
    on(window, "touchmove", (e: TouchEvent) => move(e.touches[0].clientX, e.touches[0].clientY));
    if (this.touch && !Stage.tiltNeedsTap() && !(window as unknown as { claude?: unknown }).claude) void this.askTilt();
  }

  private oriented = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return; const T = this.tilt;
    const side = (screen.orientation?.angle ?? 0) % 180 !== 0; const x = side ? e.beta : e.gamma, y = side ? -e.gamma : e.beta;
    if (T.n++ === 0) { T.bx = 0; T.by = y; } if (!T.on && T.n > 2) { T.on = true; this.onTilt?.(); }
    T.by += (y - T.by) * .004;                                  // however you hold the phone becomes "level"
    T.x = clamp((x - T.bx) / 32, -1, 1); T.y = clamp((y - T.by) / 28, -1, 1); this.look.tx = T.x * 1.5; this.look.ty = T.y * 1.3;
  };
  private shaken = (e: DeviceMotionEvent) => {
    const a = e.acceleration; if (!a || Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) < 17) return;
    for (let i = 0; i < 5; i++) { const an = Math.random() * 6.28; this.fluid.splat(.5 + Math.cos(an) * .28, .55 + Math.sin(an) * .25, Math.cos(an) * 5, Math.sin(an) * 5, .012, .8); }
  };

  /** liquid when nobody is touching: with a gyroscope it rolls downhill, without one it drifts across the face */
  private pour(dt: number, age: number) {
    const B = this.ball, idle = this.clock - this.pointer.at;
    if (this.tilt.on) {
      B.vx += this.tilt.x * 3.4 * dt; B.vy += this.tilt.y * 3.4 * dt; const dr = Math.exp(-1.1 * dt); B.vx *= dr; B.vy *= dr; B.x += B.vx * dt; B.y += B.vy * dt;
      if (B.x < .06 || B.x > .94) { B.vx *= -.45; B.x = clamp(B.x, .06, .94); } if (B.y < .1 || B.y > .92) { B.vy *= -.45; B.y = clamp(B.y, .1, .92); }
      const sp = Math.hypot(B.vx, B.vy); if (sp > .03) this.fluid.splat(B.x, 1 - B.y, B.vx * .5, -B.vy * .5, .0034 + sp * .0035, Math.min(.42, .08 + sp * .4) * dt * 60);
    } else if (!this.calm && !this.control.cue && age > 5.2 && idle > 2.6) {
      const c = (this.clock % 9) / 9, go = clamp(Math.sin(c * Math.PI) * 1.6 - .5); if (go <= 0) return;
      const a = this.clock * .85, x = .5 + Math.sin(a) * (this.touch ? .24 : .13), y = (this.touch ? .52 : .47) + Math.sin(a * 1.7 + 1) * .17;
      this.fluid.splat(x, 1 - y, Math.cos(a) * .5, -Math.cos(a * 1.7 + 1) * .4, this.touch ? .0045 : .0036, .13 * go * dt * 60);
    }
  }

  private frame = (now: number) => {
    if (this.dead) return; this.raf = requestAnimationFrame(this.frame); if (document.hidden || this.asleep) { if (this.asleep && this.waking) { this.waking = false; document.documentElement.classList.remove("waking"); } this.last = now; return; }
    const raw = (now - this.last) / 1000, dt = clamp(raw, .001, .033); this.last = now; this.clock += dt; if (!this.calm && this.control.dive > .01 && now - this.born < PRE * 1000) this.born = now - PRE * 1000; const age = this.calm ? 99 : (now - this.born) / 1000 - PRE; if (this.waking && age > 2.6) { this.waking = false; document.documentElement.classList.remove("waking"); }
    this.slow = this.slow * .95 + raw * .05; if (this.slow > .034 && age > 7 && age < 90 && this.quality > .55) { this.quality *= .82; this.slow = .016; this.resize(); }
    const L = this.look, k = 1 - Math.exp(-dt * 5); L.x += (L.tx - L.x) * k; L.y += (L.ty - L.y) * k;
    const G = this.gl; for (const c of [G.DEPTH_TEST, G.CULL_FACE, G.SCISSOR_TEST, G.STENCIL_TEST, G.BLEND]) G.disable(c); G.colorMask(true, true, true, true); G.depthMask(true);
    this.pour(dt, age); this.fluid.step(dt, this.tilt.on ? .75 : .85);
    if (this.clock > this.blinkAt + .3) this.blinkAt = this.clock + 2.4 + Math.random() * 4; const bl = this.calm || this.control.end >= 0 ? 0 : clamp(1 - Math.abs(this.clock - this.blinkAt - .11) / .1);

    const wall = age > 3.4 && this.control.end < 0 && this.control.dive < .6 ? "day" : "night"; if (document.documentElement.dataset.wall !== wall) document.documentElement.dataset.wall = wall;
    const ui = !tallUi(this.canvas) && age > 3 && this.control.end < 0 ? "#0d0c0f" : "#fff"; if (ui !== this.ui) { this.ui = ui; document.documentElement.style.setProperty("--ui", ui); }
    this.energy *= Math.exp(-dt * 2.2);
    const an = this.control.anime, ratio = this.canvas.width / this.canvas.clientWidth;
    if (this.control.cue || an) { if (this.control.cue) this.show.draw(this.control.cue, this.clock, L, this.energy, this.fluid.texture, ratio, an?.grow ?? 1); if (an) { const far = an.warp < 1 ? this.show.warp(an.warp, this.control.cue ? this.show.hole(this.canvas.width, this.canvas.height, an.grow).r : 9, this.clock, L, ratio) : null; this.show.anime(far ? { ...an, open: far.r } : an, this.clock, L, ratio, far ?? undefined); } return; }
    const g = this.gl, { p, u } = this.pr, W = this.canvas.width, H = this.canvas.height, tall = W / H < .85; 
    const s = tall ? Math.max(W * 1.12 / CW, H * .74 / CH) : Math.min(H * 1.42 / CH, W * .98 / CW), top = tall ? H * .315 : H * .185;
    // his whole name is on the wall. SYED and ALI are part of it, quiet; BASIT stands off it.
    const px = W / this.canvas.clientWidth, nh = tall ? W * .93 / this.wordRatio : Math.min((H * .652 - 18 * px) / 1.175, W * .955 / this.wordRatio), nw = nh * this.wordRatio, sh = nh * (tall ? .36 : .175), gap = tall ? 13 * px : H * .020, ny = tall ? H * .335 - nh * .80 : 18 * px + sh + gap, nx = (W - nw) / 2;
    const grow = ease(clamp(age / 2.2)), end = this.control.end, flood = end >= 0 ? 0 : clamp((age - 2.9) / 1.5), rise = ease(clamp((age - 3.1) / 1.5)); const pull = end >= 0 ? 1.34 - .34 * ease(clamp(end / .9)) : 1 + (1 - ease(clamp(age / 5))) * .42;
    const dive = end >= 0 ? 0 : this.control.dive, zoom = pull * Math.exp(Math.pow(clamp(dive / .86), 1.5) * 2.45);
    const ox = W / 2 - s * 812, fx = W / 2, fy = top + s * (dive > 0 ? 1000 + 420 * dive : 1000), put = (cx: number, cy: number) => ({ x: fx + (ox + s * cx - fx) * zoom, y: fy + (top + s * (cy - 105) - fy) * zoom }), t = this.clock, list: Bot[] = [];
    if (end >= 0) { const spawn = clamp((end - .06) / .66); (tall ? [[455, 800, .60], [620, 560, .48]] : [[640, 985, .80], [1085, 965, .66], [1400, 945, .54]]).forEach(([x, y, k], i) => [-1, 1].forEach((sd, j) => list.unshift({ ...put(815 + sd * x, y - 348 * k), size: 296 * k * s * zoom, yaw: -sd * .30 + L.x * .28 + Math.sin(t * .7 + i * 2 + j) * .03, pitch: L.y * .07, build: clamp(spawn * 3.5 - i * .8 - j * .32), lite: true, dim: 1 - i * .20 }))); }
    else if (dive < .8) {
      const at = put(815, 552), full = 296 * s * zoom, pre = age < 0 && !this.calm ? age + PRE : PRE, out = ease(clamp((pre - 1.35) / (PRE - 1.35))), Z = Math.exp((1 - out) * Math.log(tall ? 7.5 : 10)), size = full * Z, vy = at.y - .085 * full;
      // the visor catches twice before it stays lit
      const lit = pre < .35 ? 0 : pre < .47 ? .7 : pre < .72 ? .03 : pre < .80 ? .45 : pre < 1.02 ? .02 : clamp((pre - 1.02) / .22) * (1 + .5 * Math.exp(-Math.max(0, pre - 1.2) * 3));
      list.push({ x: W / 2 + (at.x - W / 2) * out, y: H * .5 + (vy - H * .5) * out + .085 * size, size, yaw: L.x * .46 * out + Math.sin(t * .5) * .05 * out, pitch: L.y * .14 * out + Math.sin(t * .8) * .012, build: this.calm ? 1 : clamp((age - .25) / 1.9), lite: this.quality < .6, dim: 1, eyes: this.calm ? 1 : lit, near: clamp((Z - 1) / 1.2) });
    }
    const botTex = this.show.bots(list, t); for (const c of [g.DEPTH_TEST, g.CULL_FACE, g.SCISSOR_TEST, g.STENCIL_TEST, g.BLEND]) g.disable(c); g.colorMask(true, true, true, true);
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.useProgram(p);
    ["me", "nrm", "aux", "lid", "word", "rel"].forEach((n, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, this.tex[n]); g.uniform1i(u[n], i); }); g.activeTexture(g.TEXTURE6); g.bindTexture(g.TEXTURE_2D, this.fluid.texture); g.uniform1i(u.dye, 6); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_2D, botTex?.image ?? this.tex.aux); g.uniform1i(u.bot, 7); if (botTex) { g.activeTexture(g.TEXTURE10); g.bindTexture(g.TEXTURE_2D, botTex.glow); g.activeTexture(g.TEXTURE11); g.bindTexture(g.TEXTURE_2D, botTex.haze); } g.uniform1i(u.glow, 10); g.uniform1i(u.haze, 11); g.activeTexture(g.TEXTURE8); g.bindTexture(g.TEXTURE_2D, this.tex.syed); g.uniform1i(u.syed, 8); g.activeTexture(g.TEXTURE9); g.bindTexture(g.TEXTURE_2D, this.tex.ali); g.uniform1i(u.ali, 9);
    const f1 = (n: string, v: number) => u[n] && g.uniform1f(u[n], v), f2 = (n: string, a: number, b: number) => u[n] && g.uniform2f(u[n], a, b);
    f2("res", W, H); f2("look", L.x, L.y); f2("org", W / 2 - s * 812, top - s * 105); f2("canvas", CW, CH); f2("focus", W / 2, top + s * (dive > 0 ? 1000 + 420 * dive : 1000)); if (dive <= 0) f2("focus", W / 2, top + s * 1000);
    f1("t", this.clock); f1("dawn", end >= 0 || this.calm ? 1 : clamp((age + .35) / 1.3)); f1("sc", s); f1("zoom", zoom); f1("blink", bl); f1("night", 0); f1("grow", grow); f1("hasbot", botTex ? 1 : 0); f1("lineup", end >= 0 ? 1 : 0); f1("flood", flood); f1("rise", end >= 0 ? 1 : rise); f1("black", end >= 0 ? 1 - clamp(end / .14) : clamp((dive - .42) / .4)); f1("dpr", W / this.canvas.clientWidth);
    g.uniform4f(u.wr, nx, ny, nw, nh); g.uniform4f(u.sr, nx, ny - gap - sh, sh * this.syed, sh); g.uniform4f(u.ar, nx + nw - sh * this.ali, ny + nh + gap * (tall ? 1.1 : 1.7), sh * this.ali, sh); g.uniform4f(u.er, EYES[0], EYES[1], EYES[2], EYES[3]); this.quad();
  };

  /** test hook: draw liquid along a path */
  stroke(pts: [number, number][]) { for (let i = 1; i < pts.length; i++) this.fluid.splat(pts[i][0], 1 - pts[i][1], (pts[i][0] - pts[i - 1][0]) * 8, -(pts[i][1] - pts[i - 1][1]) * 8, .005, .7); }
  dispose() { document.documentElement.classList.remove("waking"); this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); this.fluid?.dispose(); this.show?.dispose(); }
}
