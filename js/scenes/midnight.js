// Level 2, "跨年夜": the flat is dark, everybody is waiting for midnight, and the chain carries the light. From a child's
// loft bed down its lit steps and over a piano mat; a ball hops up three toy drums onto a sideboard; a glass marble rolls
// down a winding track; a rainbow run takes the corner; a pendulum, a gift box of balloons, the mirror ball on its line,
// the music bars, a snake of party poppers, the curtain. Out on the balcony a field of dominoes falls into the picture:
// 20 over 27. The route is exactly as long as the tune, so its last note sounds on the last domino before the picture.
// The camera rises over the field as soon as the chain forks and stays there while the picture falls.
import * as P from '../paths.js';
import { makeKit, tex, boards, ease, frame } from './kit.js';
import { picture } from './picture.js';

const PI = Math.PI, TAU = PI * 2, PENTA = [0, 2, 4, 7, 9];
// "Auld Lang Syne" (traditional). Notes are [midi, eighth-note steps]; 0 is a rest.
const C = [48, 55], F = [41, 48], Gs = [43, 50], Am = [45, 52];
const ALS_T = [[67, 3], [64, 1], [64, 2], [60, 2], [62, 3], [60, 1], [62, 2], [64, 2], [60, 3], [57, 1], [57, 2], [55, 2]];
const ALS = {
  notes: [[0, 2], [55, 2], [60, 3], [60, 1], [60, 2], [64, 2], [62, 3], [60, 1], [62, 2], [64, 2], [60, 3], [60, 1], [64, 2], [67, 2], [69, 6], [69, 2], ...ALS_T, [60, 6], [69, 2], ...ALS_T, [60, 8]],
  chords: [C, C, C, Gs, Gs, C, C, F, F, C, C, Gs, Gs, Am, F, C, C, C, C, Gs, Gs, Am, F, C, C],
};
const SPARK = ['#ffe2a0', '#9fd8ff', '#ffc27a', '#b6a2ff'];
const RAINBOW = ['#ff4d5e', '#ff9440', '#ffe04a', '#4be08a', '#3fd0ff', '#5f7dff', '#b46bff'];

export const midnight = {
  id: 'midnight', name: 'Midnight', zh: '跨年夜', env: 'midnight', style: 'ceramic', quiet: 0.4, melody: false, key: 65, last: true, noGround: true, noRewind: true, doneDelay: 2.4,
  cam: { pitch: 0.8, yaw: PI, yawGoal: PI, yawRate: 0.55, track: true, close: true, follow: 15.5, followPitch: 0.6, lead: 0.2, latRate: 1.2, latLimit: 2.4, ease: 2.4, spin: 0, finish: 'top', ymax: 4 },
  build(B, G) { return build(this, B, G); },
  onHit(e) { this.kit.chord(e); },
  onFall(e, G) {
    this.kit.fell(e);
    // every domino that carries a note lets go of a couple of sparks
    if (e.note && !e.field && G.state === 'running') for (let i = 0; i < 2; i++) G.fx.emit(e.x + (Math.random() - 0.5) * 0.3, e.y + 0.45, e.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.9, 2 + Math.random() * 1.4, (Math.random() - 0.5) * 0.9, i ? '#ffffff' : SPARK[(e.note + i) % SPARK.length], 0.1 + Math.random() * 0.04, 0.9, 2.2, 1.4, 4);
    if (!this.fin && e.field && G.fallen >= G.total - 8) this.celebrate(G);
  },
  onDone(G) { if (!this.fin) this.celebrate(G); },
  // the picture is down: the lights of the flat come on, the frame of bulbs round the picture lights up, fountains and
  // fireworks go off round it (not over it), then paper drifts down
  celebrate(G) {
    this.fin = true; G.slowFx = 1; G.mark('celebrate');
    const f = this.field, R = Math.random, fx = G.fx;
    G.after(0.7, () => { G.env.set('midnightOn', { keepGround: true }); for (const L of this.pools) L.goal = 1; for (const q of this.bars) q.lit = true; this.party(); });
    const types = ['peony', 'ring', 'willow', 'peony', 'palm', 'peony', 'ring', 'willow'], hues = [0.11, 0.97, 0.13, 0.55, 0.06, 0.94, 0.33, 0.12];
    for (let i = 0; i < 17; i++) G.after(1.3 + i * 0.36 + R() * 0.12, () => {
      const k = i % 4, sg = i % 2 ? -1 : 1, over = k === 3;
      // most shells burst beyond the two ends of the picture (top and bottom of a tall screen), some at its sides, a few small ones over it
      const x = over ? f.cx + (R() - 0.5) * f.hx * 1.5 : k === 2 ? f.cx + sg * (f.hx + 0.6 + R() * 2.6) : f.cx + (R() - 0.5) * f.hx * 2.1;
      const z = over ? f.cz + (R() - 0.5) * f.hz * 1.4 : k === 2 ? f.cz + (R() - 0.5) * f.hz * 1.8 : f.cz + sg * (f.hz + 2.4 + R() * 4.2);
      fx.rocket(x, z, 5.5 + R() * 3.5, { type: types[i % types.length], hue: hues[i % hues.length] + (R() - 0.5) * 0.04, scale: over ? 0.85 : 1.2 + R() * 0.45, size: over ? 2.2 : 2.9 });
    });
    const cols = ['#ffe2a0', '#9fd8ff', '#ffffff', '#ff9ab8', '#ffd27a'];
    for (let i = 0; i < 110; i++) G.after(1.4 + R() * 4.6, () => fx.emit(f.cx + (R() - 0.5) * f.hx * 2.6, 9 + R() * 3, f.cz + (R() - 0.5) * f.hz * 2.8, (R() - 0.5) * 1.6, -1, (R() - 0.5) * 1.6, cols[(R() * cols.length) | 0], 0.2 + R() * 0.12, 4.5, 1.2, 0.9, 2));
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => G.after(0.12 + i * 0.13, () => G.audio.note(65 + s, 'bell', 0.42 - i * 0.03))); [-24, -17, -12].forEach(s => G.audio.note(65 + s, 'piano', 0.4));
    G.after(1.1, () => G.emit('greet'));
  },
};

function build(def, B, G) {
  const T = G.THREE, K = G.K, V = (x, y, z) => ({ x, y, z }), grav = G.gravity || 40, pal = ['#6f9dff', '#7fe0ff', '#b6a2ff', '#ffd08a', '#6f9dff'].map(c => new T.Color(c));
  const color = k => { const u = (k / 54) % 1 * (pal.length - 1), i = Math.floor(u); return pal[i].clone().lerp(pal[i + 1], u - i); };
  const kit = def.kit = makeKit(B, G, { ...ALS, bar: 4, tr: 5, timbre: 'bell', color, ring: '#9fc4ff' }), { add, box, solid, run, ess, W } = kit;
  const last = a => a[a.length - 1], FA = kit.F;
  // ---- light: additive pools on the floor and beams in the air. A pool comes on when the chain passes it. ----
  const glowTex = tex(T, 'pool', 128, 128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
  const pools = [], poolGeo = new T.PlaneGeometry(2, 2); poolGeo.rotateX(-PI / 2);
  const pool = (x, z, r, c, o = {}) => {
    const m = new T.Mesh(poolGeo, new T.MeshBasicMaterial({ map: glowTex, color: c, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })), [wx, wz] = W(x, z);
    m.scale.set(r, 1, r); m.position.set(wx, o.y ?? 0.03, wz); m.renderOrder = 2; B.deco(m);
    const L = { m, x: wx, z: wz, on: 0, goal: 0, max: o.max ?? 0.5, near: o.near || 0, mat: o.mat, glow: o.glow || 1.4 }; pools.push(L); return L;
  };
  B.onFrame(dt => {
    const f = G.front, live = G.state === 'running' || G.state === 'done';
    for (const L of pools) {
      if (live && L.near && Math.hypot(f.x - L.x, f.z - L.z) < L.near) L.goal = 1;
      if (L.on !== L.goal) { L.on += Math.sign(L.goal - L.on) * Math.min(Math.abs(L.goal - L.on), dt * 2.4); L.m.material.opacity = L.on * L.max; L.m.visible = L.on > 0; if (L.mat) L.mat.emissiveIntensity = 0.03 + L.on * L.glow; }
    }
  });
  const lit = (c, base = c) => new T.MeshStandardMaterial({ color: base, emissive: c, emissiveIntensity: 0.03, roughness: 0.45 });
  const UP = new T.Vector3(0, 1, 0);
  const beam = (a, b, r, c, op = 0.55) => {   // points in world space; grow(u) draws it out from a towards b
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), g = new T.Group(); d.normalize();
    for (const [k, o] of [[1, op], [2.6, op * 0.3]]) { const m = new T.Mesh(new T.CylinderGeometry(r * k, r * k, 1, 10, 1, true), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide })); m.position.y = 0.5; g.add(m); }
    g.quaternion.setFromUnitVectors(UP, d); g.position.set(...a); g.visible = false; B.deco(g);
    return { len, at: u => [a[0] + d.x * len * u, a[1] + d.y * len * u, a[2] + d.z * len * u], grow: u => { g.visible = u > 0; g.scale.set(1, Math.max(0.001, len * u), 1); } };
  };

  def.pools = pools;
  const rodW = (a, b, r, c, o = {}) => { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), m = B.mesh('cyl', r, len, r, c, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], cast: false, ...o }); m.quaternion.setFromUnitVectors(UP, d.normalize()); return B.deco(m); };

  // ===== leg 1: the child's room =====
  // 1. from the loft bed down its storage steps; every step has a strip of light under its edge
  const yB = 4.2, sX = 7.5, sl = 0.62, dn = 0.35;
  solid((sX - 2.4) / 2, yB - 0.15, 0, sX + 2.4, 0.3, 6.6, { color: '#7d93c9' });
  run(P.line(0, 0, 7.2, 0), { y: yB, starter: true });
  const warm = pool(2.5, 2.2, 3.4, '#ffb45a', { y: yB + 0.03, max: 0.55 }); warm.goal = 1;
  for (let i = 0; i < 12; i++) {
    const x = sX + (i + 0.5) * sl, y = yB - dn * (i + 1), e = kit.lay({ x, z: 0, h: 0 }, { y: Math.max(0, y) });
    if (y < 0.05) continue;
    solid(x, y / 2, 0, sl + 0.01, y, 3.4, { color: i % 2 ? '#5e74ad' : '#6a80ba' });
    const m = lit('#ffc46a', '#cfd8f4'); add('box', 0.07, 0.09, 3.3, null, [x + sl / 2 + 0.02, y - 0.09, 0], { mat: m, cast: false });
    const L = pool(x + sl * 0.7, 0, 1.9, '#ffb65c', { y: Math.max(0.03, y - dn + 0.02), max: 0.24, mat: m, glow: 2 }); e.act = () => { L.goal = 1; G.audio.note(60 + [24, 21, 19, 16, 14, 12, 9, 7, 4, 2, 0, 0][i], 'kalimba', 0.32, e.x, e.y, e.z); };
  }
  // 2. the piano mat: each key lights under the dominoes that fall on it
  const x2 = sX + 12.5 * sl, r2 = run(P.line(x2, 0, x2 + 17.4, 0));
  for (let k = 0; k < 14; k++) {
    const a = r2[k * 2 + 1], c = RAINBOW[k % 7], m = lit(c, '#dfe6ff'), kx = (a.lx + r2[k * 2 + 2].lx) / 2; m.color.multiplyScalar(0.75);
    add('box', 1.12, 0.05, 5.2, null, [kx, 0.026, 0], { mat: m, cast: false }); if (![2, 6].includes(k % 7)) add('box', 0.6, 0.05, 2.7, '#10162f', [kx + 0.6, 0.06, -1.5], { cast: false, rough: 0.3 });
    const L = pool(kx, 0, 3.2, c, { max: 0.34, mat: m, glow: 1.1, y: 0.07 }); a.act = () => { L.goal = 1; G.fx.burst(a.x, 0.4, a.z, { n: 6, colors: [c, '#ffffff'], speed: 2, up: 3, size: 0.14, life: 0.9, grav: 3, kind: 4 }); };
  }
  box(x2 + 9.2, 0.012, 0, 18.4, 0.024, 6, '#1a2250');
  // 3. a ball pops out of its tub, hops up three toy drums and lands on the sideboard by the wall
  const zD = -6.5, xe2 = last(r2).lx, r3 = run(ess(xe2 + 0.6, 0, xe2 + 10.8, zD)), xb = last(r3).lx + 0.75, xl = xb + 2.1, rB = 0.38, tY = 3.0, tx0 = xl + 12.8, tx1 = tx0 + 10.35;
  const pads = [[xl + 3.8, 0.8], [xl + 7.2, 1.5], [xl + 10.6, 2.2], [tx0 + 1.2, tY]], drumC = ['#e2485a', '#4a7df0', '#2fb89c'], heads = [], drumL = [], keep = [[xl, zD, 1.2]];
  const bb = B.ball(xl, 0.4 + rB, zD, rB, { color: '#fff3dc', linDamp: 0, angDamp: 0.3, track: true, density: 2, restitution: 0 });
  B.slab(xl, 0.2, zD, 0.8, 0.4, 0.8, { invisible: true });
  B.deco(B.mesh('cyl', 0.56, 0.95, 0.56, '#3a4fa8', { p: [xl, 0.4, zD], rough: 0.45 }));
  for (const [y, r] of [[0.06, 0.62], [0.47, 0.585], [0.86, 0.63]]) B.deco(B.mesh('cyl', r, y === 0.47 ? 0.05 : 0.1, r, '#e9b949', { p: [xl, y, zD], metal: 0.6, rough: 0.35 }));
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; B.deco(B.mesh('ball', 0.055, 0.055, 0.03, '#fff3c4', { p: [xl + Math.cos(a) * 0.565, 0.67, zD + Math.sin(a) * 0.565], rot: [0, -a + PI / 2, 0], cast: false })); }
  const tubL = pool(xl, zD, 3, '#ffd08a', { max: 0.5 });
  pads.slice(0, 3).forEach(([px, top], i) => {
    B.slab(px, top / 2, zD, 1.5, top, 1.5, { invisible: true }); keep.push([px, zD, 1.3]);
    B.deco(B.mesh('cyl', 0.84, top - 0.1, 0.84, drumC[i], { p: [px, (top - 0.1) / 2, zD], rough: 0.5 }));
    const yLo = 0.1, yHi = top - 0.17, nz = 7 + i * 2;
    for (const y of [yLo, yHi]) B.deco(B.mesh('cyl', 0.89, 0.13, 0.89, '#e9b949', { p: [px, y, zD], metal: 0.65, rough: 0.3 }));
    for (let k = 0; k < nz * 2; k++) {
      const a0 = k / (nz * 2) * TAU, a1 = (k + 1) / (nz * 2) * TAU, up = k % 2 === 0, R = 0.86;
      rodW([px + Math.cos(a0) * R, up ? yLo + 0.06 : yHi - 0.06, zD + Math.sin(a0) * R], [px + Math.cos(a1) * R, up ? yHi - 0.06 : yLo + 0.06, zD + Math.sin(a1) * R], 0.02, '#fbf6ea');
      if (up) B.deco(B.mesh('ball', 0.045, 0.045, 0.045, '#ffe2a0', { p: [px + Math.cos(a0) * 0.9, yLo + 0.06, zD + Math.sin(a0) * 0.9], metal: 0.7, rough: 0.3, cast: false }));
    }
    const hm = lit(drumC[i], '#f8ecd4'); heads.push(B.deco(B.mesh('cyl', 0.8, 0.09, 0.8, null, { mat: hm, p: [px, top - 0.045, zD] })));
    drumL.push(pool(px, zD, 3.4, drumC[i], { max: 0.5, mat: hm, glow: 1.2 }));
  });
  // the sideboard: a long low cabinet with a strip of light under its top
  solid((tx0 + tx1) / 2, tY - 0.1, zD, tx1 - tx0, 0.2, 3.6, { color: '#7d93c9' });
  box((tx0 + tx1) / 2, (tY - 0.2) / 2, zD - 0.2, tx1 - tx0 - 0.5, tY - 0.2, 2.9, '#4f63a6');
  for (let i = 0; i < 4; i++) { const dxw = (tx1 - tx0 - 0.5) / 4, cx = tx0 + 0.25 + (i + 0.5) * dxw; box(cx, (tY - 0.2) / 2, zD + 1.27, dxw - 0.14, tY - 0.6, 0.06, '#5a70b6'); add('ball', 0.09, 0.09, 0.09, '#e9b949', [cx + dxw * 0.32, tY * 0.55, zD + 1.33], { metal: 0.6, rough: 0.3, cast: false }); }
  const sideM = lit('#ffc46a', '#cfd8f4'); add('box', tx1 - tx0 - 0.3, 0.07, 0.07, null, [(tx0 + tx1) / 2, tY - 0.25, zD + 1.78], { mat: sideM, cast: false });
  const sideL = pool((tx0 + tx1) / 2, zD + 2.6, 6.5, '#ffb65c', { max: 0.4, mat: sideM, glow: 2 }), topL = pool(tx0 + 4, zD, 3.6, '#ffd08a', { y: tY + 0.03, max: 0.4 });
  for (let x = tx0; x <= tx1; x += 2) keep.push([x, zD, 2.5]);
  const hopTo = (p, k, Tf) => V((pads[k][0] - p.x) / Tf, (pads[k][1] + rB - p.y) / Tf + 0.5 * grav * Tf, (zD - p.z) / Tf);
  let hop = -1, hopT = 0; const pulse = [0, 0, 0];
  kit.button(xb, zD, 0.6, () => {
    G.mark('bounce'); hop = 0; hopT = G.simT; tubL.goal = 1; bb.rb.wakeUp(); bb.rb.setLinvel(hopTo(bb.rb.translation(), 0, 0.72), true);
    G.fx.confetti(xl, 1.0, zD, { n: 14, speed: 6, spread: 0.5 }); G.audio.one('pop', 0.8, 0.9, xl, 1, zD); G.audio.buzz(16);
  });
  B.onStep(() => {
    if (hop < 0 || hop >= pads.length || G.simT - hopT < 0.3) return;
    const p = bb.rb.translation(), [px, top] = pads[hop];
    if (p.y - rB > top + 0.07 || Math.abs(p.x - px) > 1.6) return;
    bb.rb.setTranslation(V(p.x, top + rB + 0.005, p.z), true); hopT = G.simT;
    if (hop < 3) {
      bb.rb.setLinvel(hopTo(V(p.x, top + rB, p.z), hop + 1, 0.74), true); bb.rb.setAngvel(V(0, 0, -6), true);
      pulse[hop] = 1; drumL[hop].goal = 1; G.audio.note(55 + [0, 4, 7][hop], 'drum', 0.95, px, top, zD); G.audio.one('thud', 0.35, 1.5, px, top, zD); G.audio.buzz(14);
      G.fx.ring(px, top + 0.05, zD, drumC[hop], 1.5); G.fx.burst(px, top + 0.1, zD, { n: 14, colors: [drumC[hop], '#ffffff'], speed: 3.2, up: 3.5, size: 0.14, life: 0.8, grav: 6, kind: 4 });
    } else {   // on the sideboard: roll into the first domino up there
      bb.rb.setLinvel(V(5.2, 0, 0), true); bb.rb.setAngvel(V(0, 0, -5.2 / rB), true); bb.rb.setLinearDamping(0.5); sideL.goal = topL.goal = 1;
      G.audio.one('tick', 0.8, 0.8, px, top, zD); G.mark('table'); G.after(1.4, () => { bb.track = false; });
    }
    hop++;
  });
  B.onFrame(dt => { for (let i = 0; i < 3; i++) if (pulse[i] > 0) { pulse[i] = Math.max(0, pulse[i] - dt * 4); const k = Math.sin(pulse[i] * 9) * pulse[i]; heads[i].position.y = pads[i][1] - 0.045 - k * 0.07; heads[i].scale.set(0.8, 0.09 * (1 + k * 0.5), 0.8); } });
  // 4. along the sideboard, and the last domino sends a glass marble down a winding track to the floor; it carries its own light
  const tb = run(P.line(tx0 + 2.4, zD, tx1 - 0.75, zD), { y: tY }), xm = last(tb).lx;
  const mb = B.ball(xm + 0.88, tY + 0.375, zD, 0.4, { color: '#bfe6ff', linDamp: 0.55, track: true, density: 2.4 });
  const trk = [[xm + 0.58, tY, zD], [xm + 6.3, tY - 0.65, zD]];
  for (let i = 1; i <= 6; i++) { const a = -PI / 2 + i / 6 * PI / 2; trk.push([xm + 6.3 + Math.cos(a) * 2.5, tY - 0.65 - i * 0.05, zD + 2.5 + Math.sin(a) * 2.5]); }
  trk.push([xm + 8.8, tY - 1.13, zD + 4]);
  for (let i = 1; i <= 6; i++) { const a = i / 6 * PI / 2; trk.push([xm + 11.3 - Math.cos(a) * 2.5, tY - 1.13 - i * 0.05, zD + 4 + Math.sin(a) * 2.5]); }
  trk.push([xm + 18.15, 0.55, 0], [xm + 19.55, 0.5, 0]);
  B.track(trk, { w: 1.0, railH: 0.62, color: '#cfd8f4', railColor: '#7f90cc' });
  for (const q of [trk[1], trk[7], trk[8], trk[14], trk[15]]) { B.deco(B.mesh('cyl', 0.08, q[1], 0.08, '#8fa2da', { p: [q[0], q[1] / 2 - 0.1, q[2]] })); B.deco(B.mesh('cyl', 0.3, 0.1, 0.3, '#5c6db0', { p: [q[0], 0.05, q[2]] })); }
  for (let i = 1; i < trk.length; i++) for (let u = 0; u <= 1; u += 0.34) keep.push([trk[i - 1][0] + (trk[i][0] - trk[i - 1][0]) * u, trk[i - 1][2] + (trk[i][2] - trk[i - 1][2]) * u, 1.3]);
  const mL = pool(xm + 0.88, zD, 2.8, '#9fd8ff', { max: 0.6, y: 0.04 }), CHIME = [89, 86, 84, 81, 79, 77, 74, 72, 69, 67, 65, 62, 60, 65].map(n => n + 5); let rolling = false, chime = -1;
  last(tb).act = () => { G.mark('marble'); mL.goal = 1; rolling = true; G.audio.one('sparkle', 0.2, 1.2, xm, tY, zD); };
  B.onFrame(dt => {
    if (!rolling) return; const q = mb.rb.translation(), v = mb.rb.linvel(); mL.m.position.set(q.x, 0.04, q.z);
    // the track is a glockenspiel: a note every stretch of the way down, falling with the marble
    if (q.x > xm + 1.2 && q.y > 0.3) { const k = Math.floor((q.x - xm - 1.2 + Math.abs(q.z - zD) * 0.9) / 1.75); if (k > chime && k < CHIME.length) { chime = k; G.audio.note(CHIME[k], 'kalimba', 0.42, q.x, q.y, q.z); G.fx.burst(q.x, q.y + 0.2, q.z, { n: 5, colors: ['#ffffff', '#9fd8ff'], speed: 1.6, up: 2.4, size: 0.12, life: 0.8, grav: 3, kind: 4 }); } }
    if (Math.hypot(v.x, v.z) > 1 && Math.random() < dt * 16) G.fx.emit(q.x, q.y + 0.1, q.z, (Math.random() - 0.5) * 0.6, 0.7, (Math.random() - 0.5) * 0.6, Math.random() < 0.5 ? '#ffffff' : '#9fd8ff', 0.1, 0.8, 1.5, 1, 4);
  });
  // 5. a rainbow run takes the corner; the view turns with it
  const X1 = xm + 20.85, Rm = 7.7, ox = X1 + 3.6 + Rm, FB = frame(ox, 0, PI / 2);
  const bow = P.resample(P.concat([[X1, 0], [X1 + 3.6, 0]], P.arc(X1 + 3.6, Rm, Rm, -PI / 2, 0).slice(1), [[X1 + 3.6 + Rm, Rm + 1.6]]), 0.6, { fit: true }).map((p, i) => kit.lay(p, { color: RAINBOW[Math.floor(i / 3) % 7] }));
  bow.forEach((e, i) => { if (i % 3 === 1) { const c = RAINBOW[Math.floor(i / 3) % 7], L = pool(e.lx, e.lz, 2.4, c, { max: 0.3, y: 0.035 }); e.act = () => { L.goal = 1; if (i === 10) G.cam.cfg.yawGoal = PI * 1.5; }; } });
  bow[0].act = () => { G.mark('rainbow'); mb.track = false; };

  // ===== leg 2: the living room and the balcony =====
  kit.F = FB;
  // 6. a pendulum: the button lets the brass bob go and it knocks the next lane down
  const r5 = run(ess(Rm + 2.2, 0, Rm + 7.8, -1.5)), l5 = last(r5), pxl = l5.lx + 1.7, pw = W(pxl, 0);
  const pend = B.pendulum(pw[0], 4.3, pw[1], { len: 3.35, h: FB.th, angle: -1.15, r: 0.5, frameW: 2.3, color: '#e9b949', frameColor: '#7f90cc' });
  const pendL = pool(pxl, 0, 4.2, '#ffd08a', { max: 0.5 });
  kit.button(l5.lx + 0.7, -1.5, 0.45, () => { G.mark('pendulum'); pendL.goal = 1; pend.release(); });
  keep.push([...W(pxl, 0), 3.0]);
  // 7. the lane splits round a gift box; the lid slides off and the balloons go up
  const lane = run(P.line(pxl + 0.5, 0, pxl + 5.9, 0)), e0 = last(lane), Rg = 2.7, gx = e0.lx + 4.4;
  const [fa, fb] = P.fork(0, 0, -PI / 2), garms = [];
  for (const [f, sg] of [[fa, -1], [fb, 1]]) {
    const th = sg > 0 ? -PI / 2 + 0.55 : PI * 1.5 - 0.55, cz = -4.4;
    const ap = P.pose(Math.cos(th) * Rg, cz + Math.sin(th) * Rg, sg > 0 ? Math.atan2(-Math.cos(th), Math.sin(th)) : Math.atan2(Math.cos(th), -Math.sin(th)));
    const pts = P.concat(P.bezier(f, P.pose(sg * Rg, cz, -PI / 2), 0.5), P.arc(0, cz, Rg, sg > 0 ? 0 : PI, th).slice(1), P.bezier(ap, P.pose(sg * 0.3, cz - Rg - 1.0, -PI / 2 - sg * 0.35), 0.4).slice(1));
    garms.push(P.xform(pts, { rot: PI / 2, dx: e0.lx, dz: 0 }));
  }
  run(garms[0]); kit.plain(garms[1], u => color(kit.n - 8 + u * 8));
  const big = kit.domino(e0.lx + Rg + 4.4 + 1.5, 0, 0, { s: 1.3, color: '#ffd08a' });
  {
    const cw = 1.5, ch = 1.5, cols = ['#ff5d8f', '#ffd23f', '#7bdc4c', '#35c6ff', '#b57bff', '#ff9a3c'], balloons = [], [gwx, gwz] = W(gx, 0), gm = { metal: 0.4, rough: 0.4 };
    for (const [ax, az, sx, sz] of [[-cw, 0, 0.12, cw * 2], [cw, 0, 0.12, cw * 2], [0, -cw, cw * 2, 0.12], [0, cw, cw * 2, 0.12]]) { B.slab(gwx + ax, ch / 2, gwz + az, sx, ch, sz, { color: '#3a4fa8' }); B.deco(B.mesh('box', sx > 1 ? 0.5 : sx + 0.04, ch + 0.02, sz > 1 ? 0.5 : sz + 0.04, '#e9b949', { p: [gwx + ax, ch / 2, gwz + az], ...gm, cast: false })); }
    const lw = cw * 2 + 0.2;
    const lidObj = B.group(B.mesh('box', lw, 0.12, lw, '#4a62c0'), B.mesh('box', lw + 0.02, 0.14, 0.5, '#e9b949', gm), B.mesh('box', 0.5, 0.14, lw + 0.02, '#e9b949', gm), B.mesh('ball', 0.2, 0.16, 0.2, '#ffd978', { p: [0, 0.2, 0], ...gm }),
      ...[0, 1, 2, 3].map(k => B.mesh('ball', 0.36, 0.13, 0.2, '#f2c14e', { p: [Math.cos(k * PI / 2 + PI / 4) * 0.42, 0.2, Math.sin(k * PI / 2 + PI / 4) * 0.42], rot: [0, -(k * PI / 2 + PI / 4), 0], ...gm })));
    const mv = FB.v(0, 0, 3.6), lid = B.gate(gwx, ch + 0.06, gwz, lw, 0.12, lw, { obj: lidObj, move: [mv.x, 0, mv.z], dur: 0.7 });
    for (let i = 0; i < 12; i++) balloons.push(B.balloon(gwx - 0.75 + (i % 3) * 0.75, 0.45 + Math.floor(i / 9) * 0.8, gwz - 0.9 + (Math.floor(i / 3) % 3) * 0.9 + (i > 8 ? 0.4 : 0), { color: cols[i % 6], r: 0.36 }));
    const giftL = pool(gx, 0, 5, '#ffd08a', { max: 0.55 });
    big.act = () => { G.mark('balloons'); giftL.goal = 1; lid.open(); for (const b of balloons) if (!b.dead) b.rb.wakeUp(); G.audio.one('sparkle', 0.3, 1, gwx, 2, gwz); G.fx.burst(gwx, ch + 0.3, gwz, { n: 26, colors: ['#ffe2a0', '#ffffff', '#ff9ab8'], speed: 3.4, up: 4.5, size: 0.14, life: 1.1, grav: 4, kind: 4 }); };
    keep.push([gwx, gwz, 3.2], [...W(gx, 4.2), 2.2]);
  }
  const r7 = run(P.line(big.lx + 0.66, 0, big.lx + 0.66 + 1.2, 0));
  // 8. the mirror ball slides down its line (the midnight ball drop) and taps the next domino
  const zb = last(r7).lx + 0.7, zx0 = zb + 2.6, zx1 = zx0 + 11, zS = W(zx0, 0), zE = W(zx1, 0), zdir = FB.v(1, 0, 0), yS = 5.3, yE = 1.75, hang = 0.95;
  const zip = (() => {
    const len = Math.hypot(11, yS - yE), d3 = new T.Vector3(zE[0] - zS[0], yE - yS, zE[1] - zS[1]).normalize(), side = [-zdir.z, zdir.x];
    rodW([zS[0], yS, zS[1]], [zE[0], yE, zE[1]], 0.028, '#d9c9a8', { rough: 0.8 });
    for (const [p, y] of [[zS, yS], [zE, yE]]) {
      for (const sg of [-1, 1]) { const qx = p[0] + side[0] * 1.15 * sg, qz = p[1] + side[1] * 1.15 * sg; B.deco(B.mesh('cyl', 0.085, y + 0.25, 0.085, '#7f90cc', { p: [qx, (y + 0.25) / 2, qz], rough: 0.6 })); B.deco(B.mesh('cyl', 0.3, 0.12, 0.3, '#7f90cc', { p: [qx, 0.06, qz], rough: 0.6 })); B.deco(B.mesh('ball', 0.15, 0.15, 0.15, '#e9b949', { p: [qx, y + 0.38, qz], metal: 0.7, rough: 0.3 })); }
      rodW([p[0] - side[0] * 1.25, y + 0.14, p[1] - side[1] * 1.25], [p[0] + side[0] * 1.25, y + 0.14, p[1] + side[1] * 1.25], 0.06, '#7f90cc', { cast: true });
    }
    const mat = new T.MeshStandardMaterial({ color: '#f4f7ff', emissive: '#9fbcff', emissiveIntensity: 0.6, roughness: 0.16, metalness: 0.45, flatShading: true });
    const body = new T.Mesh(new T.IcosahedronGeometry(1, 2), mat); body.scale.setScalar(0.44); body.position.y = -hang; body.castShadow = true;
    const car = B.group(body, B.mesh('cyl', 0.47, 0.035, 0.47, '#e9b949', { p: [0, -hang, 0], metal: 0.6, rough: 0.35, cast: false }), B.mesh('cyl', 0.16, 0.1, 0.16, '#e9b949', { p: [0, -hang + 0.45, 0], metal: 0.6, rough: 0.35 }),
      B.mesh('cyl', 0.016, hang - 0.45, 0.016, '#e9d8b0', { p: [0, -(hang - 0.45) / 2, 0], cast: false }), B.mesh('cone', 0.09, 0.3, 0.09, '#e9b949', { p: [0, -hang - 0.58, 0], rot: [PI, 0, 0], cast: false, metal: 0.6, rough: 0.35 }));
    B.deco(car);
    const Z = { s: 0, v: 0, run: false, done: false, sw: 0, swv: 0, target: null }, axis = new T.Vector3(side[0], 0, side[1]), glow = pool(zx0, 0, 3.2, '#cfe0ff', { max: 0.5, y: 0.04 }), endL = pool(zx1, 0, 3.6, '#cfe0ff', { max: 0.5 });
    const put = () => { const u = Z.s / len; car.position.set(zS[0] + (zE[0] - zS[0]) * u, yS + (yE - yS) * u, zS[1] + (zE[1] - zS[1]) * u); car.quaternion.setFromAxisAngle(axis, Z.sw); glow.m.position.set(car.position.x, 0.04, car.position.z); };
    put();
    B.onStep(h => {
      if (!Z.run) return;
      Z.v = Math.min(11.5, Z.v + 6.5 * h); Z.s += Z.v * h; G.lastAct = G.simT;
      if (Z.s >= len) {
        Z.s = len; Z.run = false; Z.done = true; Z.swv = 5; endL.goal = 1;
        if (Z.target) G.pushEnt(Z.target, V(zdir.x, 0, zdir.z), 1.15);
        G.audio.one('tick', 0.9, 0.6, zE[0], 1, zE[1]); G.audio.note(77, 'bell', 0.4, zE[0], 1, zE[1]); G.fx.ring(zE[0], 0.05, zE[1], '#cfe0ff', 1.6); G.mark('zipEnd');
      }
      G.trackAt(car.position.x, car.position.y - hang, car.position.z);
    });
    B.onFrame(dt => {
      if (!Z.run && !Z.done) return;
      const goal = Z.run ? 0.3 : 0; Z.swv += ((goal - Z.sw) * 30 - Z.swv * 2.2) * dt; Z.sw += Z.swv * dt; put(); body.rotation.y += dt * (Z.run ? 5 : 1.2);
      if (Z.run && Math.random() < dt * 14) G.fx.emit(car.position.x, car.position.y - hang - 0.5, car.position.z, (Math.random() - 0.5), 0.4, (Math.random() - 0.5), Math.random() < 0.5 ? '#ffffff' : '#cfe0ff', 0.09, 0.7, 2, 1, 4);
    });
    Z.go = () => { if (Z.run || Z.done) return; Z.run = true; glow.goal = 1; G.mark('zip'); G.audio.one('whoosh', 0.3, 1.4, zS[0], 4, zS[1]); };
    return Z;
  })();
  kit.button(zb, 0, 0.5, () => zip.go());
  keep.push([...zS, 1.8], [...zE, 1.8]);
  // 9. music bars: two rows of lights jump beside the run, like the front of a loudspeaker
  const x6 = zx1 + 0.8, r6 = run(ess(x6, 0, x6 + 15.6, 0, 1.0)), bars = [];
  for (let i = 0; i < 12; i++) for (const sg of [-1, 1]) {
    const lx = x6 + 1.4 + i * 1.15, c = new T.Color().setHSL(0.52 + i * 0.035, 0.85, 0.6), m = lit(c), b = add('box', 0.7, 1, 0.7, null, [lx, 0.15, sg * 3.7], { mat: m }); b.scale.y = 0.3; bars.push({ b, m, v: 0, i }); box(lx, 0.06, sg * 3.7, 1.0, 0.12, 1.0, '#1c2656');
  }
  r6.forEach((e, k) => { e.act = () => { const at = k / r6.length * 12; for (const q of bars) q.v = Math.max(q.v, 1.15 - Math.abs(q.i - at) * 0.24 + (((k * 7 + q.i * 5) % 10) - 5) * 0.05); if (k === 0) G.mark('bars'); }; });
  B.onFrame(dt => { for (const q of bars) { q.v = Math.max(q.lit ? 0.35 : 0, q.v - dt * 1.3); const hgt = 0.3 + Math.max(0, q.v) * 3; q.b.scale.y += (hgt - q.b.scale.y) * Math.min(1, dt * 16); q.b.position.y = 0.12 + q.b.scale.y / 2; q.m.emissiveIntensity = 0.05 + q.v * 1.3; } });
  zip.target = r6[0]; def.bars = bars;
  // 10. party poppers: the run snakes across the room and a popper goes off at every tube
  const gap = 2.1, Rp = gap / 2, wA = 2.75, xe6 = last(r6).lx + 0.6, toAl = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40; toAl.push([xe6 + 5.4 * u, -wA * u * u * (3 - 2 * u)]); }
  const xa = last(run(toAl)).lx + 0.6, alley = [[xa, -wA], ...P.arc(xa, -wA + Rp, Rp, -PI / 2, 0).slice(1)];
  for (let i = 0, ax = xa + Rp, dir = 1; i < 3; i++, ax += gap, dir = -dir) alley.push([ax, dir * (wA - Rp)], ...P.arc(ax + Rp, dir * (wA - Rp), Rp, PI, PI - dir * (i < 2 ? PI : PI / 2)).slice(1));
  const al = run(alley), popC = ['#ff5a7a', '#ffd08a', '#5fe0b0', '#6fb4ff']; let tube = 0;
  al.forEach((e, i) => {
    if (i % 3 !== 1 || Math.abs(Math.cos(e.h - FB.th)) > 0.25) return;
    const k = tube++, lx = e.lx - 0.95, lz = e.lz, [tx, tz] = W(lx, lz), tc = popC[k % 4];
    B.deco(B.mesh('cone', 0.34, 0.9, 0.34, tc, { p: [tx, 0.45, tz], rot: [PI, 0, 0] })); B.deco(B.mesh('cyl', 0.35, 0.07, 0.35, '#fff3d0', { p: [tx, 0.88, tz], cast: false })); B.deco(B.mesh('cyl', 0.2, 0.05, 0.2, '#e9b949', { p: [tx, 0.5, tz], metal: 0.6, rough: 0.35, cast: false }));
    const L = pool(lx, lz, 2.6, tc, { max: 0.4, y: 0.035 });
    e.act = () => { L.goal = 1; if (k === 0) G.mark('poppers'); G.fx.confetti(tx, 1.0, tz, { n: 38, speed: 10.5, spread: 0.42, life: 2.4 }); G.audio.one('pop', 0.42, 1.1 + Math.random() * 0.6, tx, 1, tz); G.audio.one('sparkle', 0.1, 1.3, tx, 2, tz); };
  });
  // 11. the last run is measured so that the tune's last note sounds on the last domino before the picture
  const Wf = 29, Hf = 39, dz = 0.56, dx = 0.5, z0 = (Wf - 1) * dz / 2, q = 0.354, ang = 0.66, ca = Math.cos(ang), sa = Math.sin(ang), Rr = 1.5, R2 = 1.2, Rb = 1.3, zs = z0 + 1.2;
  const armAt = Sx => {
    const A1 = [Sx + 0.5 * ca, 0.5 * sa], A2 = [Sx + 1.2 * ca, 1.2 * sa], Cc = [A2[0] - Rr * sa, A2[1] + Rr * ca], xL = Cc[0] + Rr, x0 = xL + 2.0, xF = x0 + (Hf - 1) * dx + 0.52, xc2 = xF + q - 0.707 * Rb, zc2 = z0 + q + 0.707 * Rb;
    return { x0, xF, arm: P.concat([A1, A2], P.arc(Cc[0], Cc[1], Rr, ang - PI / 2, 0), [[xL, zs - R2]], P.arc(xL + R2, zs - R2, R2, PI, PI / 2), [[xc2 - 3.8, zs]], P.bezier(P.pose(xc2 - 3.8, zs, 0), P.pose(xc2, zc2 + Rb, 0), 0.45).slice(1), P.arc(xc2, zc2, Rb, PI / 2, -PI / 4).slice(1)) };
  };
  const count = pts => P.resample(pts, 0.6, { fit: true }).length, TUNE = ALS.notes.reduce((n, v) => n + v[1], 0) * 3;
  const xs8 = last(al).lx + 0.6, n8 = Math.max(9, TUNE - kit.n - 6 - count(armAt(0).arm)); let L8 = (n8 - 1) * 0.57, p8;
  for (let i = 0; i < 12; i++) { p8 = ess(xs8, wA, xs8 + L8, 0, L8 > 9 ? 0.9 : 0, Math.max(1, Math.round(L8 / 12))); const c = count(p8); if (c === n8) break; L8 += (n8 - c) * 0.45; }
  const r8 = run(p8), Sx = last(r8).lx + 0.6 + 5 * 0.6, lead2 = run(P.line(last(r8).lx + 0.6, 0, Sx, 0)), { x0, xF, arm } = armAt(Sx);
  // 12. the curtain draws back a little before the chain gets there: the balcony and the city
  const xc = Sx - 7.2, half = 6.2, folds = [], cloth = kit.mat('curtain', { color: '#5668a8', roughness: 0.95 });
  for (const sg of [-1, 1]) for (let i = 0; i < 9; i++) { const m = add('cyl', 0.34, 4.7, 0.42, null, [xc, 2.4, sg * (0.35 + i * 0.7)], { mat: cloth }); folds.push({ m, sg, i }); }
  const openCurtain = () => { G.mark('curtain'); G.audio.one('whoosh', 0.45, 0.6, ...W(xc, 0)); kit.tween(1.5, u => { const e = ease(u); for (const f of folds) { const z = f.sg * ((0.35 + f.i * 0.7) * (1 - e) + (half - 1.9 + f.i * 0.21) * e), p = W(xc, z); f.m.position.set(p[0], 2.4, p[1]); } }); };
  { const trig = [...al, ...r8].find(e => e.lx > xc - 14) || al[0], f0 = trig.act; trig.act = () => { if (f0) f0(); openCurtain(); }; }
  // 13. out on the balcony: a fork, two arms that race up both sides of the field, and the picture.
  // The field falls back towards the viewer from its far edge, so the faces that carry the picture stay hidden until then.
  run(arm); def.tune = [kit.n, TUNE]; kit.plain(arm.map(([ax, az]) => [ax, -az]), u => color(kit.n + u * 40));
  const pic = picture(T, Wf, Hf);
  for (let col = 0; col < Wf; col++) for (let row = 0; row < Hf; row++) kit.domino(x0 + row * dx, z0 - col * dz, PI, { color: '#dfe6f5', color2: pic[Hf - 1 - row][Wf - 1 - col] }).field = true;
  const bell = d => 53 + 12 * Math.floor(d / 5) + PENTA[d % 5];
  const whole = FB.box({ x0: Sx - 2.4, x1: xF + 1.6, z0: -z0 - 3.0, z1: z0 + 3.0, ymax: 1 }), tight = FB.box({ x0: x0 - 1.9, x1: xF + 0.9, z0: -z0 - 1.55, z1: z0 + 1.55, ymax: 1 }), fc = W((x0 + xF) / 2, 0);
  def.field = { cx: fc[0], cz: fc[1], hx: Wf * dz / 2, hz: Hf * dx / 2 }; def.fin = false;
  // Two rows of feeders run in from the far corners and meet at the middle column, which has no feeder of its own
  for (let k = 0; k < (Wf - 1) / 2; k++) {
    const a = kit.domino(xF, z0 - k * dz, -PI * 0.75, { color: '#ffcf6b' }), b = kit.domino(xF, -z0 + k * dz, PI * 0.75, { color: '#ffcf6b' });
    if (k % 3 === 0) { a.note = bell(k / 3 + 2); b.note = bell(k / 3); a.timbre = b.timbre = 'bell'; }
    if (k === 0) a.act = () => { G.slowFx = 0.66; G.mark('reveal'); G.cam.over.box = tight; G.cam.over.t.set((tight.x0 + tight.x1) / 2, 0, (tight.z0 + tight.z1) / 2); };
  }
  // at the fork the camera rises to look straight down on the whole field, and waits there
  lead2[0].act = () => {
    const c = G.cam, port = G.vw < G.vh * 0.8, short = G.vh < 560;
    c.cfg.follow = false; c.cfg.runPitch = c.cfg.topPitch = 1.47; c.cfg.vfrac = short ? 0.84 : port ? 0.64 : 0.62; G.liftGoal = short ? 0.02 : port ? 0.045 : 0.1;
    c.over.box = whole; c.over.t.set((whole.x0 + whole.x1) / 2, 0, (whole.z0 + whole.z1) / 2); c.gyaw = c.cfg.yaw = c.cfg.yawGoal; G.mark('rise'); def.wait();
  };
  const show = scenery(kit, B, G, { FA, FB, ox, sX, yB, xc, half, xF, x0, zr: z0, pool, lit, x2, keep, drums: xl, side: [tx0, tx1, zD], gift: gx, zip: [zx0, zx1] });
  def.party = show.party; def.wait = show.wait;
  kit.F = FB;
  const bz1 = xF + 8, bx1 = ox + 12; return { bounds: { cx: bx1 / 2, cz: bz1 / 2, r: Math.hypot(bx1, bz1) / 2, x0: -6, x1: bx1, z0: -9, z1: bz1, ymax: 4 } };
}

// The dark flat: one long child's room and study, a corner, the living room, the balcony over the city.
function scenery(kit, B, G, A) {
  const { T, add, box, plane } = kit, HW = 9.2, WH = 2.9, { FA, FB, ox, pool, lit } = A, R = Math.random, TAU = Math.PI * 2;
  const doms = G.ents.filter(e => e.kind === G.K.DOMINO || e.ptype === 'kinematic'), taken = [];
  const lane = A.keep;   // gadgets that are not dominoes: [world x, world z, radius]
  const free = (x, z, r) => { const [wx, wz] = kit.W(x, z); return doms.every(e => Math.hypot(e.x - wx, e.z - wz) > r + 0.8) && lane.every(p => Math.hypot(p[0] - wx, p[1] - wz) > r + p[2]) && taken.every(t => Math.hypot(t[0] - wx, t[1] - wz) > r + t[2]); };
  const put = (x, z, r, fn) => { if (free(x, z, r)) { taken.push([...kit.W(x, z), r]); fn(x, z); return true; } return false; };
  const oak = tex(T, 'nightOak', 1024, 1024, boards(['#5a6288', '#646d96', '#525a80', '#5e6790'], 'rgba(14,18,44,0.6)', 7), true), WALL = '#46548f', CAP = '#7f90cc', NAVY = '#33407a', WOOD = '#6a6f9c';
  const wall = (x0, z0, x1, z1) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lx = Math.abs(x1 - x0) + 0.3, lz = Math.abs(z1 - z0) + 0.3; box(cx, WH / 2, cz, lx, WH, lz, WALL); box(cx, WH + 0.05, cz, lx + 0.1, 0.12, lz + 0.1, CAP); };
  const lamp = (x, z, s = 1, c = '#ffb65c', near = 9) => { const m = lit(c, '#ffe6c0'); add('cyl', 0.34 * s, 0.1, 0.34 * s, NAVY, [x, 0.05, z]); add('cyl', 0.05 * s, 1.5 * s, 0.05 * s, '#c7d2f2', [x, 0.75 * s, z]); add('cyl', 0.5 * s, 0.7 * s, 0.5 * s, null, [x, 1.75 * s, z], { mat: m, cast: false }); pool(x, z, 5 * s, c, { near, mat: m, max: 0.5, glow: 1.5 }); };
  const globe = (x, z, c = '#ffb65c', near = 7) => { const m = lit(c, '#fff0d8'); add('ball', 0.36, 0.36, 0.36, null, [x, 0.38, z], { mat: m }); pool(x, z, 3, c, { near, mat: m, max: 0.5 }); };
  const plant = (x, z, s = 1) => { add('cyl', 0.6 * s, 0.9 * s, 0.6 * s, '#8a94c4', [x, 0.45 * s, z]); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 0.3 + (i % 3) * 0.18; add('ball', 0.16 * s, 0.75 * s, 0.32 * s, ['#3f8a78', '#4a9a80', '#357868'][i % 3], [x + Math.cos(a) * q * s, 1.45 * s, z + Math.sin(a) * q * s], { rot: [Math.sin(a) * 0.5, -a, -Math.cos(a) * 0.5], rough: 0.8 }); } };
  const frames = (x, z, n) => { for (let i = 0; i < n; i++) box(x + i * 2.2, 1.7, z, 1.6, 1.3, 0.1, ['#ffcf8a', '#8fd0ff', '#c0a8ff'][i % 3]); };

  // ---- leg 1 ----
  kit.F = FA; const xR = ox + HW;
  plane((xR - 7) / 2, 0, 0, xR + 7, HW * 2, oak, { tile: 14, rough: 0.55 });
  wall(-7, -HW, xR, -HW); wall(-7, HW, ox - HW, HW); wall(-7, -HW, -7, HW);
  // the loft bed: posts, a mattress edge, pillow, blanket, a rail; a play corner below
  for (const x of [-2.1, A.sX - 0.3]) for (const z of [-3.1, 3.1]) add('cyl', 0.17, A.yB + 1.1, 0.17, '#8fa2da', [x, (A.yB + 1.1) / 2, z]);
  for (const z of [-3.2, 3.2]) { box((A.sX - 2.4) / 2, A.yB + 0.95, z, A.sX + 2.2, 0.14, 0.14, '#8fa2da'); }
  plane((A.sX - 2.4) / 2, A.yB + 0.012, 0, A.sX + 2.2, 6.2, tex(T, 'quilt', 512, 320, (g, w, h) => { g.fillStyle = '#4d62ac'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, q = 4 + R() * 9; g.fillStyle = i % 3 ? '#cdd9ff' : '#ffd98a'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, r = k % 2 ? q * 0.45 : q; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); } }), { rough: 0.95 });
  box(-1.4, A.yB + 0.25, -1.9, 1.3, 0.42, 2.0, '#dfe6ff', 0.1); add('ball', 0.45, 0.55, 0.4, '#c08a5a', [-1.2, A.yB + 0.55, 1.6], { rough: 0.95 }); add('ball', 0.34, 0.32, 0.32, '#c08a5a', [-1.2, A.yB + 1.25, 1.6], { rough: 0.95 }); for (const s of [-1, 1]) add('ball', 0.12, 0.13, 0.1, '#c08a5a', [-1.2, A.yB + 1.55, 1.6 + s * 0.23], { rough: 0.95 });
  { const m = lit('#ffc46a', '#fff0d0'); m.emissiveIntensity = 1.3; add('ball', 0.34, 0.34, 0.34, null, [2.5, A.yB + 0.36, 2.4], { mat: m }); }
  const table = (x, z, w, d, h, c) => { box(x, h, z, w, 0.18, d, c); for (const a of [-1, 1]) for (const b of [-1, 1]) add('cyl', 0.12, h, 0.12, c, [x + a * (w / 2 - 0.3), h / 2, z + b * (d / 2 - 0.3)]); };
  put(17, -7, 2.0, (x, z) => { for (const u of [-1.1, 1.1]) table(x + u, z, 2.1, 2.6, 2.1, WOOD); add('ball', 0.62, 0.62, 0.62, '#4f8ad0', [x - 1.2, 3.0, z], { rough: 0.35 }); add('torus', 0.72, 0.72, 0.5, '#e9b45a', [x - 1.2, 3.0, z], { rot: [0.3, 0.5, 0], metal: 0.5 }); box(x + 1, 2.3, z, 1.3, 0.14, 0.9, '#ff9a7a', 0.2); });
  put(24, -6.9, 1.4, (x, z) => { for (let i = 0; i < 6; i++) box(x - 0.8 + (i % 3) * 0.8, 0.35 + (i > 2 ? 0.7 : 0), z, 0.68, 0.68, 0.68, ['#ff8a7a', '#ffd06a', '#6fd0b0', '#7fa8ff', '#c79bff', '#ffb0c8'][i], i * 0.3); });
  put(20, 6.6, 1.5, (x, z) => { box(x, 0.5, z, 2.4, 1.0, 1.7, '#7a86c0'); for (let i = 0; i < 5; i++) add('ball', 0.4, 0.4, 0.4, ['#ff8a7a', '#ffd06a', '#6fd0b0', '#7fa8ff'][i % 4], [x - 0.7 + (i % 3) * 0.65, 1.15, z - 0.35 + (i % 2) * 0.7]); });
  put(13, 6.2, 1.3, (x, z) => { for (const q of [[1.1, '#ff8a7a', 0.25], [0.9, '#ffd06a', 0.7], [0.7, '#6fd0b0', 1.12], [0.48, '#7fa8ff', 1.5]]) add('torus', q[0] * 0.8, q[0] * 0.8, 2.6, q[1], [x, q[2], z], { rot: [PI / 2, 0, 0], rough: 0.4 }); });
  put(28, 6.6, 1.4, (x, z) => { add('ball', 1.3, 0.75, 1.3, '#6a7cc4', [x, 0.6, z], { rough: 0.95 }); });
  for (const [x, z] of [[12, -6.4], [33.5, -6.6], [34, 6.8], [49, 7.0], [58, -7.2]]) put(x, z, 0.8, (a, b) => lamp(a, b));
  for (const [x, z] of [[21, 4.4], [27, -4.6], [40, -5.4], [44, 3.6], [55, 7.2]]) put(x, z, 0.6, (a, b) => globe(a, b, '#ffc27a'));
  for (const x of [30.5, 45, 52]) put(x, -8, 1.3, (a, z) => { box(a, 1.25, z, 4, 2.5, 1.4, WOOD); for (let s = 0; s < 2; s++) for (let i = 0; i < 8; i++) box(a - 1.65 + i * 0.47, 0.7 + s * 1.15, z + 0.68, 0.36, 0.9 - (i * 3 % 4) * 0.08, 0.14, ['#ff9a8a', '#ffd48a', '#8fd6c0', '#8fb0ff', '#c9b0ff'][(i * 2 + s) % 5]); });
  for (const [x, z] of [[41.5, 7.4], [62, 7.4], [xR - 2, -7.2]]) put(x, z, 1.2, plant);
  frames(36, -HW + 0.25, 3); frames(58, -HW + 0.25, 4);
  // the far half of the room, round the drums, the sideboard and the marble track
  for (const [x, z] of [[70, 6.8], [86, -7.4], [99, 7.0]]) put(x, z, 0.8, (a, b) => lamp(a, b));
  for (const [x, z] of [[66, 2.6], [77, 5.4], [90, 5.8], [95, -5.4], [101, -3.6], [63, -2.4]]) put(x, z, 0.6, (a, b) => globe(a, b, '#ffc27a'));
  for (const [x, z] of [[80, 7.6], [104, 7.4], [90, -7.6]]) put(x, z, 1.2, plant);
  put(73, 7.2, 1.4, (x, z) => { for (let i = 0; i < 6; i++) box(x - 0.8 + (i % 3) * 0.8, 0.35 + (i > 2 ? 0.7 : 0), z, 0.68, 0.68, 0.68, ['#ff8a7a', '#ffd06a', '#6fd0b0', '#7fa8ff', '#c79bff', '#ffb0c8'][i], i * 0.3); });
  put(85, 7.0, 1.5, (x, z) => { box(x, 0.5, z, 2.4, 1.0, 1.7, '#7a86c0'); for (let i = 0; i < 5; i++) add('ball', 0.4, 0.4, 0.4, ['#ff8a7a', '#ffd06a', '#6fd0b0', '#7fa8ff'][i % 4], [x - 0.7 + (i % 3) * 0.65, 1.15, z - 0.35 + (i % 2) * 0.7]); });
  put(94, 6.8, 1.4, (x, z) => { add('ball', 1.3, 0.75, 1.3, '#6a7cc4', [x, 0.6, z], { rough: 0.95 }); });
  // on the sideboard, behind the run: a lamp, books, a globe
  { const [t0, t1, zs] = A.side, yT = 3.0, zb = zs - 1.25, m = lit('#ffc46a', '#ffe6c0'); m.emissiveIntensity = 0.9;
    add('cyl', 0.3, 0.08, 0.3, NAVY, [t0 + 3.4, yT + 0.04, zb]); add('cyl', 0.04, 0.7, 0.04, '#c7d2f2', [t0 + 3.4, yT + 0.4, zb]); add('cyl', 0.42, 0.5, 0.42, null, [t0 + 3.4, yT + 0.95, zb], { mat: m, cast: false });
    for (let i = 0; i < 3; i++) box(t0 + 6.2, yT + 0.09 + i * 0.18, zb, 1.1 - i * 0.12, 0.17, 0.8, ['#ff9a8a', '#8fd6c0', '#ffd48a'][i], 0.15 * (i - 1));
    add('ball', 0.42, 0.42, 0.42, '#4f8ad0', [t0 + 8.6, yT + 0.62, zb], { rough: 0.35 }); add('cyl', 0.24, 0.2, 0.24, '#e9b45a', [t0 + 8.6, yT + 0.1, zb], { metal: 0.5 }); }
  plane(A.drums + 5.5, 0.008, A.side[2], 15, 5.4, tex(T, 'rugB', 512, 512, (g, s) => { g.clearRect(0, 0, s, s); [['#7f90d8', 0.98], ['#3d4c92', 0.93], ['#55b0c8', 0.66], ['#3d4c92', 0.62], ['#ffcf8a', 0.3], ['#3d4c92', 0.26]].forEach(([c, r]) => { g.fillStyle = c; g.beginPath(); g.arc(s / 2, s / 2, s / 2 * r, 0, 7); g.fill(); }); }), { alpha: true, rough: 0.95 });

  // ---- leg 2 ----
  kit.F = FB; const zc = A.xc, end = A.xF + 7;
  plane((HW + zc) / 2, 0, 0, zc - HW, HW * 2, oak, { tile: 14, rough: 0.55 });
  wall(-HW, -HW, zc, -HW); wall(HW, HW, zc, HW);
  for (const sg of [-1, 1]) wall(zc, sg * A.half, zc, sg * HW); box(zc, 4.85, 0, 0.2, 0.2, A.half * 2 + 0.8, '#c7d2f2');
  const cloth = kit.mat('sofaB', { color: '#5f74bd', roughness: 0.95 });
  const sofa = (x, z, sg) => { for (const [y, dz, h, d] of [[0.7, 0, 1.4, 2.8], [1.5, sg * 1.3, 2.2, 0.7]]) add('box', 7, h, d, null, [x, y, z + dz], { mat: cloth }); for (const s of [-1, 1]) add('box', 0.7, 1.9, 3.1, null, [x + s * 3.6, 0.95, z + sg * 0.1], { mat: cloth }); for (const [u, c] of [[-2, '#ffc27a'], [2.1, '#8fd6e8']]) add('box', 1.2, 1.1, 0.4, c, [x + u, 1.8, z + sg * 0.7], { rot: [sg * 0.3, 0.2 * u, 0], rough: 0.95 }); };
  const v = Rng(A); put(v + 6, 7.0, 0.5, (x, z) => sofa(x, z, 1)); put(v + 6.5, -8.2, 0.5, (x, z) => { box(x, 0.6, z, 7.5, 1.2, 1.4, WOOD); box(x, 2.5, z - 0.2, 5.8, 2.8, 0.2, '#0c1230'); const m = lit('#6fb4ff', '#1a2a5a'); add('box', 5.5, 2.5, 0.06, null, [x, 2.5, z - 0.07], { mat: m, cast: false }); pool(x, z + 2, 5, '#6fb4ff', { near: 9, mat: m, max: 0.35, glow: 0.7 }); });
  for (const [x, z] of [[v + 0.3, 7.4], [v + 13.5, -7.2], [v + 21, 7.2], [zc - 3, -7.4]]) put(x, z, 0.8, (a, b) => lamp(a, b, 1.15));
  for (const [x, z] of [[13, 7.4], [29, -7.6], [43, 7.5]]) put(x, z, 0.8, (a, b) => lamp(a, b, 1.15));
  for (const [x, z] of [[20, -5.8], [25, 6.4], [36, -6.2], [40, 5.6], [12, -4.6]]) put(x, z, 0.7, (a, b) => globe(a, b)); for (const [x, z] of [[17, -7.6], [34, 7.6], [47, -7.6]]) put(x, z, 1.2, plant);
  put(24, -8.0, 1.4, (x, z) => { table(x, z, 2.6, 1.6, 1.9, WOOD); for (const [u, c, hh] of [[-0.7, '#3f8a78', 0.8], [-0.2, '#e9b45a', 0.6], [0.5, '#dfe6ff', 0.4], [0.9, '#dfe6ff', 0.4]]) add('cyl', 0.16, hh, 0.16, c, [x + u, 2.0 + hh / 2, z], { rough: 0.3 }); });
  for (const [x, z] of [[v - 5, -6.6], [v - 2, 5.6], [v + 17.5, -6.4], [v + 26, -6.4]]) put(x, z, 0.7, (a, b) => globe(a, b)); for (const [x, z] of [[v - 6, 6.6], [v + 28, 6.6], [v + 0, -7.4]]) put(x, z, 1.2, plant);
  // the balcony
  const deck = tex(T, 'deckB', 512, 512, (g, s) => { g.fillStyle = '#46507c'; g.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#566294' : '#4e598a'; g.fillRect(i * s / 4 + 2, j * s / 4 + 2, s / 4 - 4, s / 4 - 4); } }, true), BW = 11.5;
  plane((zc + end) / 2, 0, 0, end - zc, BW * 2, deck, { tile: 8, rough: 0.5 }); box((zc + end) / 2, -0.8, 0, end - zc, 1.5, BW * 2, '#2a3468');
  for (const z of [-BW, BW]) { box((zc + end) / 2, 2.2, z, end - zc, 0.16, 0.2, CAP); for (let x = zc + 0.5; x < end; x += 1.3) box(x, 1.1, z, 0.09, 2.2, 0.09, '#5c6db0'); }
  box(end, 2.2, 0, 0.2, 0.16, BW * 2, CAP); for (let z = -BW; z <= BW; z += 1.3) box(end, 1.1, z, 0.09, 2.2, 0.09, '#5c6db0');
  // the picture's board: midnight blue, with a narrow frame that carries a row of bulbs like a theatre sign
  const bx0 = A.x0 - 1.55, bx1 = A.xF + 1.05, bz = A.zr + 0.78, band = 0.35, bw = bx1 - bx0, bd = bz * 2;
  plane((bx0 + bx1) / 2, 0.012, 0, bw, bd, tex(T, 'boardC', 1024, 832, (g, w, h) => {
    const mx = w / bw, mz = h / bd, bxp = band * mx, bzp = band * mz; g.fillStyle = '#0b1030'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2760'; g.fillRect(0, 0, w, bzp); g.fillRect(0, h - bzp, w, bzp); g.fillRect(0, 0, bxp, h); g.fillRect(w - bxp, 0, bxp, h);
    g.strokeStyle = '#e9b949'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); g.lineWidth = 2; g.strokeStyle = '#c99a3a'; g.strokeRect(bxp, bzp, w - bxp * 2, h - bzp * 2);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(190,205,255,${0.05 + R() * 0.12})`; g.fillRect(bxp + R() * (w - bxp * 2), bzp + R() * (h - bzp * 2), 2, 2); }
  }), { rough: 0.6 });
  const bulbs = [], bulb = (x, y, z, c, grp, r) => { const [wx, wz] = kit.W(x, z); bulbs.push({ p: [wx, y, wz], c: new T.Color(c), grp, r, k: bulbs.length }); };
  { // clockwise round the frame, so that the chase runs round the picture
    const zs = bz - band / 2, xa = bx0 + band / 2, xb = bx1 - band / 2, ring = [], step = 0.86;
    for (let z = -zs; z < zs - 0.2; z += step) ring.push([xb, z]); for (let x = xb; x > xa + 0.2; x -= step) ring.push([x, zs]);
    for (let z = zs; z > -zs + 0.2; z -= step) ring.push([xa, z]); for (let x = xa; x < xb - 0.2; x += step) ring.push([x, -zs]);
    for (const [x, z] of ring) bulb(x, 0.11, z, '#ffd890', 0, 0.125);
  }
  // strings of lights along the rails
  const strC = ['#ffd08a', '#ff8fa8', '#8fd0ff', '#ffe9b0', '#b8ffb0'];
  for (const z of [-BW, BW]) for (let x = zc + 0.6, i = 0; x < end - 0.2; x += 0.65, i++) bulb(x, 2.36 - 0.26 * Math.abs(Math.sin(i * PI / 6)), z * 0.992, strC[i % 5], 1, 0.085);
  for (let z = -BW + 0.4, i = 0; z < BW; z += 0.65, i++) bulb(end - 0.1, 2.36 - 0.26 * Math.abs(Math.sin(i * PI / 6)), z, strC[i % 5], 1, 0.085);
  // little lanterns along the way from the curtain to the fork
  for (let x = zc + 1.6; x < A.x0 - 6.4; x += 1.9) for (const sg of [-1, 1]) put(x, sg * 2.5, 0.15, (a, b) => { const m = lit('#ffc46a', '#fff0d0'); add('cyl', 0.2, 0.05, 0.2, '#3a4a86', [a, 0.025, b]); add('cyl', 0.15, 0.3, 0.15, null, [a, 0.2, b], { mat: m, cast: false }); add('cyl', 0.17, 0.04, 0.17, '#e9b949', [a, 0.37, b], { metal: 0.6, rough: 0.35, cast: false }); pool(a, b, 1.7, '#ffb65c', { near: 5.5, mat: m, max: 0.5, glow: 2.2 }); });
  // stage fountains: four beyond the far edge of the picture, two beside the fork
  const founts = [[A.xF + 3.3, -6.2], [A.xF + 3.3, -2.1], [A.xF + 3.3, 2.1], [A.xF + 3.3, 6.2], [A.x0 - 4.7, -5.6], [A.x0 - 4.7, 5.6]].map(([x, z]) => {
    add('cyl', 0.34, 0.06, 0.34, '#3a4a86', [x, 0.03, z]); add('cyl', 0.17, 0.5, 0.17, '#c7d2f2', [x, 0.3, z], { metal: 0.6, rough: 0.3 }); add('cyl', 0.2, 0.07, 0.2, '#e9b949', [x, 0.56, z], { metal: 0.6, rough: 0.35 }); return kit.W(x, z);
  });
  // gifts and a bunch of balloons at the near corners, a low table with glasses
  for (const sg of [-1, 1]) {
    const gx = zc + 5.5, gz = sg * 8.6;
    [[0, 0, 1.3, 1.0, '#4a62c0'], [1.25, -0.2 * sg, 0.9, 0.7, '#e2485a'], [0.3, 0.1 * sg, 0.7, 0.55, '#2fb89c']].forEach(([ux, uz, w, hh, c], i) => { const y = i === 2 ? 1.0 + hh / 2 : hh / 2; box(gx + ux, y, gz + uz, w, hh, w, c, i * 0.3); box(gx + ux, y, gz + uz, w + 0.03, hh + 0.03, 0.16, '#e9b949', i * 0.3); box(gx + ux, y, gz + uz, 0.16, hh + 0.03, w + 0.03, '#e9b949', i * 0.3); });
    ['#ff5d8f', '#ffd23f', '#35c6ff', '#b57bff', '#ffffff'].forEach((c, i) => { const a = i * 1.26, bx = gx + 3 + Math.cos(a) * 0.5, bzz = gz - sg * 0.3 + Math.sin(a) * 0.5, y = 3.1 + (i % 3) * 0.45; add('ball', 0.42, 0.5, 0.42, c, [bx, y, bzz], { rough: 0.25 }); add('cyl', 0.012, y - 0.3, 0.012, '#dfe6f5', [gx + 3 + Math.cos(a) * 0.25, (y - 0.3) / 2, gz - sg * 0.3 + Math.sin(a) * 0.25], { cast: false }); });
    add('cyl', 0.22, 0.3, 0.22, '#5c6db0', [gx + 3, 0.15, gz - sg * 0.3]);
  }
  const bm = new T.InstancedMesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ toneMapped: false, fog: false }), bulbs.length), M4 = new T.Matrix4(), col = new T.Color(), OFF = new T.Color('#2a3566');
  bulbs.forEach((b, i) => { M4.makeScale(b.r, b.r, b.r); M4.setPosition(...b.p); bm.setMatrixAt(i, M4); bm.setColorAt(i, OFF); }); bm.frustumCulled = false; B.deco(bm);
  let mode = 0, tM = 0, fT = -1; const nRing = bulbs.filter(b => b.grp === 0).length;
  B.onFrame(dt => {
    if (mode) {
      tM += dt;
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i]; let v;
        if (b.grp === 0) { const ph = (b.k / nRing * 4 - tM * (mode === 1 ? 0.55 : 0.9)) % 1, u = ph < 0 ? ph + 1 : ph; v = mode === 1 ? 0.06 + 0.7 * Math.max(0, 1 - u * 3.2) ** 2 : 1.35 + 0.75 * Math.max(0, 1 - u * 2.4); }
        else v = mode === 1 ? 0.22 + 0.1 * Math.sin(tM * 1.7 + b.k * 2.1) : 1.15 + 0.55 * Math.sin(tM * 2.6 + b.k * 1.9);
        bm.setColorAt(i, col.copy(b.c).multiplyScalar(v).add(OFF));
      }
      bm.instanceColor.needsUpdate = true;
    }
    if (fT >= 0) {
      fT += dt; if (fT > 8) { fT = -1; return; }
      const k = Math.min(1, fT / 0.5) * Math.min(1, (8 - fT) / 1.4), n = (G.lowQ ? 40 : 70) * dt * k;
      for (const [x, z] of founts) for (let i = Math.floor(n + R()); i > 0; i--) { const a = R() * TAU, s = 0.4 + R() * 2.3; G.fx.emit(x, 0.62, z, Math.cos(a) * s, (8 + R() * 6) * (0.55 + 0.45 * k), Math.sin(a) * s, R() < 0.22 ? '#ffffff' : R() < 0.5 ? '#ffe9b0' : '#ffc45a', 0.09 + R() * 0.07, 0.8 + R() * 0.6, 12, 0.6, R() < 0.62 ? 1 : 4); }
    }
  });
  const fcw = kit.W((A.x0 + A.xF) / 2, 0), show = {
    wait: () => { if (!mode) mode = 1; },
    party: () => {
      mode = 2; fT = 0; for (const [x, z] of founts) G.audio.one('sparkle', 0.12, 0.8, x, 1, z);
      // glints run over the picture
      for (let i = 0; i < 46; i++) G.after(0.2 + R() * 4.5, () => G.fx.emit(fcw[0] + (R() - 0.5) * A.zr * 2, 0.45, fcw[1] + (R() - 0.5) * (A.xF - A.x0), 0, 0.3, 0, '#ffffff', 0.15 + R() * 0.08, 0.6, 0, 1, 4));
    },
  };
  for (const [x, z] of [[zc + 3.5, 7.5], [zc + 4, -8], [zc + 14, 8], [zc + 13, -8.4]]) put(x, z, 1.2, (a, b) => plant(a, b, 1.1)); put(zc + 9, 7.6, 1.6, (x, z) => { table(x, z, 2.2, 2.2, 1.5, '#8a94c4'); for (const u of [-0.5, 0.4]) add('cyl', 0.2, 0.36, 0.2, '#ffcf8a', [x + u, 1.78, z]); });
  for (const sg of [-1, 1]) { const x = end - 2.4; lamp(x, sg * 8.5, 1.3, '#ffb65c', 0); }
  // the city far below
  kit.F = FA; const cx = ox * 0.7, cz = end * 0.6, n = G.lowQ ? 2600 : 5200, m = new T.InstancedMesh(new T.BoxGeometry(1, 0.1, 1), new T.MeshBasicMaterial({ fog: false, toneMapped: false }), n), M = new T.Matrix4(), c = new T.Color(), cols = ['#ffcf7a', '#ffe2b0', '#9fc4ff', '#ffb45a', '#6f9dff'];
  const base = new T.Mesh(new T.PlaneGeometry(900, 900), new T.MeshBasicMaterial({ color: '#070b20', fog: false })); base.rotation.x = -PI / 2; base.position.set(cx, -71, cz); B.deco(base);
  for (let i = 0; i < n; i++) { const street = i % 4 === 0, gx = (R() - 0.5) * 420, gz = (R() - 0.5) * 420, s = 0.35 + R() * 0.6; M.makeScale(s, 1, s); M.setPosition(cx + (street && i % 8 ? Math.round(gx / 15) * 15 : gx), -70, cz + (street && !(i % 8) ? Math.round(gz / 15) * 15 : gz)); m.setMatrixAt(i, M); m.setColorAt(i, c.set(cols[(R() * 5) | 0]).multiplyScalar(0.25 + R() * 0.7)); }
  m.frustumCulled = false; B.deco(m);
  return show;
}
const Rng = A => A.xc - 38;   // where the living room's furniture starts, along leg 2
