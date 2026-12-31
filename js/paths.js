// Path geometry helpers. A path is an array of [x, z] or [x, z, y] points.
// Headings are angles h with direction (cos h, sin h) in the x/z plane.

export const TAU = Math.PI * 2;

export function line(x0, z0, x1, z1) { return [[x0, z0], [x1, z1]]; }

export function arc(cx, cz, r, a0, a1, step = 0.08) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * Math.max(r, 0.5) / step / 4));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

export function circle(cx, cz, r, a0 = 0, dir = 1) { return arc(cx, cz, r, a0, a0 + dir * TAU * 0.985); }

// Archimedean spiral from radius r0 to r1 over `turns` revolutions.
export function spiral(cx, cz, r0, r1, turns, a0 = 0, dir = 1) {
  const pts = [], n = Math.ceil(turns * 90);
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + dir * u * turns * TAU, r = r0 + (r1 - r0) * u;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

export function wave(x0, z0, x1, z1, amp, cycles, phase = 0) {
  const pts = [], dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
  const nx = -dz / len, nz = dx / len, n = Math.ceil(len * 4);
  for (let i = 0; i <= n; i++) {
    const u = i / n, o = Math.sin(u * cycles * TAU + phase) * amp * Math.min(1, u * 6, (1 - u) * 6);
    pts.push([x0 + dx * u + nx * o, z0 + dz * u + nz * o]);
  }
  return pts;
}

// Catmull-Rom smoothing through control points.
export function smooth(ctrl, per = 12) {
  if (ctrl.length < 3) return ctrl.slice();
  const out = [], P = i => ctrl[Math.max(0, Math.min(ctrl.length - 1, i))];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t, pt = [];
      for (let k = 0; k < Math.max(p1.length, 2); k++) {
        const a = p0[k] ?? 0, b = p1[k] ?? 0, c = p2[k] ?? 0, d = p3[k] ?? 0;
        pt.push(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3));
      }
      out.push(pt);
    }
  }
  out.push(ctrl[ctrl.length - 1].slice());
  return out;
}

// Cubic Bezier from pose a {x,z,h} to pose b {x,z,h}; k scales the handle length.
export function bezier(a, b, k = 0.42, n = 24) {
  const d = Math.hypot(b.x - a.x, b.z - a.z) * k, pts = [];
  const c1 = [a.x + Math.cos(a.h) * d, a.z + Math.sin(a.h) * d], c2 = [b.x - Math.cos(b.h) * d, b.z - Math.sin(b.h) * d];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
    pts.push([w0 * a.x + w1 * c1[0] + w2 * c2[0] + w3 * b.x, w0 * a.z + w1 * c1[1] + w2 * c2[1] + w3 * b.z]);
  }
  return pts;
}

// Start poses of the two branches of a Y-fork placed after a domino at (x, z) heading h.
export function fork(x, z, h, ang = 0.66, d = 0.5) {
  return [-1, 1].map(s => ({ x: x + Math.cos(h + s * ang) * d, z: z + Math.sin(h + s * ang) * d, h: h + s * ang }));
}
export const pose = (x, z, h) => ({ x, z, h });
export const ahead = (p, d) => ({ x: p.x + Math.cos(p.h) * d, z: p.z + Math.sin(p.h) * d, h: p.h });

export function concat(...paths) {
  const out = [];
  for (const p of paths) for (const q of p) {
    const l = out[out.length - 1];
    if (l && Math.hypot(l[0] - q[0], l[1] - q[1]) < 1e-4) continue;
    out.push(q);
  }
  return out;
}

export function xform(pts, { dx = 0, dz = 0, rot = 0, scale = 1, mirror = false } = {}) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return pts.map(p => {
    let x = p[0] * scale, z = p[1] * scale * (mirror ? -1 : 1);
    const o = [x * c - z * s + dx, x * s + z * c + dz];
    if (p.length > 2) o.push(p[2]);
    return o;
  });
}

export function length(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

// Evenly spaced samples along a polyline: [{x, z, y, h, s}].
// `fit` stretches the spacing slightly so the last sample lands on the end point.
export function resample(pts, spacing, { fit = true, offset = 0 } = {}) {
  const L = length(pts);
  if (L < 1e-6) return [];
  let n = Math.floor((L - offset) / spacing + 1e-6);
  let sp = spacing;
  if (fit && n > 0) sp = (L - offset) / n;
  const out = [];
  let seg = 1, acc = 0;
  let segLen = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  for (let i = 0; i <= n; i++) {
    const s = Math.min(L, offset + i * sp);
    while (seg < pts.length - 1 && acc + segLen < s - 1e-9) {
      acc += segLen; seg++;
      segLen = Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]);
    }
    const a = pts[seg - 1], b = pts[seg], u = segLen > 1e-9 ? Math.min(1, (s - acc) / segLen) : 0;
    out.push({
      x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u,
      y: (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * u,
      h: Math.atan2(b[1] - a[1], b[0] - a[0]), s,
    });
  }
  // smooth headings a little so corners of coarse polylines turn gradually
  for (let i = 1; i < out.length - 1; i++) {
    const p = out[i - 1], q = out[i + 1];
    out[i].h2 = Math.atan2(q.z - p.z, q.x - p.x);
  }
  for (let i = 1; i < out.length - 1; i++) out[i].h = out[i].h2;
  return out;
}

// Simple seeded RNG (mulberry32).
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const r = () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * r());
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  return r;
}
