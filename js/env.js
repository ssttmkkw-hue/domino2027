// Environments: sky, lighting, ground, props and ambient particles.
import * as THREE from 'three';
import { canvasTex } from './batches.js';
import { makeRng } from './paths.js';

const C = h => new THREE.Color(h);

export const ENVS = {
  workshop: {
    name: 'Wooden workshop', sky: ['#5a4634', '#d9b48a', '#8a6a4c'], fog: ['#c9a57c', 0.0065],
    sun: ['#ffe2b8', 2.9, [0.45, 1, 0.4]], hemi: ['#ffe9cf', '#6b4a30', 0.7], fill: ['#ffd0a0', 0.3], ibl: 0.7,
    ground: 'planks', gcol: '#ffffff', rough: 0.55, bloom: [0.10, 0.95], exposure: 1.0, motes: ['#ffe6c0', 220, 0.05, 'dust'], style: 'wood',
  },
  lunar: {
    name: 'Spring Festival', hidden: true, sky: ['#c8402f', '#ffe1bd', '#f4ad86'], fog: ['#f8d2b0', 0.004],
    sun: ['#fff2dc', 2.7, [0.35, 1, 0.4]], hemi: ['#fff0e0', '#d98a6a', 0.6], fill: ['#ffd9a0', 0.3], ibl: 0.45,
    ground: 'dots', gcol: '#edc3ae', rough: 0.5, bloom: [0.1, 0.95], exposure: 1.0, motes: ['#ffd27a', 120, 0.08, 'petal'], style: 'ceramic',
  },
  // level 2: a dark flat with warm dust in the lamplight; when the lights come on the bloom is turned down so that the
  // fireworks keep their fine sparks
  midnight: {
    name: 'Midnight', hidden: true, sky: ['#050818', '#101a44', '#050818'], fog: ['#080d26', 0.004],
    sun: ['#9db8ff', 0.85, [-0.45, 1, 0.5]], hemi: ['#5a70c8', '#0a0e26', 0.75], fill: ['#5f7fe0', 0.25], ibl: 0.4,
    ground: 'night', gcol: '#ffffff', rough: 0.5, bloom: [0.3, 0.8], exposure: 1.05, motes: ['#ffe2b0', 120, 0.05, 'dust'], style: 'ceramic', glowOnFall: 0.42,
  },
  midnightOn: {
    name: 'Midnight, lights on', hidden: true, sky: ['#070b24', '#1c2860', '#070b24'], fog: ['#141c48', 0.003],
    sun: ['#ffe6bd', 1.4, [-0.45, 1, 0.5]], hemi: ['#ffe2b4', '#2a2c56', 0.82], fill: ['#ffc98a', 0.32], ibl: 0.5,
    ground: 'night', gcol: '#ffffff', rough: 0.5, bloom: [0.17, 0.88], exposure: 1.05, motes: ['#ffe0a0', 110, 0.05, 'rise'], style: 'ceramic', glowOnFall: 0.42,
  },
};

function groundTex(type) {
  const R = Math.random;
  switch (type) {
    case 'planks': return [canvasTex(1024, (g, s) => {
      const tones = ['#c9935a', '#d6a26a', '#bf8750', '#cf9c63', '#c38e58', '#dbab74'];
      const ph = s / 6;
      for (let r = 0; r < 6; r++) {
        let x = -R() * s * 0.4;
        while (x < s) {
          const w = s * (0.35 + R() * 0.3);
          g.fillStyle = tones[(R() * tones.length) | 0]; g.fillRect(x, r * ph, w, ph);
          for (let i = 0; i < 26; i++) {
            g.strokeStyle = `rgba(90,50,20,${0.03 + R() * 0.07})`; g.lineWidth = 0.6 + R() * 1.6; g.beginPath();
            const yy = r * ph + R() * ph; g.moveTo(x, yy); g.bezierCurveTo(x + w * 0.3, yy + (R() - 0.5) * 8, x + w * 0.6, yy + (R() - 0.5) * 8, x + w, yy + (R() - 0.5) * 5); g.stroke();
          }
          g.fillStyle = 'rgba(60,30,10,0.35)'; g.fillRect(x + w - 1.5, r * ph, 1.5, ph);
          x += w;
        }
        g.fillStyle = 'rgba(60,30,10,0.4)'; g.fillRect(0, r * ph, s, 1.5);
      }
    }), 14];
    case 'sand': return [canvasTex(512, (g, s) => {
      g.fillStyle = '#e9dfcb'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${150 + R() * 60 | 0},${135 + R() * 50 | 0},${105 + R() * 40 | 0},0.13)`; g.fillRect(R() * s, R() * s, 1.3, 1.3); }
      for (let i = 0; i < 16; i++) {
        const y = (i + 0.5) * s / 16;
        g.strokeStyle = 'rgba(120,100,70,0.16)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
        g.strokeStyle = 'rgba(255,255,245,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y + 4); g.lineTo(s, y + 4); g.stroke();
      }
    }), 5];
    case 'dots': return [canvasTex(512, (g, s) => {
      g.fillStyle = '#ffd3e4'; g.fillRect(0, 0, s, s);
      const cols = ['#fff', '#ffe98a', '#b9e8ff', '#c9f5c2', '#ffb3cf'];
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        g.fillStyle = cols[(i * 3 + j * 5) % cols.length]; g.globalAlpha = 0.55;
        g.beginPath(); g.arc((i + 0.5 + (j % 2) * 0.5) * s / 8 % s, (j + 0.5) * s / 8, s / 46, 0, 7); g.fill();
      }
      g.globalAlpha = 1;
    }), 9];
    case 'grid': return [canvasTex(512, (g, s) => {
      g.fillStyle = '#0a0818'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#2a3cff'; g.lineWidth = 2; g.globalAlpha = 0.55;
      for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * s / 4, 0); g.lineTo(i * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); }
      g.globalAlpha = 1; g.strokeStyle = '#38e8ff'; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
    }), 8, true];
    case 'grass': return [canvasTex(512, (g, s) => {
      g.fillStyle = '#79b85a'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(${70 + R() * 80 | 0},${150 + R() * 70 | 0},${60 + R() * 50 | 0},0.35)`;
        g.fillRect(R() * s, R() * s, 1.5, 2 + R() * 3);
      }
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,${180 + R() * 70 | 0},0.5)`; g.beginPath(); g.arc(R() * s, R() * s, 1.6, 0, 7); g.fill(); }
    }), 7];
    case 'asphalt': return [canvasTex(512, (g, s) => {
      g.fillStyle = '#2b2d3a'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) { const v = 30 + R() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 12},0.35)`; g.fillRect(R() * s, R() * s, 1.4, 1.4); }
    }), 7];
    case 'moon': return [canvasTex(1024, (g, s) => {
      g.fillStyle = '#8c8e98'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 16000; i++) { const v = 100 + R() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v + 8},0.25)`; g.fillRect(R() * s, R() * s, 1.6, 1.6); }
      for (let i = 0; i < 26; i++) {
        const x = R() * s, y = R() * s, r = 8 + R() * R() * 60;
        const gr = g.createRadialGradient(x, y, r * 0.2, x, y, r);
        gr.addColorStop(0, 'rgba(60,62,72,0.55)'); gr.addColorStop(0.8, 'rgba(70,72,82,0.4)'); gr.addColorStop(0.92, 'rgba(215,215,225,0.5)'); gr.addColorStop(1, 'rgba(140,142,152,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
    }), 28];
    case 'snow': return [canvasTex(512, (g, s) => {
      g.fillStyle = '#f1f5f9'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${190 + R() * 40 | 0},${205 + R() * 40 | 0},${225 + R() * 30 | 0},0.3)`; g.beginPath(); g.arc(R() * s, R() * s, 1 + R() * 3, 0, 7); g.fill(); }
    }), 6];
    default: return [canvasTex(512, (g, s) => {
      g.fillStyle = '#0d1430'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${40 + R() * 40 | 0},${60 + R() * 50 | 0},${120 + R() * 60 | 0},0.25)`; g.fillRect(R() * s, R() * s, 1.5, 1.5); }
    }), 6];
  }
}

const SkyShader = {
  uniforms: { uTop: { value: C('#000') }, uHor: { value: C('#000') }, uBot: { value: C('#000') }, uStars: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: C('#fff') }, uTime: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(p.xyz, 1.0); gl_Position.z = gl_Position.w * 0.9999; }',
  fragmentShader: `uniform vec3 uTop, uHor, uBot, uSun, uSunCol; uniform float uStars, uTime; varying vec3 vDir;
    float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main(){ vec3 d = normalize(vDir); float y = d.y;
      vec3 c = y > 0.0 ? mix(uHor, uTop, pow(smoothstep(0.0, 1.0, y), 0.55)) : mix(uHor, uBot, pow(smoothstep(0.0, 1.0, -y), 0.4));
      float sd = max(dot(d, normalize(uSun)), 0.0);
      c += uSunCol * (pow(sd, 350.0) * 1.6 + pow(sd, 12.0) * 0.12);
      if (uStars > 0.0) { vec3 g = floor(d * 190.0); float h = hash(g); float tw = 0.7 + 0.3 * sin(uTime * 2.0 + h * 60.0);
        c += vec3(0.9, 0.95, 1.0) * step(0.9972, h) * uStars * tw * smoothstep(-0.05, 0.3, y) * (0.5 + 2.0 * fract(h * 37.0)); }
      gl_FragColor = vec4(c, 1.0); }`,
};

const MoteShader = {
  vertexShader: `attribute vec4 aSeed; uniform float uTime, uSize, uMode, uPx; uniform vec3 uCenter; varying float vA;
    void main(){ vec3 p = position; float t = uTime;
      if (uMode < 0.5) { p += vec3(sin(t * 0.21 + aSeed.x * 6.3), sin(t * 0.17 + aSeed.y * 6.3) * 0.6, cos(t * 0.19 + aSeed.z * 6.3)) * 1.2; }
      else if (uMode < 1.5) { p.y = mod(p.y - t * (0.5 + aSeed.x * 0.5), 14.0); p.x += sin(t * 0.7 + aSeed.y * 6.3) * 1.2; p.z += cos(t * 0.6 + aSeed.z * 6.3) * 0.9; }
      else if (uMode < 2.5) { p.y = mod(p.y + t * (0.25 + aSeed.x * 0.35), 14.0); }
      else if (uMode < 3.5) { p += vec3(sin(t * 0.5 + aSeed.x * 6.3) * 2.0, sin(t * 0.8 + aSeed.y * 6.3) * 0.8, cos(t * 0.4 + aSeed.z * 6.3) * 2.0); }
      else { p.y = mod(p.y - t * (1.1 + aSeed.x * 0.9), 14.0); p.x += sin(t * 0.9 + aSeed.y * 6.3) * 0.5; }
      vec3 rel = mod(p - uCenter + vec3(24.0, 0.0, 24.0), vec3(48.0, 1000.0, 48.0)) - vec3(24.0, 0.0, 24.0);
      vec4 mv = modelViewMatrix * vec4(uCenter.x + rel.x, p.y, uCenter.z + rel.z, 1.0);
      vA = (uMode > 2.5 && uMode < 3.5) ? (0.25 + 0.75 * pow(max(0.0, sin(t * (0.8 + aSeed.w) + aSeed.w * 40.0)), 3.0)) : (0.45 + 0.55 * aSeed.w);
      vA *= smoothstep(24.0, 16.0, length(rel.xz));
      gl_PointSize = uSize * uPx * (0.5 + aSeed.w) / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 uColor; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(d)); gl_FragColor = vec4(uColor * a * vA, a * vA); }`,
};

export class Env {
  constructor(G) {
    this.G = G; this.id = null; this.time = 0;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ ...SkyShader, uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    G.scene.add(this.sky);
    G.scene.fog = new THREE.FogExp2(0xffffff, 0.006);
    this.gmat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(420, 72), this.gmat);
    this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true; this.ground.position.y = -0.002;
    G.scene.add(this.ground);
    this.props = new THREE.Group(); G.scene.add(this.props);
    const n = 320, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * 48; pos[i * 3 + 1] = 0.3 + Math.random() * 13; pos[i * 3 + 2] = Math.random() * 48; for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random(); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    this.moteMat = new THREE.ShaderMaterial({ ...MoteShader, uniforms: { uTime: { value: 0 }, uSize: { value: 0.06 }, uMode: { value: 0 }, uPx: { value: 600 }, uCenter: { value: new THREE.Vector3() }, uColor: { value: C('#fff') } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.motes = new THREE.Points(mg, this.moteMat); this.motes.frustumCulled = false; G.scene.add(this.motes);
    this.pmrem = new THREE.PMREMGenerator(G.renderer);
    this.cur = null; this.tgt = null; this.texCache = {};
  }

  pack(e) {
    return {
      top: C(e.sky[0]), hor: C(e.sky[1]), bot: C(e.sky[2]), fog: C(e.fog[0]), fogD: e.fog[1],
      sun: C(e.sun[0]), sunI: e.sun[1], dir: new THREE.Vector3(...e.sun[2]).normalize(),
      hs: C(e.hemi[0]), hg: C(e.hemi[1]), hI: e.hemi[2], fillC: C(e.fill[0]), fillI: e.fill[1],
      bloom: e.bloom[0], thr: e.bloom[1], exp: e.exposure, ibl: e.ibl ?? 0.8, stars: e.stars || 0, gcol: C(e.gcol || '#fff'), rough: e.rough,
    };
  }

  // Switch environment. `instant` skips the colour cross-fade.
  set(id, { instant = false, bounds = null, keepGround = false } = {}) {
    const e = ENVS[id] || ENVS.workshop, G = this.G;
    this.id = id; this.def = e; this.tgt = this.pack(e);
    if (instant || !this.cur) { this.cur = this.pack(e); }
    if (!keepGround) {
      const key = e.ground;
      if (!this.texCache[key]) this.texCache[key] = groundTex(key);
      const [tex, tile, emissive] = this.texCache[key];
      tex.repeat.set(840 / tile, 840 / tile);
      this.gmat.map = tex; this.gmat.emissiveMap = emissive ? tex : null; this.gmat.emissive.set(emissive ? '#6a7cff' : '#000'); this.gmat.emissiveIntensity = emissive ? 1.4 : 0;
      this.gmat.needsUpdate = true;
      this.buildProps(id, bounds || G.bounds);
    }
    const m = e.motes; this.moteMat.uniforms.uColor.value.set(m[0]); this.motes.geometry.setDrawRange(0, Math.min(320, G.lowQ ? m[1] / 2 : m[1]));
    this.moteMat.uniforms.uSize.value = m[2]; this.moteMat.uniforms.uMode.value = { dust: 0, petal: 1, rise: 2, firefly: 3, snow: 4 }[m[3]] || 0;
    this.envDirty = true;
    this.apply();
    const bare = !!(G.def && G.def.noGround); this.props.visible = !bare && !(G.def && G.def.noProps); if (bare) this.ground.visible = false;
    G.emit('env', id);
  }

  dirOf(c) { const d = this.G.def && this.G.def.sunDir; return d ? new THREE.Vector3(...d).normalize() : c.dir; }

  apply() {
    const c = this.cur, G = this.G, u = this.sky.material.uniforms;
    // a level may ask for its own light direction (sun, sky glow and reflections follow it)
    const dir = this.dirOf(c);
    u.uTop.value.copy(c.top); u.uHor.value.copy(c.hor); u.uBot.value.copy(c.bot); u.uStars.value = c.stars; u.uSun.value.copy(dir); u.uSunCol.value.copy(c.sun).multiplyScalar(Math.min(1, c.sunI / 3));
    G.scene.fog.color.copy(c.fog); G.scene.fog.density = c.fogD;
    G.sun.color.copy(c.sun); G.sun.intensity = c.sunI; G.sunDir.copy(dir);
    G.hemi.color.copy(c.hs); G.hemi.groundColor.copy(c.hg); G.hemi.intensity = c.hI;
    G.fill.color.copy(c.fillC); G.fill.intensity = c.fillI; G.fill.position.set(-dir.x, 0.6, -dir.z);
    G.bloom.strength = G.qLevel >= 2 ? 0 : c.bloom; G.bloom.threshold = c.thr; G.bloom.radius = 0.4;
    G.renderer.toneMappingExposure = c.exp; G.scene.environmentIntensity = c.ibl;
    this.gmat.color.copy(c.gcol); this.gmat.roughness = c.rough;
  }

  update(dt, camTarget, camDist) {
    this.time += dt;
    const G = this.G, c = this.cur, t = this.tgt;
    if (t && c) {
      const k = 1 - Math.exp(-dt * (this.fadeRate || 2.2));
      let moving = false;
      for (const key of ['top', 'hor', 'bot', 'fog', 'sun', 'hs', 'hg', 'fillC', 'gcol']) { if (Math.abs(c[key].r - t[key].r) + Math.abs(c[key].g - t[key].g) + Math.abs(c[key].b - t[key].b) > 0.004) { c[key].lerp(t[key], k); moving = true; } }
      for (const key of ['fogD', 'sunI', 'hI', 'fillI', 'bloom', 'thr', 'exp', 'stars', 'rough', 'ibl']) { if (Math.abs(c[key] - t[key]) > 1e-4) { c[key] += (t[key] - c[key]) * k; moving = true; } }
      if (c.dir.distanceToSquared(t.dir) > 1e-5) { c.dir.lerp(t.dir, k).normalize(); moving = true; }
      if (moving) { this.apply(); this.envDirty = true; this.envWait = 0.25; }
    }
    if (this.envDirty) { this.envWait = (this.envWait || 0) - dt; if (this.envWait <= 0) { this.bakeEnv(); this.envDirty = false; } }
    this.sky.position.copy(G.camera.position); this.sky.scale.setScalar(700);
    this.sky.material.uniforms.uTime.value = this.time;
    this.ground.position.x = Math.round(camTarget.x / 28) * 28; this.ground.position.z = Math.round(camTarget.z / 28) * 28;
    if (this.def && this.def.island) { this.ground.position.x = this.islandC.x; this.ground.position.z = this.islandC.z; }
    const mu = this.moteMat.uniforms; mu.uTime.value = this.time; mu.uCenter.value.copy(camTarget); mu.uPx.value = G.vh * G.pr * 0.9;
    // shadow frustum follows the camera target
    const half = Math.max(14, Math.min(85, camDist * 0.85)), sc = G.sun.shadow.camera;
    G.sun.target.position.copy(camTarget);
    G.sun.position.copy(camTarget).addScaledVector(G.sunDir, 120);
    if (Math.abs(sc.right - half) > 0.5) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 10; sc.far = 260; sc.updateProjectionMatrix(); }
  }

  bakeEnv() {
    const G = this.G, c = this.cur;
    const s = new THREE.Scene();
    const sky = new THREE.Mesh(this.sky.geometry, this.sky.material); sky.scale.setScalar(50); s.add(sky);
    const box = (col, i, x, y, z, sx, sy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: C(col).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    const sd = this.dirOf(c);
    box(c.sun, 3.2 * Math.min(1.2, c.sunI / 2.6 + 0.25), sd.x * 20, sd.y * 20, sd.z * 20, 14, 14);
    box(c.fillC, 1.4, -sd.x * 22, 9, -sd.z * 22, 16, 9);
    box(c.hs, 1.0, 0, 24, 0, 24, 24);
    const old = this.envRT;
    const pos = this.sky.position.clone(); const u = this.sky.material.uniforms.uStars.value; this.sky.material.uniforms.uStars.value = 0;
    this.envRT = this.pmrem.fromScene(s, 0.035);
    this.sky.material.uniforms.uStars.value = u; this.sky.position.copy(pos);
    G.scene.environment = this.envRT.texture; G.scene.environmentIntensity = c.ibl;
    if (old) old.dispose();
    s.traverse(o => { if (o.isMesh && o !== sky) { o.geometry.dispose(); o.material.dispose(); } });
  }

  buildProps(id, b) {
    const P = this.props;
    for (const o of [...P.children]) { P.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); }); }
    const rng = makeRng(id.length * 131 + 7), R = b.r + 5, cx = b.cx, cz = b.cz;
    const M = (col, rough = 0.7, extra) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, ...extra });
    const add = (geo, mat, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; P.add(m); return m; };
    const ring = (n, fn, r0 = R + 5, r1 = R + 30) => { for (let i = 0; i < n; i++) { const a = (i + rng() * 0.8) / n * Math.PI * 2, r = r0 + rng() * (r1 - r0); fn(cx + Math.cos(a) * r, cz + Math.sin(a) * r, a, i); } };
    const box = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 20, 14), cyl = new THREE.CylinderGeometry(1, 1, 1, 20), cone = new THREE.ConeGeometry(1, 1, 16), ico = new THREE.IcosahedronGeometry(1, 1), dod = new THREE.DodecahedronGeometry(1, 0), tor = new THREE.TorusGeometry(1, 0.32, 14, 32);
    this.ground.scale.setScalar(1); this.ground.visible = true;
    this.islandC = new THREE.Vector3(cx, 0, cz);
    if (id === 'workshop') {
      const cols = ['#e4572e', '#f3a712', '#a8c256', '#3d8bbf', '#8e6bbf', '#f2e8cf'].map(c => M(c, 0.6));
      ring(14, (x, z, a, i) => {
        const s = 1.4 + rng() * 1.8, m = cols[i % cols.length], k = rng();
        if (k < 0.4) { add(box, m, x, s / 2, z, s, s, s, rng() * 3); if (rng() < 0.5) add(box, cols[(i + 2) % 6], x, s + s * 0.35, z, s * 0.7, s * 0.7, s * 0.7, rng() * 3); }
        else if (k < 0.7) add(cyl, m, x, s * 0.6, z, s * 0.55, s * 1.2, s * 0.55);
        else if (k < 0.88) add(sph, m, x, s * 0.6, z, s * 0.6);
        else { const tri = add(cone, m, x, s * 0.7, z, s * 0.7, s * 1.4, s * 0.7); tri.rotation.y = rng() * 3; }
      });
    } else if (id === 'garden' || id === 'winter') {
      const rock = M(id === 'winter' ? '#9aa5ad' : '#8b8d86', 0.95), trunk = M('#6b4a35', 0.9), win = id === 'winter';
      const leaf = [M(win ? '#e8eef2' : '#f2a7bd', 0.85), M(win ? '#dfe7ec' : '#7fae6a', 0.85), M(win ? '#f4f7f9' : '#f7c6d4', 0.85)];
      ring(20, (x, z, a, i) => {
        const k = rng();
        if (k < 0.45) { const s = 0.8 + rng() * 2; add(dod, rock, x, s * 0.35, z, s, s * 0.6, s * 0.85, rng() * 3); if (rng() < 0.5) add(dod, rock, x + s, s * 0.2, z + 0.4, s * 0.5, s * 0.35, s * 0.5, rng() * 3); }
        else if (k < 0.85) { const h = 3 + rng() * 3; add(cyl, trunk, x, h / 2, z, 0.22, h, 0.22); const lf = leaf[(rng() * 3) | 0]; add(ico, lf, x, h + 0.6, z, 1.8 + rng(), 1.3, 1.8 + rng()); add(ico, lf, x + 1.1, h, z + 0.5, 1.2, 0.9, 1.2); add(ico, lf, x - 0.9, h + 0.2, z - 0.7, 1.3, 0.9, 1.3); }
        else { const st = M('#b9b4a6', 0.9); add(box, st, x, 0.5, z, 0.5, 1, 0.5); add(box, st, x, 1.2, z, 0.9, 0.5, 0.9); add(cone, st, x, 1.75, z, 0.85, 0.6, 0.85).rotation.y = Math.PI / 4; add(box, M('#ffdf9a', 0.5, { emissive: '#ffc766', emissiveIntensity: win ? 1.6 : 0.6 }), x, 1.2, z, 0.5, 0.3, 0.5); }
      });
      if (!win) { const red = M('#c8402f', 0.6), a = rng() * 6.28, x = cx + Math.cos(a) * (R + 9), z = cz + Math.sin(a) * (R + 9), ry = -a + Math.PI / 2; const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; P.add(g);
        const part = (sx, sy, sz, px, py) => { const m = new THREE.Mesh(box, red); m.scale.set(sx, sy, sz); m.position.set(px, py, 0); m.castShadow = true; g.add(m); };
        part(0.5, 7, 0.5, -2.6, 3.5); part(0.5, 7, 0.5, 2.6, 3.5); part(7.6, 0.5, 0.7, 0, 7.1); part(6.2, 0.35, 0.5, 0, 5.8); }
    } else if (id === 'candy') {
      const cols = ['#ff5d8f', '#ffd23f', '#7bdc4c', '#35c6ff', '#b57bff', '#ffffff'], stick = M('#fff8f0', 0.5);
      ring(18, (x, z, a, i) => {
        const k = rng(), m = new THREE.MeshPhysicalMaterial({ color: cols[i % 6], roughness: 0.2, clearcoat: 1 });
        if (k < 0.45) { const h = 3 + rng() * 4; add(cyl, stick, x, h / 2, z, 0.12, h, 0.12); const d = add(cyl, m, x, h + 0.9, z, 1.2, 0.3, 1.2); d.rotation.x = Math.PI / 2; d.rotation.z = rng() * 3; d.rotation.y = -a + Math.PI / 2; }
        else if (k < 0.8) { const s = 1 + rng() * 1.6; add(sph, m, x, 0, z, s, s * 1.15, s); }
        else { const s = 1.2 + rng(); const t = add(tor, m, x, s * 0.35, z, s); t.rotation.x = Math.PI / 2; }
      });
    } else if (id === 'neon') {
      const cols = ['#00eaff', '#ff2fb0', '#8a5bff', '#3dff7a'];
      ring(14, (x, z, a, i) => {
        const c = cols[i % 4], m = new THREE.MeshStandardMaterial({ color: '#05030f', emissive: c, emissiveIntensity: 2.2, roughness: 0.4 });
        if (i % 3 === 0) { const s = 2 + rng() * 2; const t = add(new THREE.TorusGeometry(1, 0.035, 8, 64), m, x, 3 + rng() * 4, z, s); t.rotation.set(rng() * 3, rng() * 3, 0); t.castShadow = false; }
        else { const h = 4 + rng() * 9; add(box, M('#0d0a22', 0.4), x, h / 2, z, 0.7, h, 0.7); const e = add(box, m, x, h / 2, z, 0.74, h * 0.9, 0.08); e.castShadow = false; const e2 = add(box, m, x, h / 2, z, 0.08, h * 0.9, 0.74); e2.castShadow = false; }
      }, R + 2, R + 24);
    } else if (id === 'island') {
      const IR = Math.max(b.r * 1.35 + 6, 26);
      this.ground.scale.setScalar(IR / 420);
      const rockM = M('#8a7765', 0.95), dirt = M('#6f5a48', 1);
      const under = add(new THREE.ConeGeometry(1, 1, 40, 4), dirt, cx, -IR * 0.45 - 0.01, cz, IR, IR * 0.9, IR); under.rotation.x = Math.PI; under.castShadow = false;
      const rim = add(new THREE.CylinderGeometry(1, 0.97, 1, 64, 1, true), M('#5f9a4a', 0.95), cx, -0.6, cz, IR, 1.2, IR); rim.castShadow = false;
      const cloud = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25 });
      for (let i = 0; i < 14; i++) { const a = rng() * 6.28, r = IR + 14 + rng() * 60, y = -14 + rng() * 26, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, s = 3 + rng() * 5; for (let k = 0; k < 4; k++) { const m = add(sph, cloud, x + (k - 1.5) * s * 0.7, y + (k % 2) * s * 0.2, z + rng() * 2, s * (0.7 + rng() * 0.5), s * 0.5, s * 0.7); m.castShadow = false; } }
      for (let i = 0; i < 7; i++) { const a = rng() * 6.28, r = IR + 8 + rng() * 30, y = -6 + rng() * 12, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, s = 1.5 + rng() * 3; const c1 = add(new THREE.ConeGeometry(1, 1, 9), rockM, x, y - s * 0.6, z, s, s * 1.3, s); c1.rotation.x = Math.PI; add(cyl, M('#79b85a', 0.95), x, y + 0.08, z, s, 0.22, s); }
      const trunk = M('#7a563c', 0.9), leaf = M('#5fa052', 0.9);
      for (let i = 0; i < 9; i++) { const a = rng() * 6.28, r = IR - 2 - rng() * 3, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, h = 2 + rng() * 2; if (Math.hypot(x - cx, z - cz) < b.r + 2) continue; add(cyl, trunk, x, h / 2, z, 0.2, h, 0.2); add(ico, leaf, x, h + 0.8, z, 1.4, 1.5, 1.4); }
      this.islandR = IR;
    } else if (id === 'city') {
      const wt = canvasTex(128, (g, s) => { g.fillStyle = '#10121c'; g.fillRect(0, 0, s, s); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if (Math.random() < 0.45) { g.fillStyle = Math.random() < 0.8 ? '#ffd98a' : '#9fd0ff'; g.fillRect(i * 16 + 4, j * 16 + 4, 8, 9); } });
      ring(34, (x, z, a, i) => {
        const h = 4 + rng() * rng() * 22, w = 2.5 + rng() * 2.5, t = wt.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.round(w / 2.5)), Math.max(1, Math.round(h / 3)));
        const m = new THREE.MeshStandardMaterial({ color: '#23263a', roughness: 0.6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.1 });
        add(box, m, x, h / 2, z, w, h, w, rng() * 0.6);
      }, R + 4, R + 40);
    } else if (id === 'space') {
      const rock = M('#777a85', 1);
      ring(16, (x, z) => { const s = 0.6 + rng() * 2.4; add(dod, rock, x, s * 0.3, z, s, s * 0.7, s, rng() * 3); });
      const pl = add(sph, new THREE.MeshStandardMaterial({ color: '#3f7fd8', roughness: 0.8, emissive: '#1b3f8a', emissiveIntensity: 0.5 }), cx - 150, 70, cz - 210, 34); pl.castShadow = false;
      const ringM = add(new THREE.TorusGeometry(1, 0.06, 2, 80), new THREE.MeshBasicMaterial({ color: '#d8c7a0', transparent: true, opacity: 0.7 }), cx + 190, 95, cz - 150, 26); ringM.rotation.set(1.2, 0.3, 0); ringM.castShadow = false;
      const p2 = add(sph, new THREE.MeshStandardMaterial({ color: '#e0b27a', roughness: 0.9, emissive: '#7a5a30', emissiveIntensity: 0.4 }), cx + 190, 95, cz - 150, 15); p2.castShadow = false;
    } else if (id === 'night') {
      const pine = M('#0f2030', 0.95), trunk = M('#1a1412', 1);
      ring(22, (x, z) => { const h = 4 + rng() * 6; add(cyl, trunk, x, 0.6, z, 0.25, 1.2, 0.25); add(cone, pine, x, 1 + h * 0.5, z, 1.5 + rng(), h, 1.5 + rng()); }, R + 3, R + 34);
      const moon = add(sph, new THREE.MeshBasicMaterial({ color: '#f4f1df' }), cx - 120, 110, cz + 190, 15); moon.castShadow = false;
    }
  }
}
