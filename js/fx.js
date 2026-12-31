// Visual effects: particles, flowers, ground paint, tap rings, start markers.
import * as THREE from 'three';
import { InstBatch, patchMaterial } from './batches.js';

const _c = new THREE.Color();

export class FX {
  constructor(G) {
    this.G = G;
    // Particles are instanced quads of five kinds: 0 soft dot, 1 spark (a streak drawn along its motion), 2 confetti
    // (a fluttering paper rectangle), 3 smoke puff, 4 glitter (a tiny twinkling point).
    const N = this.N = G.lowQ ? 2200 : 4200;
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.c = new Float32Array(N * 3);
    this.d = new Float32Array(N * 4);   // size, life fraction, kind, seed
    this.life = new Float32Array(N); this.max = new Float32Array(N);
    this.grav = new Float32Array(N); this.drag = new Float32Array(N); this.head = 0; this.alive = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const inst = (name, arr, n) => { const a = new THREE.InstancedBufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.attrs = [inst('iPos', this.p, 3), inst('iVel', this.v, 3), inst('iCol', this.c, 3), inst('iA', this.d, 4)];
    g.instanceCount = N;
    this.pmat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `attribute vec3 iPos, iVel, iCol; attribute vec4 iA; uniform float uTime;
        varying vec3 vC; varying vec2 vUv; varying float vK, vL, vS;
        void main(){
          float size = iA.x, life = iA.y, kind = iA.z, seed = iA.w;
          vC = iCol; vUv = position.xy; vK = kind; vL = life; vS = seed;
          if (life <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          vec4 mv = modelViewMatrix * vec4(iPos, 1.0); vec2 off;
          if (kind < 0.5) off = position.xy * size * 0.6;
          else if (kind < 1.5) {
            vec3 vv = (modelViewMatrix * vec4(iVel, 0.0)).xyz; float sp = length(vv.xy);
            vec2 dir = sp > 0.001 ? vv.xy / sp : vec2(0.0, 1.0);
            float wid = size, len = size * (1.5 + min(9.0, sp * 0.3));
            off = dir * (position.y * len - (len - wid)) + vec2(dir.y, -dir.x) * position.x * wid;
          } else if (kind < 2.5) {
            float a = seed * 6.283 + uTime * (2.0 + seed * 6.0), fl = cos(uTime * (5.0 + fract(seed * 7.3) * 9.0) + seed * 40.0);
            vec2 q = position.xy * vec2(size, size * 0.6 * fl);
            off = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)); vS = fl;
          } else if (kind < 3.5) off = position.xy * size * (1.0 + (1.0 - life) * 1.8);
          else off = position.xy * size;
          mv.xy += off; gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uTime; varying vec3 vC; varying vec2 vUv; varying float vK, vL, vS;
        void main(){
          vec2 u = vUv; float r2 = dot(u, u);
          if (vK < 0.5) {
            float core = exp(-r2 * 7.0), halo = exp(-r2 * 2.4) * 0.16, f = smoothstep(0.0, 0.4, vL);
            gl_FragColor = vec4((vC * (core * 2.2 + halo) + vec3(core * core * 0.7)) * f, (core + halo) * f * 0.55);
          } else if (vK < 1.5) {
            float t = u.y * 0.5 + 0.5, w = exp(-u.x * u.x * 3.5), body = w * t * t * (1.0 - smoothstep(0.86, 1.0, t)), hot = body * body * body;
            float f = smoothstep(0.0, 0.3, vL), tw = vL < 0.4 ? 0.6 + 0.4 * sin(uTime * 46.0 + vS * 80.0) : 1.0;
            vec3 col = mix(vec3(1.0, 0.42, 0.14), vC, smoothstep(0.0, 0.55, vL));
            gl_FragColor = vec4((col * body * 1.5 + vec3(1.0, 0.95, 0.85) * hot * 0.35) * f * tw, body * f * 0.35);
          } else if (vK < 2.5) {
            float f = smoothstep(0.0, 0.12, vL), sh = 0.62 + 0.38 * abs(vS) + 0.25 * step(0.0, vS) * u.y * 0.3;
            gl_FragColor = vec4(vC * sh * f, f);
          } else if (vK < 3.5) {
            float d = exp(-r2 * 2.6) * (1.0 - smoothstep(0.55, 1.0, r2)), f = smoothstep(0.0, 0.5, vL) * (1.0 - smoothstep(0.88, 1.0, vL)), a = d * f * 0.55;
            gl_FragColor = vec4(vC * a, a);
          } else {
            // a four-pointed star that twinkles
            float star = exp(-r2 * 9.0) + exp(-abs(u.x) * 16.0 - abs(u.y) * 2.6) * 0.8 + exp(-abs(u.y) * 16.0 - abs(u.x) * 2.6) * 0.8;
            float on = 0.25 + 0.75 * step(0.45, fract(sin(vS * 91.7 + floor(uTime * 14.0) * 12.9898) * 43758.5453));
            float f = smoothstep(0.0, 0.25, vL) * on * (1.0 - smoothstep(0.7, 1.0, r2));
            gl_FragColor = vec4((vC * 1.3 + 0.12) * star * f, star * f * 0.3);
          }
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    this.points = new THREE.Mesh(g, this.pmat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    G.scene.add(this.points);

    // flowers
    const petal = new THREE.SphereGeometry(1, 8, 6), parts = [], cols = [];
    const merge = (geo, m, col) => { const gg = geo.clone().applyMatrix4(m).toNonIndexed(); parts.push(gg); const n = gg.attributes.position.count; for (let i = 0; i < n; i++) cols.push(col[0], col[1], col[2]); };
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; merge(petal, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.19, 0.02, Math.sin(a) * 0.19), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0.35)), new THREE.Vector3(0.16, 0.035, 0.1)), [1, 1, 1]); }
    merge(petal, new THREE.Matrix4().compose(new THREE.Vector3(0, 0.04, 0), new THREE.Quaternion(), new THREE.Vector3(0.09, 0.06, 0.09)), [1.7, 1.25, 0.25]);
    const fg = new THREE.BufferGeometry(); let total = 0; for (const p of parts) total += p.attributes.position.count;
    const fp = new Float32Array(total * 3), fn = new Float32Array(total * 3), fuv = new Float32Array(total * 2); let o = 0;
    for (const p of parts) { fp.set(p.attributes.position.array, o * 3); fn.set(p.attributes.normal.array, o * 3); o += p.attributes.position.count; }
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('normal', new THREE.BufferAttribute(fn, 3)); fg.setAttribute('uv', new THREE.BufferAttribute(fuv, 2));
    fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cols), 3));
    fg.setIndex([...Array(total).keys()]);
    this.flowerB = new InstBatch(G.scene, fg, patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.6, vertexColors: true, side: THREE.DoubleSide }), 'flower', { groove: 0, face2: false }), 256, { cast: true });
    const stemG = new THREE.CylinderGeometry(0.018, 0.026, 1, 5); stemG.translate(0, 0.5, 0);
    this.stemB = new InstBatch(G.scene, stemG, patchMaterial(new THREE.MeshStandardMaterial({ roughness: 0.8 }), 'stem', { groove: 0, face2: false }), 256, { cast: false });
    this.flowers = []; this.growing = [];

    // tap rings
    this.rings = [];
    const rg = new THREE.RingGeometry(0.82, 1, 48); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.renderOrder = 4; G.scene.add(m); this.rings.push({ m, t: 1 }); }

    // start markers
    this.markers = [];
    const mg = new THREE.OctahedronGeometry(0.16, 0), mm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.9) });
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(mg, mm); m.visible = false; m.scale.set(1, 1.5, 1); G.scene.add(m); this.markers.push(m); }
    this.markT = 0;

    this.paint = null; this.time = 0;
    G.on('clear', () => this.clear());
  }

  clear() {
    this.life.fill(0); this.d.fill(0); this.alive = 0; this.attrs[3].needsUpdate = true;
    this.flowerB.clear(); this.stemB.clear(); this.flowers.length = 0; this.growing.length = 0;
    for (const r of this.rings) { r.m.visible = false; r.t = 1; }
    for (const m of this.markers) m.visible = false;
    if (this.paint) { this.G.scene.remove(this.paint.mesh); this.paint.tex.dispose(); this.paint.mesh.geometry.dispose(); this.paint.mesh.material.dispose(); this.paint = null; }
  }

  emit(x, y, z, vx, vy, vz, color, size = 0.12, life = 1, grav = 6, drag = 1, kind = 0) {
    const i = this.head; this.head = (this.head + 1) % this.N;
    const j = i * 3, k = i * 4; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
    _c.set(color); this.c[j] = _c.r; this.c[j + 1] = _c.g; this.c[j + 2] = _c.b;
    this.d[k] = size; this.d[k + 1] = 1; this.d[k + 2] = kind; this.d[k + 3] = Math.random();
    this.life[i] = life; this.max[i] = life; this.grav[i] = grav; this.drag[i] = drag;
    this.alive = Math.max(this.alive, 1);
  }

  burst(x, y, z, o = {}) {
    const n = Math.round((o.n || 20) * (this.G.lowQ ? 0.6 : 1)), sp = o.speed ?? 4, cols = o.colors || [o.color || '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = o.flat ? (Math.random() * 0.5) : (Math.random() * 2 - 1), s = Math.sqrt(1 - u * u), k = sp * (0.35 + Math.random() * 0.65);
      this.emit(x, y, z, Math.cos(a) * s * k, u * k + (o.up || 0), Math.sin(a) * s * k, cols[(Math.random() * cols.length) | 0], (o.size || 0.12) * (0.6 + Math.random() * 0.8), (o.life || 1) * (0.6 + Math.random() * 0.6), o.grav ?? 6, o.drag ?? 1.2, o.kind || 0);
    }
  }

  // ---- fireworks ----
  // One shell bursting at (x, y, z). type: peony (a ball), ring, willow (long gold tails that droop), palm (a few thick arms).
  shell(x, y, z, o = {}) {
    const q = this.G.lowQ ? 0.62 : 1, sc = o.scale || 1, z2 = o.size || sc, hue = o.hue ?? Math.random(), type = o.type || 'peony', R = Math.random;
    const hex = (h, sat, l) => '#' + new THREE.Color().setHSL(((h % 1) + 1) % 1, sat, l).getHexString();
    const c1 = hex(hue, 0.95, 0.6), c2 = hex(hue + 0.08, 0.9, 0.72), gold = '#ffd27a', white = '#fff4dc';
    const ball = (n, sp, col, size, life, grav, drag, kind, jit = 0.25, ring = null) => {
      for (let i = 0; i < n; i++) {
        let dx, dy, dz;
        if (ring) { const a = i / n * 6.283 + R() * 0.05; dx = ring.u[0] * Math.cos(a) + ring.v[0] * Math.sin(a); dy = ring.u[1] * Math.cos(a) + ring.v[1] * Math.sin(a); dz = ring.u[2] * Math.cos(a) + ring.v[2] * Math.sin(a); }
        else { const a = R() * 6.283, u = R() * 2 - 1, r = Math.sqrt(1 - u * u); dx = Math.cos(a) * r; dy = u; dz = Math.sin(a) * r; }
        const k = sp * (1 - jit + R() * jit * 2);
        this.emit(x, y, z, dx * k, dy * k, dz * k, typeof col === 'string' ? col : col[(R() * col.length) | 0], size * (0.8 + R() * 0.4), life * (0.75 + R() * 0.5), grav, drag, kind);
      }
    };
    this.emit(x, y, z, 0, 0, 0, white, 1.3 * z2, 0.12, 0, 0, 0);   // the flash
    if (type === 'willow') {
      ball(Math.round(64 * q), 8.5 * sc, [gold, '#ffe6a8'], 0.085 * z2, 2.5, 4.6, 1.15, 1, 0.18);
      ball(Math.round(46 * q), 6.5 * sc, gold, 0.16 * z2, 3.0, 2.6, 1.6, 4);
    } else if (type === 'ring') {
      const a = R() * 6.283, t = 0.35 + R() * 0.5, u = [Math.cos(a), 0, Math.sin(a)], v = [-Math.sin(a) * Math.cos(t), Math.sin(t), Math.cos(a) * Math.cos(t)];
      ball(Math.round(46 * q), 10 * sc, c1, 0.1 * z2, 1.5, 2.6, 1.9, 1, 0.03, { u, v });
      ball(Math.round(30 * q), 5.6 * sc, c2, 0.085 * z2, 1.3, 2.6, 1.9, 1, 0.03, { u, v });
      ball(Math.round(30 * q), 3 * sc, white, 0.16 * z2, 1.7, 1.5, 2.2, 4, 0.5);
    } else if (type === 'palm') {
      ball(Math.round(18 * q), 11 * sc, [gold, c1], 0.15 * z2, 1.9, 5.5, 1.5, 1, 0.12);
      ball(Math.round(50 * q), 7 * sc, c2, 0.16 * z2, 2.2, 2.4, 2.0, 4, 0.5);
    } else {
      ball(Math.round(84 * q), 11 * sc, [c1, c1, c2], 0.1 * z2, 1.55, 3.0, 1.9, 1, 0.1);
      ball(Math.round(34 * q), 5.5 * sc, [white, gold], 0.08 * z2, 1.2, 2.6, 2.0, 1, 0.2);
      ball(Math.round(54 * q), 8.5 * sc, [c2, white], 0.16 * z2, 2.5, 1.8, 2.3, 4, 0.3);
    }
    if (!o.quiet) { this.G.audio.one('pop', 0.5, 0.75 + R() * 0.4, x, y, z); this.G.audio.one('sparkle', 0.22, 0.9 + R() * 0.3, x, y, z); }
  }
  // A rocket: a comet climbs from (x, y0, z) and bursts at height `top`.
  rocket(x, z, top, o = {}) {
    const G = this.G, y0 = o.y0 ?? 0.2, g = 16, v0 = Math.sqrt(2 * g * (top - y0)), T = v0 / g, sx = (o.drift || [0, 0])[0], sz = (o.drift || [0, 0])[1], steps = Math.ceil(T / 0.035);
    G.audio.one('whoosh', 0.14, 1.5 + Math.random() * 0.4, x, y0, z);
    for (let i = 0; i < steps; i++) G.after(i * 0.035, () => {
      const t = i * 0.035, y = y0 + v0 * t - 0.5 * g * t * t, vy = v0 - g * t;
      this.emit(x + sx * t, y, z + sz * t, sx, vy, sz, '#ffe2a0', 0.1 * (o.size || 1), 0.22, 0, 0, 1);
      this.emit(x + sx * t + (Math.random() - 0.5) * 0.12, y - 0.2, z + sz * t + (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.8, -1.5, (Math.random() - 0.5) * 0.8, '#ffc46a', 0.13 * (o.size || 1), 0.55, 2, 1.5, 4);
    });
    G.after(T, () => this.shell(x + sx * T, top, z + sz * T, o));
  }
  // A party popper: paper confetti thrown in a cone, a flash and a little smoke.
  confetti(x, y, z, o = {}) {
    const R = Math.random, n = Math.round((o.n || 36) * (this.G.lowQ ? 0.65 : 1)), d = o.dir || [0, 1, 0], sp = o.speed || 9, spread = o.spread ?? 0.45;
    const cols = o.colors || ['#ff5d6c', '#ffd23f', '#3ec6ff', '#7bdc4c', '#ff9a3c', '#fff4dc', '#c58bff'];
    for (let i = 0; i < n; i++) {
      const k = sp * (0.45 + R() * 0.75);
      this.emit(x, y, z, (d[0] + (R() - 0.5) * 2 * spread) * k, (d[1] + (R() - 0.5) * spread) * k, (d[2] + (R() - 0.5) * 2 * spread) * k, cols[(R() * cols.length) | 0], (o.size || 0.135) * (0.7 + R() * 0.6), (o.life || 2.3) * (0.7 + R() * 0.5), 5.2, 2.7, 2);
    }
    for (let i = 0; i < 8; i++) { const k = sp * (0.8 + R() * 0.5); this.emit(x, y, z, (d[0] + (R() - 0.5) * spread) * k, (d[1] + (R() - 0.5) * spread * 0.6) * k, (d[2] + (R() - 0.5) * spread) * k, '#ffe2a0', 0.07, 0.45, 5, 2.5, 1); }
    this.emit(x, y, z, 0, 0, 0, '#fff4dc', 1.1, 0.12, 0, 0, 0);
    this.puff(x, y + 0.1, z, { n: 3, size: 0.2 });
  }
  // soft smoke or steam
  puff(x, y, z, o = {}) {
    const R = Math.random;
    for (let i = 0; i < (o.n || 4); i++) this.emit(x + (R() - 0.5) * 0.2, y, z + (R() - 0.5) * 0.2, (R() - 0.5) * (o.spread ?? 1), 0.6 + R() * (o.up ?? 0.9), (R() - 0.5) * (o.spread ?? 1), o.color || '#f6f1e8', (o.size || 0.26) * (0.7 + R() * 0.6), (o.life || 1.0) * (0.7 + R() * 0.6), -0.5, 1.6, 3);
  }
  firework(x, y, z, hue = Math.random()) { this.shell(x, y, z, { hue }); }

  ring(x, y, z, color = '#ffffff', size = 1.6) {
    let r = this.rings[0]; for (const q of this.rings) if (q.t > r.t) r = q;
    r.t = 0; r.size = size; r.m.position.set(x, y + 0.03, z); r.m.material.color.set(color); r.m.visible = true;
  }

  flower(x, y, z, color, s = 1) {
    const G = this.G, slot = this.flowerB.add(), st = this.stemB.add(), h = (0.35 + Math.random() * 0.4) * s, yaw = Math.random() * 6.28;
    _c.set(color); this.flowerB.setColor(slot, _c); this.flowerB.setColor2(slot, _c);
    _c.set('#4f9a4a'); this.stemB.setColor(st, _c); this.stemB.setColor2(st, _c);
    const f = { slot, st, x, y, z, h, s: s * (0.9 + Math.random() * 0.5), yaw, born: G.simT, k: -1 };
    this.flowers.push(f); this.growing.push(f); this.setFlower(f, 0);
    return f;
  }
  setFlower(f, k) {
    if (f.k === k) return; f.k = k;
    const e = k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2), sy = Math.sin(f.yaw / 2), cy = Math.cos(f.yaw / 2);
    this.stemB.setTRS(f.st, f.x, f.y, f.z, 0, 0, 0, 1, e, f.h * e, e);
    this.flowerB.setTRS(f.slot, f.x, f.y + f.h * e, f.z, 0, sy, 0, cy, f.s * e, f.s * e, f.s * e);
  }

  // Paintable ground overlay covering the square [cx-r, cx+r] x [cz-r, cz+r]
  makePaint(cx, cz, r, o = {}) {
    const res = this.G.lowQ ? 512 : 1024, cv = document.createElement('canvas'); cv.width = cv.height = res;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: o.rough ?? 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(cx, (o.y || 0) + 0.004, cz); mesh.receiveShadow = true; mesh.renderOrder = 1;
    this.G.scene.add(mesh);
    this.paint = { cv, g: cv.getContext('2d'), tex, mesh, cx, cz, r, res, dirty: false };
    return this.paint;
  }
  splat(x, z, rad, color, alpha = 0.9, blobs = 5) {
    const p = this.paint; if (!p) return;
    const k = p.res / (p.r * 2), px = (x - p.cx + p.r) * k, py = (z - p.cz + p.r) * k, g = p.g;
    g.globalAlpha = alpha; g.fillStyle = color;
    g.beginPath(); g.arc(px, py, rad * k, 0, 7); g.fill();
    for (let i = 0; i < blobs; i++) { const a = Math.random() * 6.28, d = rad * (0.5 + Math.random() * 0.8), r2 = rad * (0.15 + Math.random() * 0.4); g.beginPath(); g.arc(px + Math.cos(a) * d * k, py + Math.sin(a) * d * k, r2 * k, 0, 7); g.fill(); }
    g.globalAlpha = 1; p.dirty = true;
  }

  showMarkers(ents) { this.markEnts = ents; }

  update(dt, simDt) {
    const G = this.G; this.time += dt;
    this.pmat.uniforms.uTime.value = this.time % 1000;
    if (this.alive) {
      const N = this.N, p = this.p, v = this.v, life = this.life; let any = 0;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= simDt; const j = i * 3;
        if (life[i] <= 0) { this.d[i * 4 + 1] = 0; continue; }
        any = 1;
        const d = Math.exp(-this.drag[i] * simDt);
        v[j] *= d; v[j + 1] = v[j + 1] * d - this.grav[i] * simDt; v[j + 2] *= d;
        p[j] += v[j] * simDt; p[j + 1] += v[j + 1] * simDt; p[j + 2] += v[j + 2] * simDt;
        this.d[i * 4 + 1] = life[i] / this.max[i];
      }
      this.alive = any;
      for (const a of this.attrs) a.needsUpdate = true;
    }
    for (let i = this.growing.length - 1; i >= 0; i--) { const f = this.growing[i], k = (G.simT - f.born) / 0.9; this.setFlower(f, Math.min(1, k)); if (k >= 1) this.growing.splice(i, 1); }
    for (const r of this.rings) { if (r.t >= 1) continue; r.t += dt * 1.8; const s = r.size * (0.3 + r.t * 1.4); r.m.scale.set(s, 1, s); r.m.material.opacity = Math.max(0, 0.7 * (1 - r.t)); if (r.t >= 1) r.m.visible = false; }
    // start markers bob above starter dominoes while waiting
    const show = G.state === 'ready' && this.markEnts && !this.hideMarkers;
    for (let i = 0; i < this.markers.length; i++) {
      const m = this.markers[i], e = show ? this.markEnts[i] : null;
      if (!e || e.dead) { m.visible = false; continue; }
      const up = e.up || [0, 1, 0], hgt = e.sy * 0.5 + 0.5 + Math.sin(this.time * 3 + i) * 0.1;
      m.visible = true; m.position.set(e.x + up[0] * hgt, e.y + up[1] * hgt, e.z + up[2] * hgt); m.rotation.y = this.time * 1.6;
      if (e.batch) e.batch.setGlow(e.slot, 0.35 + 0.3 * Math.sin(this.time * 4));
    }
    if (this.paint && this.paint.dirty) { this.paint.tex.needsUpdate = true; this.paint.dirty = false; }
  }

  rewind(ts, u) {
    for (const f of this.flowers) this.setFlower(f, Math.max(0, Math.min(1, (ts - f.born) / 0.9)));
    if (this.paint) this.paint.mesh.material.opacity = 1 - u;
  }
}
