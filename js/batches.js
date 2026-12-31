// Instanced rendering: growable instance batches with per-instance colour,
// back-face colour and glow, plus the domino material styles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const DOM = { H: 1, W: 0.5, T: 0.16 };

export class InstBatch {
  constructor(scene, geo, mat, cap = 256, { cast = true, receive = true } = {}) {
    this.scene = scene; this.srcGeo = geo; this.mat = mat; this.cap = 0; this.hi = 0;
    this.free = []; this.cast = cast; this.receive = receive; this.mesh = null;
    this.dirtyM = this.dirtyC = this.dirtyG = false;
    this._alloc(cap);
  }
  _alloc(cap) {
    const old = this.mesh;
    const geo = new THREE.BufferGeometry();
    geo.setIndex(this.srcGeo.index);
    for (const k of ['position', 'normal', 'uv', 'color']) if (this.srcGeo.attributes[k]) geo.setAttribute(k, this.srcGeo.attributes[k]);
    const c2 = new Float32Array(cap * 3), gl = new Float32Array(cap), col = new Float32Array(cap * 3);
    const mesh = new THREE.InstancedMesh(geo, this.mat, cap);
    if (old) {
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      col.set(this.col); c2.set(this.c2); gl.set(this.gl);
      this.scene.remove(old); old.geometry.dispose(); old.dispose();
    }
    this.col = col; this.c2 = c2; this.gl = gl; this.m = mesh.instanceMatrix.array;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
    geo.setAttribute('aColor2', new THREE.InstancedBufferAttribute(c2, 3));
    geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(gl, 1));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.castShadow = this.cast; mesh.receiveShadow = this.receive;
    mesh.count = this.hi; this.cap = cap; this.mesh = mesh;
    this.scene.add(mesh);
    this.dirtyM = this.dirtyC = this.dirtyG = true;
  }
  add() {
    if (this.free.length) return this.free.pop();
    if (this.hi >= this.cap) this._alloc(this.cap * 2);
    this.mesh.count = ++this.hi;
    return this.hi - 1;
  }
  remove(i) { this.hide(i); this.gl[i] = 0; this.dirtyG = true; this.free.push(i); }
  hide(i) { this.m.fill(0, i * 16, i * 16 + 16); this.dirtyM = true; }
  clear() { this.hi = 0; this.free.length = 0; this.mesh.count = 0; this.gl.fill(0); this.dirtyG = true; }
  setTRS(i, px, py, pz, qx, qy, qz, qw, sx, sy, sz) {
    const m = this.m, o = i * 16;
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    m[o] = (1 - (yy + zz)) * sx; m[o + 1] = (xy + wz) * sx; m[o + 2] = (xz - wy) * sx; m[o + 3] = 0;
    m[o + 4] = (xy - wz) * sy; m[o + 5] = (1 - (xx + zz)) * sy; m[o + 6] = (yz + wx) * sy; m[o + 7] = 0;
    m[o + 8] = (xz + wy) * sz; m[o + 9] = (yz - wx) * sz; m[o + 10] = (1 - (xx + yy)) * sz; m[o + 11] = 0;
    m[o + 12] = px; m[o + 13] = py; m[o + 14] = pz; m[o + 15] = 1;
    this.dirtyM = true;
  }
  setColor(i, c) { const o = i * 3; this.col[o] = c.r; this.col[o + 1] = c.g; this.col[o + 2] = c.b; this.dirtyC = true; }
  setColor2(i, c) { const o = i * 3; this.c2[o] = c.r; this.c2[o + 1] = c.g; this.c2[o + 2] = c.b; this.dirtyC = true; }
  setGlow(i, v) { this.gl[i] = v; this.dirtyG = true; }
  flush() {
    const me = this.mesh;
    if (this.dirtyM) { me.instanceMatrix.needsUpdate = true; this.dirtyM = false; }
    if (this.dirtyC) { me.instanceColor.needsUpdate = true; me.geometry.attributes.aColor2.needsUpdate = true; this.dirtyC = false; }
    if (this.dirtyG) { me.geometry.attributes.aGlow.needsUpdate = true; this.dirtyG = false; }
  }
  setMaterial(mat) { this.mat = mat; this.mesh.material = mat; }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

// Adds per-instance back-face colour, glow and a centre groove to a standard material.
// opts: glow (constant emissive from the instance colour), gain (emissive per unit of aGlow),
// dim (scales diffuse, for dark-bodied neon), groove (0..1), face2 (use aColor2 on the -x face)
export function patchMaterial(mat, key, { glow = 0, gain = 1.6, dim = 1, groove = 0.16, face2 = true } = {}) {
  mat.userData.u = { uGlow: { value: glow }, uGain: { value: gain }, uDim: { value: dim }, uGroove: { value: groove } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, mat.userData.u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aColor2;\nattribute float aGlow;\nvarying vec3 vColor2;\nvarying float vGlow;\nvarying vec3 vObjN;\nvarying vec3 vObjP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvColor2 = aColor2; vGlow = aGlow; vObjN = normal; vObjP = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow, uGain, uDim, uGroove;\nvarying vec3 vColor2;\nvarying float vGlow;\nvarying vec3 vObjN;\nvarying vec3 vObjP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${face2 ? 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vColor2, smoothstep(0.55, 0.9, -vObjN.x));' : ''}
        float gr = (1.0 - smoothstep(0.008, 0.02, abs(vObjP.y))) * step(0.6, abs(vObjN.x));
        diffuseColor.rgb *= 1.0 - uGroove * gr;
        vec3 glowCol = diffuseColor.rgb;
        diffuseColor.rgb *= uDim;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glowCol * (uGlow + vGlow * uGain);');
  };
  mat.customProgramCacheKey = () => 'dw-' + key + (face2 ? 'f' : '');
  return mat;
}

function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

function grainTex() {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#f2ece4'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * s, w = 0.6 + Math.random() * 2.2;
      g.strokeStyle = `rgba(${90 + Math.random() * 50 | 0},${55 + Math.random() * 30 | 0},${25 + Math.random() * 20 | 0},${0.05 + Math.random() * 0.16})`;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, 0);
      let xx = x;
      for (let y = 0; y <= s; y += 16) { xx += (Math.random() - 0.5) * 5; g.lineTo(xx, y); }
      g.stroke();
    }
  });
}

function brushedTex() {
  return canvasTex(256, (g, s) => {
    g.fillStyle = '#888'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const v = 90 + Math.random() * 110 | 0;
      g.fillStyle = `rgba(${v},${v},${v},0.35)`;
      g.fillRect(0, Math.random() * s, s, 0.5 + Math.random() * 1.2);
    }
  });
}

const hex = h => new THREE.Color(h);
function gradient(stops) {
  const cols = stops.map(hex), n = cols.length - 1, out = new THREE.Color();
  return t => {
    t = ((t % 1) + 1) % 1;
    const f = t * n, i = Math.min(n - 1, Math.floor(f));
    return out.copy(cols[i]).lerp(cols[i + 1], f - i).clone();
  };
}

// Domino material styles. `sound` selects the impact voice, `note` the musical timbre.
export function makeStyles(lowQ) {
  const P = THREE.MeshPhysicalMaterial, S = THREE.MeshStandardMaterial;
  const defs = {
    wood: {
      name: 'Polished wood', sound: 'wood', note: 'marimba',
      mat: new P({ map: grainTex(), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
      pal: gradient(['#e9c690', '#d7a15f', '#b8743c', '#8a5230', '#c98a4b', '#f0d6a8', '#e9c690']),
    },
    ceramic: {
      name: 'Ceramic', sound: 'ceramic', note: 'bell',
      mat: new P({ roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
      pal: gradient(['#f6f2ea', '#cfe4dc', '#8ebdb5', '#3f6f9c', '#22436e', '#e9d9c4', '#f6f2ea']),
    },
    glass: {
      name: 'Coloured glass', sound: 'glass', note: 'bell', glow: 0.1,
      mat: new P({ roughness: 0.04, transparent: true, opacity: 0.62, clearcoat: 1, envMapIntensity: 1.8, specularIntensity: 1 }),
      pal: gradient(['#ff5a7a', '#ff9f43', '#ffe14d', '#3ddc97', '#34b3ff', '#8f6bff', '#ff5a7a']),
    },
    candy: {
      name: 'Glossy candy', sound: 'plastic', note: 'kalimba',
      mat: new P({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 }),
      pal: gradient(['#ff4f8b', '#ff9a3c', '#ffd23f', '#7bdc4c', '#35c6ff', '#a56bff', '#ff4f8b']),
    },
    metal: {
      name: 'Brushed metal', sound: 'metal', note: 'bell',
      mat: new S({ metalness: 1, roughness: 0.34, roughnessMap: brushedTex(), envMapIntensity: 1.3 }),
      pal: gradient(['#dfe3ea', '#f0cf7a', '#e39b6b', '#aab3bd', '#f4e3b0', '#dfe3ea']),
    },
    pastel: {
      name: 'Soft pastel', sound: 'plastic', note: 'kalimba',
      mat: new S({ roughness: 0.92 }),
      pal: gradient(['#ff9fbd', '#ffc48a', '#ffe58a', '#9fe3a3', '#8fcdfa', '#bfa6ff', '#ff9fbd']),
    },
    crystal: {
      name: 'Glowing crystal', sound: 'glass', note: 'bell', glow: 0.24,
      mat: new P({ roughness: 0.1, transparent: true, opacity: 0.86, clearcoat: 1, envMapIntensity: 1.5 }),
      pal: gradient(['#6ff7ff', '#7aa2ff', '#b08bff', '#f6a4ff', '#7df3c9', '#6ff7ff']),
    },
    neon: {
      name: 'Neon', sound: 'neon', note: 'pluck', glow: 0.9, dim: 0.14,
      mat: new S({ roughness: 0.35, metalness: 0.2 }),
      pal: gradient(['#00eaff', '#3d7bff', '#c04bff', '#ff2fb0', '#ff7a1a', '#f6f032', '#3dff7a', '#00eaff']),
    },
  };
  for (const k in defs) {
    const d = defs[k];
    patchMaterial(d.mat, k, { glow: d.glow || 0, dim: d.dim || 1 });
    d.id = k;
  }
  return defs;
}

export function makeGeos(lowQ) {
  const domino = new RoundedBoxGeometry(DOM.T, DOM.H, DOM.W, lowQ ? 1 : 2, 0.028);
  const cube = new RoundedBoxGeometry(1, 1, 1, lowQ ? 1 : 2, 0.045);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const ball = new THREE.SphereGeometry(1, lowQ ? 14 : 22, lowQ ? 10 : 16);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, lowQ ? 16 : 28);
  return { domino, cube, box, ball, cyl };
}

export { canvasTex, gradient };
