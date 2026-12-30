import { song } from "@/content/me";
/** One track that starts on the first tap and keeps playing. It is streamed from memory, not decoded whole, so a five minute song stays light on a phone. */
export class Sound {
  private c = new AudioContext(); private g = this.c.createGain(); private low = this.c.createBiquadFilter(); private ear = this.c.createAnalyser(); private late = this.c.createDelay(1); private bins = new Uint8Array(1024); private top = [.5, .5, .5, .5, .5]; private floor = [.3, .3, .3, .3, .3]; private asked = 0; private el = new Audio(); private ready: Promise<void>; private url = ""; private on = false; private timer = 0;
  constructor() {
    this.g.gain.value = 0; this.g.connect(this.c.destination); this.low.type = "lowpass"; this.low.frequency.value = 20000; this.low.connect(this.g); this.el.loop = true; this.el.preload = "auto"; this.c.createMediaElementSource(this.el).connect(this.low); this.low.connect(this.late); this.late.connect(this.ear); this.ear.fftSize = 2048; this.ear.smoothingTimeConstant = 0; this.ear.minDecibels = -80; this.ear.maxDecibels = -12;
    this.ready = fetch(song.src).then((r) => { if (!r.ok) throw new Error("song"); return r.blob(); }).then((b) => { this.url = URL.createObjectURL(new Blob([b], { type: "audio/mpeg" })); this.el.src = this.url; }); this.ready.catch(() => {});
  }
  async set(on: boolean) { this.on = on; const wake = on ? this.c.resume() : null; if (on && this.url) void this.el.play().catch(() => {}); await this.ready; if (wake) await wake; if (this.on !== on) return; if (on) await this.el.play(); this.g.gain.setTargetAtTime(on ? song.volume : 0, this.c.currentTime, on ? .25 : .2); if (!on) setTimeout(() => { if (!this.on) this.el.pause(); }, 900); }
  /** through the tunnel: the song sinks under a rush of air, and its second drop lands at the moment the tunnel opens */
  warp(sec: number) {
    if (this.c.state !== "running" || !this.on || !this.url) return; const land = sec * .87, t = this.c.currentTime, f = this.low.frequency; f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.exponentialRampToValueAtTime(300, t + sec * .30); f.setValueAtTime(300, t + land - .5); f.exponentialRampToValueAtTime(20000, t + land);
    clearTimeout(this.timer); this.timer = window.setTimeout(() => { const past = this.c.currentTime - t; this.el.currentTime = song.drop - (land - past); }, sec * .42 * 1000);
    const n = this.c.createBuffer(1, this.c.sampleRate * 2, this.c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = this.c.createBufferSource(), b = this.c.createBiquadFilter(), v = this.c.createGain(); s.buffer = n; s.loop = true; b.type = "bandpass"; b.Q.value = .8; b.frequency.setValueAtTime(140, t); b.frequency.exponentialRampToValueAtTime(1500, t + sec * .55); b.frequency.exponentialRampToValueAtTime(3800, t + land);
    v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(.42, t + sec * .5); v.gain.exponentialRampToValueAtTime(.55, t + land - .05); v.gain.exponentialRampToValueAtTime(.0001, t + land + .35); s.connect(b); b.connect(v); v.connect(this.g); s.start(t); s.stop(t + sec);
  }
  /** How hard each part of the song is hitting right now, 0 to 1: kick, bass, voice, bite, air. Each is measured against its own recent loudest and quietest, so all five move. Speakers, and Bluetooth above all, play later than the browser computes, so the reading is held back by the same amount. */
  beats(out: Float32Array) {
    if (!this.on || this.c.state !== "running" || this.el.paused) { out.fill(0); return; }
    const t = this.c.currentTime; if (t - this.asked > 1 || !this.asked) { this.asked = t; const lag = Math.min(.9, Math.max(0, (this.c.outputLatency || this.c.baseLatency || 0) - .022)); if (Math.abs(lag - this.late.delayTime.value) > .008) this.late.delayTime.setTargetAtTime(lag, t, .05); }
    this.ear.getByteFrequencyData(this.bins); const hz = this.c.sampleRate / this.ear.fftSize, edge = [35, 110, 320, 1100, 3600, 11000];
    for (let k = 0; k < 5; k++) { const a = Math.max(1, Math.round(edge[k] / hz)), b = Math.max(a + 1, Math.round(edge[k + 1] / hz)); let e = 0; for (let i = a; i < b; i++) e += this.bins[i]; e /= (b - a) * 255; this.top[k] = Math.max(e, this.top[k] - .0012, .12); this.floor[k] = Math.min(e, this.floor[k] + .0022); out[k] = Math.pow(Math.min(1, Math.max(0, (e - this.floor[k]) / Math.max(.10, this.top[k] - this.floor[k]))), .95); }
  }
  get at() { return this.el.currentTime; }
  hush(h: boolean) { if (h) { this.el.pause(); void this.c.suspend(); } else { void this.c.resume(); if (this.on) void this.el.play().catch(() => {}); } }
  dispose() { this.on = false; clearTimeout(this.timer); this.el.pause(); if (this.url) URL.revokeObjectURL(this.url); void this.c.close(); }
}
