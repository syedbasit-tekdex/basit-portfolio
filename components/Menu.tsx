"use client";
import { useEffect, useRef, useState } from "react";
import { contact, work } from "@/content/me";

const PLACES = [{ id: "tekprep", name: "Work" }, { id: "about", name: "About" }, { id: "stack", name: "Stack" }, { id: "contact", name: "Contact" }];
type Props = { loud: boolean; onSound: () => void; beats: (out: Float32Array) => void; jump: (id: string) => void; hold: (on: boolean) => void; /** true while nothing behind the menu can be seen */ cover: (on: boolean) => void; travel: React.RefObject<(() => void) | null> };
const N = 6, ease = (x: number) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, clamp = (x: number) => Math.min(1, Math.max(0, x));

/** No box: five blades that move with the song, and three that open a full screen menu, poured in with the same liquid as the opening. */
export default function Menu({ loud, onSound, beats, jump, hold, cover, travel }: Props) {
  const [open, setOpen] = useState(false), [ready, setReady] = useState(false), [here, setHere] = useState("top"), [used, setUsed] = useState(false), [lifting, setLifting] = useState(false), [leaving, setLeaving] = useState(false), [at, setAt] = useState<string | null>(null), [live_, setLive] = useState(false);
  const wave = useRef<HTMLSpanElement>(null), bar = useRef<HTMLDivElement>(null), pour = useRef<(SVGPathElement | null)[]>([]), sheet = useRef<HTMLDivElement>(null), toggle = useRef<HTMLButtonElement>(null), busy = useRef(false), shape = useRef<number[]>([]), live = useRef({ loud, beats }); live.current = { loud, beats };

  // five blades, cut like the menu icon, each following its own part of the song: kick, bass, voice, bite, air
  useEffect(() => {
    let raf = 0; const v = new Float32Array(5), h = [0, 0, 0, 0, 0], i5 = [...wave.current!.children] as HTMLElement[], calm = matchMedia("(prefers-reduced-motion: reduce)").matches; let still = false;
    const draw = () => { raf = requestAnimationFrame(draw); if (document.hidden) return; if (!live.current.loud) { if (!still) { still = true; i5.forEach((e) => e.style.removeProperty("--v")); h.fill(0); } return; } still = false; if (calm) { i5.forEach((e, k) => e.style.setProperty("--v", String([.5, .8, 1, .7, .4][k]))); return; } live.current.beats(v); for (let k = 0; k < 5; k++) { h[k] = v[k] > h[k] ? h[k] + (v[k] - h[k]) * .8 : h[k] + (v[k] - h[k]) * .24; i5[k].style.setProperty("--v", (.14 + .86 * h[k]).toFixed(3)); } };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, []);
  // how far down the page, and which part of it
  useEffect(() => {
    let raf = 0; const look = () => { raf = 0; const max = document.documentElement.scrollHeight - innerHeight; bar.current?.style.setProperty("--p", (max > 0 ? scrollY / max : 0).toFixed(4)); const mid = 40, over = [...document.querySelectorAll<HTMLElement>("main > section, .foot")].reverse().find((e) => e.getBoundingClientRect().top <= mid), k = over?.classList, stop = document.querySelector<HTMLElement>(".journey .trip")?.dataset.stop;
      const tone = !k || k.contains("hero") ? (document.documentElement.dataset.wall ?? "night") : k.contains("foot") || k.contains("red") || k.contains("stack") ? "red" : k.contains("day") || k.contains("self") ? "day" : k.contains("journey") ? (stop === "0" || stop === "4" ? "day" : stop === "1" || stop === "3" ? "red" : stop === "2" ? "night" : bar.current?.dataset.tone ?? "day") : "night";
      if (bar.current) bar.current.dataset.tone = tone; const f = document.getElementById("contact"); if (bar.current) bar.current.dataset.away = String(!!f && f.getBoundingClientRect().top < -14); let at = "top"; for (const id of [...work.map((w) => w.id), "about", "stack", "contact"]) { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top < innerHeight * .5) at = id; } setHere(at); }, on = () => { raf ||= requestAnimationFrame(look); }; look(); const beat = setInterval(on, 300); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on); return () => { clearInterval(beat); cancelAnimationFrame(raf); removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);

  /** in: liquid falls from the top and covers the page. back: the same pour played backwards. out: it drains away through the bottom, for when you leave for another section. rise: it comes up from below instead. */
  const run = (dir: "in" | "back" | "out" | "rise") => new Promise<void>((done) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { pour.current.forEach((p) => p?.setAttribute("d", dir === "in" || dir === "rise" ? "M0 0H100V100H0Z" : "")); done(); return; }
    if (dir !== "back") shape.current = Array.from({ length: N + 1 }, () => Math.random() * .34); const seed = shape.current, top = dir === "in" || dir === "back", rev = dir === "back" || dir === "rise", t0 = performance.now(), D = 720;
    const step = (now: number) => {
      const t = rev ? 1.22 - (now - t0) / D : (now - t0) / D; let left = rev && t > 0; pour.current.forEach((p, k) => { const lag = (dir === "in" || dir === "back" ? k : 1 - k) * .16, y = seed.map((s, i) => { const u = clamp((t - lag - s * .8) / .78); if (!rev && u < 1) left = true; return ease(u) * 100; }); let d = top ? `M0 0V${y[0]}` : `M0 ${y[0]}`; for (let i = 0; i < N; i++) { const a = i / N * 100, w = 100 / N; d += `C${a + w / 2} ${y[i]} ${a + w / 2} ${y[i + 1]} ${a + w} ${y[i + 1]}`; } p?.setAttribute("d", d + (top ? "V0H0Z" : "V101H0Z")); });
      if (left) requestAnimationFrame(step); else { if (dir === "back" || dir === "out") pour.current.forEach((p) => p?.setAttribute("d", "")); done(); }
    }; requestAnimationFrame(step);
  });
  // back to the top: liquid shoots up from below, and when it clears the opening plays again
  const lift = async () => { if (busy.current) return; busy.current = true; setLifting(true); hold(true); await run("rise"); jump("top"); await new Promise((r) => setTimeout(r, 140)); hold(false); await run("back"); setLifting(false); busy.current = false; };
  travel.current = () => void lift();
  const show = async () => { if (busy.current) return; setUsed(true); busy.current = true; setAt(null); setLive(false); setOpen(true); hold(true); setTimeout(() => setReady(true), 380); setTimeout(() => setLive(true), 1500); await run("in"); cover(true); busy.current = false; };
  // picking a link: one slash across the whole screen. The page moves behind it, a beat passes, and the menu slides apart along the cut
  const cleave = async (to: string) => {
    const nap = (ms: number) => new Promise((r) => setTimeout(r, ms)), src = sheet.current!, box = document.createElement("div"); box.className = "cleave"; box.setAttribute("aria-hidden", "true");
    for (const k of ["a", "b"]) { const h = document.createElement("div"); h.className = `sheet piece ${k}`; h.dataset.ready = h.dataset.set = "true"; h.style.cssText = src.style.cssText; const n = src.querySelector("nav")!.cloneNode(true) as HTMLElement; n.style.marginTop = `${-src.scrollTop}px`; h.append(n); box.append(h); }
    box.append(document.createElement("i")); document.body.append(box); src.style.visibility = "hidden"; pour.current.forEach((p) => p?.setAttribute("d", "")); cover(false); jump(to); await nap(230); hold(false); box.dataset.go = "true"; await nap(1020); box.remove();
  };
  const hide = async (to?: string, from?: string) => { if (busy.current) return; busy.current = true; const nap = (ms: number) => new Promise((r) => setTimeout(r, ms)), calm = matchMedia("(prefers-reduced-motion: reduce)").matches; if (to && !calm && sheet.current) { setAt(from ?? to); setLive(true); await nap(at === (from ?? to) ? 60 : 430); setLeaving(true); await cleave(to); setReady(false); } else { setLeaving(true); setReady(false); cover(false); await nap(calm ? 60 : 400); if (to) { jump(to); await nap(160); } hold(false); await run(to ? "out" : "back"); } setLive(false); setOpen(false); setLeaving(false); busy.current = false; toggle.current?.focus({ preventScroll: true }); };
  const shut = useRef(hide); shut.current = hide;
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") void shut.current(); if (e.key === "Tab" && sheet.current) { const f = [...sheet.current.querySelectorAll<HTMLElement>("button,a"), ...bar.current!.querySelectorAll<HTMLElement>("button")], i = f.indexOf(document.activeElement as HTMLElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [open]);
  const now = here === "top" ? null : PLACES.find((p) => p.id === here)?.id ?? "tekprep";
  const lit = at ?? now ?? "tekprep";
  // the gloss on the live word follows the pointer; left alone it drifts slowly by itself
  useEffect(() => { if (!open) return; const el = sheet.current!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches; let raf = 0, want = -1, g = -25, idle = 0; const move = (e: PointerEvent) => { want = 8 + e.clientX / innerWidth * 78; idle = performance.now(); }; el.addEventListener("pointermove", move); const draw = (t: number) => { raf = requestAnimationFrame(draw); const goal = want < 0 || t - idle > 2600 ? 44 + Math.sin(t * .00055) * 40 : want; g += (goal - g) * .055; el.style.setProperty("--g", `${(calm ? 40 : g).toFixed(2)}%`); }; raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); el.removeEventListener("pointermove", move); }; }, [open]);
  // on a phone you can also slide down the words and let go on one
  const slide = useRef<{ y: number; moved: boolean } | null>(null), under = (e: React.PointerEvent) => (document.elementFromPoint(e.clientX, e.clientY)?.closest(".links>li") as HTMLElement | null)?.dataset.id;

  return <>
    {<svg className="pour" data-open={open || lifting} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path ref={(e) => { pour.current[0] = e; }} fill="#e4002a" /><path ref={(e) => { pour.current[1] = e; }} fill="#08060a" /></svg>}
    {open && <div className="sheet" data-ready={ready} data-set={live_} ref={sheet} role="dialog" aria-modal="true" aria-label="Menu">
      <nav aria-label="Main"><ul className="links" onPointerDown={(e) => { if (e.pointerType === "mouse") return; slide.current = { y: e.clientY, moved: false }; const u = under(e); if (u && !busy.current) setAt(u); }} onPointerMove={(e) => { const q = slide.current; if (!q || busy.current) return; if (Math.abs(e.clientY - q.y) > 14) q.moved = true; const u = under(e); if (u) setAt(u); }} onPointerUp={(e) => { const q = slide.current; slide.current = null; if (q?.moved) { const u = under(e); if (u) void hide(u); } }} onPointerCancel={() => { slide.current = null; }}>{PLACES.map((p, i) => <li key={p.id} data-id={p.id} data-on={lit === p.id} style={{ "--i": i } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === "mouse" && !busy.current) setAt(p.id); }} onFocus={() => setAt(p.id)}>
        <button className="link" aria-current={now === p.id ? "location" : undefined} onClick={() => void hide(p.id)}><span className="word"><span className="mh"><span className="mk ka" data-text={p.name}>{p.name}</span></span><span className="mh" aria-hidden="true"><span className="mk kb" data-text={p.name}>{p.name}</span></span><i className="ms" /></span></button>
      </li>)}</ul>
        <div className="side"><ul className="jobs" data-on={lit === "tekprep"} aria-label="Projects">{work.map((w, k) => <li key={w.id} style={{ "--k": k } as React.CSSProperties}><button aria-current={here === w.id ? "location" : undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse" && !busy.current) setAt("tekprep"); }} onFocus={() => setAt("tekprep")} onClick={() => void hide(w.id, "tekprep")}>{w.name}</button></li>)}</ul><a href={`mailto:${contact.personal}`}>{contact.personal}</a></div></nav>
    </div>}
    <div className="plate" ref={bar} data-open={open && !leaving}>
      <button className="sound wave" aria-pressed={loud} aria-label={loud ? "Music, playing" : "Music, off"} title={loud ? "Music on" : "Music off"} onClick={onSound}><span className="beats" ref={wave} data-on={loud} aria-hidden="true"><i /><i /><i /><i /><i /></span></button>
      <button className="open" ref={toggle} aria-expanded={open} aria-label={open ? "Close menu" : "Open menu"} title={open ? "Close" : "Menu"} onClick={() => void (open ? hide() : show())}><span className="bars" data-to={!used ? "rest" : ready || (open && !leaving) ? "x" : "bars"} aria-hidden="true"><i /><i /><i /></span></button>
    </div>
  </>;
}
