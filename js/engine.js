// Core game object: renderer, physics world, entities, stepping, events.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { InstBatch, makeStyles, makeGeos, patchMaterial, DOM } from './batches.js';
import { makeRng } from './paths.js';

export const K = { DOMINO: 1, BALL: 2, BLOCK: 3, PART: 4, GROUND: 5, STATIC: 6, SENSOR: 7 };
export { RAPIER, THREE, DOM };

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.32 }, uSat: { value: 1.06 }, uTint: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uSat; uniform vec3 uTint; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat) * uTint; vec2 d = vUv - 0.5; c.rgb *= 1.0 - uVig * smoothstep(0.25, 0.85, dot(d, d) * 2.0);
      gl_FragColor = c; }`,
};

export class Game {
  constructor() {
    this.ents = []; this.dyn = []; this.movers = []; this.colMap = new Map();
    this.batches = {}; this.timers = []; this.glows = []; this.handlers = {};
    this.state = 'boot'; this.paused = false; this.timeScale = 1; this.acc = 0;
    this.simT = 0; this.stepN = 0; this.fallen = 0; this.total = 0;
    this.front = new THREE.Vector3(); this.frontTarget = new THREE.Vector3(); this.frontDir = new THREE.Vector3(1, 0, 0);
    this.frontN = 0; this.frontAcc = new THREE.Vector3(); this.spread = 4; this.hint = null;
    this.frozenGrid = new Map(); this.style = 'wood'; this.gravity = 40;
    this.bounds = { cx: 0, cz: 0, r: 10, ymax: 1 };
    this.lastAct = 0; this.def = null; this.seed = 1; this.starters = [];
    this.frameMs = 16; this.qLevel = 0; this.headless = false;
  }

  on(n, f) { (this.handlers[n] ||= []).push(f); }
  emit(n, a, b, c) { const h = this.handlers[n]; if (h) for (const f of h) f(a, b, c); }

  async init(canvas) {
    await RAPIER.init();
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.lowQ = coarse || (navigator.hardwareConcurrency || 8) <= 4 && Math.min(innerWidth, innerHeight) < 700;
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.pr = Math.min(devicePixelRatio || 1, 2);
    r.setPixelRatio(this.pr);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.3, 900);
    this.sceneGroup = new THREE.Group(); this.scene.add(this.sceneGroup);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5);
    this.sun.castShadow = true;
    const sm = this.lowQ ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sm, sm); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.radius = 3.5;
    this.fill = new THREE.DirectionalLight(0xffffff, 0.5);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.fill);
    this.sunDir = new THREE.Vector3(0.5, 1, 0.35).normalize();

    const size = new THREE.Vector2(); r.getDrawingBufferSize(size);
    const rt = new THREE.WebGLRenderTarget(Math.max(4, size.x), Math.max(4, size.y), { type: THREE.HalfFloatType, samples: this.lowQ ? 0 : 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.15, 0.5, 0.95);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.outPass = new OutputPass();
    this.composer.addPass(this.outPass);
    r.toneMapping = THREE.ACESFilmicToneMapping;

    this.geos = makeGeos(this.lowQ);
    this.styles = makeStyles(this.lowQ);
    const P = THREE.MeshPhysicalMaterial, S = THREE.MeshStandardMaterial;
    this.mats = {
      ball: patchMaterial(new P({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }), 'ball', { groove: 0, face2: false }),
      block: patchMaterial(new S({ roughness: 0.55 }), 'block', { groove: 0, face2: false }),
      plat: patchMaterial(new S({ roughness: 0.7 }), 'plat', { groove: 0, face2: false }),
      cyl: patchMaterial(new S({ roughness: 0.5 }), 'cyl', { groove: 0, face2: false }),
      glass: patchMaterial(new P({ roughness: 0.03, transparent: true, opacity: 0.45, clearcoat: 1, envMapIntensity: 2 }), 'gl', { groove: 0, face2: false, glow: 0.08 }),
    };
    this.resize();
    addEventListener('resize', () => this.resize());
    this.clock = performance.now();
  }

  // Shifts the picture up so the subject sits clear of the controls at the bottom (most useful on portrait screens).
  applyLift(w = this.vw, h = this.vh) {
    const base = w < h * 0.8 ? 0.045 : 0;
    if (this.viewLift == null) this.viewLift = base;
    this.liftBase = base;
    if (this.viewLift > 0.001) this.camera.setViewOffset(w, h, 0, Math.round(h * this.viewLift), w, h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.pr);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    // keep a comfortable horizontal field of view on portrait screens
    this.camera.fov = w < h ? Math.min(62, 38 * Math.pow(h / w, 0.55)) : 38;
    this.applyLift(w, h);
    this.vw = w; this.vh = h;
  }

  // ---------- batches ----------
  batch(name) {
    let b = this.batches[name];
    if (b) return b;
    const g = this.geos, s = this.scene;
    if (name.startsWith('dom:')) {
      const st = name === 'dom:main' ? this.style : name.slice(4);
      b = new InstBatch(s, g.domino, this.styles[st].mat, 512);
    } else if (name === 'ball') b = new InstBatch(s, g.ball, this.mats.ball, 128);
    else if (name === 'block') b = new InstBatch(s, g.cube, this.mats.block, 256);
    else if (name === 'plat') b = new InstBatch(s, g.box, this.mats.plat, 64);
    else if (name === 'cyl') b = new InstBatch(s, g.cyl, this.mats.cyl, 64);
    else if (name === 'glass') b = new InstBatch(s, g.cube, this.mats.glass, 64);
    else if (name === 'glassball') b = new InstBatch(s, g.ball, this.mats.glass, 64);
    return this.batches[name] = b;
  }

  setStyle(id) {
    if (!this.styles[id]) return;
    this.style = id;
    const b = this.batches['dom:main'];
    if (b) b.setMaterial(this.styles[id].mat);
    for (const e of this.ents) if (e.kind === K.DOMINO && !e.dead && e.batchName === 'dom:main') this.recolor(e);
    this.emit('style', id);
  }
  styleOf(e) { return this.styles[e.batchName === 'dom:main' ? this.style : e.batchName.slice(4)]; }
  recolor(e) {
    const c = e.color || this.styleOf(e).pal(e.t || 0);
    e.batch.setColor(e.slot, c); e.batch.setColor2(e.slot, e.color2 || c);
  }

  // ---------- world lifecycle ----------
  clear() {
    if (this.world) { this.world.free(); this.world = null; this.eq.free(); }
    for (const k in this.batches) this.batches[k].clear();
    for (const o of [...this.sceneGroup.children]) {
      this.sceneGroup.remove(o);
      o.traverse(c => { if (c.geometry && !c.userData.shared) c.geometry.dispose(); });
    }
    this.ents.length = 0; this.dyn.length = 0; this.movers.length = 0; this.colMap.clear();
    this.timers.length = 0; this.glows.length = 0; this.frozenGrid.clear(); this.starters = [];
    this.simT = 0; this.stepN = 0; this.fallen = 0; this.total = 0; this.acc = 0; this.hint = null;
    this.frontN = 0; this.spread = 4; this.lastAct = 0; this.preStep = null; this.sceneUpdate = null;
    this.customGravity = null; this.busy = 0; this.marks = []; this.slowFx = 1;
    this.emit('clear');
  }

  newWorld(gravity = 40) {
    this.gravity = gravity;
    this.world = new RAPIER.World({ x: 0, y: -gravity, z: 0 });
    this.world.numSolverIterations = 4;
    this.eq = new RAPIER.EventQueue(true);
    this.baseH = this.lowQ ? 1 / 60 : 1 / 120;
    this.groundCol = null;
  }

  setGround(type = 'plane', r = 60, y = 0) {
    if (this.groundEnt) { this.colMap.delete(this.groundEnt.col.handle); this.world.removeCollider(this.groundEnt.col, true); this.groundEnt = null; }
    if (type === 'none') return;
    const cd = type === 'disc' ? RAPIER.ColliderDesc.cylinder(1, r).setTranslation(0, y - 1, 0)
      : RAPIER.ColliderDesc.cuboid(600, 1, 600).setTranslation(0, y - 1, 0);
    cd.setFriction(0.9).setRestitution(0).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const col = this.world.createCollider(cd);
    this.groundEnt = { kind: K.GROUND, col, dynamic: false, sound: 'floor' };
    this.colMap.set(col.handle, this.groundEnt);
  }

  load(def, seed = 1, { intro = true } = {}) {
    this.clear();
    this.def = def; this.seed = seed; this.rng = makeRng(seed * 7919 + 13);
    this.newWorld(def.gravity ?? 40);
    this.setGround(def.ground ?? 'plane', def.groundR ?? 60);
    this.style = def.style || 'wood';
    if (this.batches['dom:main']) this.batches['dom:main'].setMaterial(this.styles[this.style].mat);
    this.state = 'building';
    this.emit('preload', def);
    const res = def.build(this.B, this, this.rng) || {};
    this.sceneRes = res;
    this.computeBounds(res.bounds);
    const s0 = this.starters[0] || this.ents.find(e => e.kind === K.DOMINO);
    if (s0) { this.front.set(s0.x, s0.y, s0.z); this.frontTarget.copy(this.front); }
    this.total = this.ents.reduce((n, e) => n + (e.kind === K.DOMINO ? 1 : 0), 0);
    this.introT = 0; this.introDur = intro && !this.headless ? Math.min(1.9, 0.7 + this.ents.length / 900) : 0;
    this.state = this.introDur > 0 ? 'intro' : 'ready';
    if (this.state === 'intro') for (const e of this.ents) this.writeEnt(e, 0);
    this.emit('load', def, res);
    if (this.state === 'ready') this.emit('ready');
  }

  computeBounds(given) {
    if (given) { this.bounds = { ymax: 1, ...given }; return; }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 1, n = 0;
    for (const e of this.ents) {
      if (e.kind === K.SENSOR || e.noBounds) continue;
      x0 = Math.min(x0, e.x); x1 = Math.max(x1, e.x); z0 = Math.min(z0, e.z); z1 = Math.max(z1, e.z); y1 = Math.max(y1, e.y + (e.sy || 0) / 2); n++;
    }
    if (!n) { this.bounds = { cx: 0, cz: 0, r: 10, ymax: 1 }; return; }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let r = 4;
    for (const e of this.ents) if (e.kind !== K.SENSOR && !e.noBounds) r = Math.max(r, Math.hypot(e.x - cx, e.z - cz));
    this.bounds = { cx, cz, r: r + 1.5, ymax: y1, x0, x1, z0, z1 };
  }

  // ---------- entities ----------
  addEnt(e) {
    e.id = this.ents.length; this.ents.push(e);
    if (e.col) this.colMap.set(e.col.handle, e);
    if (e.cols) for (const c of e.cols) this.colMap.set(c.handle, e);
    if (e.dynamic) this.dyn.push(e);
    if (e.mover) this.movers.push(e);
    e.born = this.simT;
    if (e.kind === K.DOMINO && this.state !== 'building') this.total++;
    if (this.state !== 'intro' && this.state !== 'building' || e.batch || e.obj) this.writeEnt(e, this.state === 'building' ? 1 : undefined);
    return e;
  }

  writeEnt(e, k) {
    const s = k === undefined ? 1 : k;
    if (e.batch) e.batch.setTRS(e.slot, e.x, e.y, e.z, e.qx, e.qy, e.qz, e.qw, e.sx * s, e.sy * s, e.sz * s);
    else if (e.obj) { e.obj.position.set(e.x, e.y, e.z); e.obj.quaternion.set(e.qx, e.qy, e.qz, e.qw); if (k !== undefined) e.obj.scale.setScalar(Math.max(1e-4, s)); }
  }

  kill(e) {
    if (e.dead) return;
    e.dead = true; e.died = this.simT;
    if (e.frozen) this.gridDel(e);
    if (e.rb) this.world.removeRigidBody(e.rb);
    else if (e.col) this.world.removeCollider(e.col, true);
    if (e.col) this.colMap.delete(e.col.handle);
    if (e.cols) for (const c of e.cols) this.colMap.delete(c.handle);
    if (e.batch) e.batch.remove(e.slot);
    if (e.obj) { this.sceneGroup.remove(e.obj); }
    if (e.kind === K.DOMINO) { this.total--; if (e.fallen) this.fallen--; }
    e.rb = null;
  }

  // ---------- freezing (settled bodies become fixed so islands stay small) ----------
  gridKey(x, z) { return ((Math.floor(x * 0.5) + 2048) << 12) | (Math.floor(z * 0.5) + 2048); }
  freeze(e) {
    e.frozen = true; e.rb.setBodyType(RAPIER.RigidBodyType.Fixed, false);
    const k = e.gk = this.gridKey(e.x, e.z);
    let a = this.frozenGrid.get(k); if (!a) this.frozenGrid.set(k, a = []);
    a.push(e);
  }
  gridDel(e) { const a = this.frozenGrid.get(e.gk); if (a) { const i = a.indexOf(e); if (i >= 0) a.splice(i, 1); } }
  unfreeze(e) {
    if (!e.frozen || e.dead) return;
    e.frozen = false; e.still = 0; e.sndN = 0;
    e.rb.setBodyType(RAPIER.RigidBodyType.Dynamic, true);
    this.gridDel(e);
  }
  unfreezeNear(x, y, z, r) {
    const i0 = Math.floor((x - r) * 0.5), i1 = Math.floor((x + r) * 0.5), j0 = Math.floor((z - r) * 0.5), j1 = Math.floor((z + r) * 0.5);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.frozenGrid.get(((i + 2048) << 12) | (j + 2048));
      if (!a || !a.length) continue;
      for (let k = a.length - 1; k >= 0; k--) {
        const e = a[k], dx = e.x - x, dy = e.y - y, dz = e.z - z, rr = r + e.rad;
        if (dx * dx + dy * dy + dz * dz < rr * rr) this.unfreeze(e);
      }
    }
  }

  // ---------- time ----------
  after(sec, fn) { this.timers.push({ t: this.simT + sec, fn }); this.timers.sort((a, b) => a.t - b.t); }

  stepSize() {
    const ts = this.timeScale;
    if (ts >= 1) return this.baseH;
    if (ts >= 0.5) return this.lowQ ? 1 / 120 : 1 / 240;
    return 1 / 240;
  }

  advance(dt) {
    if (this.paused || (this.state !== 'ready' && this.state !== 'running' && this.state !== 'done')) return;
    const h = this.stepSize();
    this.acc += Math.min(dt, 0.05) * this.timeScale * (this.slowFx || 1);
    let n = 0;
    while (this.acc >= h - 1e-6 && n < 6) { this.stepOnce(h); this.acc -= h; n++; }
    if (n === 6) this.acc = 0;
  }

  stepOnce(h) {
    const w = this.world;
    w.timestep = h;
    while (this.timers.length && this.timers[0].t <= this.simT) this.timers.shift().fn();
    if (this.preStep) this.preStep(h);
    // wake frozen bodies ahead of fast movers
    const mv = this.movers;
    for (let i = 0; i < mv.length; i++) {
      const e = mv[i];
      if (e.dead) { mv[i] = mv[mv.length - 1]; mv.pop(); i--; continue; }
      if (e.frozen || !e.dynamic || e.rb.isSleeping()) continue;
      const v = e.rb.linvel(), sp2 = v.x * v.x + v.y * v.y + v.z * v.z;
      if (sp2 > 0.3) {
        this.lastAct = this.simT;
        if (e.track) this.trackAt(e.x, e.y, e.z);
        if (this.frozenGrid.size) this.unfreezeNear(e.x, e.y, e.z, e.rad + 0.35 + Math.sqrt(sp2) * h * 3);
      }
    }
    const cg = this.customGravity;
    if (cg) {
      // radial gravity toward a point (tiny planets)
      const dyn = this.dyn;
      for (let i = 0; i < dyn.length; i++) {
        const e = dyn[i];
        if (e.dead || e.frozen || !e.rb || e.rb.isSleeping()) continue;
        const t = e.rb.translation(), dx = cg.c[0] - t.x, dy = cg.c[1] - t.y, dz = cg.c[2] - t.z, l = Math.hypot(dx, dy, dz) || 1;
        const m = e.rb.mass() * cg.mag * (e.gscale ?? 1) / l;
        e.rb.resetForces(false); e.rb.addForce({ x: dx * m, y: dy * m, z: dz * m }, false);
      }
    }
    w.step(this.eq);
    this.simT += h; this.stepN++;
    this.eq.drainCollisionEvents((h1, h2, started) => {
      const a = this.colMap.get(h1), b = this.colMap.get(h2);
      if (!a || !b) return;
      if (a.kind === K.SENSOR || b.kind === K.SENSOR) {
        const s = a.kind === K.SENSOR ? a : b, o = s === a ? b : a;
        if (o.kind === K.SENSOR || o.kind === K.GROUND) return;
        if (started) { if (s.onEnter) s.onEnter(o); } else if (s.onExit) s.onExit(o);
        return;
      }
      if (started) this.contact(a, b);
    });
    this.process(h);
  }

  process(h) {
    const dyn = this.dyn, T = this.simT;
    for (let i = 0; i < dyn.length; i++) {
      const e = dyn[i];
      if (e.dead) { dyn[i] = dyn[dyn.length - 1]; dyn.pop(); i--; continue; }
      if (e.frozen) continue;
      const rb = e.rb;
      if (rb.isSleeping()) continue;
      const t = rb.translation(), q = rb.rotation();
      e.x = t.x; e.y = t.y; e.z = t.z; e.qx = q.x; e.qy = q.y; e.qz = q.z; e.qw = q.w;
      this.writeEnt(e);
      if (t.y < -70 || t.y > (e.maxY || 400)) { if (e.onLost) e.onLost(e); this.kill(e); continue; }
      if (e.kind === K.DOMINO && !e.fallen) {
        let d;
        if (e.up) {
          const ux = 2 * (q.x * q.y - q.w * q.z), uy = 1 - 2 * (q.x * q.x + q.z * q.z), uz = 2 * (q.y * q.z + q.w * q.x);
          d = ux * e.up[0] + uy * e.up[1] + uz * e.up[2];
        } else d = 1 - 2 * (q.x * q.x + q.z * q.z);
        if (d < 0.82) { e.fallen = true; this.fallen++; this.onFall(e); }
      }
      if (e.freezable && (e.fallen || e.kind !== K.DOMINO)) {
        const v = rb.linvel(), w = rb.angvel();
        const en = v.x * v.x + v.y * v.y + v.z * v.z + 0.1 * (w.x * w.x + w.y * w.y + w.z * w.z);
        if (en < 0.02 * e.s2) {
          e.still += h;
          if (e.still > 0.4 && (e.kind === K.DOMINO || Math.abs(e.x - e.x0) + Math.abs(e.y - e.y0) + Math.abs(e.z - e.z0) > 0.25)) this.freeze(e);
        } else e.still = 0;
      }
      if (this.recording && T - (e.recT || -1) >= 0.021) {
        let tr = e.trk;
        if (!tr) tr = e.trk = [Math.max(0, T - 0.03), e.x0, e.y0, e.z0, e.q0[0], e.q0[1], e.q0[2], e.q0[3]];
        tr.push(T, e.x, e.y, e.z, e.qx, e.qy, e.qz, e.qw);
        e.recT = T;
      }
    }
  }

  contact(a, b) {
    let vx = 0, vy = 0, vz = 0;
    if (a.dynamic && !a.frozen && a.rb) { const v = a.rb.linvel(); vx = v.x; vy = v.y; vz = v.z; }
    if (b.dynamic && !b.frozen && b.rb) { const v = b.rb.linvel(); vx -= v.x; vy -= v.y; vz -= v.z; }
    const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (sp < 0.05) return;
    if (a.kind === K.DOMINO && !a.hit && b.dynamic) { a.hit = true; this.onHit(a, b, sp); }
    if (b.kind === K.DOMINO && !b.hit && a.dynamic) { b.hit = true; this.onHit(b, a, sp); }
    if (a.onHit) a.onHit(b, sp, a);
    if (b.onHit) b.onHit(a, sp, b);
    if (sp > 0.3) this.emit('contact', a, b, sp);
  }

  onHit(e, other, sp) {
    this.lastAct = this.simT;
    if (this.state === 'ready') this.begin();
    if (this.def && this.def.onHit) this.def.onHit(e, this, other);
    this.emit('hit', e, sp);
  }

  onFall(e) {
    this.lastAct = this.simT;
    if (this.state === 'ready') this.begin();
    this.frontAcc.x += e.x; this.frontAcc.y += e.y; this.frontAcc.z += e.z; this.frontN++;
    if (this.def && this.def.onFall) this.def.onFall(e, this);
    this.emit('fall', e);
  }

  begin() {
    if (this.state !== 'ready') return;
    this.state = 'running'; this.recording = !this.def.noRewind; this.lastAct = this.simT;
    this.emit('start');
  }

  // ---------- glow animation ----------
  glow(e, peak, rest = 0, rate = 3) {
    if (!e.batch || e.dead) return;
    if (!e.gAnim) { e.gAnim = true; this.glows.push(e); }
    e.gv = Math.max(e.gv || 0, peak); e.gRest = rest; e.gRate = rate;
    e.batch.setGlow(e.slot, e.gv);
  }
  updateGlows(dt) {
    const g = this.glows;
    for (let i = g.length - 1; i >= 0; i--) {
      const e = g[i];
      if (e.dead) { g[i] = g[g.length - 1]; g.pop(); continue; }
      e.gv = e.gRest + (e.gv - e.gRest) * Math.exp(-dt * e.gRate);
      const done = Math.abs(e.gv - e.gRest) < 0.01;
      if (done) { e.gv = e.gRest; e.gAnim = false; g[i] = g[g.length - 1]; g.pop(); }
      e.batch.setGlow(e.slot, e.gv);
    }
  }

  // ---------- interaction ----------
  pushEnt(e, dir, strength = 1) {
    if (!e || e.dead || !e.rb || !e.dynamic) return;
    if (e.frozen) this.unfreeze(e);
    this.unfreezeNear(e.x, e.y, e.z, 1.2);
    const m = e.rb.mass(), g = Math.sqrt(this.gravityMag(e));
    if (e.kind === K.DOMINO) {
      const J = 0.62 * m * g * strength * Math.sqrt(e.s);
      const up = e.up || [0, 1, 0], hh = e.sy * 0.36;
      e.rb.applyImpulseAtPoint({ x: dir.x * J, y: dir.y * J, z: dir.z * J }, { x: e.x + up[0] * hh, y: e.y + up[1] * hh, z: e.z + up[2] * hh }, true);
    } else {
      const J = 0.9 * m * g * strength;
      e.rb.applyImpulse({ x: dir.x * J, y: dir.y * J + J * 0.15, z: dir.z * J }, true);
    }
    this.lastAct = this.simT;
    if (this.state === 'ready') this.begin();
    this.emit('push', e);
  }
  gravityMag(e) { return this.customGravity ? this.customGravity.mag : Math.max(8, this.gravity * Math.abs(e.gscale ?? 1)); }

  forwardOf(e, out = new THREE.Vector3()) {
    // local +x axis in world space
    const { qx, qy, qz, qw } = e;
    return out.set(1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qw * qz), 2 * (qx * qz - qw * qy));
  }

  start() {
    if (this.state !== 'ready') return false;
    const f = new THREE.Vector3();
    for (const e of this.starters) this.pushEnt(e, this.forwardOf(e, f).multiplyScalar(e.startSign || 1));
    if (this.def && this.def.onStart) this.def.onStart(this);
    this.begin();
    return true;
  }

  pick(ndcX, ndcY) {
    const cam = this.camera;
    const o = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
    const d = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(cam).sub(o).normalize();
    const hit = this.world.castRay(new RAPIER.Ray(o, d), 600, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
    let ent = null, point = null;
    if (hit) {
      const toi = hit.timeOfImpact ?? hit.toi;
      point = o.clone().addScaledVector(d, toi);
      ent = this.colMap.get(hit.collider.handle) || null;
    } else if (Math.abs(d.y) > 1e-4) {
      const t = -o.y / d.y; if (t > 0) point = o.clone().addScaledVector(d, t);
    }
    // generous tapping: snap to a nearby standing domino
    if ((!ent || !ent.dynamic) && point) {
      let best = null, bd = 0.9 * 0.9;
      for (const e of this.ents) {
        if (e.dead || e.kind !== K.DOMINO || e.fallen) continue;
        const dx = e.x - point.x, dy = e.y - point.y, dz = e.z - point.z, dd = dx * dx + dz * dz + dy * dy * 0.3;
        if (dd < bd * e.s * e.s) { bd = dd / (e.s * e.s); best = e; }
      }
      if (best) ent = best;
    }
    return { ent, point, dir: d, origin: o };
  }

  tap(ndcX, ndcY) {
    if (this.state !== 'ready' && this.state !== 'running' && this.state !== 'done') return null;
    const p = this.pick(ndcX, ndcY);
    const e = p.ent;
    if (!e) return p;
    if (e.onTap) { e.onTap(e, p); this.emit('tapEnt', e, p); return p; }
    if (!e.dynamic) return p;
    const dir = new THREE.Vector3();
    if (e.kind === K.DOMINO) {
      this.forwardOf(e, dir);
      if (e.starter && this.state === 'ready') dir.multiplyScalar(e.startSign || 1);
      else if (dir.dot(p.dir) < 0) dir.negate();
    } else {
      dir.copy(p.dir); dir.y = 0; if (dir.lengthSq() < 1e-4) dir.set(0, 0, -1); dir.normalize();
    }
    if (e.starter && this.state === 'ready') { this.start(); }
    else this.pushEnt(e, dir, e.kind === K.DOMINO ? 1 : 0.8);
    this.emit('tapEnt', e, p);
    return p;
  }

  trackAt(x, y, z) { this.frontAcc.x += x; this.frontAcc.y += y; this.frontAcc.z += z; this.frontN++; }
  mark(name) { (this.marks ||= []).push([name, +this.simT.toFixed(2)]); }
  focus(x, y, z, secs = 2.5, dist = 0) { this.hint = { p: new THREE.Vector3(x, y, z), until: this.simT + secs, dist }; }

  // ---------- frame ----------
  frame(dtReal) {
    const dt = Math.min(dtReal, 0.1);
    if (this.state === 'intro') {
      this.introT += dt;
      const u = this.introT / this.introDur, n = this.ents.length;
      for (let i = 0; i < n; i++) {
        const e = this.ents[i];
        if (!e.batch && !e.obj) continue;
        const a = (u * 1.35 - (i / n)) / 0.35;
        const k = a <= 0 ? 0 : a >= 1 ? 1 : 1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2);
        if (e._ik !== k) { this.writeEnt(e, k); e._ik = k; }
      }
      if (u >= 1) { for (const e of this.ents) this.writeEnt(e, 1); this.state = 'ready'; this.emit('ready'); }
    } else if (this.state === 'rewinding') this.rewindFrame(dt);
    else this.advance(dt);

    if (this.state === 'running') {
      if (this.frontN > 0) {
        const p = this.frontAcc.multiplyScalar(1 / this.frontN);
        const dx = p.x - this.frontTarget.x, dy = p.y - this.frontTarget.y, dz = p.z - this.frontTarget.z, dl = Math.hypot(dx, dy, dz);
        if (dl > 0.05) this.frontDir.lerp(new THREE.Vector3(dx / dl, dy / dl, dz / dl), 0.2).normalize();
        this.spread += (Math.min(40, dl * 2.2) - this.spread) * 0.06;
        this.frontTarget.copy(p);
        this.frontAcc.set(0, 0, 0); this.frontN = 0;
      }
      this.front.lerp(this.frontTarget, 1 - Math.exp(-dt * 5 * Math.max(0.3, this.timeScale)));
      if (this.busy > 0 || this.timers.length) this.lastAct = this.simT;
      if (this.simT - this.lastAct > (this.def.doneDelay || 2.4) && !this.def.endless) { this.state = 'done'; this.emit('done'); }
    }
    if (this.hint && this.simT > this.hint.until) this.hint = null;
    if (this.sceneUpdate && !this.paused) this.sceneUpdate(dt * this.timeScale, dt);
    this.updateGlows(dt);
    this.emit('frame', dt);
  }

  render() {
    for (const k in this.batches) this.batches[k].flush();
    this.composer.render();
  }

  // ---------- rewind (time reversal from recorded tracks) ----------
  rewind(done) {
    if (this.state !== 'running' && this.state !== 'done') { done && done(); return; }
    this.state = 'rewinding'; this.recording = false;
    this.rwT = this.simT; this.rwU = 0; this.rwDur = Math.max(1.1, Math.min(3.2, this.simT * 0.3)); this.rwDone = done;
    for (const e of this.ents) if (e.trk) e.tc = e.trk.length - 8;
    this.emit('rewindStart', this.rwDur);
  }
  rewindFrame(dt) {
    this.rwU = Math.min(1, this.rwU + dt / this.rwDur);
    const u = this.rwU, ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const ts = this.rwT * (1 - ease);
    for (const e of this.ents) {
      if (e.dead) continue;
      if (e.born > ts + 1e-3 && e.born > 0) { if (e.batch) e.batch.hide(e.slot); else if (e.obj) e.obj.visible = false; continue; }
      const tr = e.trk; if (!tr) continue;
      let c = e.tc;
      while (c > 0 && tr[c] > ts) c -= 8;
      e.tc = c;
      const n = c + 8 < tr.length ? c + 8 : c;
      const t0 = tr[c], t1 = tr[n], f = n === c || t1 <= t0 ? 0 : Math.max(0, Math.min(1, (ts - t0) / (t1 - t0)));
      let qx = tr[c + 4], qy = tr[c + 5], qz = tr[c + 6], qw = tr[c + 7];
      if (f > 0) {
        let bx = tr[n + 4], by = tr[n + 5], bz = tr[n + 6], bw = tr[n + 7];
        if (qx * bx + qy * by + qz * bz + qw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
        qx += (bx - qx) * f; qy += (by - qy) * f; qz += (bz - qz) * f; qw += (bw - qw) * f;
        const l = 1 / Math.hypot(qx, qy, qz, qw); qx *= l; qy *= l; qz *= l; qw *= l;
      }
      e.x = tr[c + 1] + (tr[n + 1] - tr[c + 1]) * f; e.y = tr[c + 2] + (tr[n + 2] - tr[c + 2]) * f; e.z = tr[c + 3] + (tr[n + 3] - tr[c + 3]) * f;
      e.qx = qx; e.qy = qy; e.qz = qz; e.qw = qw;
      this.writeEnt(e);
    }
    this.emit('rewind', ts, u);
    if (u >= 1) { const d = this.rwDone; this.rwDone = null; this.state = 'idle'; d && d(); }
  }
}
