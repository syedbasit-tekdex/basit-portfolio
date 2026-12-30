import * as T from "three";
import Matter from "matter-js";
import { Font, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { armour, detail, partGeometry, visor, type PartMeta } from "./skin";
import letters from "@/content/name.json";

const { Bodies, Body, Composite, Constraint, Engine, Query } = Matter; const PX = 100; // physics units per world unit
type Toy = { body: Matter.Body; mesh: T.Group; off: T.Vector2; home: { x: number; y: number }; head: boolean; born: number; phase: number };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** His name as five heavy letters, and two agent heads, in a box you can reach into. Drag to throw. On a phone, tilt is gravity. */
export class Toybox {
  private r: T.WebGLRenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(20, 1, 1, 120); private engine = Engine.create({ enableSleeping: false }); private toys: Toy[] = []; private walls: Matter.Body[] = [];
  private W = 10; private H = 5; private L = 3; private grab: Matter.Constraint | null = null; private raf = 0; private last = 0; private acc = 0; private seen = false; private live = false; private dead = false; private t = 0; private off: (() => void)[] = []; private look = { x: 0, y: 0 }; private calmly = 0;
  private loose = false; private shook = -9; private lean: { x: number; y: number } | null = null; private eye = { x: 0, y: 0 }; private base = new T.Vector3();
  private print = new T.Group(); private printMat = new T.MeshBasicMaterial({ color: 0x86001a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }); private printAt = 0;
  private beat = { value: 0 }; private stare = visor(this.beat); private key = new T.DirectionalLight(0xffffff, 3.1); private back: T.Mesh; private floor: T.Mesh; onMess: (messy: boolean) => void = () => {}; private messy = false;
  constructor(private canvas: HTMLCanvasElement, private room: HTMLElement, private calm: boolean) {
    const r = this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.0; r.setClearColor(0, 0);
    this.scene.environment = this.studio(); this.scene.environmentIntensity = .8; this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 6; this.key.shadow.bias = -.0004; this.key.shadow.normalBias = .03; this.scene.add(this.key, this.key.target);
    const sh = new T.ShadowMaterial({ color: 0x3a0009, opacity: .55 }); this.back = new T.Mesh(new T.PlaneGeometry(200, 60), sh); this.floor = new T.Mesh(new T.PlaneGeometry(200, 60), sh); this.floor.rotation.x = -Math.PI / 2; this.back.receiveShadow = this.floor.receiveShadow = true; this.scene.add(this.back, this.floor);
    this.engine.gravity.y = 1; this.size(); this.build(); void this.heads(); this.listen();
    const io = new IntersectionObserver(([e]) => { this.live = e.isIntersecting; if (e.intersectionRatio > .5 && !this.seen) { this.seen = true; this.toys.forEach((q, i) => { q.born = this.t + i * .13 + (q.head ? .9 : 0); }); } if (this.live && !this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } }, { threshold: [0, .25, .51] }); io.observe(canvas); const ro = new ResizeObserver(() => { this.size(); this.settle(true); }); ro.observe(canvas); this.off.push(() => { io.disconnect(); ro.disconnect(); });
  }
  private studio() {
    const s = new T.Scene(); s.background = new T.Color(.62, .60, .60); const panel = (w: number, h: number, p: [number, number, number], c: T.Color) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    panel(4, 10, [-9, 3, 4], new T.Color(8, 8, 8)); panel(12, 3, [0, 10, 2], new T.Color(7, 7, 7)); panel(1.2, 10, [6, 2, 8], new T.Color(4, 4, 4)); panel(14, 6, [0, -9, 2], new T.Color(.9, .10, .14)); panel(3, 9, [10, 0, -1], new T.Color(3, .0, .10)); const g = new T.PMREMGenerator(this.r), t = g.fromScene(s, .03).texture; g.dispose(); return t;
  }
  private size() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.r.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 2 : 1.75)); this.r.setSize(w, h, false); const free = this.room.clientHeight || h; this.H = 6 * h / free; this.W = this.H * w / h; const D = this.H / 2 / Math.tan(T.MathUtils.degToRad(10)); this.cam.aspect = w / h; this.cam.position.set(0, this.H * .5 + 2.6, D); this.base.copy(this.cam.position); this.cam.lookAt(0, this.H * .5 - .12, 0); this.cam.updateProjectionMatrix();
    this.L = Math.min(6 * .74, this.W * .87 / 2.55); this.key.position.set(-5, 13, 11); this.key.target.position.set(0, 1, 0); const c = this.key.shadow.camera, s = Math.max(this.W * .62, 6); c.left = -s; c.right = s; c.top = 6 + this.H; c.bottom = -7; c.near = 1; c.far = 60; c.updateProjectionMatrix(); this.floor.position.y = .0; const tip = new T.Vector3(0, this.L * 1.0, -this.L * .42).project(this.cam); this.room.style.setProperty("--name", `${Math.round((tip.y + 1) / 2 * h)}px`); this.back.position.z = -this.L * .42;
    Composite.remove(this.engine.world, this.walls); const X = this.W / 2 * PX, st = { isStatic: true, friction: .9, restitution: .1 }; this.walls = [Bodies.rectangle(0, 100, X * 6, 200, st), Bodies.rectangle(-X - 100, -900, 200, 4000, st), Bodies.rectangle(X + 100, -900, 200, 4000, st), Bodies.rectangle(0, -this.H * PX * 5, X * 6, 200, st)]; Composite.add(this.engine.world, this.walls);
  }
  private lacquer(c: number, o: Partial<T.MeshPhysicalMaterialParameters> = {}) { return new T.MeshPhysicalMaterial({ color: c, roughness: .26, clearcoat: 1, clearcoatRoughness: .05, ...o }); }
  private build() {
    const font = new Font(letters as unknown as FontData), white = this.lacquer(0xf5f5f6), ink = this.lacquer(0x0b090c, { roughness: .2 }), red = this.lacquer(0xd80026), mats = [white, white, white, white, white]; void ink; void red;
    const geos = "BASIT".split("").map((ch) => { const g = new TextGeometry(ch, { font, size: 1, depth: .30, curveSegments: 20, bevelEnabled: true, bevelThickness: .028, bevelSize: .016, bevelSegments: 5 }); g.computeBoundingBox(); const b = g.boundingBox!; g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2); return { g, w: b.max.x - b.min.x, h: b.max.y - b.min.y }; });
    this.scene.add(this.print); this.print.clear(); const tall = Math.max(...geos.map((g) => g.h)), k = this.L / tall, gap = this.L * .035, total = geos.reduce((a, g) => a + g.w * k, 0) + gap * 4; let x = -total / 2;
    geos.forEach(({ g, w, h }, i) => { const ww = w * k, hh = h * k, home = { x: x + ww / 2, y: hh / 2 }; x += ww + gap; const o = { friction: .55, frictionStatic: 1.2, restitution: .16, density: .0016, slop: .03 }, P = PX; let body: Matter.Body, off = new T.Vector2(); const R = (cx: number, cy: number, a: number, b: number) => Bodies.rectangle(cx * P, cy * P, a * P, b * P, o);
      if (i === 1) { const v = [[-.5, .5], [.5, .5], [.27, -.5], [-.27, -.5]].map(([a, b]) => ({ x: a * ww * P, y: b * hh * P })), c = Matter.Vertices.centre(v); body = Bodies.fromVertices(c.x, c.y, [v], o); off.set(-c.x / P, c.y / P); }
      else if (i === 4) { body = Body.create({ parts: [R(0, -.5 * hh + .095 * hh, ww, .19 * hh), R(0, .095 * hh, ww * .40, .81 * hh)], ...o }); off.set(-body.position.x / P, body.position.y / P); }
      else body = R(0, 0, ww, hh);
      const mark = new T.Mesh(g, this.printMat); mark.scale.set(k, k, .001); mark.position.set(home.x, home.y, -this.L * .42 + .02); mark.renderOrder = -1; this.print.add(mark);
      const mesh = new T.Group(), m = new T.Mesh(g, mats[i]); m.scale.setScalar(k); m.castShadow = m.receiveShadow = true; m.position.set(off.x, off.y, 0); mesh.add(m); this.scene.add(mesh); this.join({ body, mesh, off, home, head: false, born: 1e9, phase: i }); });
  }
  private join(q: Toy) { this.toys.push(q); if (this.loose) for (const p of [q.body, ...q.body.parts]) { p.friction = .12; p.frictionStatic = .3; } Composite.add(this.engine.world, q.body); this.place(q, this.calm ? 0 : 1); }
  /** 0: standing at home. 1: waiting above the box. */
  private place(q: Toy, up: number) { Body.setStatic(q.body, true); Body.setPosition(q.body, { x: (q.home.x - q.off.x) * PX, y: -(q.home.y - q.off.y + up * (this.H + this.L * .4)) * PX }); Body.setAngle(q.body, 0); Body.setVelocity(q.body, { x: 0, y: 0 }); Body.setAngularVelocity(q.body, 0); }
  private async heads() {
    const res = await fetch("model/mecha.json").catch(() => null); if (!res?.ok || this.dead) return; const s = (await res.json()) as string, b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer; if (this.dead) return; const dv = new DataView(b), hl = dv.getUint32(0, true), o = 4 + hl, meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))) as PartMeta[];
    const skin = armour(this.beat, detail(true));
    const group = () => { const g = new T.Group(); for (const m of meta.filter((q) => q.k === "helm" || q.k === "eyes")) { const e = partGeometry(b, o, m); for (const sx of [1, -1]) { const x = new T.Mesh(e, m.k === "eyes" ? this.stare : skin); x.scale.set(6 * sx, 6, 6); x.frustumCulled = false; x.castShadow = x.receiveShadow = m.k === "helm"; g.add(x); } } return g; };
    const probe = group(), bb = new T.Box3(); probe.traverse((q) => { const m = q as T.Mesh; if (m.isMesh) { const p = m.geometry.getAttribute("position"), v = new T.Vector3(); for (let i = 0; i < p.count; i += 7) bb.expandByPoint(v.set(p.getX(i) * m.scale.x, p.getY(i) * 6, p.getZ(i) * 6)); } }); const size = bb.getSize(new T.Vector3()), mid = bb.getCenter(new T.Vector3());
    const wide = this.W > this.L * 4.4, hh = wide ? this.L * .60 : this.L * .74, k = hh / size.y, ww = size.x * k;
    [-1, 1].forEach((side, i) => { const inner = i ? group() : probe; inner.scale.setScalar(k); inner.position.copy(mid).multiplyScalar(-k); const turn = new T.Group(), mesh = new T.Group(); turn.add(inner); mesh.add(turn); this.scene.add(mesh); const v = Array.from({ length: 12 }, (_, j) => { const a = j / 12 * Math.PI * 2 + Math.PI / 12, c = Math.cos(a), n = Math.sin(a); return { x: Math.sign(c) * Math.pow(Math.abs(c), .55) * ww * .49 * PX, y: Math.sign(n) * Math.pow(Math.abs(n), .55) * hh * .5 * PX }; }); const body = Bodies.fromVertices(0, 0, [v], { friction: .5, frictionStatic: 1, restitution: .12, density: .00022 }); const top = 1.275 * this.L;
      const home = wide ? { x: side * (top + ww * .62), y: hh / 2 } : { x: side * this.W * .22, y: this.L + hh / 2 + .02 }; const q: Toy = { body, mesh, off: new T.Vector2(), home, head: true, born: this.seen ? this.t + 1.3 + i * .2 : 1e9, phase: 9 + i }; this.join(q); });
  }
  /** everything walks back to where it spells his name */
  settle(now = false) { if (now) { if (this.seen) this.toys.forEach((q) => { this.place(q, 0); q.born = this.t; }); return; } this.calmly = this.t; this.from = this.toys.map((q) => ({ x: q.body.position.x, y: q.body.position.y, a: Math.atan2(Math.sin(q.body.angle), Math.cos(q.body.angle)) })); this.toys.forEach((q) => Body.setStatic(q.body, true)); }
  private from: { x: number; y: number; a: number }[] | null = null;
  private at(e: { clientX: number; clientY: number }) { const r = this.canvas.getBoundingClientRect(), v = new T.Vector3((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, .5).unproject(this.cam).sub(this.cam.position), z = this.L * .15, k = (z - this.cam.position.z) / v.z; return { x: (this.cam.position.x + v.x * k) * PX, y: -(this.cam.position.y + v.y * k) * PX }; }
  private under(p: Matter.Vector) { return Query.point(this.toys.filter((q) => !q.body.isStatic).map((q) => q.body), p)[0] ?? null; }
  private listen() {
    const c = this.canvas, on = <K extends keyof WindowEventMap>(t: Window | HTMLElement, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); };
    const drop = () => { if (!this.grab) return; Composite.remove(this.engine.world, this.grab); this.grab = null; c.style.cursor = ""; };
    // a finger on a letter moves the letter, a finger anywhere else still scrolls the page
    on(c, "touchstart", (e) => { const f = e.touches[0]; if (this.under(this.at(f))) e.preventDefault(); }, { passive: false });
    on(c, "pointerdown", (e) => { const p = this.at(e), b = this.under(p); if (!b) return; drop(); const d = { x: p.x - b.position.x, y: p.y - b.position.y }, co = Math.cos(-b.angle), si = Math.sin(-b.angle); this.grab = Constraint.create({ pointA: p, bodyB: b, pointB: { x: d.x * co - d.y * si, y: d.x * si + d.y * co }, length: 0, stiffness: .14, damping: .12 }); (this.grab as unknown as { angleB: number }).angleB = 0; this.grab.pointB = d; (this.grab as unknown as { angleB: number }).angleB = b.angle; Composite.add(this.engine.world, this.grab); try { c.setPointerCapture(e.pointerId); } catch { /* fine */ } c.style.cursor = "grabbing"; });
    on(window, "pointermove", (e) => { if (!this.live) return; const r = c.getBoundingClientRect(); this.look.x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); this.look.y = clamp((e.clientY - r.top) / r.height * 2 - 1, -1.4, 1); if (this.grab) { const p = this.at(e); this.grab.pointA = { x: clamp(p.x, -this.W * 49, this.W * 49), y: Math.min(-8, p.y) }; } else if (e.pointerType === "mouse") c.style.cursor = this.under(this.at(e)) ? "grab" : ""; });
    // tapping the imprint on the wall sends the letters home
    on(c, "click", (e) => { const p = this.at(e); if (this.messy && !this.from && !this.under(p) && Math.abs(p.x) < this.L * 1.35 * PX && -p.y < this.L * 1.08 * PX) this.settle(); });
    on(window, "pointerup", drop); on(window, "pointercancel", drop);
// the phone is the box: tip it and everything slides downhill, turn it over and it all falls to the top, shake it and it jumps
    on(window, "deviceorientation", (e) => { if (e.gamma == null || e.beta == null || (!e.gamma && !e.beta)) return; const D = Math.PI / 180, a = (screen.orientation?.angle ?? 0) * D, gx = Math.cos(e.beta * D) * Math.sin(e.gamma * D), gy = Math.sin(e.beta * D), side = Math.sin(e.gamma * D), wx = Math.abs(e.beta) > 90 ? gx : side, x = wx * Math.cos(a) + gy * Math.sin(a), y = gy * Math.cos(a) - wx * Math.sin(a), g = this.engine.gravity;
      if (!this.loose) { this.loose = true; for (const q of this.toys) for (const p of [q.body, ...q.body.parts]) { p.friction = .12; p.frictionStatic = .3; } } const push = Math.abs(x) < .07 ? 0 : (x - Math.sign(x) * .07) * 2.6; g.x += (clamp(push, -1.7, 1.7) - g.x) * .3; g.y += ((y < -.25 ? y * 1.4 : Math.max(.45, y * 1.25)) - g.y) * .3; this.lean = { x: clamp(x * 2, -1, 1), y: clamp((.75 - y) * 1.2, -1, 1) }; });
    on(window, "devicemotion", (e) => { const m = e.acceleration; if (!m || m.x == null || !this.live || !this.seen) return; const k = Math.hypot(m.x, m.y ?? 0, m.z ?? 0); if (k < 13 || this.t - this.shook < .22) return; this.shook = this.t; for (const q of this.toys) if (!q.body.isStatic) { Body.setVelocity(q.body, { x: q.body.velocity.x + (Math.random() - .5) * 16 - (m.x ?? 0) * .3, y: q.body.velocity.y - 9 - Math.random() * 11 }); Body.setAngularVelocity(q.body, (Math.random() - .5) * .22); } });
  }
  /** run the box ahead without waiting for it (used by the tests) */
  skip(sec: number) { for (let k = 0; k < sec * 60; k++) this.step(1 / 60); }
  private tick = (now: number) => {
    this.raf = 0; if (this.dead || !this.live) return; const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.step(dt); this.r.render(this.scene, this.cam); this.raf = requestAnimationFrame(this.tick);
  };
  private step(dt: number) {
    this.t += dt; this.beat.value = this.t;
    for (const q of this.toys) if (this.seen && q.body.isStatic && !this.from && this.t >= q.born) { Body.setStatic(q.body, false); if (!this.calm) Body.setVelocity(q.body, { x: 0, y: 9 }); }
    if (this.from) { const k = clamp((this.t - this.calmly) / .75), e = 1 - Math.pow(1 - k, 4); this.toys.forEach((q, i) => { const f = this.from![i]; if (!f) return; Body.setPosition(q.body, { x: f.x + ((q.home.x - q.off.x) * PX - f.x) * e, y: f.y + (-(q.home.y - q.off.y) * PX - f.y) * e - Math.sin(k * Math.PI) * 60 }); Body.setAngle(q.body, f.a * (1 - e)); }); if (k >= 1) { this.from = null; this.toys.forEach((q) => { this.place(q, 0); q.born = this.t; }); } }
    this.acc = Math.min(this.acc + dt, .06); while (this.acc >= 1 / 120) { this.acc -= 1 / 120; Engine.update(this.engine, 1000 / 120); for (const q of this.toys) { const v = q.body.velocity, s = Math.hypot(v.x, v.y); if (s > 32) Body.setVelocity(q.body, { x: v.x * 32 / s, y: v.y * 32 / s }); } }
    const l = this.lean ?? { x: this.look.x * .45, y: this.look.y * .2 }; this.eye.x += (l.x - this.eye.x) * .10; this.eye.y += (l.y - this.eye.y) * .10; if (!this.calm) { this.cam.position.set(this.base.x + this.eye.x * this.base.z * .16, this.base.y + this.eye.y * this.base.z * .05, this.base.z); this.cam.lookAt(0, this.H * .5 - .12, 0); }
    // once everything has dropped in, the lid closes
    const lid = this.walls[3], shut = this.seen && this.toys.every((q) => this.t > q.born + 2 && q.body.position.y > -this.H * PX); if (shut && lid.position.y < -this.H * PX * 2) Body.setPosition(lid, { x: 0, y: -this.H * PX - 100 });
    this.printAt += ((this.messy && !this.from ? 1 : 0) - this.printAt) * Math.min(1, dt * 6); this.printMat.opacity = this.printAt * .92; this.print.visible = this.printAt > .01;
    let mess = false; for (const q of this.toys) { const p = q.body.position; q.mesh.visible = this.t >= q.born; q.mesh.position.set(p.x / PX, -p.y / PX, 0); q.mesh.rotation.z = -q.body.angle; if (q.head) { const s = q.mesh.children[0]; s.rotation.y += (((this.lean?.x ?? this.look.x) * .7 - q.mesh.position.x / this.W * .6) - s.rotation.y) * .08; s.rotation.x += (this.look.y * .22 - s.rotation.x) * .08; } if (!q.head && this.seen && this.t > q.born + 1.6 && !this.from && (Math.abs(Math.sin(q.body.angle)) > .2 || Math.cos(q.body.angle) < 0 || Math.abs(p.x / PX + q.off.x - q.home.x) > this.L * .3)) mess = true; }
    if (mess !== this.messy && !this.grab) { this.messy = mess; this.onMess(mess); } this.stare.color.setScalar(Math.sin(this.t * 1.3) > .992 ? .05 : 1.25);
  }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach((f) => f()); Engine.clear(this.engine); this.r.dispose(); this.r.forceContextLoss(); }
}
