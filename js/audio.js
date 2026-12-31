// Procedural audio: material impact voices, pitched note timbres, gentle generative music.
const TAU = Math.PI * 2;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null; this.on = { sfx: true, music: true, haptic: true };
    try { const s = JSON.parse(localStorage.getItem('dw-audio') || 'null'); if (s) Object.assign(this.on, s); } catch (e) { /* no storage */ }
    this.buf = {}; this.live = 0; this.budget = 5; this.recent = 0; this.rate = 1;
    this.key = 60; this.scale = [0, 2, 4, 7, 9]; this.melody = true; this.nextChord = 0; this.nextNote = 0; this.chordI = 0;
    this.listener = null; // (x,y,z) => {pan, gain}
  }
  save() { try { localStorage.setItem('dw-audio', JSON.stringify(this.on)); } catch (e) { /* ignore */ } }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.85;
    // a soft top end and a gentle limiter keep dense passages from turning harsh on phone speakers
    this.air = c.createBiquadFilter(); this.air.type = 'highshelf'; this.air.frequency.value = 5200; this.air.gain.value = -5;
    this.lowcut = c.createBiquadFilter(); this.lowcut.type = 'highpass'; this.lowcut.frequency.value = 70; this.lowcut.Q.value = 0.5;
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -20; this.comp.knee.value = 18; this.comp.ratio.value = 4; this.comp.attack.value = 0.006; this.comp.release.value = 0.22;
    this.master.connect(this.air); this.air.connect(this.lowcut); this.lowcut.connect(this.comp); this.comp.connect(c.destination);
    this.unmute();
    this.sfx = c.createGain(); this.sfx.gain.value = this.on.sfx ? 1 : 0; this.sfx.connect(this.master);
    this.mus = c.createGain(); this.mus.gain.value = this.on.music ? 0.5 : 0; this.mus.connect(this.master);
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(2.4);
    this.revGain = c.createGain(); this.revGain.gain.value = 0.55; this.rev.connect(this.revGain); this.revGain.connect(this.master);
    this.sfxSend = c.createGain(); this.sfxSend.gain.value = 0.2; this.sfx.connect(this.sfxSend); this.sfxSend.connect(this.rev);
    this.noteBus = c.createGain(); this.noteBus.gain.value = 1; this.noteBus.connect(this.sfx);
    this.noteSend = c.createGain(); this.noteSend.gain.value = 0.5; this.noteBus.connect(this.noteSend); this.noteSend.connect(this.rev);
    this.musSend = c.createGain(); this.musSend.gain.value = 0.7; this.mus.connect(this.musSend); this.musSend.connect(this.rev);
    this.makeBuffers();
    this.nextChord = c.currentTime + 0.6; this.nextNote = c.currentTime + 2;
  }

  // iPhones mute Web Audio when the ring switch is off; a silent media element moves it to the playback channel.
  unmute() {
    if (this.silent || !/iP(hone|ad|od)/.test(navigator.userAgent) && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
    try {
      const sr = 8000, n = 800, b = new Uint8Array(44 + n), dv = new DataView(b.buffer), w = (o, t) => [...t].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
      w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true); b.fill(128, 44);
      const a = this.silent = document.createElement('audio'); a.src = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); a.loop = true; a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny');
      a.play().catch(() => {});
    } catch (e) { /* not essential */ }
  }
  // called when the page is hidden or shown again
  background(hidden) {
    if (!this.ctx) return;
    if (hidden) { this.ctx.suspend().catch(() => {}); if (this.silent) this.silent.pause(); }
    else { this.ctx.resume().catch(() => {}); if (this.silent) this.silent.play().catch(() => {}); this.nextChord = this.ctx.currentTime + 0.5; }
  }

  setOn(k, v) {
    this.on[k] = v; this.save();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (k === 'sfx') this.sfx.gain.setTargetAtTime(v ? 1 : 0, t, 0.05);
    if (k === 'music') this.mus.gain.setTargetAtTime(v ? 0.5 : 0, t, 0.3);
  }

  impulse(dur) {
    const c = this.ctx, n = Math.floor(dur * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.4 * t); d[i] = lp * Math.pow(1 - t, 2.6) * 0.7; }
    }
    return b;
  }

  render(dur, fn) {
    const sr = this.ctx.sampleRate, n = Math.floor(dur * sr), b = this.ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = fn(i / sr, i);
    const f = Math.min(n, 200); for (let i = 0; i < f; i++) d[n - 1 - i] *= i / f; // fade tail
    return b;
  }

  makeBuffers() {
    const R = Math.random, B = this.buf;
    const partials = (dur, ps, noise = 0, nDecay = 300, nLP = 1) => {
      let lp = 0; const ph = ps.map(() => R() * TAU);
      return this.render(dur, t => {
        let s = 0;
        for (let k = 0; k < ps.length; k++) s += Math.sin(TAU * ps[k][0] * t + ph[k] * 0.15) * ps[k][1] * Math.exp(-t * ps[k][2]);
        if (noise) { lp += ((R() * 2 - 1) - lp) * nLP; s += lp * noise * Math.exp(-t * nDecay); }
        return s * Math.min(1, t * 2500);
      });
    };
    const v = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    B.wood = v(5, i => { const f = 760 + i * 95 + R() * 40; return partials(0.16, [[f, 0.72, 62], [f * 2.42, 0.3, 105], [f * 4.07, 0.1, 170], [f * 0.5, 0.12, 80]], 0.42, 520, 0.6); });
    B.ceramic = v(5, i => { const f = 1350 + i * 150 + R() * 70; return partials(0.22, [[f, 0.55, 40], [f * 1.83, 0.26, 58], [f * 2.9, 0.09, 90]], 0.28, 800, 0.8); });
    B.glass = v(5, i => { const f = 1560 + i * 175 + R() * 80; return partials(0.4, [[f, 0.46, 17], [f * 1.5, 0.24, 23], [f * 2.26, 0.12, 34], [f * 3.4, 0.04, 55]], 0.16, 1000, 0.9); });
    B.metal = v(4, i => { const f = 1050 + i * 140 + R() * 80; return partials(0.5, [[f, 0.36, 13], [f * 1.51, 0.26, 16], [f * 2.27, 0.2, 21], [f * 3.31, 0.12, 30], [f * 4.6, 0.07, 44]], 0.3, 600, 1); });
    B.plastic = v(5, i => { const f = 560 + i * 70 + R() * 30; return partials(0.12, [[f, 0.75, 80], [f * 2.1, 0.2, 140], [f * 3.3, 0.06, 200]], 0.4, 460, 0.4); });
    B.neon = v(4, i => { const f0 = 1500 + i * 220; return this.render(0.16, t => { const f = f0 * (0.55 + 0.45 * Math.exp(-t * 40)); return (Math.sin(TAU * f * t) * 0.6 + Math.sin(TAU * f * 2.005 * t) * 0.18) * Math.exp(-t * 34) * Math.min(1, t * 2000); }); });
    B.marble = v(3, i => { const f = 2000 + i * 280 + R() * 120; return partials(0.1, [[f, 0.6, 80], [f * 1.7, 0.2, 120]], 0.25, 1000, 0.9); });
    B.block = v(4, i => { const f = 380 + i * 70 + R() * 40; return partials(0.16, [[f, 0.8, 50], [f * 2.6, 0.25, 90], [f * 5.2, 0.07, 150]], 0.45, 320, 0.35); });
    B.floor = v(3, i => { const f = 240 + i * 50 + R() * 30; return partials(0.1, [[f, 0.6, 85], [f * 2.3, 0.15, 130]], 0.55, 300, 0.22); });
    B.thud = v(3, i => { const f = 62 + i * 14; return partials(0.6, [[f, 1.0, 9], [f * 1.5, 0.5, 14], [f * 2.7, 0.2, 26]], 0.7, 38, 0.06); });
    B.pop = v(3, i => partials(0.35, [[150 + i * 30, 0.8, 22], [90, 0.6, 14]], 0.9, 16 + i * 4, 0.35));
    B.tick = [partials(0.06, [[1800, 0.5, 120], [2700, 0.2, 160]], 0.3, 900, 1)];
    B.shatter = v(3, () => { const ps = []; for (let k = 0; k < 14; k++) ps.push([2000 + R() * 6500, 0.12 + R() * 0.1, 8 + R() * 22, R() * 0.18]);
      let hp = 0, last = 0; return this.render(0.9, t => { let s = 0; for (const p of ps) if (t > p[3]) s += Math.sin(TAU * p[0] * (t - p[3])) * p[1] * Math.exp(-(t - p[3]) * p[2]); const nz = R() * 2 - 1; hp = 0.85 * (hp + nz - last); last = nz; return s + hp * 0.5 * Math.exp(-t * 14); }); });
    B.whoosh = [(() => { let lo = 0, bp = 0; return this.render(1.6, t => { const u = t / 1.6, f = 0.02 + 0.28 * u * u, q = 0.25; const nz = R() * 2 - 1; const hi = nz - lo - q * bp; bp += f * hi; lo += f * bp; return bp * 0.55 * Math.sin(Math.PI * Math.pow(u, 0.7)); }); })()];
    B.sparkle = [(() => { const ps = []; for (let k = 0; k < 24; k++) ps.push([3000 + R() * 5000, R() * 0.9, 30 + R() * 30]); return this.render(1.2, t => { let s = 0; for (const p of ps) if (t > p[1]) s += Math.sin(TAU * p[0] * (t - p[1])) * 0.09 * Math.exp(-(t - p[1]) * p[2]); return s; }); })()];
    // a playing card flicking over: a short papery snap
    B.card = v(5, i => { let lp = 0; return this.render(0.08, t => { const nz = R() * 2 - 1; lp += 0.42 * (nz - lp); return ((nz - lp) * 0.5 + Math.sin(TAU * (760 + i * 150) * t) * 0.3 * Math.exp(-t * 190)) * Math.exp(-t * (62 + i * 9)) * Math.min(1, t * 2500); }); });
    // a small hand drum, rendered at C3; the skin drops in pitch as it rings
    B.drum = (() => { let lp = 0; return this.render(0.75, t => { const f = 130.8, ph = TAU * f * (t + 0.55 * (1 - Math.exp(-t * 34)) / 34); const nz = R() * 2 - 1; lp += 0.25 * (nz - lp); return (Math.sin(ph) * 0.8 * Math.exp(-t * 7.5) + Math.sin(ph * 1.59) * 0.25 * Math.exp(-t * 13) + lp * 0.55 * Math.exp(-t * 55)) * Math.min(1, t * 900); }); })();
    // pitched timbres, rendered at C4 (261.63 Hz)
    const f0 = 261.63, tone = (dur, hs, att = 0.002) => this.render(dur, t => { let s = 0; for (const h of hs) s += Math.sin(TAU * f0 * h[0] * t) * h[1] * Math.exp(-t * h[2]); return s * Math.min(1, t / att); });
    B.bell = tone(2.8, [[1, 0.55, 1.9], [2.0, 0.2, 2.8], [3.01, 0.1, 4.2], [4.2, 0.05, 7], [5.43, 0.025, 10]], 0.003);
    B.marimba = tone(1.3, [[1, 0.72, 5.5], [3.93, 0.16, 16], [9.8, 0.04, 48], [0.5, 0.06, 9]], 0.0025);
    B.kalimba = tone(2.0, [[1, 0.62, 3.2], [2.0, 0.08, 5], [5.42, 0.12, 22], [8.9, 0.05, 40]]);
    B.piano = tone(3.0, [[1, 0.5, 1.5], [2.002, 0.24, 2.1], [3.006, 0.13, 2.8], [4.012, 0.07, 3.6], [5.02, 0.04, 4.6], [6.03, 0.025, 6]], 0.006);
    B.pluck = tone(1.2, [[1, 0.45, 4], [2, 0.24, 7], [3, 0.16, 11], [4, 0.1, 16], [5, 0.07, 22], [7, 0.04, 30]], 0.003);
    B.pad = this.render(9, t => { let s = 0; const det = [0.996, 1, 1.004]; for (const d of det) { s += Math.sin(TAU * 130.81 * d * t) * 0.2 + Math.sin(TAU * 261.63 * d * t + 1) * 0.1 + Math.sin(TAU * 392.4 * d * t + 2) * 0.03; } const env = Math.min(1, t / 2.2) * Math.min(1, (9 - t) / 4); return s * env * (0.85 + 0.15 * Math.sin(t * 1.7)); });
  }

  frame(dt) {
    this.budget = Math.min(6, this.budget + dt * 70);
    this.recent *= Math.exp(-dt * 6);
    if (this.ctx && this.on.music && this.ctx.state === 'running') this.musicTick();
  }

  play(buf, { gain = 1, rate = 1, pan = 0, bus = null, when = 0 } = {}) {
    const c = this.ctx; if (!c || !buf) return;
    const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = gain;
    let out = g;
    if (c.createStereoPanner && pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    s.connect(g); out.connect(bus || this.sfx);
    this.live++; s.onended = () => { this.live--; out.disconnect(); };
    s.start(when || 0);
  }

  // Physical impact. kind is a voice name, v the relative speed, size the object scale.
  impact(kind, v, x, y, z, size = 1, tone = 0) {
    if (!this.ctx || !this.on.sfx) return;
    const set = this.buf[kind]; if (!set) return;
    let g = Math.min(1, Math.pow(v / 7, 1.1)) * 0.8;
    if (g < 0.02) return;
    const cost = g > 0.5 ? 0.6 : 1;
    if (this.budget < cost || this.live > 26) return;
    this.budget -= cost; this.recent += 1;
    let pan = 0;
    if (this.listener) { const l = this.listener(x, y, z); pan = l.pan; g *= l.gain; }
    g /= Math.sqrt(1 + this.recent * 0.16);
    const rate = (0.97 + Math.random() * 0.06) * Math.pow(2, tone / 12) * Math.pow(size, -0.45) * this.rate;
    this.play(set[(Math.random() * set.length) | 0], { gain: g, rate, pan });
    if (size > 1.8 && v > 1.5) this.play(this.buf.thud[(Math.random() * 3) | 0], { gain: Math.min(0.8, g * 0.4 * size), rate: (0.9 + Math.random() * 0.2) * Math.pow(size, -0.25) * this.rate, pan });
  }

  one(kind, gain = 1, rate = 1, x, y, z) {
    if (!this.ctx || !this.on.sfx) return;
    const set = this.buf[kind]; if (!set) return;
    let pan = 0; if (x !== undefined && this.listener) { const l = this.listener(x, y, z); pan = l.pan; gain *= l.gain; }
    this.play(set[(Math.random() * set.length) | 0], { gain, rate: rate * (0.96 + Math.random() * 0.08), pan });
  }

  note(midi, timbre = 'bell', vel = 0.6, x, y, z, bus) {
    if (!this.ctx || (!this.on.sfx && !bus)) return;
    const b = this.buf[timbre]; if (!b) return;
    let pan = 0, g = vel;
    if (x !== undefined && this.listener) { const l = this.listener(x, y, z); pan = l.pan; g *= 0.55 + 0.45 * l.gain; }
    // high notes are played a little softer so melodies stay round
    this.play(b, { gain: g * 0.5 * Math.min(1, Math.pow(2, (72 - midi) / 24)), rate: Math.pow(2, (midi - 60) / 12), pan, bus: bus || this.noteBus });
  }

  setKey(root, scale, melody = true) { this.key = root; this.scale = scale || [0, 2, 4, 7, 9]; this.melody = melody; }

  musicTick() {
    const c = this.ctx, t = c.currentTime;
    if (t >= this.nextChord) {
      const prog = [[0, 7, 16], [-3, 4, 12], [5, 12, 21], [7, 14, 19], [0, 9, 16], [-5, 7, 14]];
      const ch = prog[this.chordI % prog.length]; this.chordI += 1 + (Math.random() < 0.3 ? 1 : 0);
      for (const n of ch) this.play(this.buf.pad, { gain: 0.13, rate: Math.pow(2, (this.key - 12 + n - 48) / 12), pan: (Math.random() - 0.5) * 0.7, bus: this.mus });
      this.chord = ch; this.nextChord = t + 6.5;
    }
    if (t >= this.nextNote) {
      this.nextNote = t + 0.6 + Math.random() * 1.6;
      if (this.melody && Math.random() < 0.6) {
        const sc = this.scale, deg = sc[(Math.random() * sc.length) | 0], oct = Math.random() < 0.5 ? 12 : 24;
        this.note(this.key + deg + oct - 12, Math.random() < 0.5 ? 'kalimba' : 'piano', 0.1 + Math.random() * 0.1, undefined, 0, 0, this.mus);
      }
    }
  }

  buzz(ms = 8) { if (this.on.haptic && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* unsupported */ } } }
}
