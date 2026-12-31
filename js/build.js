// Builder API used by scenes: dominoes, runs along paths, blocks, balls, slabs, sensors.
import { K, RAPIER, THREE, DOM } from './engine.js';
import { resample } from './paths.js';

const EV = () => RAPIER.ActiveEvents.COLLISION_EVENTS;
const _c = new THREE.Color();
export const col = c => (c == null ? null : c.isColor ? c : new THREE.Color(c));
export const yawQ = yaw => [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
// heading h (direction cos h, sin h in x/z) with pitch p (rise along the heading) and roll
export function hpQ(h, p = 0, roll = 0) {
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -h);
  if (p) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), p));
  if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), roll));
  return [q.x, q.y, q.z, q.w];
}
const Q = q => ({ x: q[0], y: q[1], z: q[2], w: q[3] });

export function makeBuilder(G) {
  const B = { G };
  G.domOrder = 0;
  G.on('clear', () => { G.domOrder = 0; });

  B.domino = (x, z, h, o = {}) => {
    const s = o.s || 1;
    let y = (o.y || 0) + DOM.H * s / 2 + 0.002, q = o.q || yawQ(-h);
    if (o.p) { x = o.p[0]; y = o.p[1]; z = o.p[2]; }
    const rbd = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(Q(q)).setSleeping(true);
    if (o.gscale !== undefined) rbd.setGravityScale(o.gscale);
    const rb = G.world.createRigidBody(rbd);
    const cd = RAPIER.ColliderDesc.cuboid(DOM.T * s / 2, DOM.H * s / 2, DOM.W * s / 2)
      .setFriction(o.friction ?? 0.3).setRestitution(0.05).setDensity(o.density ?? 1).setActiveEvents(EV());
    const c = G.world.createCollider(cd, rb);
    const bn = o.style ? 'dom:' + o.style : 'dom:main', batch = G.batch(bn);
    const e = {
      kind: K.DOMINO, rb, col: c, dynamic: true, freezable: true, batch, batchName: bn, slot: batch.add(),
      x, y, z, qx: q[0], qy: q[1], qz: q[2], qw: q[3], sx: s, sy: s, sz: s, s, s2: s * s, rad: 0.62 * s,
      x0: x, y0: y, z0: z, q0: q, t: o.t || 0, color: col(o.color), color2: col(o.color2), note: o.note,
      up: o.up, still: 0, order: G.domOrder++, mover: s >= 1.7, gscale: o.gscale, tag: o.tag, h, sndN: 0,
    };
    G.addEnt(e); G.recolor(e);
    if (o.starter) B.starter(e, o.startSign);
    return e;
  };

  B.starter = (e, sign = 1) => { e.starter = true; e.startSign = sign; G.starters.push(e); return e; };

  // Dominoes along a path. Options: spacing, s (scale), y, t0/t1 or t(u,i,p), color(u,i,p), color2, note(i,u,p), style
  B.run = (pts, o = {}) => {
    const s = o.s || 1, sam = resample(pts, (o.spacing || 0.5) * s, { fit: o.fit !== false, offset: o.offset || 0 });
    const out = [], n = sam.length, t0 = o.t0 ?? 0, t1 = o.t1 ?? t0;
    for (let i = 0; i < n; i++) {
      if ((o.skipFirst && i === 0) || (o.skipLast && i === n - 1)) continue;
      const p = sam[i], u = n > 1 ? i / (n - 1) : 0;
      out.push(B.domino(p.x, p.z, p.h, {
        s, y: (o.y || 0) + p.y, style: o.style, friction: o.friction, gscale: o.gscale, tag: o.tag,
        t: o.t ? o.t(u, i, p) : t0 + (t1 - t0) * u,
        color: typeof o.color === 'function' ? o.color(u, i, p) : o.color,
        color2: typeof o.color2 === 'function' ? o.color2(u, i, p) : o.color2,
        note: o.note ? o.note(i, u, p) : undefined,
      }));
    }
    if (o.starter && out[0]) B.starter(out[0]);
    return out;
  };

  // Static slab (platform, wall, ramp). Dimensions are full sizes.
  B.slab = (x, y, z, sx, sy, sz, o = {}) => {
    const q = o.q || yawQ(-(o.h || 0));
    const cd = RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setTranslation(x, y, z).setRotation(Q(q))
      .setFriction(o.friction ?? 0.9).setRestitution(o.restitution ?? 0).setActiveEvents(EV());
    const c = o.ghost ? null : G.world.createCollider(cd);
    const bn = o.batch || 'plat', batch = o.invisible ? null : G.batch(bn);
    const e = {
      kind: K.STATIC, col: c, dynamic: false, batch, slot: batch ? batch.add() : -1, x, y, z,
      qx: q[0], qy: q[1], qz: q[2], qw: q[3], sx, sy, sz, sound: o.sound || 'floor', noBounds: o.noBounds, q0: q, x0: x, y0: y, z0: z,
    };
    G.addEnt(e);
    if (batch) { const cc = col(o.color ?? '#d9d2c5'); batch.setColor(e.slot, cc); batch.setColor2(e.slot, cc); if (o.glow) batch.setGlow(e.slot, o.glow); }
    return e;
  };

  B.block = (x, y, z, sx, sy, sz, o = {}) => {
    const q = o.q || yawQ(-(o.h || 0));
    const rb = G.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(Q(q)).setSleeping(o.sleeping !== false));
    const c = G.world.createCollider(RAPIER.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2)
      .setFriction(o.friction ?? 0.55).setRestitution(o.restitution ?? 0.05).setDensity(o.density ?? 0.8).setActiveEvents(EV()), rb);
    const bn = o.batch || 'block', batch = G.batch(bn), sc = Math.cbrt(sx * sy * sz) / 0.45;
    const e = {
      kind: K.BLOCK, rb, col: c, dynamic: true, freezable: o.freezable !== false, batch, slot: batch.add(), x, y, z,
      qx: q[0], qy: q[1], qz: q[2], qw: q[3], sx, sy, sz, s: sc, s2: sc * sc, rad: Math.hypot(sx, sy, sz) / 2,
      x0: x, y0: y, z0: z, q0: q, still: 0, mover: o.mover ?? (sc > 2.2), sound: o.sound || 'block', sndN: 0, tag: o.tag,
    };
    G.addEnt(e);
    const cc = col(o.color ?? '#e8b04a'); batch.setColor(e.slot, cc); batch.setColor2(e.slot, cc);
    if (o.glow) batch.setGlow(e.slot, o.glow);
    return e;
  };

  B.ball = (x, y, z, r, o = {}) => {
    const rbd = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setSleeping(o.sleeping !== false)
      .setLinearDamping(o.linDamp ?? 0.03).setAngularDamping(o.angDamp ?? 0.12).setCcdEnabled(o.ccd ?? r < 0.3);
    if (o.gscale !== undefined) rbd.setGravityScale(o.gscale);
    const rb = G.world.createRigidBody(rbd);
    const c = G.world.createCollider(RAPIER.ColliderDesc.ball(r).setFriction(o.friction ?? 0.6)
      .setRestitution(o.restitution ?? 0.25).setDensity(o.density ?? 2.2).setActiveEvents(EV()), rb);
    const bn = o.batch || 'ball', batch = G.batch(bn), sc = r / 0.3;
    const e = {
      kind: K.BALL, rb, col: c, dynamic: true, freezable: !!o.freeze, batch, slot: batch.add(), x, y, z,
      qx: 0, qy: 0, qz: 0, qw: 1, sx: r, sy: r, sz: r, s: sc, s2: sc * sc, rad: r, x0: x, y0: y, z0: z, q0: [0, 0, 0, 1],
      still: 0, mover: o.mover !== false, sound: o.sound || 'marble', sndN: 0, gscale: o.gscale, tag: o.tag, maxY: o.maxY, track: o.track,
    };
    G.addEnt(e);
    const cc = col(o.color ?? '#f25f5c'); batch.setColor(e.slot, cc); batch.setColor2(e.slot, cc);
    if (o.glow) batch.setGlow(e.slot, o.glow);
    return e;
  };

  // Invisible trigger volume. onEnter(ent) fires for dynamic bodies.
  B.sensor = (x, y, z, hx, hy, hz, o = {}) => {
    const q = o.q || yawQ(-(o.h || 0));
    const c = G.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(Q(q))
      .setSensor(true).setActiveEvents(EV()));
    const e = { kind: K.SENSOR, col: c, dynamic: false, x, y, z, qx: q[0], qy: q[1], qz: q[2], qw: q[3], fired: false };
    e.onEnter = o2 => {
      if (o.filter && !o.filter(o2)) return;
      if (o.once !== false && e.fired) return;
      e.fired = true; if (o.onEnter) o.onEnter(o2, e);
    };
    if (o.onExit) e.onExit = o.onExit;
    return G.addEnt(e);
  };

  // A body with a custom Object3D and one or more colliders.
  // type: 'dynamic' | 'fixed' | 'kinematic'. shapes: [{box:[hx,hy,hz] | ball:r | cyl:[hh,r], p:[x,y,z], q:[...], density, friction, restitution}]
  B.part = (x, y, z, o = {}) => {
    const q = o.q || yawQ(-(o.h || 0)), type = o.type || 'dynamic';
    const rbd = (type === 'dynamic' ? RAPIER.RigidBodyDesc.dynamic() : type === 'fixed' ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.kinematicPositionBased())
      .setTranslation(x, y, z).setRotation(Q(q));
    if (type === 'dynamic') rbd.setSleeping(o.sleeping !== false).setLinearDamping(o.linDamp ?? 0).setAngularDamping(o.angDamp ?? 0.05);
    if (o.ccd) rbd.setCcdEnabled(true);
    const rb = G.world.createRigidBody(rbd), cols = [];
    for (const s of o.shapes || []) {
      const cd = s.box ? RAPIER.ColliderDesc.cuboid(s.box[0], s.box[1], s.box[2]) : s.ball ? RAPIER.ColliderDesc.ball(s.ball)
        : s.hull ? RAPIER.ColliderDesc.convexHull(new Float32Array(s.hull)) : RAPIER.ColliderDesc.cylinder(s.cyl[0], s.cyl[1]);
      if (s.p) cd.setTranslation(s.p[0], s.p[1], s.p[2]);
      if (s.q) cd.setRotation(Q(s.q));
      cd.setFriction(s.friction ?? o.friction ?? 0.6).setRestitution(s.restitution ?? o.restitution ?? 0.1).setDensity(s.density ?? o.density ?? 1).setActiveEvents(EV());
      if (s.sensor) cd.setSensor(true);
      cols.push(G.world.createCollider(cd, rb));
    }
    const e = {
      kind: K.PART, rb, cols, dynamic: type === 'dynamic', ptype: type, obj: o.obj || null, x, y, z, qx: q[0], qy: q[1], qz: q[2], qw: q[3],
      sx: 1, sy: o.height || 1, sz: 1, s: o.size || 2, s2: 4, rad: o.rad || 1.2, x0: x, y0: y, z0: z, q0: q, still: 0,
      mover: o.mover ?? type !== 'fixed', sound: o.sound || 'block', sndN: 0, freezable: false, tag: o.tag, noBounds: o.noBounds, track: o.track,
    };
    if (e.obj && e.obj.isMesh) { const w = new THREE.Group(); w.add(e.obj); e.obj = w; }
    if (e.obj) G.sceneGroup.add(e.obj);
    G.addEnt(e);
    return e;
  };
  B.setType = (e, type) => {
    if (e.dead) return;
    e.ptype = type; e.dynamic = type === 'dynamic';
    e.rb.setBodyType(type === 'dynamic' ? RAPIER.RigidBodyType.Dynamic : type === 'fixed' ? RAPIER.RigidBodyType.Fixed : RAPIER.RigidBodyType.KinematicPositionBased, true);
    if (e.dynamic && !G.dyn.includes(e)) G.dyn.push(e);
    if (e.dynamic && e.mover && !G.movers.includes(e)) G.movers.push(e);
  };

  // Meshes for custom parts
  const matCache = new Map();
  B.mat = (color, rough = 0.5, metal = 0, extra) => {
    const key = color + '|' + rough + '|' + metal + (extra ? JSON.stringify(extra) : '');
    let m = matCache.get(key);
    if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }); matCache.set(key, m); }
    return m;
  };
  const sharedGeo = g => { g.userData.shared = true; return g; };
  const GEO = {
    box: sharedGeo(new THREE.BoxGeometry(1, 1, 1)), ball: sharedGeo(new THREE.SphereGeometry(1, 24, 16)),
    cyl: sharedGeo(new THREE.CylinderGeometry(1, 1, 1, 24)), cone: sharedGeo(new THREE.ConeGeometry(1, 1, 24)),
    torus: sharedGeo(new THREE.TorusGeometry(1, 0.08, 12, 48)),
  };
  B.mesh = (kind, sx, sy, sz, color, o = {}) => {
    const m = new THREE.Mesh(GEO[kind], o.mat || B.mat(color, o.rough ?? 0.5, o.metal ?? 0, o.extra));
    m.userData.shared = true; m.scale.set(sx, sy, sz);
    if (o.p) m.position.set(o.p[0], o.p[1], o.p[2]);
    if (o.q) m.quaternion.set(o.q[0], o.q[1], o.q[2], o.q[3]);
    if (o.rot) m.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    m.castShadow = o.cast !== false; m.receiveShadow = true;
    return m;
  };
  B.group = (...children) => { const g = new THREE.Group(); for (const c of children) g.add(c); return g; };
  B.deco = obj => { G.sceneGroup.add(obj); return obj; };

  // Elevated deck following a path (static slabs under a run of dominoes).
  B.deck = (pts, o = {}) => {
    const w = o.w || 1.3, th = o.th || 0.3, out = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 1e-4) continue;
      const ya = (a[2] ?? 0) + (o.y || 0), yb = (b[2] ?? 0) + (o.y || 0), h = Math.atan2(dz, dx), p = Math.atan2(yb - ya, L);
      out.push(B.slab((a[0] + b[0]) / 2, (ya + yb) / 2 - th / 2, (a[1] + b[1]) / 2, Math.hypot(L, yb - ya) + (o.overlap ?? 0.12), th, w, { q: hpQ(h, p), color: o.color, batch: o.batch, glow: o.glow }));
    }
    return out;
  };

  // A straight ramp/track segment with optional side rails for rolling balls.
  B.ramp = (x0, y0, z0, x1, y1, z1, o = {}) => {
    const w = o.w || 0.9, th = 0.12, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), h = Math.atan2(dz, dx), p = Math.atan2(y1 - y0, L);
    const len = Math.hypot(L, y1 - y0) + (o.overlap ?? 0.1), q = hpQ(h, p), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(...q)), side = new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion(...q));
    const c = o.color ?? '#cdb38a';
    B.slab(mx - up.x * th / 2, my - up.y * th / 2, mz - up.z * th / 2, len, th, w, { q, color: c, friction: o.friction ?? 0.8, sound: 'wood' });
    if (o.rails !== false) for (const sgn of [-1, 1]) {
      if (o.rails === 'left' && sgn > 0) continue; if (o.rails === 'right' && sgn < 0) continue;
      const k = sgn * (w / 2 + 0.04), rh = o.railH || 0.3;
      B.slab(mx + side.x * k + up.x * (rh / 2 - th), my + side.y * k + up.y * (rh / 2 - th), mz + side.z * k + up.z * (rh / 2 - th), len, rh, 0.08, { q, color: o.railColor ?? '#8d6b4a', friction: 0.2, sound: 'wood' });
    }
  };
  B.track = (pts, o = {}) => { for (let i = 1; i < pts.length; i++) B.ramp(pts[i - 1][0], pts[i - 1][1], pts[i - 1][2], pts[i][0], pts[i][1], pts[i][2], o); };

  // Stairs descending from yTop at (x0,z0) to yBot at (x1,z1); returns the centre line with heights for B.run.
  B.stairs = (x0, z0, x1, z1, yTop, yBot, o = {}) => {
    const n = o.steps || Math.max(2, Math.round(Math.abs(yTop - yBot) / 0.35)), w = o.w || 1.4;
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), h = Math.atan2(dz, dx), sl = L / n, pts = [];
    for (let i = 0; i < n; i++) {
      const u0 = i / n, y = yTop + (yBot - yTop) * (i / Math.max(1, n - 1)) * (o.toGround === false ? 1 : 1);
      const cx = x0 + dx * (u0 + 0.5 / n), cz = z0 + dz * (u0 + 0.5 / n);
      if (y > 0.02) B.slab(cx, y / 2, cz, sl + 0.02, y, w, { h, color: typeof o.color === 'function' ? o.color(i / n) : o.color });
      pts.push({ x: cx, z: cz, y, h });
    }
    return pts;
  };

  // --- common structures ---
  B.tower = (x, z, o = {}) => {
    const lv = o.levels || 8, w = o.w || 1.5, bh = o.bh || 0.4, y0 = o.y || 0, out = [];
    const pal = o.colors || ['#f25f5c', '#ffb347', '#ffe066', '#70c1b3', '#4f9dde', '#9b7ede'];
    for (let i = 0; i < lv; i++) {
      const y = y0 + bh / 2 + i * (bh + 0.002) + 0.002, c = pal[i % pal.length], t = w / 3;
      for (let k = -1; k <= 1; k++) {
        if (i % 2 === 0) out.push(B.block(x + k * t, y, z, t - 0.02, bh, w, { color: c, h: o.h || 0, density: o.density }));
        else out.push(B.block(x, y, z + k * t, w, bh, t - 0.02, { color: c, h: o.h || 0, density: o.density }));
      }
    }
    return out;
  };
  B.pyramid = (x, z, o = {}) => {
    const n = o.n || 5, bs = o.bs || 0.6, y0 = o.y || 0, h = o.h || 0, out = [], c = Math.cos(h), s = Math.sin(h);
    const pal = o.colors || ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc'];
    for (let lv = 0; lv < n; lv++) for (let i = 0; i < n - lv; i++) {
      const off = (i - (n - lv - 1) / 2) * (bs + 0.02);
      out.push(B.block(x + c * off, y0 + bs / 2 + lv * (bs + 0.002) + 0.002, z + s * off, bs, bs, o.depth || bs, { color: pal[lv % pal.length], h }));
    }
    return out;
  };
  B.wall = (x, z, o = {}) => {
    const cols = o.cols || 6, rows = o.rows || 5, bw = o.bw || 0.8, bh = o.bh || 0.4, bd = o.bd || 0.4, h = o.h || 0, y0 = o.y || 0;
    const c = Math.cos(h), s = Math.sin(h), out = [], pal = o.colors || ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#457b9d'];
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const off = (i - (cols - 1) / 2 + (r % 2 ? 0.5 : 0)) * (bw + 0.01);
      if (r % 2 && i === cols - 1) continue;
      out.push(B.block(x + c * off, y0 + bh / 2 + r * (bh + 0.002) + 0.002, z + s * off, bw, bh, bd, { color: pal[(r + i) % pal.length], h }));
    }
    return out;
  };

  return B;
}
