"use client";
import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { Stage } from "@/lib/stage";
import { Sound } from "@/lib/sound";
import Footer from "./Footer";
import Menu from "./Menu";
import { about, journey, scenes, toolkit, wants, work } from "@/content/me";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const GATE = scenes.length - 1, TRIP = GATE + 1, SELF = GATE + 2, RACK = GATE + 3;

export default function Site() {
  const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLElement>(null), stage = useRef<Stage | null>(null), sound = useRef<Sound | null>(null);
  const [tilt, setTilt] = useState<"none" | "ask" | "on">("none"), [flat, setFlat] = useState(false), [loud, setLoud] = useState(false);

  const leap = useRef<(() => void) | null>(null), jump = useRef<((id: string) => void) | null>(null), hold = useRef<((on: boolean) => void) | null>(null), covered = useRef(false), travel = useRef<(() => void) | null>(null);
  // phones that need permission for motion are asked on the first tap, with no message on the page
  useEffect(() => { if (tilt !== "ask") return; const f = () => { void stage.current?.askTilt().then((ok) => setTilt(ok ? "on" : "none")); }; addEventListener("click", f, { once: true }); return () => removeEventListener("click", f); }, [tilt]);
  const play = async (on: boolean) => { sound.current ??= new Sound(); setLoud(on); try { await sound.current.set(on); } catch { setLoud(false); } };

  useEffect(() => {
    let s: Stage; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try { s = new Stage(canvas.current!, scenes); } catch { document.documentElement.classList.remove("waking"); setFlat(true); return; }
    document.documentElement.classList.add("waking"); stage.current = s; (window as unknown as { stage: Stage }).stage = s; s.onTilt = () => setTilt("on"); sound.current ??= new Sound(); (window as unknown as { sound: Sound }).sound = sound.current;
    s.start(getComputedStyle(document.documentElement).getPropertyValue("--font-name").split(",")[0].trim()).catch((e) => { console.error(e); document.documentElement.classList.remove("waking"); setFlat(true); });
    if (matchMedia("(pointer: coarse)").matches) {
      if ((window as unknown as { claude?: unknown }).claude) void Stage.hostState().then((v) => { if (v !== "unavailable" && v !== "none" && v !== "denied") setTilt("ask"); });
      else if (Stage.tiltNeedsTap()) setTilt("ask");
    }
    const lenis = calm ? null : new Lenis({ lerp: .085, anchors: true }); let raf = 0, lastY = scrollY, now_ = 0, pick = -1, layers = 0;
    const $ = <T extends HTMLElement>(q: string) => root.current!.querySelector<T>(q)!; const hero = $(".hero"), end = $(".end"), parts = [...root.current!.querySelectorAll<HTMLElement>("[data-scene]")], count = $(".count"), trip = $(".trip"), say = $(".say"), rack = $(".rack"), foot = $(".foot"), words = [...say.querySelectorAll<HTMLElement>("span")];
    const html = document.documentElement;

    const tick = (now: number) => {
      lenis?.raf(now); const vh = innerHeight, y = scrollY; s.asleep = covered.current || foot.getBoundingClientRect().top < -4; s.energy = Math.min(1.5, s.energy + Math.abs(y - lastY) / vh * .5); lastY = y;
      const heroEnd = hero.offsetHeight - vh, dive = clamp(y / heroEnd), first = parts[0].getBoundingClientRect().top, endTop = end.getBoundingClientRect().top;
      html.style.setProperty("--dive", dive.toFixed(3)); s.control.dive = dive;
      s.control.end = endTop < vh * .5 ? clamp((vh * .5 - endTop) / (end.offsetHeight - vh * .6)) : -1;
      if (first > vh * .55 || s.control.end >= 0) { s.control.cue = null; s.control.anime = null; }
      else {
        let a = 0; parts.forEach((p, i) => { if (p.getBoundingClientRect().top <= 1) a = i; });
        const ra = parts[a].getBoundingClientRect(), nb = parts[a + 1]?.getBoundingClientRect(), local = (r: DOMRect) => clamp(-r.top / Math.max(1, r.height - vh)), mix = nb && nb.top < vh ? clamp(1 - nb.top / vh) : 0;
        now_ = a; const black = Math.max(clamp((first / vh) / .55), 0), way = a === GATE ? clamp(-ra.top / ra.height) : a > GATE ? 1 : 0, grow = Math.exp(Math.pow(clamp((way - .07) / .19), 1.8) * 3.1), warp = clamp((way - .10) / .90);
        s.control.cue = a <= GATE && grow < 9 ? { a, b: Math.min(GATE, a + 1), mix: a === GATE ? 0 : mix, qa: a === GATE ? clamp(way * 2) : local(ra), qb: 0, dim: 1, black } : null;
        if (a >= GATE) {
          const stops = journey.length, rise = (i: number) => { const top = parts[i].getBoundingClientRect().top; return top < vh ? clamp(1 - top / vh) : 0; }, trip = parts[TRIP].getBoundingClientRect(), pos = clamp(-trip.top / Math.max(1, trip.height - vh)) * (stops - .001), last = rise(SELF), next = rise(RACK), f = pos % 1, wave = (x: number) => x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0;
          const sNow = next > 0 ? stops + .62 + .38 * next : last > 0 ? stops - 1 + .62 + .38 * last + (last >= 1 ? .001 : 0) : Math.min(pos, stops - 1 + .5), rush = Math.max(a === GATE ? clamp((warp - .8) * 5) * (1 - clamp((way - .97) * 33)) : 0, wave(last), wave(next), f > .62 && pos < stops - 1 ? Math.sin((f - .62) / .38 * Math.PI) : 0);
          const rr = parts[RACK].getBoundingClientRect(), rq = -rr.top / Math.max(1, rr.height - vh), n = rq < -.02 ? 0 : Math.min(toolkit.length, 1 + Math.floor(rq * (toolkit.length + .9))); if (n !== layers) { layers = n; pick = -1; } rack.dataset.stop = String(rq > 1.04 ? -1 : pick >= 0 && pick < n ? pick : n - 1);
          s.control.anime = { open: 9, s: a === GATE ? 0 : Math.min(stops + 1, sNow), rush, shut: clamp((vh * 1.15 - endTop) / (vh * .62)), grow, warp, stack: n, pick };
        } else if (a === GATE - 1 && mix > 0) s.control.anime = null; else s.control.anime = null;
        parts.forEach((p, i) => { const r = p.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; const q = -r.top / Math.max(1, r.height - vh); p.style.setProperty("--q", clamp(q).toFixed(4)); if (i === GATE) p.style.setProperty("--ask", (smooth(1 - r.top / (vh * .5)) * smooth(1 - (-r.top / r.height - .07) / .05)).toFixed(3)); p.style.setProperty("--in", (smooth((q + .04) / .12) * smooth((1.05 - q) / .12)).toFixed(3)); p.dataset.beat = q < .2 ? "0" : q < .5 ? "1" : "2"; });
        if (a === 0) { const q = local(ra), n = Math.round(200 * clamp((q - .02) / .72)); count.textContent = n >= 200 ? "200+" : String(n); count.closest<HTMLElement>(".tally")!.dataset.step = q < .8 ? "0" : "1"; }
        if (a >= GATE) { const r = parts[TRIP].getBoundingClientRect(), q = -r.top / Math.max(1, r.height - vh) * journey.length, i = Math.floor(q), f = q - i; trip.dataset.stop = q < -.04 || q > journey.length + .05 || (f > .66 && i < journey.length - 1) ? "-1" : String(clamp(i, 0, journey.length - 1)); }
        if (a === SELF || endTop < vh * 9) { const r = say.getBoundingClientRect(), on = clamp((vh * .92 - r.top) / (r.height + vh * .30)); words.forEach((w, i) => { w.style.opacity = String(.0 + clamp(on * words.length * 1.12 - i)); }); }
      }
      const er = endTop < vh ? clamp((vh - endTop) / (end.offsetHeight)) : 0; end.style.setProperty("--e", er.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    const aim = (e: PointerEvent) => { if (now_ !== RACK || (e.target as Element | null)?.closest?.("button,a")) { if (pick >= 0 && now_ !== RACK) pick = -1; document.body.style.cursor = ""; return; } const k = s.hit(e.clientX, e.clientY), ok = k >= 0 && k < layers; if (e.type === "pointermove" ? e.pointerType !== "touch" : true) pick = ok && !(e.type === "click" && e.pointerType === "touch" && pick === k) ? k : -1; document.body.style.cursor = ok ? "pointer" : ""; };
    addEventListener("pointermove", aim as EventListener); addEventListener("click", aim as EventListener);
    jump.current = (id) => { const el = document.getElementById(id); if (!el) return; if (id === "top") s.replay(); const to = id === "top" ? 0 : el.getBoundingClientRect().top + scrollY + (id === "about" || id === "contact" ? 0 : innerHeight * .06); lenis?.start(); if (lenis) lenis.scrollTo(to, { immediate: true, force: true }); else scrollTo(0, to); };
    hold.current = (on) => { root.current!.inert = on; if (on) lenis?.stop(); else lenis?.start(); };
    leap.current = () => { sound.current?.warp(6.4); const to = scrollY + parts[TRIP].getBoundingClientRect().top + innerHeight * .12; if (lenis) lenis.scrollTo(to, { duration: 6.4, lock: true, easing: (x) => x - Math.sin(x * Math.PI * 2) / (Math.PI * 2) * .62 }); else scrollTo(0, to); };
    raf = requestAnimationFrame(tick);
    // browsers only allow music after a tap, so the first one anywhere starts it
    const first = (e: Event) => { off(); if ((e.target as Element | null)?.closest?.(".sound")) return; void play(true); }, kinds = ["pointerup", "keydown"] as const, off = () => kinds.forEach((k) => removeEventListener(k, first)); kinds.forEach((k) => addEventListener(k, first));
    const vis = () => sound.current?.hush(document.hidden); document.addEventListener("visibilitychange", vis);
    return () => { off(); removeEventListener("pointermove", aim as EventListener); removeEventListener("click", aim as EventListener); document.removeEventListener("visibilitychange", vis); cancelAnimationFrame(raf); lenis?.destroy(); s.dispose(); sound.current?.dispose(); sound.current = null; };
  }, []);

  return <>
    <canvas ref={canvas} className="stage" aria-hidden="true" />
    {flat && <div className="flat" aria-hidden="true"><b>BASIT</b><img src="tex/me.webp" alt="" /></div>}
    <main ref={root} id="top">
      <section className="hero">
        <div className="frame">
          <h1><span className="sr">Syed Basit Ali, </span>AI engineer</h1>
        </div>
      </section>

      <section data-scene="0" className="scene no">
        <div className="pin"><div className="tally" data-step="0">
          <p className="one"><strong className="count">0</strong><span>failed interviews</span></p>
          <p className="two">The worst reason they gave me was “overqualified”. <b>I kept building.</b></p>
        </div></div>
      </section>

      {work.map((w, i) => <section key={w.id} id={w.id} data-scene={i + 1} data-beat="0" className={`scene ${w.world}`}>
        <div className="pin"><h2 className="sr">{w.name}</h2>
          <div className="talk"><p className="what">{w.text}</p>
            <div className="how"><dl>{w.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p>{w.stack}</p></div></div>
        </div>
      </section>)}

      <section id="about" data-scene={GATE} className="scene gate"><div className="pin"><div className="ask"><h2>That’s my work. Want to meet me?</h2><button onClick={() => leap.current?.()}>Let’s go</button></div></div></section>

      <section data-scene={TRIP} className="scene journey" style={{ height: `${journey.length * 125 + 100}vh` }}><div className="pin"><h2 className="sr">My journey</h2>
        <ol className="trip" data-stop="-1">{journey.map((s, i) => <li key={s.sign} data-i={i}><span className="sr">{s.sign}. </span><h3>{s.title}</h3><p>{s.text}</p></li>)}</ol>
      </div></section>

      <section data-scene={SELF} className="self"><h2 className="sr">About me</h2>
        <p className="say">{about.split(" ").map((w, i) => <span key={i}>{w} </span>)}</p>
      </section>

      <section id="stack" data-scene={RACK} className="scene stack" style={{ height: `${toolkit.length * 56 + 160}vh` }}><div className="pin"><h2 className="sr">My tech stack</h2>
        <ol className="trip rack" data-stop="-1">{toolkit.map((k, i) => <li key={k.name} data-i={i}><span className="sr">{k.name}. </span><h3>{k.line}</h3><p>{k.tools}</p></li>)}</ol>
      </div></section>

      <section className="end"><p>One engineer. As many agents as it takes.</p></section>
      <Footer onTop={() => travel.current?.()} />
    </main>
    <Menu loud={loud} onSound={() => void play(!loud)} travel={travel} beats={(out) => { if (sound.current) sound.current.beats(out); else out.fill(0); }} jump={(id) => jump.current?.(id)} hold={(on) => hold.current?.(on)} cover={(on) => { covered.current = on; }} />
  </>;
}
