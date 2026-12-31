// Mechanical objects for chain reaction machines: seesaws, pendulums, hammers, trains,
// launchers, funnels, gates, portals, gravity zones, breakable glass, balloons.
import { K, RAPIER, THREE } from './engine.js';
import { hpQ, yawQ, col } from './build.js';
import { resample } from './paths.js';

const V = (x, y, z) => ({ x, y, z });
const Qo = q => ({ x: q[0], y: q[1], z: q[2], w: q[3] });

export function addGadgets(B, G) {
  G.steppers = []; G.framers = [];
  G.on('clear', () => { G.steppers = []; G.framers = []; G.preStep = null; G.sceneUpdate = null; });
  B.onStep = fn => { G.steppers.push(fn); G.preStep = h => { for (const f of G.steppers) f(h); }; };
  B.onFrame = fn => { G.framers.push(fn); G.sceneUpdate = (dt, raw) => { for (const f of G.framers) f(dt, raw); }; };
  const hinge = (a, b, anchorB = [0, 0, 0]) => G.world.createImpulseJoint(RAPIER.JointData.revolute(V(0, 0, 0), V(...anchorB), V(0, 0, 1)), a.rb, b.rb, true);
  const anchor = (x, y, z, h) => B.part(x, y, z, { type: 'fixed', q: hpQ(h), mover: false, noBounds: true });

  // Plank on a pivot. tilt > 0 raises the far (+heading) end.
  B.seesaw = (x, z, h, o = {}) => {
    const len = o.len || 5, w = o.w || 0.9, ph = o.ph || 0.7, y0 = o.y || 0, tilt = o.tilt ?? Math.asin(Math.min(0.9, (ph - 0.07) / (len / 2)));
    const g = B.group(B.mesh('box', len, 0.12, w, o.color || '#e0a85a'), B.mesh('box', 0.1, 0.3, w, '#b9793a', { p: [len / 2 - 0.05, 0.14, 0] }), B.mesh('box', 0.1, 0.3, w, '#b9793a', { p: [-len / 2 + 0.05, 0.14, 0] }));
    const e = B.part(x, y0 + ph, z, {
      q: hpQ(h, tilt), obj: g, density: o.density ?? 0.5, sound: 'wood', rad: len / 2,
      shapes: [{ box: [len / 2, 0.06, w / 2] }, { box: [0.05, 0.15, w / 2], p: [len / 2 - 0.05, 0.14, 0] }, { box: [0.05, 0.15, w / 2], p: [-len / 2 + 0.05, 0.14, 0] }],
    });
    hinge(anchor(x, y0 + ph, z, h), e);
    const f = B.mesh('cone', 0.42, ph, 0.42, '#8a6a4c', { p: [x, y0 + ph / 2 - 0.05, z] }); f.rotation.y = -h; B.deco(f);
    return e;
  };

  // Pendulum hanging from (x, y, z). angle > 0 holds the bob toward the heading; release() lets it swing.
  B.pendulum = (x, y, z, o = {}) => {
    const len = o.len || 3, r = o.r || 0.45, h = o.h || 0, ang = o.angle ?? 1.1;
    const g = B.group(B.mesh('cyl', 0.035, len, 0.035, '#d9d2c5', { p: [0, -len / 2, 0], metal: 0.6, rough: 0.3 }), B.mesh('ball', r, r, r, o.color || '#e9b949', { p: [0, -len, 0], metal: 0.9, rough: 0.25 }));
    const e = B.part(x, y, z, { type: 'fixed', q: hpQ(h, ang), obj: g, density: o.density ?? 5, shapes: [{ ball: r, p: [0, -len, 0] }], sound: 'metal', rad: len + r, size: 2.5, angDamp: 0.02 });
    hinge(anchor(x, y, z, h), e);
    e.release = () => { if (e.released) return; e.released = true; B.setType(e, 'dynamic'); e.rb.wakeUp(); };
    if (o.frame !== false) {
      const side = new THREE.Vector3(-Math.sin(h), 0, Math.cos(h)), wd = o.frameW || 1.6;
      const fc = o.frameColor || '#8a8f99', fm = o.frameColor ? { rough: 0.6 } : { metal: 0.7, rough: 0.35 }, cap = { metal: 0.7, rough: 0.3 };
      for (const s of [-1, 1]) {
        const px = x + side.x * wd * s, pz = z + side.z * wd * s;
        B.deco(B.mesh('cyl', 0.085, y + 0.1, 0.085, fc, { p: [px, (y + 0.1) / 2, pz], ...fm }));
        B.deco(B.mesh('cyl', 0.3, 0.12, 0.3, fc, { p: [px, 0.06, pz], ...fm })); B.deco(B.mesh('cyl', 0.15, 0.1, 0.15, '#e9b949', { p: [px, 0.17, pz], ...cap }));
        B.deco(B.mesh('ball', 0.15, 0.15, 0.15, '#e9b949', { p: [px, y + 0.24, pz], ...cap }));
      }
      const bar = B.mesh('cyl', 0.07, wd * 2 + 0.3, 0.07, fc, { p: [x, y, z], ...fm }); bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side); B.deco(bar);
      B.deco(B.mesh('ball', 0.11, 0.11, 0.11, '#e9b949', { p: [x, y, z], ...cap }));
    }
    return e;
  };

  // Hinged hammer standing upright at (x, z); pushed from behind it falls along the heading.
  B.hammer = (x, z, h, o = {}) => {
    const len = o.len || 2.4, y0 = o.y || 0, hr = o.head || 0.32;
    const g = B.group(B.mesh('box', len, 0.14, 0.14, '#b9793a', { p: [len / 2, 0, 0] }), B.mesh('box', hr * 1.5, hr * 2, hr * 2.2, o.color || '#5c6470', { p: [len, 0, 0], metal: 0.8, rough: 0.35 }));
    const e = B.part(x, y0 + 0.14, z, {
      q: hpQ(h, Math.PI / 2 - 0.05), obj: g, sound: 'block', rad: len + 0.5, size: 2.4,
      shapes: [{ box: [len / 2, 0.07, 0.07], p: [len / 2, 0, 0], density: 0.5 }, { box: [hr * 0.75, hr, hr * 1.1], p: [len, 0, 0], density: o.density ?? 3 }],
    });
    hinge(anchor(x, y0 + 0.14, z, h), e);
    B.deco(B.mesh('box', 0.3, 0.2, 0.5, '#8a6a4c', { p: [x, y0 + 0.1, z], rot: [0, -h, 0] }));
    return e;
  };

  // Free-spinning turnstile on a vertical axle; a rolling ball on one side swings an arm into a domino on the other.
  B.turnstile = (x, z, o = {}) => {
    const r = o.r || 1.4, y0 = (o.y || 0) + 0.55, n = o.arms || 4, a0 = o.a0 || 0, shapes = [], g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * Math.PI * 2, q = yawQ(-a);
      shapes.push({ box: [r / 2, 0.3, 0.05], p: [Math.cos(a) * r / 2, 0, Math.sin(a) * r / 2], q });
      g.add(B.mesh('box', r, 0.6, 0.1, ['#f25f5c', '#ffe066', '#70c1b3', '#4f9dde'][i % 4], { p: [Math.cos(a) * r / 2, 0, Math.sin(a) * r / 2], q }));
    }
    g.add(B.mesh('cyl', 0.16, 0.9, 0.16, '#5c6470', { metal: 0.8, rough: 0.3 }));
    const e = B.part(x, y0, z, { obj: g, shapes, density: o.density ?? 0.35, sound: 'plastic', rad: r, angDamp: 0.6 });
    const an = B.part(x, y0, z, { type: 'fixed', mover: false, noBounds: true });
    G.world.createImpulseJoint(RAPIER.JointData.revolute(V(0, 0, 0), V(0, 0, 0), V(0, 1, 0)), an.rb, e.rb, true);
    return e;
  };

  // Spring pad: any ball touching it is launched with exactly the given velocity.
  B.launcher = (x, y, z, o = {}) => {
    const r = o.r || 0.55, v = o.v || [0, 14, 0];
    const pad = B.slab(x, y + 0.06, z, r * 2, 0.12, r * 2, { color: o.color || '#ff7b54', batch: 'plat', sound: 'plastic' });
    B.deco(B.mesh('cyl', r * 0.7, 0.2, r * 0.7, '#3a3f4b', { p: [x, y - 0.02, z] }));
    const s = B.sensor(x, y + 0.3, z, r * 0.8, 0.18, r * 0.8, {
      once: false, filter: e => e.kind === K.BALL,
      onEnter: e => {
        if (G.simT - (e.lt ?? -9) < 0.5) return; e.lt = G.simT;
        e.rb.setTranslation(V(x, y + 0.14 + e.rad, z), true); e.rb.setLinvel(V(v[0], v[1], v[2]), true); e.rb.setAngvel(V(0, 0, 0), true);
        G.fx.ring(x, y + 0.15, z, '#ffb347', 1.4); G.fx.burst(x, y + 0.3, z, { n: 10, color: '#ffd9a0', speed: 2, up: 3, size: 0.1, life: 0.6 });
        G.audio.one('pop', 0.45, 1.5, x, y, z); G.lastAct = G.simT;
        if (o.onLaunch) o.onLaunch(e);
      },
    });
    s.pad = pad;
    return s;
  };

  // Funnel made of slanted plates; balls spiral in and drop through the hole at (x, z).
  B.funnel = (x, y, z, o = {}) => {
    const rt = o.rTop || 2, rb = o.rBot || 0.55, hg = o.hgt || 1.1, n = o.n || 14, rm = (rt + rb) / 2, p = Math.atan2(hg, rt - rb), L = Math.hypot(hg, rt - rb) + 0.08;
    const c0 = new THREE.Color(o.color || '#7cc6c2'), c1 = new THREE.Color(o.color2 || '#f2efe6');
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      B.slab(x + Math.cos(a) * rm, y + hg / 2, z + Math.sin(a) * rm, L, 0.1, 2 * rt * Math.tan(Math.PI / n) + 0.04, { q: hpQ(a, p), color: i % 2 ? c0 : c1, friction: 0.25, sound: 'plastic' });
    }
    if (o.legs !== false && y > 0.3) for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; B.deco(B.mesh('cyl', 0.06, y + hg, 0.06, '#8a8f99', { p: [x + Math.cos(a) * rt * 0.95, (y + hg) / 2, z + Math.sin(a) * rt * 0.95], metal: 0.6, rough: 0.4 })); }
  };

  // Round push-button; fires onPress the first time a body lands on it.
  B.button = (x, y, z, o = {}) => {
    const r = o.r || 0.5, cap = B.slab(x, y + 0.09, z, r * 1.6, 0.18, r * 1.6, { color: o.color || '#ef476f', batch: 'cyl', ghost: true, noBounds: true });
    cap.sx = r; cap.sz = r; G.writeEnt(cap);
    B.slab(x, y + 0.03, z, r * 2.5, 0.06, r * 2.5, { color: '#3a3f4b', ghost: true, noBounds: true });
    const s = B.sensor(x, y + 0.3, z, r * 0.8, 0.25, r * 0.8, {
      filter: o.filter, onEnter: e => {
        cap.y = y + 0.03; G.writeEnt(cap); G.audio.one('tick', 0.7, 0.7, x, y, z); G.fx.ring(x, y + 0.1, z, '#ff9db8', 1.3); G.lastAct = G.simT;
        if (o.onPress) o.onPress(e);
      },
    });
    return s;
  };

  // Toy train: a kinematic engine that drives along a path once go() is called.
  B.train = (pts, o = {}) => {
    const sam = resample(pts, 0.1, { fit: true }), L = sam[sam.length - 1].s, y0 = o.y || 0, speed = o.speed || 4.5, cars = o.cars ?? 2;
    const rail = resample(pts, 0.55, { fit: true });
    for (const p of rail) B.slab(p.x, y0 + 0.03, p.z, 0.16, 0.06, 1.0, { h: p.h, color: '#7a5a40', ghost: true, noBounds: true });
    for (let i = 1; i < rail.length; i++) for (const sd of [-0.32, 0.32]) {
      const a = rail[i - 1], b = rail[i], ax = a.x - Math.sin(a.h) * sd, az = a.z + Math.cos(a.h) * sd, bx = b.x - Math.sin(b.h) * sd, bz = b.z + Math.cos(b.h) * sd;
      B.slab((ax + bx) / 2, y0 + 0.08, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 0.03, 0.05, 0.06, { h: Math.atan2(bz - az, bx - ax), color: '#aab3bd', ghost: true, noBounds: true });
    }
    const mk = (i) => {
      const loco = i === 0, c = loco ? (o.color || '#e4572e') : ['#3d8bbf', '#f3a712', '#70c1b3'][(i - 1) % 3], g = new THREE.Group();
      g.add(B.mesh('box', 1.3, 0.5, 0.7, c, { p: [0, 0.45, 0] }));
      if (loco) { g.add(B.mesh('box', 0.5, 0.5, 0.7, '#2f3440', { p: [-0.4, 0.95, 0] }), B.mesh('cyl', 0.13, 0.5, 0.13, '#2f3440', { p: [0.38, 0.9, 0] }), B.mesh('box', 0.16, 0.3, 0.8, '#2f3440', { p: [0.72, 0.36, 0] })); }
      else g.add(B.mesh('box', 1.1, 0.25, 0.55, '#f2e8cf', { p: [0, 0.8, 0] }));
      for (const wx of [-0.4, 0.4]) for (const wz of [-0.36, 0.36]) { const w = B.mesh('cyl', 0.2, 0.08, 0.2, '#2f3440', { p: [wx, 0.2, wz] }); w.rotation.x = Math.PI / 2; g.add(w); }
      const sp = sam[0];
      return B.part(sp.x, y0, sp.z, { type: 'kinematic', q: yawQ(-sp.h), obj: g, shapes: [{ box: [loco ? 0.75 : 0.62, 0.3, 0.36], p: [loco ? 0.08 : 0, 0.42, 0] }], sound: 'block', rad: 1 });
    };
    const units = []; for (let i = 0; i <= cars; i++) units.push(mk(i));
    const T = { s: cars * 1.45 + 0.1, running: false, units, done: false };
    const place = (init) => units.forEach((u, i) => {
      const s = Math.max(0, Math.min(L, T.s - i * 1.45)), p = sam[Math.min(sam.length - 1, Math.round(s / L * (sam.length - 1)))], q = yawQ(-p.h);
      if (init) { u.rb.setTranslation(V(p.x, y0, p.z), false); u.rb.setRotation(Qo(q), false); u.x0 = p.x; u.z0 = p.z; u.q0 = q; }
      else { u.rb.setNextKinematicTranslation(V(p.x, y0, p.z)); u.rb.setNextKinematicRotation(Qo(q)); }
      u.x = p.x; u.y = y0; u.z = p.z; u.qx = q[0]; u.qy = q[1]; u.qz = q[2]; u.qw = q[3]; G.writeEnt(u);
      if (!init && G.recording) { (u.trk ||= [0, u.x0, y0, u.z0, ...u.q0]).push(G.simT, p.x, y0, p.z, ...q); }
    });
    place(true);
    let puff = 0;
    B.onStep(h => {
      if (!T.running) return;
      T.v = Math.min(speed, (T.v || 0) + h * 6); T.s += T.v * h; G.lastAct = G.simT; G.trackAt(units[0].x, 0.5, units[0].z);
      if (T.s >= L) { T.s = L; T.running = false; T.done = true; if (o.onArrive) o.onArrive(); }
      place(false);
      puff += h; if (puff > 0.12) { puff = 0; const u = units[0]; G.fx.emit(u.x, 1.42, u.z, (Math.random() - 0.5) * 0.3, 1.3, (Math.random() - 0.5) * 0.3, '#f6f1e8', 0.13, 0.9, -0.4, 1.4, 3); }
    });
    T.go = () => { if (!T.done && !T.running) { T.running = true; G.audio.one('whoosh', 0.25, 2.2, units[0].x, 1, units[0].z); } };
    return T;
  };

  // Drawbridge hinged at (x, y, z), raised until release().
  B.bridge = (x, y, z, h, o = {}) => {
    const len = o.len || 4, w = o.w || 1.1;
    const g = B.group(B.mesh('box', len, 0.12, w, o.color || '#c98a4b', { p: [len / 2, 0, 0] }), B.mesh('box', len, 0.22, 0.08, '#8d6b4a', { p: [len / 2, 0.14, w / 2] }), B.mesh('box', len, 0.22, 0.08, '#8d6b4a', { p: [len / 2, 0.14, -w / 2] }));
    const e = B.part(x, y, z, { type: 'fixed', q: hpQ(h, o.raise ?? 1.15), obj: g, density: 0.6, angDamp: 1.2, sound: 'wood', rad: len,
      shapes: [{ box: [len / 2, 0.06, w / 2], p: [len / 2, 0, 0] }, { box: [len / 2, 0.11, 0.04], p: [len / 2, 0.14, w / 2] }, { box: [len / 2, 0.11, 0.04], p: [len / 2, 0.14, -w / 2] }] });
    hinge(anchor(x, y, z, h), e);
    e.release = () => { if (e.released) return; e.released = true; B.setType(e, 'dynamic'); e.rb.wakeUp(); e.rb.applyTorqueImpulse(V(0, 0, 0), true); G.lastAct = G.simT; };
    return e;
  };

  // Sliding gate: a slab that glides out of the way when open() is called.
  B.gate = (x, y, z, sx, sy, sz, o = {}) => {
    const g = o.obj || B.mesh('box', sx, sy, sz, o.color || '#ef476f'), q = hpQ(o.h || 0), move = o.move || [0, sy * 1.15, 0], dur = o.dur || 0.4;
    const e = B.part(x, y, z, { type: 'kinematic', q, obj: g, shapes: [{ box: [sx / 2, sy / 2, sz / 2] }], friction: 0.3, rad: Math.max(sx, sy, sz) });
    let t = -1;
    B.onStep(h => {
      if (t < 0 || t >= 1) return;
      t = Math.min(1, t + h / dur); const k = t * t * (3 - 2 * t), px = x + move[0] * k, py = y + move[1] * k, pz = z + move[2] * k;
      e.rb.setNextKinematicTranslation(V(px, py, pz)); e.x = px; e.y = py; e.z = pz; G.writeEnt(e); G.lastAct = G.simT;
      if (G.recording) (e.trk ||= [0, x, y, z, ...q]).push(G.simT, px, py, pz, ...q);
    });
    e.open = () => { if (t < 0) { t = 0; G.audio.one('tick', 0.6, 0.6, x, y, z); } };
    return e;
  };

  B.balloon = (x, y, z, o = {}) => B.ball(x, y, z, o.r || 0.42, { color: o.color || '#ff5d8f', gscale: o.lift ?? -0.22, linDamp: 1.4, angDamp: 2, density: 0.25, restitution: 0.5, friction: 0.3, sound: 'plastic', mover: false, maxY: o.maxY || 38, sleeping: o.sleeping ?? true });

  // Linked portals. Bodies entering A (moving along its heading) continue out of B.
  B.portal = (ax, ay, az, ah, bx, by, bz, bh, o = {}) => {
    const r = o.r || 1.1, c = o.color || '#7df9ff', c2 = o.color2 || '#ff9df0', rings = [];
    const mk = (x, y, z, h, cc) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 12, 56), new THREE.MeshBasicMaterial({ color: new THREE.Color(cc).multiplyScalar(2.2) }));
      const d = new THREE.Mesh(new THREE.CircleGeometry(r * 0.96, 40), new THREE.MeshBasicMaterial({ color: cc, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      const g = B.group(m, d); g.position.set(x, y, z); g.rotation.y = -h + Math.PI / 2; B.deco(g); rings.push(d); return g;
    };
    mk(ax, ay, az, ah, c); mk(bx, by, bz, bh, c2);
    const dq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -(bh - ah)), v = new THREE.Vector3(), q = new THREE.Quaternion();
    B.sensor(ax, ay, az, 0.12, r * 0.9, r * 0.9, {
      h: ah, once: false, filter: e => e.dynamic && !e.dead,
      onEnter: e => {
        if (G.simT - (e.tpT ?? -9) < 0.6) return; e.tpT = G.simT;
        if (e.frozen) G.unfreeze(e);
        const rb = e.rb, p = rb.translation(), lv = rb.linvel(), av = rb.angvel(), rq = rb.rotation();
        G.fx.burst(p.x, p.y, p.z, { n: 14, color: c, speed: 3, size: 0.12, life: 0.6, grav: 0 });
        v.set(p.x - ax, p.y - ay, p.z - az).applyQuaternion(dq);
        const off = o.exitOffset ?? 0.25, nx = bx + v.x + Math.cos(bh) * off, ny = by + v.y, nz = bz + v.z + Math.sin(bh) * off;
        rb.setTranslation(V(nx, ny, nz), true);
        q.set(rq.x, rq.y, rq.z, rq.w).premultiply(dq); rb.setRotation(Qo([q.x, q.y, q.z, q.w]), true);
        v.set(lv.x, lv.y, lv.z).applyQuaternion(dq); rb.setLinvel(V(v.x, v.y, v.z), true);
        v.set(av.x, av.y, av.z).applyQuaternion(dq); rb.setAngvel(V(v.x, v.y, v.z), true);
        e.x = nx; e.y = ny; e.z = nz; e.recT = -1;
        if (e.trk) e.trk.push(G.simT - 0.001, p.x, p.y, p.z, rq.x, rq.y, rq.z, rq.w, G.simT, nx, ny, nz, q.x, q.y, q.z, q.w);
        G.fx.burst(nx, ny, nz, { n: 14, color: c2, speed: 3, size: 0.12, life: 0.6, grav: 0 });
        G.audio.note(84, 'bell', 0.5, nx, ny, nz); G.audio.one('whoosh', 0.2, 3, nx, ny, nz);
        G.focus(nx, ny, nz, 2.5); G.lastAct = G.simT;
        if (o.onPass) o.onPass(e);
      },
    });
    B.onFrame((dt, raw) => { const t = performance.now() / 1000; rings.forEach((d, i) => { d.material.opacity = 0.2 + 0.1 * Math.sin(t * 3 + i * 2); d.rotation.z += raw * 0.8; }); });
  };

  // Box-shaped zone that rescales gravity for bodies inside it (negative = falls upward).
  B.gravZone = (x, y, z, hx, hy, hz, o = {}) => {
    const gs = o.g ?? -1, cc = o.color || (gs < 0 ? '#b08bff' : '#7df9ff');
    const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), new THREE.MeshBasicMaterial({ color: cc, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, y, z); B.deco(m);
    const ed = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: new THREE.Color(cc).multiplyScalar(1.6), transparent: true, opacity: 0.7 })); ed.position.copy(m.position); B.deco(ed);
    B.sensor(x, y, z, hx, hy, hz, {
      once: false, filter: e => e.dynamic && !e.dead,
      onEnter: e => { if (e.frozen) G.unfreeze(e); e.zoneN = (e.zoneN || 0) + 1; e.rb.setGravityScale(gs, true); e.gscale = gs; G.lastAct = G.simT; },
      onExit: e => { if (e.dead || !e.rb) return; e.zoneN = Math.max(0, (e.zoneN || 1) - 1); if (!e.zoneN && o.sticky !== true) { e.rb.setGravityScale(o.outside ?? 1, true); e.gscale = o.outside ?? 1; } },
    });
    let acc = 0;
    B.onFrame(dt => { acc += dt; if (acc > 0.07) { acc = 0; G.fx.emit(x + (Math.random() * 2 - 1) * hx, gs < 0 ? y - hy : y + hy, z + (Math.random() * 2 - 1) * hz, 0, (gs < 0 ? 1 : -1) * (1.5 + Math.random() * 2) * Math.min(2, Math.abs(gs) + 0.3), 0, cc, 0.08, hy * 0.9, 0, 0); } });
  };

  // Decorative glass that breaks into stylised shards when struck hard enough.
  const glassMat = c => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, transparent: true, opacity: 0.5, clearcoat: 1, envMapIntensity: 2.2, side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.12 }); return m; };
  const glassCache = new Map();
  B.pane = (x, z, h, o = {}) => {
    const w = o.w || 2, hg = o.hgt || 2.4, th = o.th || 0.1, y0 = o.y || 0, c = o.color || '#8fd3ff', strength = o.strength ?? 0.9;
    if (!glassCache.has(c)) glassCache.set(c, glassMat(c));
    const mat = glassCache.get(c), mesh = B.mesh('box', th, hg, w, c, { mat });
    const e = B.part(x, y0 + hg / 2 + 0.002, z, { q: yawQ(-h), obj: mesh, shapes: [{ box: [th / 2, hg / 2, w / 2] }], density: 0.6, sound: 'glass', rad: Math.max(w, hg) / 2, friction: 0.5, mover: false });
    e.glass = true;
    e.shatter = (other) => {
      if (e.dead) return;
      const rb = e.rb, p = rb.translation(), rq = rb.rotation(), lv = rb.linvel(), q = new THREE.Quaternion(rq.x, rq.y, rq.z, rq.w);
      const ov = other && other.rb && other.dynamic ? other.rb.linvel() : V(0, 0, 0);
      G.kill(e);
      const nx = o.nx || 3, ny = o.ny || 4, P = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([(i / nx - 0.5) * w + (i > 0 && i < nx ? (Math.random() - 0.5) * w / nx * 0.6 : 0), (j / ny - 0.5) * hg + (j > 0 && j < ny ? (Math.random() - 0.5) * hg / ny * 0.6 : 0)]);
      const tri = (a, b, c2) => {
        const cz = (a[0] + b[0] + c2[0]) / 3, cy = (a[1] + b[1] + c2[1]) / 3, pts = [a, b, c2].map(t => [t[0] - cz, t[1] - cy]), hull = [], pos = [];
        for (const s of [-1, 1]) for (const t of pts) hull.push(s * th / 2, t[1], t[0]);
        const vtx = i => [hull[i * 3], hull[i * 3 + 1], hull[i * 3 + 2]], f = (i, j, k) => pos.push(...vtx(i), ...vtx(j), ...vtx(k));
        f(0, 1, 2); f(3, 5, 4); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; f(i, i + 3, j); f(j, i + 3, j + 3); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, mat); m.castShadow = true;
        const wp = new THREE.Vector3(0, cy, cz).applyQuaternion(q).add(new THREE.Vector3(p.x, p.y, p.z));
        const fr = B.part(wp.x, wp.y, wp.z, { q: [q.x, q.y, q.z, q.w], obj: m, shapes: [{ hull }], density: 0.6, sound: 'glass', sleeping: false, rad: 0.5, mover: false, noBounds: true, friction: 0.5 });
        fr.freezable = true; fr.s2 = 1; fr.x0 = 1e6;
        const out = new THREE.Vector3(0, cy, cz).applyQuaternion(q).multiplyScalar(1.2);
        fr.rb.setLinvel(V(lv.x * 0.5 + ov.x * 0.55 + out.x + (Math.random() - 0.5), lv.y * 0.5 + ov.y * 0.3 + out.y * 0.6 + Math.random() * 2, lv.z * 0.5 + ov.z * 0.55 + out.z + (Math.random() - 0.5)), true);
        fr.rb.setAngvel(V((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8), true);
      };
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = P[j * (nx + 1) + i], b = P[j * (nx + 1) + i + 1], c2 = P[(j + 1) * (nx + 1) + i], d = P[(j + 1) * (nx + 1) + i + 1];
        if (Math.random() < 0.5) { tri(a, b, d); tri(a, d, c2); } else { tri(a, b, c2); tri(b, d, c2); }
      }
      G.audio.one('shatter', 0.75, 0.85 + Math.random() * 0.3, p.x, p.y, p.z); G.audio.buzz(18);
      G.fx.burst(p.x, p.y, p.z, { n: 26, colors: ['#ffffff', c], speed: 5, size: 0.09, life: 0.9, grav: 9 });
      G.lastAct = G.simT;
      if (o.onBreak) o.onBreak(e);
    };
    e.onHit = (other, sp) => {
      if (other.kind === K.GROUND || other.glass && sp < 4) { if (other.kind === K.GROUND && sp > 5) e.shatter(other); return; }
      const m = other.rb && other.dynamic ? other.rb.mass() : 5;
      if (sp * Math.min(m, 6) > strength) e.shatter(other);
    };
    return e;
  };
}
