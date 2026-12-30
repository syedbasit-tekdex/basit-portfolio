"use client";
import { useEffect, useRef, useState } from "react";
import { contact, wants } from "@/content/me";
import type { Toybox } from "@/lib/toybox";

/** how tall each blade stands and when it is drawn, 0 to 1. They all lean the same way, so side by side they close without a gap */
const BLADES = [[.62, .34], [.94, .06], [.46, .52], [.80, .20], [1, 0], [.55, .42], [.86, .13], [.40, .60], [.70, .27], [.97, .09], [.50, .47], [.76, .23]];

export default function Footer({ onTop }: { onTop: () => void }) {
  const [copied, setCopied] = useState(false), [clock, setClock] = useState(""), [messy, setMessy] = useState(false), [flat, setFlat] = useState(false);
  const root = useRef<HTMLElement>(null), box = useRef<HTMLCanvasElement>(null), room = useRef<HTMLDivElement>(null), edge = useRef<SVGSVGElement>(null), toys = useRef<Toybox | null>(null);
  useEffect(() => { const f = () => setClock(new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" }).format(new Date()).toLowerCase()); f(); const id = setInterval(f, 15000); return () => clearInterval(id); }, []);
  // the box of letters is only loaded once someone gets close to it
  useEffect(() => {
    let gone = false; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const near = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; near.disconnect(); import("@/lib/toybox").then(({ Toybox }) => { if (gone || !box.current) return; toys.current = new Toybox(box.current, room.current!, calm); toys.current.onMess = setMessy; (window as unknown as { toybox: Toybox }).toybox = toys.current; }).catch((err) => { console.error(err); setFlat(true); }); }, { rootMargin: "250% 0px" }); near.observe(root.current!);
    return () => { gone = true; near.disconnect(); toys.current?.dispose(); toys.current = null; };
  }, []);
  // the footer arrives as blades: each one is drawn from the floor when you scroll far enough, black behind, red in front, and they lock into the red below
  useEffect(() => {
    const svg = edge.current!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, NS = "http://www.w3.org/2000/svg"; let raf = 0, on = false, W = 0, E = 0, last = scrollY, push = 0; const mk = (c: string) => { const e = document.createElementNS(NS, "path"); e.setAttribute("class", c); return e; };
    const set = BLADES.map(([h, at], i) => ({ h, at, i, back: mk("bk"), front: mk(`fr f${i % 3}`), light: mk("lt"), y: 0, v: 0, glow: 0, up: false })), g = [mk("floor")]; svg.innerHTML = `<defs>${["#e8042e", "#fb1440", "#c20024"].map((c, k) => `<linearGradient id="bl${k}" x1="0" y1="0" x2="0" y2="1" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="#e4002a"/></linearGradient>`).join("")}</defs>`; svg.append(...set.map((b) => b.back), ...set.flatMap((b) => [b.front, b.light]), ...g);
    const size = () => { W = innerWidth; E = svg.clientHeight; svg.setAttribute("viewBox", `0 0 ${W} ${E}`); svg.querySelectorAll("linearGradient").forEach((q) => q.setAttribute("y2", String(E))); }; size(); addEventListener("resize", size);
    const draw = () => { const n = W < 700 ? 7 : BLADES.length, lean = .20, w = (W + E * lean) / n; set.forEach((b) => { const live = b.i < n; for (const e of [b.back, b.front, b.light]) e.style.display = live ? "" : "none"; if (!live) return; const blade = (x: number, ww: number, h: number, tip: number) => { const a = Math.max(0, h - tip); return `M${x} ${E}L${x + a * lean} ${E - a}L${x + ww + h * lean} ${E - h}L${x + ww} ${E}Z`; }, x = b.i * w - E * lean, h = Math.max(0, b.y) * E, tip = Math.min(h, w * .95), hb = Math.max(0, b.y * 1.03 - .02) * E * (b.i % 2 ? 1.10 : .90);
      b.front.setAttribute("d", h > 1 ? blade(x, w + .8, h, tip) : ""); b.back.setAttribute("d", hb > 1 ? blade(x + w * .52, w * .9, hb, Math.min(hb, w * 1.2)) : ""); const a = w * .045; b.light.setAttribute("d", h > 1 ? `M${x + w} ${E}L${x + w + h * lean} ${E - h}L${x + w - a + (h - tip * .12) * lean} ${E - h + tip * .12}Z` : ""); b.light.style.opacity = String(.30 + .70 * b.glow); }); g[0].setAttribute("d", `M0 ${E - 1}H${W}V${E + 2}H0Z`); };
    let was = 0; const tick = (now: number) => { if (!on) return; raf = requestAnimationFrame(tick); const dt = Math.min(2.5, (now - (was || now)) / 16.7); was = now; const top = root.current!.getBoundingClientRect().top / innerHeight, q = (1.16 - top) / .62, dv = (scrollY - last) / innerHeight; last = scrollY; push += (Math.max(-.12, Math.min(.12, dv * 2.2)) - push) * .22;
      for (const b of set) { const up = q > b.at; if (up !== b.up) { b.up = up; if (up) b.glow = 1; } const goal = up ? b.h * (1 + push) : 0; if (calm) { b.y = up ? b.h : 0; } else { const st = up ? .115 : .05; b.v += (goal - b.y) * st * dt; b.v *= Math.pow(up ? .72 : .76, dt); b.y += b.v * dt; } b.glow *= Math.pow(.93, dt); } draw(); };
    const io = new IntersectionObserver(([e]) => { const w = on; on = e.isIntersecting; if (on && !w) { was = 0; last = scrollY; raf = requestAnimationFrame(tick); } }, { rootMargin: "30% 0px" }); io.observe(svg); return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); removeEventListener("resize", size); svg.replaceChildren(); };
  }, []);
  const copy = async () => { try { await navigator.clipboard.writeText(contact.personal); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* the address is on screen */ } };
  return <footer id="contact" className="foot" ref={root}>
    <svg className="edge" ref={edge} aria-hidden="true" />
    <div className="planes" aria-hidden="true"><i /><i /><i /><b /></div>
    <canvas className="toys" ref={box} aria-hidden="true" />
    <div className="top">
      <div className="wants">
        <h2>Hi Basit, I want to</h2>
        <ul>{wants.map((w) => <li key={w.short}><a href={`mailto:${contact.personal}?subject=${encodeURIComponent(w.subject)}&body=${encodeURIComponent(w.body)}`}><span>{w.label}</span><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M2 12H36M26 3L36 12L26 21" /></svg></a></li>)}</ul>
      </div>
      <address className="reach">
        <button className="mine" onClick={copy}><b>{contact.personal}</b><span aria-live="polite">{copied ? "Copied" : "Tap to copy"}</span></button>
        <ul><li><a href={`mailto:${contact.company}`}>{contact.company}</a></li><li><a href={`tel:${contact.phone.replace(/ /g, "")}`}>{contact.phone}</a></li><li>GitHub and LinkedIn, soon</li><li>{clock ? `It’s ${clock} where I am` : "\u00a0"}</li></ul>
        <button className="up" onClick={onTop}><span className="lift" aria-hidden="true"><i /><i /><i /></span><span aria-hidden="true">Top</span><span className="sr">Back to the top</span></button>
      </address>
    </div>
    <div className="box" ref={room}>{flat && <b aria-hidden="true">BASIT</b>}<button className="tidy" data-on={messy} tabIndex={messy ? 0 : -1} aria-hidden={!messy} onClick={() => toys.current?.settle()}><svg viewBox="0 0 24 24" aria-hidden="true"><path className="rim" d="M4 11a8 8 0 1 1 2.3 6.6M4 4v7h7" /><path className="ink" d="M4 11a8 8 0 1 1 2.3 6.6M4 4v7h7" /></svg>Put my name back</button></div>
  </footer>;
}
