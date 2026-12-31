// Layout helpers for the second level: a frame that can be turned, runs that carry a tune, a few scenery primitives and
// kinematic parts.
import * as P from '../paths.js';
const PI = Math.PI;

const texCache = {}, matCache = {};   // made once, kept between replays
export function tex(T, key, w, h, draw, rep) {
  if (!texCache[key]) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping;
    texCache[key] = t;
  }
  return texCache[key];
}
export function boards(tones, line, rows = 6) {
  return (g, s) => {
    const R = Math.random, ph = s / rows;
    for (let r = 0; r < rows; r++) {
      let x = -R() * s * 0.5;
      while (x < s) {
        const w = s * (0.35 + R() * 0.35); g.fillStyle = tones[(R() * tones.length) | 0]; g.fillRect(x, r * ph, w, ph);
        for (let k = 0; k < 12; k++) { g.strokeStyle = `rgba(30,14,4,${0.03 + R() * 0.07})`; g.lineWidth = 0.6 + R() * 1.8; const y = r * ph + R() * ph; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + w * 0.3, y + R() * 8 - 4, x + w * 0.6, y + R() * 8 - 4, x + w, y); g.stroke(); }
        g.fillStyle = line; g.fillRect(x, r * ph, 2, ph); x += w;
      }
      g.fillStyle = line; g.fillRect(0, r * ph, s, 2);
    }
  };
}
export const songBeats = notes => { const out = []; for (const [n, d] of notes) { out.push(n || null); for (let i = 1; i < d; i++) out.push(null); } return out; };
export const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

export const frame = (ox, oz, th) => {
  const c = Math.round(Math.cos(th)), s = Math.round(Math.sin(th));
  return {
    ox, oz, th, p: (x, z) => [ox + x * c - z * s, oz + x * s + z * c], v: (x, y, z) => ({ x: x * c - z * s, y, z: x * s + z * c }),
    box: b => { const [xa, za] = [ox + b.x0 * c - b.z0 * s, oz + b.x0 * s + b.z0 * c], [xb, zb] = [ox + b.x1 * c - b.z1 * s, oz + b.x1 * s + b.z1 * c]; return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb), ymax: b.ymax }; },
  };
};

// o: { notes, chords, bar (steps per bar), tr (transpose), timbre, color(k) }
export function makeKit(B, G, o) {
  const T = G.THREE, bt = songBeats(o.notes), kit = { F: frame(0, 0, 0), n: 0, T };
  const W = kit.W = (x, z) => kit.F.p(x, z);
  kit.domino = (x, z, h, q = {}) => { const [wx, wz] = W(x, z), e = B.domino(wx, wz, h + kit.F.th, q); e.lx = x; e.lz = z; return e; };
  // one domino of the route: every third one carries a step of the tune
  kit.lay = (p, q = {}) => {
    const k = kit.n++, b = Math.floor(k / 3) % bt.length, on = k % 3 === 0, note = on ? bt[b] : null, chord = on && b % o.bar === 0 ? o.chords[(b / o.bar) % o.chords.length] : null;
    const c = new T.Color(q.color || o.color(k)); if (note && !q.style) c.lerp(new T.Color('#fff6dc'), 0.45);
    const e = kit.domino(p.x, p.z, p.h, { y: q.y ?? p.y, s: q.style ? 1 : chord ? 1.26 : note ? 1.08 : 0.94, note: note ? note + o.tr : undefined, color: c, color2: q.color2 && q.color2(k), style: q.style, starter: q.starter });
    e.timbre = o.timbre; if (chord) e.chord = chord.map(v => v + o.tr);
    return e;
  };
  kit.run = (pts, q = {}) => P.resample(pts, 0.6, { fit: true }).map((p, i) => kit.lay(p, { ...q, starter: q.starter && i === 0 }));
  kit.plain = (pts, col) => { const s = P.resample(pts, 0.6, { fit: true }); return s.map((p, i) => kit.domino(p.x, p.z, p.h, { color: typeof col === 'function' ? col(i / s.length) : col, s: 0.94 })); };
  // an S from (x0, z0) to (x1, z1), leaving and arriving along +x
  kit.ess = (x0, z0, x1, z1, amp = 0, cyc = 1) => { const pts = []; for (let i = 0; i <= 80; i++) { const u = i / 80, w = Math.sin(PI * u); pts.push([x0 + (x1 - x0) * u, z0 + (z1 - z0) * ease(u) + amp * Math.sin(2 * PI * cyc * u) * w * w]); } return pts; };
  kit.chord = e => { if (!e.chord) return; e.chord.forEach((n, i) => G.audio.note(n, 'piano', 0.5 - i * 0.08, e.x, e.y, e.z)); G.fx.ring(e.x, Math.max(0.02, e.y - 0.6), e.z, o.ring || '#ffe2a0', 3); };
  // gadgets hang on a domino as e.act and go off when it falls, whatever pushed it
  kit.fell = e => { if (e.act) { const f = e.act; e.act = null; f(e); } };
  kit.button = (x, z, r, onPress, filter, color) => { const [wx, wz] = W(x, z); return B.button(wx, 0, wz, { r, color, filter: filter || (e => e.kind === G.K.DOMINO), onPress }); };

  // ---- scenery (nothing here collides) ----
  kit.add = (kind, sx, sy, sz, color, p, q = {}) => { const [wx, wz] = W(p[0], p[2]), m = B.mesh(kind, sx, sy, sz, color, { ...q, p: [wx, p[1], wz] }); m.rotation.y -= kit.F.th; return B.deco(m); };
  kit.box = (x, y, z, sx, sy, sz, color, h = 0) => { const [wx, wz] = W(x, z); return B.slab(wx, y, wz, sx, sy, sz, { color, ghost: true, noBounds: true, h: h + kit.F.th }); };
  kit.solid = (x, y, z, sx, sy, sz, q = {}) => { const [wx, wz] = W(x, z); return B.slab(wx, y, wz, sx, sy, sz, { ...q, h: (q.h || 0) + kit.F.th }); };
  kit.mat = (key, q) => (matCache[key] ||= new T.MeshStandardMaterial(q));
  kit.plane = (x, y, z, w, d, map, q = {}) => {   // w along the route, d across it
    const g = new T.PlaneGeometry(w, d), uv = g.attributes.uv; if (q.tile) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / q.tile, uv.getY(i) * d / q.tile);
    const m = new T.Mesh(g, q.mat || new T.MeshStandardMaterial({ map, color: q.color || '#ffffff', roughness: q.rough ?? 0.7, transparent: !!q.alpha, alphaTest: q.alpha ? 0.4 : 0 })), [wx, wz] = W(x, z);
    m.rotation.x = -PI / 2; m.rotation.z = -kit.F.th - (q.h || 0); m.position.set(wx, y, wz); m.receiveShadow = true; return B.deco(m);
  };
  // text or a picture lying flat, its top towards the far end of the route
  kit.card = (x, y, z, w, hgt, map, q = {}) => { const m = kit.plane(x, y, z, w, hgt, map, q); m.rotation.z = -kit.F.th - PI / 2 - (q.h || 0); return m; };
  // a turned shape: profile is [[radius, height], ...]
  const lathes = {};
  kit.lathe = (key, profile, material, p, s = 1) => {
    const g = lathes[key] ||= new T.LatheGeometry(profile.map(q => new T.Vector2(q[0], q[1])), 40), m = new T.Mesh(g, material), [wx, wz] = W(p[0], p[2]);
    m.scale.setScalar(s); m.position.set(wx, p[1], wz); m.castShadow = m.receiveShadow = true; return B.deco(m);
  };
  // ---- kinematic parts: a body moved by hand that still knocks into things ----
  kit.kin = (obj, shapes, x, y, z, q = [0, 0, 0, 1]) => {
    const e = B.part(x, y, z, { type: 'kinematic', q, obj, shapes, friction: 0.35, rad: 2 });
    e.to = (px, py, pz, r) => { e.rb.setNextKinematicTranslation({ x: px, y: py, z: pz }); if (r) { e.rb.setNextKinematicRotation({ x: r[0], y: r[1], z: r[2], w: r[3] }); [e.qx, e.qy, e.qz, e.qw] = r; } e.x = px; e.y = py; e.z = pz; G.writeEnt(e); G.lastAct = G.simT; };
    return e;
  };
  // run fn(u, h) from 0 to 1 over dur seconds of simulated time, starting now
  const tweens = [];
  kit.tween = (dur, fn, done) => tweens.push({ t: 0, dur, fn, done });
  B.onStep(h => { for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += h; w.fn(Math.min(1, w.t / w.dur), h); G.lastAct = G.simT; if (w.t >= w.dur) { tweens.splice(i, 1); if (w.done) w.done(); } } });

  return kit;
}
