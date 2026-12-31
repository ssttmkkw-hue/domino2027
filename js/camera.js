// Camera rig: orbit controls, cinematic tracking, top-down and chase views.
import * as THREE from 'three';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class CameraRig {
  constructor(G, dom) {
    this.G = G; this.dom = dom; this.mode = 'cine';
    this.t = new THREE.Vector3(); this.yaw = 0.9; this.pitch = 0.6; this.dist = 30;
    this.gt = new THREE.Vector3(); this.gyaw = 0.9; this.gpitch = 0.6; this.gdist = 30;
    this.zoom = 1; this.idle = 99; this.ptrs = new Map(); this.moved = 0; this.downT = 0;
    this.onTap = null; this.draw = null; // draw: {start,move,end} handlers used by the sandbox
    this.drift = 0.045; this.cfg = {}; this.minPitch = 0.06; this.maxPitch = 1.53;
    this.locked = true;   // the view is directed; a touch never turns it
    this.bind();
  }

  fitDist(r) {
    const cam = this.G.camera, vf = cam.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * cam.aspect);
    return r / Math.sin(Math.min(vf, hf)) * 1.02;
  }

  // Distance at which the bounds box fits the view for a given yaw and pitch (matters most on portrait screens).
  fitBox(b, t, yaw, pitch) {
    const cam = this.G.camera, t0 = Math.tan(cam.fov * Math.PI / 360) * 0.9, th = t0 * cam.aspect, tv = t0 * (this.cfg.vfrac || 1);
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    let dist = 6;
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) for (const y of [0, b.ymax || 1]) {
      const px = x - t.x, py = y - t.y, pz = z - t.z;
      const r = px * sy - pz * cy, u = -px * cy * sp + py * cp - pz * sy * sp, d = -(px * cp * cy + py * sp + pz * cp * sy);
      dist = Math.max(dist, Math.abs(r) / th - d, Math.abs(u) / tv - d);
    }
    return dist;
  }

  // Frame the whole arrangement. cfg comes from the scene: {yaw, pitch, follow, followPitch, finish, orbit:{c,r}, zoom, low}
  frame(bounds, cfg = {}, snap = false) {
    this.cfg = cfg; this.bounds = bounds; this.zoom = 1;
    this.minPitch = cfg.low ? -1.2 : 0.06;
    this.over = { t: new THREE.Vector3(bounds.cx, cfg.y ?? Math.min(3, bounds.ymax * 0.3), bounds.cz), dist: this.fitDist(bounds.r) * (cfg.zoom || 1), pitch: cfg.pitch ?? 0.62 };
    if (cfg.orbit) { this.over.t.set(...cfg.orbit.c); this.over.dist = this.fitDist(cfg.orbit.r) * 1.25; }
    else if (bounds.x0 !== undefined) this.over.box = bounds;
    this.gyaw = cfg.yaw ?? this.gyaw; this.idle = 99;
    // orbit-follow levels begin on the starter's side, so the first move after the tap is smooth
    const s0 = this.G.starters && this.G.starters[0];
    if (cfg.radial && cfg.yaw == null && s0) { const c = this.centre(); if (Math.hypot(s0.x - c[0], s0.z - c[1]) > 1.5) this.gyaw = Math.atan2(s0.z - c[1], s0.x - c[0]); }
    this.goOverview();
    this.trk = null;
    if (cfg.track && cfg.close) this.trackGoal(this.G.front);
    if (snap) { this.t.copy(this.gt); this.yaw = this.gyaw; this.pitch = this.gpitch; this.dist = this.gdist * 1.25; }
  }
  goOverview() {
    if (!this.over) return; const o = this.over;
    this.gt.copy(o.t); this.gpitch = this.mode === 'top' ? 1.5 : o.pitch + (this.portrait() && !this.cfg.low ? 0.12 : 0);
    this.gdist = o.box ? this.fitBox(o.box, o.t, this.gyaw, this.gpitch) * (this.cfg.zoom || 1) : o.dist;
  }
  portrait() { return this.G.camera.aspect < 0.8; }
  // Travel with the chain front without turning: the view only slides. The front sits a little below the middle of the
  // screen and the path ahead fills the space above it. Sideways the view follows slowly, so a zig-zag does not shake it.
  trackGoal(f, dt = 0) {
    const cfg = this.cfg, port = this.portrait();
    // a level may turn the view a quarter at a time: the heading eases towards cfg.yawGoal, never faster than cfg.yawRate
    if (cfg.yawGoal != null && cfg.yaw != null && dt > 0) { const d = cfg.yawGoal - cfg.yaw, lim = (cfg.yawRate ?? 0.55) * dt; cfg.yaw += Math.max(-lim, Math.min(lim, d * Math.min(1, dt * 2.2) + Math.sign(d) * Math.min(Math.abs(d), 0.04 * dt))); }
    const yaw = cfg.yaw ?? this.gyaw, cy = Math.cos(yaw), sy = Math.sin(yaw);
    // a level can stage a stretch itself: hold a point and keep a circle of radius r around it in view
    const stage = cfg.stage && cfg.stage(this.G, f);
    if (stage) {
      this.gyaw = yaw; this.gpitch = stage.pitch ?? 1.15; this.gt.set(stage.x, stage.y || 0, stage.z); this.trk = null;
      const R = stage.r; this.gdist = stage.dist ?? this.fitBox({ x0: stage.x - R, x1: stage.x + R, z0: stage.z - R, z1: stage.z + R, ymax: 1 }, this.gt, yaw, this.gpitch);
      return;
    }
    const fd = ((this.G.hint && this.G.hint.dist) || (cfg.follow ?? 15)) * (port ? (cfg.portK ?? 1.3) : 1), lead = fd * (cfg.lead ?? 0.2);
    const along = -(f.x * cy + f.z * sy), lat = -f.x * sy + f.z * cy, lim = cfg.latLimit ?? 2.6;
    if (!this.trk || dt <= 0) this.trk = { lat };
    const T = this.trk; T.lat += (lat - T.lat) * (1 - Math.exp(-dt * (cfg.latRate ?? 3)));
    if (lat - T.lat > lim) T.lat = lat - lim; else if (T.lat - lat > lim) T.lat = lat + lim;
    const a = along + lead;
    this.gdist = fd; this.gyaw = yaw; this.gpitch = (cfg.followPitch ?? 0.6) + (port ? (cfg.portPitch ?? 0.2) : 0);
    this.gt.set(-a * cy - T.lat * sy, Math.min(cfg.ymax ?? 3.4, Math.max(0, f.y - 0.3)), -a * sy + T.lat * cy);
  }

  centre() { const r = this.cfg.radial; return Array.isArray(r) ? r : [this.over.t.x, this.over.t.z]; }

  setMode(m) {
    this.mode = m; this.idle = 99;
    if (m === 'top') this.gpitch = 1.5;
    else if (m === 'cine' || m === 'chase') { this.gpitch = this.over ? this.over.pitch : 0.6; }
    this.G.emit('camMode', m);
  }

  update(dt) {
    const G = this.G, cfg = this.cfg, st = G.state;
    this.idle += dt;
    const auto = this.mode !== 'free';
    if (auto && this.over) {
      const running = st === 'running';
      if (cfg.orbit) {
        // orbit a centre (tiny planets): keep the chain front facing the camera
        this.gt.copy(this.over.t); this.gdist = this.over.dist;
        if (running && this.idle > 2.5) {
          const d = G.front.clone().sub(this.over.t).normalize();
          this.gyaw = Math.atan2(d.z, d.x) + 0.45; this.gpitch = Math.asin(Math.max(-1, Math.min(1, d.y))) * 0.75 + 0.28;
        } else if (this.idle > 4) this.gyaw += dt * this.drift * 2;
      } else if (cfg.track && cfg.follow !== false && (running || (st !== 'done' && cfg.close))) {
        this.trackGoal(G.hint ? G.hint.p : G.front, dt);
      } else if (running && cfg.follow !== false) {
        const f = G.hint ? G.hint.p : G.front;
        this.gt.set(f.x, Math.max(0, f.y - 0.3), f.z);
        if (this.mode === 'chase') {
          const d = G.frontDir, ty = Math.atan2(-d.z, -d.x);
          this.gt.addScaledVector(d, 2.2);
          if (this.idle > 2) { this.gyaw = this.yaw + wrap(ty - this.yaw); this.gpitch = 0.2; }
          this.gdist = 6.5;
        } else {
          const port = this.portrait(), fd = ((G.hint && G.hint.dist) || (cfg.follow ?? 15)) * (port ? 1.3 : 1);
          this.gdist = Math.min(this.over.dist, fd + G.spread * 1.1);
          if (cfg.radial) {
            // Orbit with the chain: the camera stays outside the front and looks inward, so the front sits low on a tall
            // screen and the rest of the pattern fills the space above it.
            const c = this.centre(), rx = f.x - c[0], rz = f.z - c[1], r = Math.hypot(rx, rz) || 1;
            const inw = Math.min(r, this.gdist * (port ? 0.27 : 0.15));
            this.gt.x -= rx / r * inw; this.gt.z -= rz / r * inw;
            if (this.idle > 2 && r > 1.2) this.gyaw += Math.max(-1, Math.min(1, wrap(Math.atan2(rz, rx) - this.gyaw) * 2.5)) * dt;
            if (this.idle > 2 && this.mode === 'cine') this.gpitch += ((cfg.followPitch ?? 0.56) + (port ? 0.2 : 0) - this.gpitch) * Math.min(1, dt);
          } else if (cfg.axis) {
            // lanes and zig-zags that run up the screen: travel with the front, stay centred sideways
            this.gt.z = this.over.t.z;
            if (this.idle > 2 && this.mode === 'cine') this.gpitch += ((cfg.followPitch ?? 0.56) + (port ? 0.2 : 0) - this.gpitch) * Math.min(1, dt);
          } else if (this.idle > 4) { this.gyaw += dt * this.drift * (cfg.spin ?? 1); if (this.mode === 'cine') this.gpitch += ((cfg.followPitch ?? 0.56) + (port ? 0.2 : 0) - this.gpitch) * Math.min(1, dt); }
          if (this.mode === 'top') { this.gpitch = 1.5; this.gdist = Math.min(this.over.dist, this.gdist * 1.5); }
        }
      } else {
        this.goOverview();
        if (st === 'running' && cfg.runPitch && this.idle > 2 && this.mode === 'cine') this.gpitch = cfg.runPitch;
        if (st === 'done' && cfg.finish === 'top' && this.idle > 2) this.gpitch = cfg.topPitch ?? 1.35;
        if (this.idle > 4 && this.mode !== 'top') this.gyaw += dt * this.drift * (st === 'done' ? 1.6 : 1) * (cfg.spin ?? 1);
        if (this.over.box) this.gdist = this.fitBox(this.over.box, this.over.t, this.gyaw, this.gpitch) * (cfg.zoom || 1);
      }
    }
    const k = (r) => 1 - Math.exp(-dt * r);
    this.t.lerp(this.gt, k(auto ? (cfg.track ? (cfg.ease ?? 2.6) : 3.2) : 8));
    this.yaw += wrap(this.gyaw - this.yaw) * k(5);
    this.gpitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.gpitch));
    this.pitch += (this.gpitch - this.pitch) * k(4);
    this.dist += (Math.max(2.2, this.gdist * this.zoom) - this.dist) * k(2.6);
    const cp = Math.cos(this.pitch), cam = G.camera;
    cam.position.set(this.t.x + this.dist * cp * Math.cos(this.yaw), this.t.y + this.dist * Math.sin(this.pitch), this.t.z + this.dist * cp * Math.sin(this.yaw));
    if (!cfg.low && cam.position.y < 0.35) cam.position.y = 0.35;
    cam.lookAt(this.t);
    cam.updateMatrixWorld();
  }

  ndc(e) { const r = this.dom.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1]; }

  pan(dx, dy) {
    const s = this.dist * 0.0016, c = Math.cos(this.yaw), sn = Math.sin(this.yaw);
    // screen right = (-sin, cos) rotated; forward on ground = (-cos, -sin)
    this.gt.x += (sn * dx - c * dy) * s; this.gt.z += (-c * dx - sn * dy) * s;
    this.t.copy(this.gt);
    if (this.mode !== 'free') this.setMode('free');
  }

  bind() {
    const d = this.dom;
    d.addEventListener('contextmenu', e => e.preventDefault());
    d.addEventListener('pointerdown', e => {
      d.setPointerCapture(e.pointerId);
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, btn: e.button });
      this.moved = 0; this.downT = performance.now();
      if (this.ptrs.size === 1 && this.draw && e.button === 0 && this.draw.active()) { this.drawing = true; this.draw.start(this.ndc(e), e); }
      else if (this.ptrs.size === 2) { if (this.drawing) { this.drawing = false; this.draw.cancel(); } this.pinch = this.pinchState(); }
    });
    d.addEventListener('pointermove', e => {
      const p = this.ptrs.get(e.pointerId);
      if (!p) { if (this.draw && this.draw.hover) this.draw.hover(this.ndc(e)); return; }
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.drawing) { this.draw.move(this.ndc(e), e); return; }
      if (this.locked) return;
      this.idle = 0;
      if (this.ptrs.size === 1) {
        if (p.btn === 2 || p.btn === 1 || e.shiftKey || (this.mode === 'top' && p.btn === 0)) this.pan(dx, dy);
        else { this.gyaw += dx * 0.006; this.gpitch += dy * 0.005; this.yaw = this.gyaw; }
      } else if (this.ptrs.size === 2 && this.pinch) {
        const s = this.pinchState();
        this.zoom = Math.max(0.12, Math.min(4, this.zoom * this.pinch.d / Math.max(10, s.d)));
        this.pan(s.x - this.pinch.x, s.y - this.pinch.y);
        this.pinch = s;
      }
    });
    const up = e => {
      const p = this.ptrs.get(e.pointerId); if (!p) return;
      this.ptrs.delete(e.pointerId);
      if (this.drawing) { this.drawing = false; this.draw.end(this.ndc(e), e, this.moved < 8); return; }
      if (this.locked) { if (this.ptrs.size === 0 && this.onTap) this.onTap(this.ndc(e), e); return; }
      if (this.moved < 8 && performance.now() - this.downT < 450 && p.btn === 0 && this.ptrs.size === 0 && this.onTap) this.onTap(this.ndc(e), e);
      this.pinch = null;
    };
    d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    d.addEventListener('wheel', e => { e.preventDefault(); if (this.locked) return; this.zoom = Math.max(0.12, Math.min(4, this.zoom * Math.exp(e.deltaY * 0.0011))); this.idle = 0; }, { passive: false });
  }
  pinchState() { const [a, b] = [...this.ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
}
