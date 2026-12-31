// The closing picture, as seen on screen: px[row from the top][column from the left], one fallen domino each.
// A midnight sky that warms into the first dawn of the year, "20" and "27" stacked and stepped sideways, fireworks,
// a few stars, a strip of city roofs and a small heart. No lettering.
const DIG = {
  2: ['.#######.', '#########', '###...###', '......###', '......###', '.....###.', '...####..', '..####...', '.###.....', '###......', '#########', '#########'],
  0: ['.#######.', '#########', '###...###', '###...###', '###...###', '###...###', '###...###', '###...###', '###...###', '###...###', '#########', '.#######.'],
  7: ['#########', '#########', '......###', '......###', '.....###.', '.....###.', '....###..', '....###..', '...###...', '...###...', '..###....', '..###....'],
};

export function picture(T, W = 29, H = 39) {
  const C = h => new T.Color(h), mix = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));
  const hash = (r, c) => { const s = Math.sin(r * 127.1 + c * 311.7) * 43758.5453; return s - Math.floor(s); };
  // the sky, top to bottom
  const sky = [[0, '#0a0f2e'], [0.3, '#161a55'], [0.52, '#3a2079'], [0.7, '#8a2a7c'], [0.84, '#d8475f'], [0.94, '#f58a45'], [1, '#ffc35a']].map(([t, h]) => [t, C(h)]);
  const skyAt = t => { for (let i = 1; i < sky.length; i++) if (t <= sky[i][0]) return mix(sky[i - 1][1], sky[i][1], (t - sky[i - 1][0]) / (sky[i][0] - sky[i - 1][0])); return sky[sky.length - 1][1].clone(); };
  const px = [], ink = [];
  for (let r = 0; r < H; r++) {
    px.push([]); ink.push([]);
    for (let c = 0; c < W; c++) {
      // the dawn comes up from the lower right, so the bands of colour tilt
      const t = (r + (c - W / 2) * 0.22) / (H - 1), k = skyAt(Math.max(0, Math.min(1, t)));
      k.offsetHSL(0, 0, (hash(r, c) - 0.5) * 0.016);
      px[r].push(k); ink[r].push(0);
    }
  }
  const set = (r, c, col, a = 1) => { if (r >= 0 && r < H && c >= 0 && c < W) px[r][c] = a >= 1 ? col.clone() : mix(px[r][c], col, a); };
  // stars
  for (const [r, c, b] of [[1, 5, 1], [2, 14, 0.6], [1, 20, 0.8], [13, 25, 0.7], [14, 1, 1], [13, 12, 0.5], [9, 27, 0.6], [26, 2, 0.7], [27, 24, 0.5], [16, 4, 0.5], [3, 26, 0.4]]) set(r, c, C('#fff8dc'), 0.35 + 0.6 * b);
  // fireworks: a bright heart, then rings of sparks that cool towards the tips
  const burst = (r0, c0, R, inner, outer, n = 8, turn = 0) => {
    for (let k = 0; k < n; k++) {
      const a = turn + k * Math.PI * 2 / n;
      for (let d = 1; d <= R; d++) { const u = d / R; set(Math.round(r0 + Math.sin(a) * d * 0.95), Math.round(c0 + Math.cos(a) * d), mix(C(inner), C(outer), u), d === R ? 0.85 : d % 2 ? 1 : 0.55); }
    }
    set(r0, c0, C('#ffffff'));
  };
  burst(6, 24, 4, '#fff2b0', '#ff5fa2', 8, Math.PI / 8);      // rose, upper right
  burst(30, 5, 3, '#eaffff', '#38c8ff', 8, 0);                // ice blue, low on the left
  burst(30, 23, 3, '#ffffff', '#fff1a8', 8, Math.PI / 8);     // white gold, over the roofs
  for (const [r, c] of [[30, 15], [31, 14], [32, 15]]) set(r, c, C('#ffe9a0'), 0.8 - (r - 30) * 0.2);   // a rocket on its way up
  // the year
  const put = (rows, r0, c0, grad) => rows.forEach((row, j) => [...row].forEach((v, i) => { if (v === '#') { px[r0 + j][c0 + i] = grad(j / (rows.length - 1), i / (row.length - 1)); ink[r0 + j][c0 + i] = 1; } }));
  const gold = (v, u) => (v < 0.45 ? mix(C('#fffdf2'), C('#ffe27a'), v / 0.45) : mix(C('#ffe27a'), C('#ffa42e'), (v - 0.45) / 0.55)).offsetHSL(0, 0, 0.03 * (1 - u) - 0.015);
  put(DIG[2], 2, 2, gold); put(DIG[0], 2, 13, gold);
  put(DIG[2], 15, 7, gold); put(DIG[7], 15, 18, gold);
  // a soft shadow below and to the right of every stroke
  const shade = C('#070a22');
  for (let r = H - 2; r >= 1; r--) for (let c = W - 2; c >= 1; c--) if (!ink[r][c] && ink[r - 1][c - 1]) px[r][c] = mix(px[r][c], shade, 0.62);
  // roofs along the bottom against the dawn, with a few lit windows
  const roofs = [2, 2, 3, 3, 2, 2, 4, 4, 3, 2, 2, 5, 5, 3, 3, 2, 4, 4, 6, 6, 3, 2, 2, 4, 4, 3, 3], dark = C('#17103c');
  roofs.forEach((h, i) => { for (let j = 0; j < h; j++) set(H - 2 - j, 1 + i, mix(dark, C('#33195a'), j / 6 * 0.7)); });
  set(H - 2 - 6, 19, mix(dark, C('#33195a'), 0.8)); set(H - 2 - 7, 19, C('#ff6b6b'));   // a mast with a red light
  for (const [r, c] of [[36, 13], [35, 12], [36, 17], [35, 19], [33, 20], [36, 20], [36, 24], [35, 25], [36, 8]]) set(r, c, C('#ffd874'));
  // a small heart beside the "27", on the dark of the sky
  const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'], hr = 18, hc = 1;
  HEART.forEach((row, j) => [...row].forEach((v, i) => { if (v === '#') set(hr + j, hc + i, mix(C('#ff8aa2'), C('#ff2a50'), Math.min(1, j / 3 + (i > 2 ? 0.15 : 0)))); }));
  set(hr + 1, hc + 1, C('#ffe6ec'));
  // a thin gold line round the edge
  for (let c = 0; c < W; c++) { set(0, c, C(c % 2 ? '#e9b949' : '#f6d778')); set(H - 1, c, C(c % 2 ? '#e9b949' : '#f6d778')); }
  for (let r = 0; r < H; r++) { set(r, 0, C(r % 2 ? '#e9b949' : '#f6d778')); set(r, W - 1, C(r % 2 ? '#e9b949' : '#f6d778')); }
  return px;
}
