// Level 1, "新年好": one line of dominoes drawn as a flower (stem, two leaves, a five-petalled head). The song plays twice.
// Laid out for a tall phone screen: the chain travels up the screen and the camera slides along with it.
import * as P from '../paths.js';

const PI = Math.PI, TAU = PI * 2;

// ---------- songs (traditional). Notes are [midi, eighth-note steps]; 0 is a rest. ----------
const C = [48, 55], F = [41, 48], Gs = [43, 50];
// "新年好" (the tune of "Oh My Darling, Clementine"), sung twice. 3/4 time with a two-step pickup.
const XNH1 = [[60, 1], [60, 1], [60, 2], [55, 2], [64, 1], [64, 1], [64, 2], [60, 2], [60, 1], [64, 1], [67, 2], [67, 2], [65, 1], [64, 1], [62, 4], [62, 1], [64, 1],
  [65, 2], [65, 2], [64, 1], [62, 1], [64, 2], [60, 2], [60, 1], [64, 1], [62, 2], [55, 2], [59, 1], [62, 1], [60, 4]];
const XNH = { notes: [...XNH1, ...XNH1], chords: [C, C, C, Gs, F, C, Gs, C, C, C, C, Gs, F, C, Gs, C] };
const beats = mel => { const out = []; for (const [n, d] of mel.notes) { out.push(n || null); for (let i = 1; i < d; i++) out.push(null); } return out; };

function playChord(e, G) {
  if (!e.chord) return;
  e.chord.forEach((n, i) => G.audio.note(n, 'piano', 0.5 - i * 0.08, e.x, e.y, e.z));
  G.fx.ring(e.x, Math.max(0.02, e.y - 0.6), e.z, '#ffe2a0', 3.2);
}

// ---------- level 1: the flower ----------
// a five-petalled head drawn as one line that winds inward (outer end first)
function blossom(turns, { r0 = 1.5, gap = 1.7, k = 0.2, lobes = 5 } = {}) {
  const pts = [], n = Math.ceil(turns * 160);
  for (let i = 0; i <= n; i++) { const th = (1 - i / n) * turns * TAU, rb = r0 + gap * th / TAU, r = rb * (1 + k * Math.min(1, Math.max(0, (th - 4.4) / 4)) * Math.sin(lobes * th)); pts.push([Math.cos(th) * r, Math.sin(th) * r]); }
  return pts;
}
// One leaf, drawn out to its tip and back: two bowed edges and a rounded point. `a` and `b` are poses on the stem.
function leaf(a, tip, b, side) {
  const sg = -side, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.atan2(tip[1] - mz, tip[0] - mx), be = 0.5, rt = 1.0;
  const c = [tip[0] - Math.cos(d) * rt, tip[1] - Math.sin(d) * rt], hs = d + sg * be, he = d + sg * (PI - be), f0 = hs - sg * PI / 2, f1 = he - sg * PI / 2;
  const t1 = [c[0] + Math.cos(f0) * rt, c[1] + Math.sin(f0) * rt], t2 = [c[0] + Math.cos(f1) * rt, c[1] + Math.sin(f1) * rt];
  return P.concat(P.bezier(a, P.pose(t1[0], t1[1], hs), 0.4), P.arc(c[0], c[1], rt, f0, f1).slice(1), P.bezier(P.pose(t2[0], t2[1], he), b, 0.42).slice(1));
}
// The whole flower as one path of the given length. Returns the points, how far along the head begins and its centre.
export function flowerPath(len) {
  const A = P.pose(3.7, -1.2, -1.15), B = P.pose(8.0, 0.1, 1.15), D = P.pose(13.0, -0.1, -0.95);
  const low = P.concat([[0, 0], [1.5, 0]], P.bezier(P.pose(1.5, 0, 0), A, 0.45).slice(1), leaf(A, [8.4, -4.9], B, -1).slice(1), leaf(B, [13.4, 4.9], D, 1).slice(1));
  const make = turns => {
    // turn the head so its outer end points down and to the left, where the stem arrives
    const raw = blossom(turns).map(([x, z]) => [x, -z]), a = Math.atan2(raw[0][1], raw[0][0]), rot = (-PI + 0.5) - a, r = Math.hypot(raw[0][0], raw[0][1]);
    const cx = 16.6 + r * 0.9, head = P.xform(raw, { rot, dx: cx, dz: 0.3 });
    const h0 = Math.atan2(head[3][1] - head[0][1], head[3][0] - head[0][0]), join = P.bezier(D, P.pose(head[0][0], head[0][1], h0), 0.42);
    return { pts: P.concat(low, join.slice(1), head.slice(1)), stem: P.length(low) + P.length(join), cx, cz: 0.3, turns };
  };
  let lo = 2, hi = 7;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (P.length(make(mid).pts) < len) lo = mid; else hi = mid; }
  return make((lo + hi) / 2);
}

export const flower = {
  id: 'flower', name: 'Happy New Year Song', zh: '新年好', env: 'lunar', style: 'ceramic', quiet: 0.35, melody: false, key: 62, noRewind: true, linger: 3.4, doneDelay: 1.6,
  cam: { pitch: 1.02, yaw: PI, track: true, follow: 16.5, followPitch: 0.66, lead: 0.1, latRate: 2.2, latLimit: 2.2, ease: 2.6, finish: 'top', topPitch: 1.22, spin: 0, zoom: 0.97 },
  build(B, G) {
    const def = this, T = G.THREE, per = 3, tr = 2, bt = beats(XNH), n = bt.length * per, L = (n - 1) * 0.6, fl = flowerPath(L);
    const sam = P.resample(fl.pts, 0.6, { fit: true }), nStem = Math.round(fl.stem / 0.6);
    let rMax = 1; for (const p of sam.slice(nStem)) rMax = Math.max(rMax, Math.hypot(p.x - fl.cx, p.z - fl.cz));
    const g0 = new T.Color('#2f9e5f'), g1 = new T.Color('#8fd18a'), pet = ['#ffd24a', '#ffc2a8', '#ff8fab', '#f0577f', '#d62f5e'].map(c => new T.Color(c));
    const petal = u => { const f = Math.min(0.999, Math.max(0, u)) * (pet.length - 1), i = Math.floor(f); return pet[i].clone().lerp(pet[i + 1], f - i); };
    sam.forEach((p, i) => {
      const b = Math.floor(i / per), on = i % per === 0, note = on ? bt[b % bt.length] : null, cb = b - 2;
      const chord = on && cb >= 0 && cb % 6 === 0 ? XNH.chords[(cb / 6) % XNH.chords.length] : null;
      const base = i < nStem ? g0.clone().lerp(g1, 0.5 + 0.5 * Math.sin(i * 0.35)) : petal(Math.hypot(p.x - fl.cx, p.z - fl.cz) / rMax);
      const e = B.domino(p.x, p.z, p.h, { s: chord ? 1.28 : note ? 1.08 : 0.92, note: note ? note + tr : undefined, color: note ? base.clone().lerp(new T.Color('#fff6dc'), 0.62) : base, starter: i === 0 });
      if (note) e.timbre = 'kalimba';
      if (chord) e.chord = chord.map(v => v + tr);
    });
    this.centre = [fl.cx, fl.cz];
    // Inside the head the view stops travelling: it sits halfway between the centre and the falling front, and closes in
    // as the line winds inward. (rb is the ring the front is on.)
    def.cam.stage = (G2, f) => {
      if (G2.state !== 'running' || G2.fallen < nStem - 10) return null;
      const u = Math.min(1, Math.max(0, (G2.fallen - nStem) / (n - nStem))), rb = 1.5 + 1.7 * (1 - u) * fl.turns, dx = f.x - fl.cx, dz = f.z - fl.cz, r = Math.hypot(dx, dz) || 1, m = rb * 0.5;
      return { x: fl.cx + dx / r * m, z: fl.cz + dz / r * m, r: rb * 0.62 + 2.6, pitch: 1.12 };
    };
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of sam) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    x0 -= 1.6; x1 += 1.4; z0 -= 1.2; z1 += 1.2;
    return { bounds: { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2, x0, x1, z0, z1, ymax: 1.2 } };
  },
  onHit: playChord,
  onDone(G) {
    const [cx, cz] = this.centre, cols = ['#ffd24a', '#ff8fab', '#fff3d0', '#f0577f'];
    for (let i = 0; i < 5; i++) G.after(i * 0.16, () => { const a = i / 5 * TAU; G.fx.burst(cx + Math.cos(a) * 5, 1.2, cz + Math.sin(a) * 5, { n: 22, colors: cols, speed: 3.5, up: 4, size: 0.16, life: 1.7, grav: 2.2 }); });
    [0, 4, 7, 12].forEach((s, i) => G.after(i * 0.13, () => G.audio.note(62 + 12 + s, 'bell', 0.3 - i * 0.03)));
  },
};
