/* Muratlı 3B geçit modeli — ön tasarım önerisi, onaylı proje değildir.
   Hazırlayan: Barış Karapelit · Kod: Tüm hakları saklıdır (LICENSE); yapay zekâ eğitimi ve otomatik kopyalama için izin yoktur.
   Harita verisi: © OpenStreetMap katkıcıları, ODbL */
(async () => {
'use strict';
const $ = id => document.getElementById(id);
const fmt = (v, d = 0) => Number(v).toLocaleString('tr-TR', {minimumFractionDigits: d, maximumFractionDigits: d});
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const D = await (await fetch('site3d_data.json')).json();
const RES = D.results;

/* ================= geometri yardimcilari (harita: x dogu, y kuzey, metre) ================= */
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const C = h => new THREE.Color(h).convertSRGBToLinear();
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function resample(pl, step) {
  const out = [pl[0].slice(0, 2)]; let acc = 0;
  for (let i = 1; i < pl.length; i++) {
    const a = pl[i - 1], b = pl[i], d = hyp(b[0] - a[0], b[1] - a[1]); let t = step - acc;
    while (t <= d) { out.push([a[0] + (b[0] - a[0]) * t / d, a[1] + (b[1] - a[1]) * t / d]); t += step; }
    acc = (acc + d) % step;
  }
  const l = pl[pl.length - 1], q = out[out.length - 1]; if (hyp(l[0] - q[0], l[1] - q[1]) > 0.3) out.push(l.slice(0, 2));
  return out;
}
const cumOf = pl => { const c = [0]; for (let i = 1; i < pl.length; i++) c.push(c[i - 1] + hyp(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1])); return c; };
function tangent(pl, i) { const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy) || 1; return [dx / l, dy / l]; }
const offset = (pl, o) => pl.map((p, i) => { const t = tangent(pl, i); return [p[0] - t[1] * o, p[1] + t[0] * o]; }); // + sol
function smooth(pl, k) { return pl.map((p, i) => { const r = Math.min(k, i, pl.length - 1 - i); let x = 0, y = 0; for (let j = -r; j <= r; j++) { x += pl[i + j][0]; y += pl[i + j][1]; } return [x / (2 * r + 1), y / (2 * r + 1)]; }); }
function locate(cum, s) { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m; else hi = m; } return [lo, hi, clamp((s - cum[lo]) / ((cum[hi] - cum[lo]) || 1), 0, 1)]; }
function atS(pl, cum, s) { const [a, b, f] = locate(cum, s), p = pl[a], q = pl[b]; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; }
function pip(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (((a[1] > p[1]) !== (b[1] > p[1])) && (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; }
function segD(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1, t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, 0, 1); return hyp(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
const lineD = (p, pl) => { let m = 1e9; for (let i = 1; i < pl.length; i++) m = Math.min(m, segD(p, pl[i - 1], pl[i])); return m; };

/* C gecidinin otesi: Hayrabolu yolu yonunde uzatma */
const EXT = [[-1058, 786], [-1215, 942], [-1330, 1090]];
D.approach.C[1] = [[-1005.2, 727.1], ...EXT];
D.inanli.now[0].push(...EXT.slice(1)); D.inanli.now[1].unshift(...EXT.slice(1).reverse());
D.roads.push(['primary', EXT]);
const DZ = D.design, LN = DZ.lanes, RB = {c: DZ.rb[0], r: DZ.rb[1]};

/* ================= sahne ================= */
const cv = $('c');
const renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true, powerPreference: 'high-performance'});
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .8;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const PHONE = matchMedia('(pointer:coarse)').matches; let ratio = Math.min(PHONE ? 1.5 : 2, devicePixelRatio || 1); renderer.setPixelRatio(ratio);
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(new THREE.Color(0xCCE0EB), 1700, 6200);
const camera = new THREE.PerspectiveCamera(42, 1, 1.5, 7000);
const controls = new THREE.OrbitControls(camera, cv);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.48; controls.minDistance = 8; controls.maxDistance = 3000;
scene.add(new THREE.HemisphereLight(C(0xCFE4F7), C(0x7C7A5C), 0.7));
const SUN = new THREE.Vector3(-0.62, 0.62, 0.5).normalize();
const sun = new THREE.DirectionalLight(C(0xFFE9C8), 2.5); sun.castShadow = true; sun.shadow.mapSize.set(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.35;
scene.add(sun, sun.target);
{ // gokyuzu
  const m = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {s: {value: SUN}},
    vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 d;uniform vec3 s;void main(){float h=max(d.y,0.);vec3 c=mix(vec3(.80,.88,.92),vec3(.25,.50,.80),pow(h,.55));c+=vec3(1.,.85,.6)*pow(max(dot(normalize(d),s),0.),60.)*.5;gl_FragColor=vec4(c,1.);}'});
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5200, 24, 16), m); sky.onBeforeRender = () => {}; sky.name = 'sky'; scene.add(sky);
}
const W = {now: new THREE.Group(), plan: new THREE.Group()}; scene.add(W.now, W.plan);

/* dokular */
const ANI = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function tex(w, h, draw, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = ANI; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const speck = (g, w, h, n, lo, hi, r = 2) => { for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo) | 0; g.fillStyle = `rgb(${v},${v},${v})`; const q = 1 + rnd() * r; g.fillRect(rnd() * w, rnd() * h, q, q); } };
const T_ASPH = tex(256, 256, (g, w, h) => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); speck(g, w, h, 9000, 195, 255); });
const T_CONC = tex(256, 256, (g, w, h) => { g.fillStyle = '#efefef'; g.fillRect(0, 0, w, h); speck(g, w, h, 4000, 222, 250, 3); g.strokeStyle = '#bdbdbd'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeStyle = '#d6d6d6'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); });
const T_PAVE = tex(128, 128, (g, w, h) => { g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#cfcfcf'; g.lineWidth = 2; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) g.strokeRect(x * 64 - (y % 2) * 32, y * 32, 64, 32); });
const T_TILE = tex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y * 16, w, 3); for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(0,0,0,${.03 + rnd() * .14})`; g.fillRect(x * 16 + (y % 2) * 8, y * 16, 15, 16); } } });
function facade(kind) {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = '#f6f4f0'; g.fillRect(0, 0, w, h); speck(g, w, h, 2500, 232, 250, 3);
    if (kind === 2) { for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, 0, 6, h); } g.fillStyle = '#7e93a3'; for (let x = 20; x < w; x += 128) g.fillRect(x, 26, 88, 34); return; }
    for (let f = 0; f < 2; f++) for (let b = 0; b < 4; b++) {
      const x = b * 128, y = f * 128, bal = kind === 1 && b % 2 === 0;
      g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(x, y + 122, 128, 6);
      const ww = bal ? 74 : 50, wh = bal ? 84 : 60, wx = x + (128 - ww) / 2, wy = y + (bal ? 26 : 30);
      g.fillStyle = '#fff'; g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
      const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#5d7588'); gr.addColorStop(1, '#2f3e4b'); g.fillStyle = gr; g.fillRect(wx, wy, ww, wh);
      if (rnd() < .55) { g.fillStyle = 'rgba(240,232,214,.75)'; g.fillRect(wx, wy, ww * (.2 + rnd() * .3), wh); }
      g.fillStyle = '#fff'; g.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      if (bal) { g.fillStyle = '#cfcac2'; g.fillRect(x + 8, y + 104, 112, 12); g.strokeStyle = '#4b5157'; g.lineWidth = 2.5; for (let q = 0; q < 13; q++) { g.beginPath(); g.moveTo(x + 11 + q * 9, y + 78); g.lineTo(x + 11 + q * 9, y + 104); g.stroke(); } g.fillStyle = '#4b5157'; g.fillRect(x + 8, y + 76, 112, 4); }
      else { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(wx - 7, wy + wh + 5, ww + 14, 5); }
    }
  });
}

/* birlesik geometri toplayicisi */
class Geo {
  constructor() { this.p = []; this.c = []; this.u = []; this.i = []; }
  v(x, y, h, c, u = x / 6, w = y / 6) { this.p.push(x, h, -y); this.c.push(c.r, c.g, c.b); this.u.push(u, w); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  ribbon(pl, w, hf, c, uvw) { if (pl.length < 2) return; const H = typeof hf === 'function' ? hf : () => hf; let pr = null, s = 0;
    pl.forEach((p, k) => { const t = tangent(pl, k), y = H(k, p), x = -t[1] * w / 2, z = t[0] * w / 2; if (k) s += hyp(p[0] - pl[k - 1][0], p[1] - pl[k - 1][1]);
      const l = uvw ? this.v(p[0] + x, p[1] + z, y, c, 0, s / uvw) : this.v(p[0] + x, p[1] + z, y, c), r = uvw ? this.v(p[0] - x, p[1] - z, y, c, w / uvw, s / uvw) : this.v(p[0] - x, p[1] - z, y, c);
      if (pr) this.i.push(pr[0], pr[1], l, pr[1], r, l); pr = [l, r]; }); }
  strip(A, B, hf, c, hb) { const H = typeof hf === 'function' ? hf : () => hf, K = hb == null ? H : typeof hb === 'function' ? hb : () => hb; let pr = null; A.forEach((p, k) => { const l = this.v(p[0], p[1], H(k), c), r = this.v(B[k][0], B[k][1], K(k), c); if (pr) this.i.push(pr[0], pr[1], l, pr[1], r, l); pr = [l, r]; }); } // A sol, B sag
  disc(x, y, r, h, c, n = 14) { const o = this.v(x, y, h, c); for (let k = 0; k <= n; k++) { const a = k / n * 2 * Math.PI; this.v(x + r * Math.cos(a), y + r * Math.sin(a), h, c); if (k) this.i.push(o, o + k, o + k + 1); } }
  wall(pl, h0, h1, c, c2 = c) { let pr = null, s = 0; pl.forEach((p, k) => { if (k) s += hyp(p[0] - pl[k - 1][0], p[1] - pl[k - 1][1]); const a = h0(k), b = h1(k), l = this.v(p[0], p[1], a, c, s / 4, a / 4), t = this.v(p[0], p[1], b, c2, s / 4, b / 4); if (pr) this.i.push(pr[0], l, t, pr[0], t, pr[1]); pr = [l, t]; }); }
  mesh(opt = {}, shadow = 'r') { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(Object.assign({vertexColors: true, roughness: .93, metalness: 0}, opt))); m.receiveShadow = shadow.includes('r'); m.castShadow = shadow.includes('c'); return m; }
}
const lay = (n, o = {}) => Object.assign({polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2}, o);
/* renkli kutulardan tek parca model */
function model(parts) { // [geo|[sx,sy,sz], x,y,z, renk, ry?, rx?]
  const P = [], N = [], K = [], I = [];
  for (const [g0, x, y, z, col, ry = 0, rx = 0] of parts) {
    const g = Array.isArray(g0) ? new THREE.BoxGeometry(...g0) : g0.clone(); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); g.translate(x, y, z);
    const b = P.length / 3, c = C(col); P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) K.push(c.r, c.g, c.b);
    if (g.index) for (const i of g.index.array) I.push(b + i); else for (let i = 0; i < g.attributes.position.count; i++) I.push(b + i);
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); G.setIndex(I); return G;
}
const cyl = (r, h, n = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
const paint = (o = {}) => new THREE.MeshStandardMaterial(Object.assign({vertexColors: true, roughness: .55, metalness: .05}, o));
function inst(geo, mat, list, parent, cast = true) { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), o = new THREE.Object3D(); list.forEach((q, i) => { o.position.copy(V(q[0], q[1], q[2] || 0)); o.rotation.set(0, q[3] || 0, 0); const s = q[4] || 1; o.scale.set(s, q[5] || s, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q[6]) m.setColorAt(i, q[6]); }); m.count = list.length; m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return m; }

/* ================= alt gecit koridoru =================
   s: raydan uzaklik (KD eksi, GB arti), o: eksenden uzaklik (GD arti, KB eksi). Eksen ve yan seritler design'dan gelir:
   binalara deymeyecek sekilde eniyilenmistir. */
const DEPTH = 6, SLOPE = .07, VC = 16, FLAT = 10, RAMP = DEPTH / SLOPE + VC, REACH = FLAT + RAMP, HE = REACH - 3.7;
const IN = 3.9, WT = .6, WALK = 2.4, CEN = 7.9, WKD = 3.8, WKS = .061, WKF = 8, WKE = WKF + WKD / WKS, CAP = 22.8, CAPW = 22;
const sst = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mixS = (a, b, t) => a + (b - a) * sst(t);
const depthS = s => { const x = Math.abs(s) - FLAT; return x <= 0 ? -DEPTH : x >= RAMP ? 0 : x < VC ? -DEPTH + SLOPE * x * x / (2 * VC) : x < RAMP - VC ? -DEPTH + SLOPE * (x - VC / 2) : -SLOPE * (RAMP - x) ** 2 / (2 * VC); };
const innerS = (s, d) => { if (d < 0) return IN; const a = Math.abs(s), b = mixS(IN + WALK, IN, (a - WKE + 1) / 2); return a < 17 ? mixS(CEN, b, (a - 14) / 3) : b; };
const outerS = (s, d) => innerS(s, d) + WT, walkS = s => Math.min(0, WKS * Math.max(0, Math.abs(s) - WKF) - WKD);
const UP = {};
for (const g of ['A', 'B']) {
  const full = DZ.ax[g].pts, fc = cumOf(full), f0 = DZ.ax[g].s0, fe = fc[fc.length - 1];
  const at = (s, o = 0) => { const q = f0 + s, p = atS(full, fc, q), a = atS(full, fc, Math.max(0, q - 1.5)), b = atS(full, fc, Math.min(fe, q + 1.5)), l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * o, p[1] + (b[0] - a[0]) / l * o]; };
  const S = []; for (let s = -HE; s <= HE + .01; s += 1) S.push(s);
  const line = S.map(s => at(s)), ring = k => S.map(s => at(s, outerS(s, 1) + k)).concat(S.slice().reverse().map(s => at(s, -outerS(s, -1) - k)));
  UP[g] = {g, S, line, cum: S.map(s => s + HE), s0: HE, depth: c => depthS(c - HE), at, poly: ring(0), wide: ring(1.6), center: at(0), main: resample(full.filter((_, i) => Math.abs(fc[i] - f0) < 152), 3)};
}
const sOf = (u, p) => { let b = 1e9, s = 0; for (let i = 1; i < u.line.length; i++) { const d = segD(p, u.line[i - 1], u.line[i]); if (d < b) { b = d; const a = u.line[i - 1], q = u.line[i], l = hyp(q[0] - a[0], q[1] - a[1]) || 1; s = u.S[i - 1] + clamp(((p[0] - a[0]) * (q[0] - a[0]) + (p[1] - a[1]) * (q[1] - a[1])) / l, 0, l); } } return s; };
function depthAt(p) { for (const g in UP) if (pip(p, UP[g].poly)) return depthS(sOf(UP[g], p)); return 0; }
const inWide = p => pip(p, UP.A.wide) || pip(p, UP.B.wide);
const LPTS = Object.values(LN).map(l => ({q: resample(l.pl, 1), r: l.w / 2}));
function hitsPlan(P) { // hendek, yan yol ve kavsak bu binaya degiyor mu?
  const ring = P.concat([P[0]]), cx = P.reduce((a, p) => a + p[0], 0) / P.length, cy = P.reduce((a, p) => a + p[1], 0) / P.length;
  for (const g in UP) if (hyp(cx - UP[g].center[0], cy - UP[g].center[1]) < 260 && (P.some(p => pip(p, UP[g].poly)) || UP[g].poly.some(p => pip(p, P)))) return true;
  if (lineD(RB.c, ring) < RB.r + 2.2 || pip(RB.c, P)) return true;
  return LPTS.some(l => l.q.some(p => hyp(p[0] - cx, p[1] - cy) < 90 && (pip(p, P) || lineD(p, ring) < l.r)));
}

/* ================= zemin ================= */
const SZ = 2600, PX = 2048;
const landTex = tex(PX, PX, (g, w) => {
  const k = w / (2 * SZ), X = x => (x + SZ) * k, Y = y => (SZ - y) * k;
  g.fillStyle = '#9aa66a'; g.fillRect(0, 0, w, w);
  const F = ['#b9ad6c', '#a3ab64', '#8d9c58', '#c4b377', '#97a562', '#ad9e66', '#7f9452'];
  g.save(); g.translate(w / 2, w / 2); g.rotate(.5); for (let x = -w; x < w; x += 70) for (let y = -w; y < w;) { const h = 60 + rnd() * 150; g.fillStyle = F[rnd() * F.length | 0]; g.fillRect(x, y, 68 + rnd() * 2, h - 2); y += h; } g.restore();
  const layer = (blur, f) => { const c = document.createElement('canvas'); c.width = c.height = w; f(c.getContext('2d')); g.filter = `blur(${blur}px)`; g.drawImage(c, 0, 0); };
  layer(7, q => { q.fillStyle = q.strokeStyle = '#8f936c'; q.lineWidth = 26; q.lineJoin = 'round'; for (const [, p] of D.buildings) { q.beginPath(); p.forEach((e, i) => i ? q.lineTo(X(e[0]), Y(e[1])) : q.moveTo(X(e[0]), Y(e[1]))); q.closePath(); q.stroke(); q.fill(); } });
  layer(2, q => { for (let i = 0; i < 2600; i++) { const [, p] = D.buildings[rnd() * D.buildings.length | 0]; q.fillStyle = rnd() < .6 ? 'rgba(98,132,66,.85)' : 'rgba(168,158,128,.7)'; q.beginPath(); q.arc(X(p[0][0] + (rnd() - .5) * 40), Y(p[0][1] + (rnd() - .5) * 40), 2 + rnd() * 5, 0, 7); q.fill(); } });
  g.filter = 'none';
}, false);
const noiseTex = tex(256, 256, (g, w, h) => { g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h); speck(g, w, h, 16000, 110, 240, 2); });
function ground(holes) {
  const sh = new THREE.Shape([[-SZ, -SZ], [SZ, -SZ], [SZ, SZ], [-SZ, SZ]].map(p => new THREE.Vector2(...p)));
  if (holes) for (const g in UP) sh.holes.push(new THREE.Path(UP[g].poly.map(p => new THREE.Vector2(...p))));
  const geo = new THREE.ShapeGeometry(sh), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + SZ) / (2 * SZ), (uv.getY(i) + SZ) / (2 * SZ)); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({map: landTex, roughness: 1});
  mat.onBeforeCompile = s => { s.uniforms.dt = {value: noiseTex}; s.fragmentShader = 'uniform sampler2D dt;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float n1=texture2D(dt,vUv*620.).r,n2=texture2D(dt,vUv*47.).r; diffuseColor.rgb*=.55+.55*n1+.35*n2;'); };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; return m;
}
W.now.add(ground(false)); W.plan.add(ground(true));
{ const far = new THREE.Mesh(new THREE.RingGeometry(SZ * .98, 5200, 4, 1, Math.PI / 4), new THREE.MeshStandardMaterial({color: C(0x9BA36C), roughness: 1})); far.rotation.x = -Math.PI / 2; far.scale.set(1.41, 1.41, 1); far.position.y = -.6; scene.add(far); }
{ const G = new Geo(), bank = new Geo(); for (const [n, g] of D.water) { const r = smooth(resample(g, 5), 2); bank.ribbon(r, n ? 13 : 7, .03, C(0x7F9450)); G.ribbon(r, n ? 7 : 3, .05, C(0x4E8FA8)); } scene.add(bank.mesh(lay(1)), G.mesh(lay(2, {roughness: .15, metalness: .1}))); }

/* ================= yollar ================= */
const RW = {trunk: 12, primary: 10.5, secondary: 9, tertiary: 8, unclassified: 6, residential: 6, living_street: 4.5, service: 4, pedestrian: 5};
const RANK = {trunk: 5, primary: 5, secondary: 4, tertiary: 3, unclassified: 2, residential: 2, living_street: 1, service: 1, pedestrian: 1};
const ASPH = C(0x5A5D62), ASPH2 = C(0x6B6D70), SIDE = C(0xA8A398), WHITE = C(0xF2F2EC), YEL = C(0xF4C430);
function dashes(G, pl, h, w, on, off, c, skip = 7) { const r = resample(pl, 1), n = r.length; for (let i = skip; i + on < n - skip; i += on + off) G.ribbon(r.slice(i, i + on + 1), w, h, c); }
const NET = LPTS.map(l => l.q), CUTS = [], NEARR = D.rails.flatMap(q => q[1].slice(1).map((p, i) => [q[1][i], p])).filter(([a, b]) => Math.min(lineD(D.lc.A.xy, [a, b]), lineD(D.lc.B.xy, [a, b])) < 400);
function railSame(p, q) { const X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); return !NEARR.some(([a, b]) => X(a, b, p) * X(a, b, q) < 0 && X(p, q, a) * X(p, q, b) < 0); }
const onMain = (p, t) => ['A', 'B'].some(g => { const m = UP[g].main; if (hyp(p[0] - UP[g].center[0], p[1] - UP[g].center[1]) > 160 || lineD(p, m) > 4) return false; let k = 0, b = 1e9; m.forEach((q, i) => { const d = hyp(q[0] - p[0], q[1] - p[1]); if (d < b) { b = d; k = i; } }); const u = tangent(m, k); return Math.abs(u[0] * t[0] + u[1] * t[1]) > .85; }); // caddenin kendisi
for (const m of ['now', 'plan']) {
  const side = new Geo(), road = new Geo(), mark = new Geo(), pave = new Geo();
  for (const [hw, g, w0, tag] of D.roads) {
    const w = w0 || RW[hw] || 5, k = RANK[hw] || 1, h = .06 + k * .012, col = k >= 3 ? ASPH : ASPH2; let runs = [];
    if (m === 'now') runs = [{pl: g, a: 1, b: 1}];
    else { const r = resample(g, 1.5); let cur = [], st = 1; r.forEach((p, i) => { const t = tangent(r, i), e = w / 2, bad = inWide(p) || inWide([p[0] - t[1] * e, p[1] + t[0] * e]) || inWide([p[0] + t[1] * e, p[1] - t[0] * e]) || hyp(p[0] - RB.c[0], p[1] - RB.c[1]) < RB.r - 1 || (tag && lineD(p, UP.A.line) < 17) || (!tag && onMain(p, t)); if (bad) { if (cur.length > 1) runs.push({pl: cur, a: st, b: 0}); cur = []; st = 0; } else cur.push(p); }); if (cur.length > 1) runs.push({pl: cur, a: st, b: 1}); }
    if (m === 'plan' && !tag) for (const u of runs) for (const [cut, e] of [[!u.a, u.pl[0]], [!u.b, u.pl[u.pl.length - 1]]]) if (cut && hyp(e[0] - RB.c[0], e[1] - RB.c[1]) > RB.r + 3 && !['A', 'B'].some(q => lineD(e, UP[q].main) < 4.5)) { // kesilen sokak ucu en yakin yan yola baglanir
      let bd = 1e9, q = null; for (const l of NET) for (const p of l) { const d = hyp(p[0] - e[0], p[1] - e[1]); if (d < bd && railSame(p, e)) { bd = d; q = p; } } CUTS.push([hw, e.map(Math.round), +bd.toFixed(1)]);
      if (q && bd > 1 && bd < 34) { road.ribbon(resample([e, q], 2), w, h, col); road.disc(...e, w / 2, h, col); side.ribbon(resample([e, q], 2), w + 3.4, .045, SIDE); } }
    for (const {pl, a, b} of runs) {
      const T = hw === 'pedestrian' ? pave : road; T.ribbon(pl, w, h, hw === 'pedestrian' ? SIDE : col);
      if (a) T.disc(pl[0][0], pl[0][1], w / 2, h, hw === 'pedestrian' ? SIDE : col); if (b) T.disc(...pl[pl.length - 1], w / 2, h, hw === 'pedestrian' ? SIDE : col);
      if (k >= 2) { side.ribbon(pl, w + 3.4, .045, SIDE); if (a) side.disc(...pl[0], w / 2 + 1.7, .045, SIDE); if (b) side.disc(...pl[pl.length - 1], w / 2 + 1.7, .045, SIDE); }
      if (k >= 3) dashes(mark, pl, h + .02, .16, 3, 4, WHITE);
    }
  }
  if (m === 'plan') { // yan seritler, rampa agizlari, donel kavsak
    for (const k in LN) { const l = LN[k], pl = l.pl, n = pl.length - 1, wd = i => k === 'At1' || k === 'Bt1' ? mixS(LN.A1.w, l.w, Math.min(i, n - i) / 7) / 2 : l.w / 2, off = f => pl.map((p, i) => { const t = tangent(pl, i), o = f(i); return [p[0] - t[1] * o, p[1] + t[0] * o]; });
      side.strip(off(i => -wd(i) + .2), off(i => -wd(i) - 1.45), .05, SIDE); for (const i of [0, n]) side.disc(...off(j => -wd(j) - .55)[i], 1.15, .048, SIDE, 10); road.strip(off(wd), off(i => -wd(i)), .13, ASPH); if (l.two) dashes(mark, pl, .155, .14, 2, 3, WHITE, 3); }
    for (const [g, e0, e1, w1] of [['A', -HE + .6, -153, 10.5], ['A', HE - .6, 120, 7.8], ['B', -HE + .6, -153, 8], ['B', HE - .6, 153, 6.4]]) { // rampa agzindan caddeye
      const S = [], n = 24; for (let i = 0; i <= n; i++) S.push(e0 + (e1 - e0) * i / n); const w = S.map((_, i) => mixS(7.8, w1, i / n) / 2), f = e1 > e0 ? 1 : -1, l = S.map((s, i) => UP[g].at(s, f * w[i])), r = S.map((s, i) => UP[g].at(s, -f * w[i])); road.strip(l, r, .13, ASPH); if (g + e1 !== 'A120') side.strip(S.map((s, i) => UP[g].at(s, f * (w[i] + 1.7))), S.map((s, i) => UP[g].at(s, -f * (w[i] + 1.7))), .04, SIDE);
      dashes(mark, S.map(s => UP[g].at(s)), .155, .16, 3, 3, WHITE, 1); }
    const arrow = (p, q) => { const l = hyp(q[0] - p[0], q[1] - p[1]) || 1, t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], P = (f, o) => [p[0] + t[0] * f - t[1] * o, p[1] + t[1] * f + t[0] * o]; mark.ribbon([P(-1.8, 0), P(.5, 0)], .28, .16, WHITE); const a = mark.v(...P(.4, .8), .16, WHITE), b = mark.v(...P(.4, -.8), .16, WHITE), c = mark.v(...P(2.1, 0), .16, WHITE); mark.i.push(a, b, c); };
    for (const k in LN) { const pl = LN[k].pl, c = cumOf(pl), n = c[c.length - 1]; if (LN[k].two) continue; if (n < 30) { arrow(atS(pl, c, n / 2 - 1), atS(pl, c, n / 2)); continue; } for (let d = 18; d < n - 8; d += 27) arrow(atS(pl, c, d), atS(pl, c, d + 1)); }
    const toRing = (e, w) => { const l = hyp(e[0] - RB.c[0], e[1] - RB.c[1]), q = 9.5 / l; road.ribbon(resample([e, [RB.c[0] + (e[0] - RB.c[0]) * q, RB.c[1] + (e[1] - RB.c[1]) * q]], 2), w, .13, ASPH); road.disc(...e, w / 2, .13, ASPH); };
    side.disc(...RB.c, RB.r + 4, .05, SIDE, 40); road.disc(...RB.c, RB.r + 2.2, .14, ASPH, 48); toRing(LN.A3.pl[LN.A3.pl.length - 1], 5.5); toRing(LN.A4.pl[0], 4.5);
    const ring = (r, w, c, on = 1, off = 0) => { for (let q = 0; q < 72; q += on + off) { const a = []; for (let j = 0; j <= on; j++) a.push([RB.c[0] + r * Math.cos((q + j) / 72 * 2 * Math.PI), RB.c[1] + r * Math.sin((q + j) / 72 * 2 * Math.PI)]); mark.ribbon(a, w, .17, c); } };
    ring(RB.r + 1.7, .2, WHITE, 2, 1); ring(7, .3, WHITE);
  }
  W[m].add(side.mesh(lay(1, {map: T_PAVE})), pave.mesh(lay(2, {map: T_PAVE})), road.mesh(lay(3, {map: T_ASPH})), mark.mesh(lay(5, {roughness: .7})));
}
{ // donel kavsak adasi
  const g = new THREE.Group(), add = (r, h, y, c) => { const q = new THREE.Mesh(cyl(r, h, 40), new THREE.MeshStandardMaterial({color: C(c), roughness: .95})); q.position.y = y; q.castShadow = q.receiveShadow = true; g.add(q); };
  add(6.6, .35, .17, 0xE4DFD3); add(5.9, .5, .28, 0x6F9A45); add(2.6, .5, .62, 0xD8503A); add(1.7, .5, .78, 0xF3D36B); g.position.copy(V(...RB.c)); W.plan.add(g);
}

/* ================= demiryolu ================= */
const RAILS = D.rails.map(r => resample(r[1], 3));
const railD = p => { let m = 1e9; for (const r of RAILS) for (let i = 1; i < r.length; i++) m = Math.min(m, segD(p, r[i - 1], r[i])); return m; };
function railAng(p) { let b = 1e18, a = 0; for (const r of RAILS) for (let i = 1; i < r.length; i++) { const d = hyp((r[i][0] + r[i - 1][0]) / 2 - p[0], (r[i][1] + r[i - 1][1]) / 2 - p[1]); if (d < b) { b = d; a = Math.atan2(r[i][1] - r[i - 1][1], r[i][0] - r[i - 1][0]); } } return a; }
{
  const bal = new Geo(), st = new Geo(), sl = [];
  for (const r of RAILS) { bal.ribbon(r, 4.4, .12, C(0x8A8176)); for (const o of [-.75, .75]) st.ribbon(offset(r, o), .16, .27, C(0xB9BCC0)); const q = resample(r, 1.1); q.forEach((p, i) => { if (hyp(p[0] + 100, p[1]) < 1150) { const t = tangent(q, i); sl.push([p[0], p[1], .15, Math.atan2(t[1], t[0])]); } }); }
  scene.add(bal.mesh(lay(6, {map: noiseTex})), st.mesh(lay(8, {roughness: .3, metalness: .7})));
  const s = inst(new THREE.BoxGeometry(.28, .12, 2.5), new THREE.MeshStandardMaterial({color: C(0x9B958A), roughness: 1}), sl, scene, false);
}
/* tren hatlari */
const MAIN = (() => { const segs = D.rails.filter(r => r[0].startsWith('İstanbul')).map(r => r[1].slice()); const out = []; let cur = [2444, -1757.1]; const used = new Set();
  for (let k = 0; k < segs.length; k++) { let pick = -1, rev = false, bd = 25; segs.forEach((s, i) => { if (used.has(i)) return; const e = s[s.length - 1], d0 = hyp(s[0][0] - cur[0], s[0][1] - cur[1]), d1 = hyp(e[0] - cur[0], e[1] - cur[1]); if (d0 < bd) { bd = d0; pick = i; rev = false; } if (d1 < bd) { bd = d1; pick = i; rev = true; } }); if (pick < 0) break; used.add(pick); const s = rev ? segs[pick].slice().reverse() : segs[pick]; out.push(...(out.length ? s.slice(1) : s)); cur = out[out.length - 1]; } return smooth(resample(out, 4), 1); })();
const MC = cumOf(MAIN), sOn = p => { let b = 1e9, s = 0; MAIN.forEach((q, i) => { const d = hyp(q[0] - p[0], q[1] - p[1]); if (d < b) { b = d; s = MC[i]; } }); return s; };
const LS = {A: sOn(D.lc.A.xy), B: sOn(D.lc.B.xy), C: sOn(D.lc.C.xy)}, TMIN = LS.B - 560, TMAX = LS.C + 520;
{ // katener
  const po = [], arm = []; const wire = new Geo();
  for (let s = TMIN - 300; s < TMAX + 300; s += 48) { const p = atS(MAIN, MC, s), q = atS(MAIN, MC, s + 2), a = Math.atan2(q[1] - p[1], q[0] - p[0]), n = [p[0] - Math.sin(a) * 3.4, p[1] + Math.cos(a) * 3.4]; if (['A', 'B', 'C'].some(g => Math.abs(LS[g] - s) < 14)) continue; po.push([n[0], n[1], 0, a]); }
  inst(model([[cyl(.13, 7.2, 8), 0, 3.6, 0, 0x8D949A], [[.09, .09, 3.7], 0, 6.4, 1.75, 0x8D949A], [[.07, .07, 3.4], 0, 6.95, 1.6, 0x8D949A, 0, .16]]), paint({metalness: .4}), po, scene);
  const r = resample(MAIN, 12); wire.ribbon(r, .07, 5.75, C(0x30343A)); wire.ribbon(r, .06, 6.55, C(0x30343A)); scene.add(wire.mesh({side: THREE.DoubleSide}, ''));
}

/* ================= binalar ================= */
let HIT = 0;
{
  const mats = [0, 1, 2].map(k => ({map: facade(k), roughness: .88})), tile = {map: T_TILE, roughness: .85}, flat = {map: T_CONC, roughness: .95};
  const mk = () => ({w: [new Geo(), new Geo(), new Geo()], r: new Geo(), f: new Geo(), extra: []}), rest = mk(), gone = mk();
  const wallC = [0xF1E9DA, 0xE9DCC3, 0xF3EFE8, 0xE3C9A4, 0xDDD9D1, 0xEAD3C4, 0xCFD8DB, 0xE8E0B8, 0xD9B99A, 0xF0E4D6].map(C), roofC = [0xB4573A, 0xA64B33, 0xC06A48, 0x9C4A38, 0xB8634A].map(C), flatC = [0x9A968E, 0x8B8983, 0xA8A399].map(C);
  D.buildings.forEach(([h, pts], bi) => {
    if (pts.length < 3) return; let ar = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; ar += a[0] * b[1] - b[0] * a[1]; }
    const P = ar < 0 ? pts.slice().reverse() : pts, area = Math.abs(ar) / 2, hit = hitsPlan(pts), T = hit ? gone : rest;
    if (hit) HIT++;
    const kind = area > 900 ? 2 : h > 9 ? 1 : 0, wc = wallC[(bi * 7) % wallC.length], lo = wc.clone().multiplyScalar(.62), G = T.w[kind], fl = Math.max(1, Math.round(h / 3));
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(L > 2.2 ? 1 : .15, Math.round(L / 3.4)) / 4, u0 = ((bi + i) % 4) / 4, f = fl / 2; G.quad(G.v(a[0], a[1], -.1, lo, u0, 0), G.v(b[0], b[1], -.1, lo, u0 + n, 0), G.v(b[0], b[1], h, wc, u0 + n, f), G.v(a[0], a[1], h, wc, u0, f)); }
    let box = null; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = hyp(b[0] - a[0], b[1] - a[1]); if (L < 1) continue; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { const s = p[0] * ux + p[1] * uy, t = -p[0] * uy + p[1] * ux; x0 = Math.min(x0, s); x1 = Math.max(x1, s); y0 = Math.min(y0, t); y1 = Math.max(y1, t); } const A = (x1 - x0) * (y1 - y0); if (!box || A < box.A) box = {A, ux, uy, x0, x1, y0, y1}; }
    if (box && area / box.A > .84 && area < 420 && (bi * 13) % 10 < 8) { // kirma cati
      let {ux, uy, x0, x1, y0, y1} = box; if (x1 - x0 < y1 - y0) { [ux, uy, x0, x1, y0, y1] = [-uy, ux, y0, y1, -x1, -x0]; }
      const o = .55; x0 -= o; x1 += o; y0 -= o; y1 += o; const hw = (y1 - y0) / 2, rh = Math.min(3.4, hw * .48), ym = (y0 + y1) / 2, in_ = Math.min(hw * .9, (x1 - x0) / 2 - .05), c = roofC[bi % roofC.length], R = T.r, wv = (s, t) => [s * ux - t * uy, s * uy + t * ux], sl = hyp(hw, rh) / 2.2;
      const q = (s, t, z, u, v) => { const w = wv(s, t); return R.v(w[0], w[1], z, c, u, v); }, z = h - .12, k = 1 / 2.2;
      R.quad(q(x0, y0, z, x0 * k, 0), q(x1, y0, z, x1 * k, 0), q(x1 - in_, ym, z + rh, (x1 - in_) * k, sl), q(x0 + in_, ym, z + rh, (x0 + in_) * k, sl));
      R.quad(q(x1, y1, z, x1 * k, 0), q(x0, y1, z, x0 * k, 0), q(x0 + in_, ym, z + rh, (x0 + in_) * k, sl), q(x1 - in_, ym, z + rh, (x1 - in_) * k, sl));
      R.i.push(q(x1, y0, z, 0, 0), q(x1, y1, z, (y1 - y0) * k, 0), q(x1 - in_, ym, z + rh, hw * k, sl)); R.i.push(q(x0, y1, z, 0, 0), q(x0, y0, z, (y1 - y0) * k, 0), q(x0 + in_, ym, z + rh, hw * k, sl));
      const w = wv(x0 + in_ + .8, ym + .9); T.extra.push([w[0], w[1], z + rh * .75, Math.atan2(uy, ux)]);
    } else { // duz cati + parapet
      const F = T.f, c = flatC[bi % 3], tri = THREE.ShapeUtils.triangulateShape(P.map(p => new THREE.Vector2(...p)), []), k = P.map(p => F.v(p[0], p[1], h, c)); tri.forEach(t => F.i.push(k[0] + t[0], k[0] + t[1], k[0] + t[2]));
      const cl = P.concat([P[0]]); F.wall(cl, () => h - .1, () => h + .7, wc); const inr = offset(cl, .28); F.wall(inr.slice().reverse(), () => h, () => h + .7, wc);
    }
  });
  for (const [T, par] of [[rest, scene], [gone, W.now]]) { T.w.forEach((g, i) => g.p.length && par.add(g.mesh(mats[i], 'rc'))); par.add(T.r.mesh(tile, 'rc'), T.f.mesh(Object.assign({side: THREE.DoubleSide}, flat), 'rc')); inst(model([[[.6, 1.5, .6], 0, .4, 0, 0xB9A999], [[.75, .15, .75], 0, 1.15, 0, 0x8C8076]]), paint({roughness: .9}), T.extra, par); }
}

/* ================= agac, lamba ================= */
{
  const S = 2400, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', {willReadFrequently: true}), X = x => x + S / 2 + 100, Y = y => S / 2 - y; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = '#000'; const st = (pl, w) => { g.lineWidth = w; g.beginPath(); pl.forEach((p, i) => i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); };
  for (const [hw, p] of D.roads) st(p, (RW[hw] || 5) + 4); for (const r of D.rails) st(r[1], 14); for (const k in LN) st(LN[k].pl, LN[k].w + 5); for (const k in UP) { st(UP[k].main, 12); st(UP[k].line, 19); } st([RB.c, RB.c], 38); for (const [n, p] of D.water) st(p, n ? 9 : 5);
  g.lineWidth = 3; for (const [, p] of D.buildings) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(X(q[0]), Y(q[1])) : g.moveTo(X(q[0]), Y(q[1]))); g.closePath(); g.fill(); g.stroke(); }
  const px = g.getImageData(0, 0, S, S).data, free = (x, y) => { if (['A', 'B', 'C'].some(k => hyp(x - D.lc[k].xy[0], y - D.lc[k].xy[1]) < 24)) return false; const i = X(x) | 0, j = Y(y) | 0; return i > 0 && j > 0 && i < S && j < S && px[(j * S + i) * 4 + 3] === 0; };
  const gr = [0x5E8A3A, 0x6F9641, 0x4C7A35, 0x80A04A, 0x577F45].map(C), t1 = [], t2 = [];
  const NEAR = D.buildings.filter(b => hyp(b[1][0][0] + 330, b[1][0][1] - 60) < 330 || hyp(b[1][0][0] - 500, b[1][0][1] + 710) < 260);
  for (let k = 0; k < 60000 && t1.length < 3000; k++) { const b = (k % 2 ? NEAR : D.buildings)[rnd() * (k % 2 ? NEAR : D.buildings).length | 0][1][0], x = b[0] + (rnd() - .5) * 46, y = b[1] + (rnd() - .5) * 46; if (free(x, y) && hyp(x + 100, y) < 1250) { const s = .7 + rnd() * .75; (rnd() < .16 ? t2 : t1).push([x, y, 0, rnd() * 6, s, s * (.85 + rnd() * .4), gr[rnd() * 5 | 0]]); } }
  for (const [n, p] of D.water) for (const q of resample(p, 16)) if (rnd() < .7) { const x = q[0] + (rnd() < .5 ? 1 : -1) * (6 + rnd() * 4), y = q[1] + (rnd() - .5) * 8; if (free(x, y)) t1.push([x, y, 0, rnd() * 6, 1 + rnd() * .6, 1.1 + rnd() * .5, gr[rnd() * 5 | 0]]); }
  const blob = (r, s, d = 1) => { const q = new THREE.IcosahedronGeometry(r, d), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .16 * Math.sin(p.getX(i) * 3.1 + s) * Math.cos(p.getZ(i) * 2.7 + p.getY(i) * 2 + s); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } q.computeVertexNormals(); return q; };
  const leaf = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 1, flatShading: true}), yakin = q => ['A', 'B', 'C'].some(k => hyp(q[0] - D.lc[k].xy[0], q[1] - D.lc[k].xy[1]) < 190);
  inst(model([[cyl(.2, 2.4, 6, .14), 0, 1.2, 0, 0x8A7560], [blob(2.1, 1), 0, 3.9, 0, 0xFFFFFF], [blob(1.4, 4), 1.1, 3.2, .6, 0xE4EFD8], [blob(1.2, 7), -.9, 4.9, -.5, 0xFFFFF0]]), leaf, t1.filter(yakin), scene);
  inst(model([[cyl(.2, 2.4, 3, .14), 0, 1.2, 0, 0x8A7560], [blob(2.4, 1, 0), 0, 3.9, 0, 0xFFFFFF], [blob(1.7, 4, 0), .7, 3.6, .3, 0xE4EFD8]]), leaf, t1.filter(q => !yakin(q)), scene); // uzaktakiler sade
  inst(model([[cyl(.18, 1.6, 6), 0, .8, 0, 0x8A7560], [cyl(1.25, 6.5, 8, .05), 0, 4.3, 0, 0xD6E6D0]]), leaf, t2, scene);
  const lamp = {now: [], plan: []}; for (const [hw, p] of D.roads) { if ((RANK[hw] || 0) < 4) continue; const w = RW[hw]; resample(p, 34).forEach((q, i, r) => { const t = tangent(r, i), sd = i % 2 ? 1 : -1, x = q[0] - t[1] * sd * (w / 2 + 1), y = q[1] + t[0] * sd * (w / 2 + 1); const e = [x, y, 0, Math.atan2(t[1], t[0]) + (sd > 0 ? 0 : Math.PI)]; lamp.now.push(e); if (!pip([x, y], UP.A.wide) && !pip([x, y], UP.B.wide) && hyp(x - RB.c[0], y - RB.c[1]) > RB.r + 3 && !Object.values(LN).some(v => lineD([x, y], v.pl) < v.w / 2 + 1) && !['A', 'B'].some(g => hyp(x - UP[g].center[0], y - UP[g].center[1]) < 160 && lineD([x, y], UP[g].main) < 7.5)) lamp.plan.push(e); }); }
  const lg = model([[cyl(.1, 8, 6, .07), 0, 4, 0, 0x7E868C], [[.09, .09, 2], 0, 8, .95, 0x7E868C], [[.32, .12, .8], 0, 7.95, 1.9, 0xF4F1E4]]); for (const m of ['now', 'plan']) inst(lg, paint({metalness: .3}), lamp[m].filter(e => railD(e) > 5), W[m]);
}

/* ================= alt gecit yapilari ================= */
function board(txt, w, h, bg, fg, fs) { const t = tex(512, Math.round(512 * h / w), (g, W_, H_) => { g.fillStyle = bg; g.fillRect(0, 0, W_, H_); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(12, 12, W_ - 24, H_ - 24); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = txt.split('\n'); L.forEach((s, i) => { g.font = `800 ${fs}px Overpass, Arial, sans-serif`; g.fillText(s, W_ / 2, H_ * (i + .5 + .06) / L.length, W_ - 50); }); }, false); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({map: t, roughness: .5, side: THREE.DoubleSide})); }
const gauge = (() => { const t = tex(256, 256, (g) => { g.clearRect(0, 0, 256, 256); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.strokeStyle = '#d2222a'; g.lineWidth = 26; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.fillStyle = '#111'; g.font = '800 70px Overpass, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('4,5 m', 128, 134); }, false); return () => new THREE.Mesh(new THREE.CircleGeometry(.75, 24), new THREE.MeshBasicMaterial({map: t, side: THREE.DoubleSide})); })();
const KIOSK = {A: [-9.1, 10.6], B: [-9.1, 9.1]}, bush = [], soffit = d => Math.abs(d) < 7 ? -1.28 : -1.05, soffW = d => Math.abs(d) < 7 ? -1.28 : Math.abs(d) < 12 ? -1.05 : -.45;
for (const g in UP) {
  const u = UP[g], S = u.S, at = u.at, grp = W.plan, conc = C(0xD3CEC3), dk = C(0xA9A499), lt0 = C(0xE9E5DB), road = new Geo(), mk = new Geo(), pav = new Geo(), wal = new Geo();
  const col = (o, L = S) => L.map(s => at(s, typeof o === 'function' ? o(s) : o)), yv = S.map(depthS), wv = S.map(walkS), WI = S.filter(s => Math.abs(s) < WKE), par = (y, ab) => ab ? -1.02 : Math.max(.12, y + .1) + (y < -.35 ? .83 : 0);
  const tN = i => par(yv[i], Math.abs(S[i]) < CAP), tS = i => par(Math.abs(S[i]) < WKE ? wv[i] : yv[i], Math.abs(S[i]) < CAPW);
  wal.strip(col(s => outerS(s, 1)), col(-IN - WT), i => yv[i] - .22, conc);
  road.strip(col(IN), col(-IN), i => yv[i], ASPH); for (const o of [-3.45, 3.45]) mk.ribbon(col(o), .14, i => yv[i] + .03, WHITE); for (const o of [-.14, .14]) mk.ribbon(col(o), .12, i => yv[i] + .03, YEL);
  // KB duvari
  wal.wall(col(-IN), i => yv[i] - .2, tN, dk, conc); wal.wall(col(-IN - WT), () => -.25, tN, conc); wal.strip(col(-IN), col(-IN - WT), tN, lt0);
  // GD duvari ve yaya koridoru (arac yolundan yuksekte)
  wal.wall(col(s => innerS(s, 1)), i => (Math.abs(S[i]) < WKE ? wv[i] : yv[i]) - .2, tS, dk, conc); wal.wall(col(s => outerS(s, 1)), () => -.25, tS, conc); wal.strip(col(s => outerS(s, 1)), col(s => innerS(s, 1)), tS, lt0);
  pav.strip(col(s => innerS(s, 1), WI), col(IN, WI), i => walkS(WI[i]), C(0xCFC8BA)); wal.wall(col(IN, WI), i => depthS(WI[i]) - .1, i => walkS(WI[i]), C(0xEDEAE2)); pav.ribbon(col(5.1, WI), .3, i => walkS(WI[i]) + .02, C(0xE3B53C));
  grp.add(road.mesh({map: T_ASPH}), mk.mesh(lay(2)), pav.mesh({map: T_PAVE}), wal.mesh({map: T_CONC, side: THREE.DoubleSide}, 'rc'));
  // korkuluk ve aydinlatma
  const rail = [], lit = []; S.forEach((s, i) => { const p = at(s + .5, IN + .1), q = at(s + 1.5, IN + .1), a = Math.atan2(q[1] - p[1], q[0] - p[0]); if (i % 2 === 0 && Math.abs(s) < WKE - 2) rail.push([...at(s, IN + .1), wv[i], a]); if (i % 6 === 0) { if (yv[i] < -3.4) lit.push([...at(s, -IN + .08), yv[i] + 2.9, a]); if (wv[i] < -2.3 && Math.abs(s) < WKE) lit.push([...at(s, innerS(s, 1) - .08), wv[i] + 2.2, a]); } });
  inst(cyl(.035, 1.02, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({color: C(0x2F6DA8), metalness: .4, roughness: .5}), rail, grp, false);
  { const RL = WI.filter(s => Math.abs(s) < WKE - 2), tb = new Geo(), bl = C(0x2F6DA8); for (const [h, t] of [[1.02, .035], [.72, .02], [.42, .02]]) { const a = col(IN + .1 - t, RL), b = col(IN + .1 + t, RL), y = d => i => walkS(RL[i]) + h + d; tb.strip(b, a, y(t), bl); tb.wall(a, y(-t), y(t), bl); tb.wall(b, y(-t), y(t), bl); } grp.add(tb.mesh({side: THREE.DoubleSide, metalness: .4, roughness: .5}, '')); }
  inst(new THREE.BoxGeometry(1.1, .16, .1), new THREE.MeshBasicMaterial({color: C(0xFFF3C9)}), lit, grp, false);
  // tek parca ust kapak
  { const rng = c => { const m = []; for (let i = 0; i <= 30; i++) m.push(-c + 2 * c * i / 30); return m; }, m1 = rng(CAP), m2 = rng(CAPW), top = new Geo(), bot = new Geo(), lt = [], cw = C(0xE6E1D6);
    top.strip(col(IN + .3, m1), col(-5.4, m1), .03, C(0xBDB7AA)); top.strip(col(9.4, m2), col(IN + .3, m2), .03, C(0xBDB7AA));
    bot.strip(col(-IN - .3, m1), col(IN, m1), i => soffit(m1[i]), C(0xCFC9BD)); bot.strip(col(IN, m2), col(s => innerS(s, 1) + .3, m2), i => soffW(m2[i]), C(0xCFC9BD)); bot.wall(col(IN, m2), i => soffit(m2[i]), i => soffW(m2[i]), C(0xCFC9BD));
    for (const s of [-1, 1]) for (const [c, a, b, y] of [[CAP, -IN - WT, IN + .3, -1.12], [CAPW, IN + .3, outerS(CAPW, 1), -.52]]) { const f = [at(s * c, a), at(s * c, b)], q = [at(s * (c - .35), a), at(s * (c - .35), b)]; bot.wall(f, () => y, () => .95, cw); bot.wall(q, () => 0, () => .95, cw); bot.strip(f, q, .95, C(0xF1EDE3)); }
    for (const s of [-1, 1]) { const f = [at(s * CAPW, IN + .3), at(s * CAP, IN + .3)]; bot.wall(f, () => -1.1, () => .95, cw); }
    grp.add(top.mesh(lay(2, {map: T_PAVE, side: THREE.DoubleSide}), 'rc'), bot.mesh({map: T_CONC, side: THREE.DoubleSide}, 'rc'));
    // yesil serit, ray boyunca cit
    const gr = new Geo(), fe = [], a = railAng(u.center), rd = [Math.cos(a), Math.sin(a)], rn = [-rd[1], rd[0]];
    for (const s of [-1, 1]) { gr.ribbon(resample([at(s * 9.6, -2.4), at(s * 9.6, 4.2)], 1.5), 4.4, .14, C(0x6F9A45)); for (const o of [-1.4, .9, 3.2]) bush.push([...at(s * 9.6, o), .5, o, .8]); for (let x = -15; x < 15; x += 2) fe.push([u.center[0] + rd[0] * (x + 1) + rn[0] * s * 4.7, u.center[1] + rd[1] * (x + 1) + rn[1] * s * 4.7, .05, a]); }
    grp.add(gr.mesh(lay(4)));
    inst(model([[[.07, 1.7, .07], -1, .85, 0, 0x2F6DA8], [[2, .06, .05], 0, 1.65, 0, 0x2F6DA8], [[2, .06, .05], 0, .25, 0, 0x2F6DA8], ...[-.75, -.5, -.25, 0, .25, .5, .75].map(x => [[.03, 1.4, .03], x, .95, 0, 0x2F6DA8])]), paint({metalness: .3}), fe, grp);
    // asansor + merdiven: rayin iki yaninda, yaya koridoruna iner
    const gl = new THREE.MeshStandardMaterial({color: C(0xBFE3EE), transparent: true, opacity: .38, roughness: .1, metalness: .2, side: THREE.DoubleSide}), kf = [];
    for (const k of KIOSK[g]) { const p = at(k, 6.7), q = at(k + 1, 6.7), b = at(k - 1, 6.7); kf.push([p[0], p[1], 0, Math.atan2(q[1] - b[1], q[0] - b[0]) + (k > 0 ? 0 : Math.PI)]); }
    inst(model([[[7, .16, 2.5], 0, 2.75, 0, 0x0A57A8], [[6.8, .06, 2.3], 0, .06, 0, 0x8E8B84], ...[-3.4, 0, 3.4].flatMap(x => [-1.15, 1.15].map(z => [[.1, 2.7, .1], x, 1.35, z, 0x33424F])), [[1.7, .5, .1], 2.2, 3.1, 0, 0x0A57A8], [[1.5, .12, 1.3], 2.45, -1.6, 0, 0x33424F], ...[1.75, 3.15].flatMap(x => [-.6, .6].map(z => [[.09, 5.5, .09], x, -1.05, z, 0x33424F])), ...Array.from({length: 20}, (_, i) => [[.3, .2, 1.2], 1.3 - i * .24, -.1 - i * .19, 0, 0xB9B4A8])]), paint({roughness: .5}), kf, grp);
    inst(model([[[6.8, 2.5, .05], 0, 1.35, 1.15, 0xFFFFFF], [[6.8, 2.5, .05], 0, 1.35, -1.15, 0xFFFFFF], [[1.4, 5.4, 1.2], 2.45, -1.1, 0, 0xFFFFFF]]), gl, kf, grp, false);
    for (let d = -CAP + 2; d < CAP; d += 4) { const p = at(d), q = at(d + 1), an = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const o of [-2, 2]) lt.push([...at(d, o), soffit(d) - .06, an]); if (Math.abs(d) < CAPW - 1) lt.push([...at(d, 5.2), soffW(d) - .06, an]); } inst(new THREE.BoxGeometry(1.6, .08, .25), new THREE.MeshBasicMaterial({color: C(0xFFF6D8)}), lt, grp, false); }
  // gabari levhalari, pompa, izgara
  for (const s of [-1, 1]) { const p = at(s * (CAP + .15)), q = at(s * (CAP + 1.15)), ang = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const o of [-1.8, 1.8]) { const b = gauge(); b.position.copy(V(...at(s * (CAP + .12), o), -.1)); b.rotation.y = ang + Math.PI / 2; grp.add(b); } }
  { const p = at(14.5, 13), q = at(15.5, 13), pm = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 2.6), new THREE.MeshStandardMaterial({color: C(0x7D98A8), roughness: .6})); pm.position.copy(V(...p, 1.3)); pm.rotation.y = Math.atan2(q[1] - p[1], q[0] - p[0]); pm.castShadow = true; grp.add(pm); u.pump = p;
    const gt = new Geo(); for (const d of [-9, 9]) gt.ribbon([at(d, IN - .1), at(d, -IN + .1)], .5, -DEPTH + .05, C(0x1E2226)); grp.add(gt.mesh(lay(3))); }
}
inst(new THREE.IcosahedronGeometry(.9, 1), new THREE.MeshStandardMaterial({color: C(0x55833A), roughness: 1, flatShading: true}), bush, W.plan);
{ // Inanli yon levhasi: rampa sonunda, kavsaktan once
  const p = UP.A.at(HE - 9, -4.2), q = UP.A.at(HE - 8, -4.2), b = board('↻ İnanlı\nHayrabolu', 4.4, 2.1, '#0a57a8', '#ffffff', 92), g = new THREE.Group(); b.position.set(2.5, 5.7, 0); g.add(b); const m = new THREE.Mesh(cyl(.1, 6.6, 8), new THREE.MeshStandardMaterial({color: C(0x8A9298), metalness: .4})); m.position.set(0, 3.3, -.08); g.add(m);
  g.position.copy(V(...p)); g.rotation.y = Math.atan2(q[1] - p[1], q[0] - p[0]) - Math.PI / 2; W.plan.add(g);
}
/* istasyon, itfaiye */
for (const [a, , p] of D.poi) if (a === 'station') { const g = new THREE.Group(), q = new THREE.Mesh(model([[[34, 6.5, 10], 0, 3.25, 0, 0xE8D3A8], [[35.4, .5, 11.4], 0, 6.7, 0, 0xA64B33], [[8, 9.5, 10.4], 0, 4.75, 0, 0xEBDAB6], [[9, .5, 11.6], 0, 9.7, 0, 0xA64B33], [[70, .45, 4.5], 0, .2, 9, 0xC9C3B6], [[46, .25, 4], 0, 4.4, 9, 0x54606B], ...[-20, -10, 0, 10, 20].map(x => [cyl(.12, 4.3, 8), x, 2.2, 9, 0x54606B])]), paint({roughness: .85})); q.castShadow = q.receiveShadow = true; g.add(q); const n = board('MURATLI', 9, 1.7, '#0a57a8', '#ffffff', 72); n.position.set(0, 7.9, 5.9); g.add(n); const an = railAng(p), k = railD([p[0] - Math.sin(an) * 14, p[1] + Math.cos(an) * 14]) > railD([p[0] + Math.sin(an) * 14, p[1] - Math.cos(an) * 14]) ? 1 : -1; let o = 0; while (railD([p[0] - Math.sin(an) * o * k, p[1] + Math.cos(an) * o * k]) < 13.5 && o < 60) o++; g.position.copy(V(p[0] - Math.sin(an) * o * k, p[1] + Math.cos(an) * o * k)); g.rotation.y = an + (k > 0 ? 0 : Math.PI); scene.add(g); }

/* ================= hemzemin gecit: bariyer, isik ================= */
const BAR = {A: [], B: [], C: []}, lampOff = C(0x3A1210), lampOn = C(0xFF2A1A);
const roadW = {A: 10.5, B: 8, C: 10.5};
for (const g of ['A', 'B', 'C']) for (const side of [0, 1]) {
  const pl = resample(D.approach[g][side], .5); let k = 0; while (k < pl.length - 2 && railD(pl[k]) < 6.2) k++;
  const c = pl[k], t = tangent(pl, k), w = roadW[g], rt = [-t[1], t[0]]; // surucu rayin yonune (-t) gelir, sagi = (-ty, tx)
  const post = [c[0] + rt[0] * (w / 2 + .9), c[1] + rt[1] * (w / 2 + .9)], ang = Math.atan2(-rt[1], -rt[0]); // kol yolun USTUNE uzanir
  const G = new THREE.Group(); G.position.copy(V(...post)); G.rotation.y = ang; (g === 'C' ? scene : W.now).add(G);
  const M = parts => { const q = new THREE.Mesh(model(parts), paint()); q.castShadow = true; return q; };
  G.add(M([[[.55, 1.15, .55], 0, .57, 0, 0xE3E3DE], [[.7, .1, .7], 0, 1.18, 0, 0xC8242B]]));
  const arm = new THREE.Group(); arm.position.set(0, 1.05, .34); G.add(arm); const len = w + .9, n = Math.round(len / 1.1), seg = len / n, P = [[[1.1, .34, .3], -.75, 0, 0, 0x4A4F55]]; for (let i = 0; i < n; i++) P.push([[seg, .2, .12], .25 + seg * (i + .5), 0, 0, i % 2 ? 0xF7F7F2 : 0xD8232A]); arm.add(M(P)); const tip = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshBasicMaterial({color: lampOff})); tip.position.set(len + .3, .16, 0); arm.add(tip);
  // sinyal direği: surucuye bakar (yerel +z = surucu tarafi?) isaretle hesaplanir
  const zl = [Math.sin(ang), -Math.cos(ang)], face = zl[0] * t[0] + zl[1] * t[1] > 0 ? 1 : -1; arm.position.z = .34 * -face;
  G.add(M([[cyl(.08, 4.2, 8), -.9, 2.1, 0, 0x9AA2A8], [[1.35, .5, .16], -.9, 2.75, 0, 0x16181B], [[1.7, .2, .06], -.9, 3.75, .1 * face, 0xF7F7F2, 0], [[.2, .2, .07], -.9, 3.75, .1 * face, 0xD8232A]]));
  const X = M([[[1.7, .2, .06], 0, 0, 0, 0xF7F7F2], [[.4, .21, .07], .68, 0, 0, 0xD8232A], [[.4, .21, .07], -.68, 0, 0, 0xD8232A]]); X.position.set(-.9, 3.75, .13 * face); X.rotation.z = .6; G.add(X); const X2 = X.clone(); X2.rotation.z = -.6; X2.position.z = .17 * face; G.add(X2);
  const L = [-.38, .38].map(x => { const q = new THREE.Mesh(new THREE.CircleGeometry(.2, 16), new THREE.MeshBasicMaterial({color: lampOff, side: THREE.DoubleSide})); q.position.set(-.9 + x, 2.75, .1 * face); G.add(q); return q.material; });
  BAR[g].push({c, arm, L: [...L, tip.material], phi: 1.4});
  // dur cizgisi + yaya cizgisi
  const mk = new Geo(), s = [c[0] + t[0] * 1.8, c[1] + t[1] * 1.8]; mk.ribbon([[s[0] - rt[0] * -.2, s[1] - rt[1] * -.2], [s[0] + rt[0] * (w / 2 - .3), s[1] + rt[1] * (w / 2 - .3)]], .45, .16, WHITE); (g === 'C' ? scene : W.now).add(mk.mesh(lay(6)));
}
for (const g of ['A', 'B', 'C']) { // gecit kaplamasi
  const c = D.lc[g].xy, a = D.approach[g][0][0], b = D.approach[g][1][0], d = hyp(a[0] - b[0], a[1] - b[1]) || 1, t = [(a[0] - b[0]) / d, (a[1] - b[1]) / d], G = new Geo(); G.ribbon([[c[0] - t[0] * 3.4, c[1] - t[1] * 3.4], [c[0] + t[0] * 3.4, c[1] + t[1] * 3.4]], roadW[g] + 1, .2, C(0x44464A)); (g === 'C' ? scene : W.now).add(G.mesh(lay(7, {map: T_ASPH})));
}

/* ================= trenler ================= */
const wheel = cyl(.48, .16, 12); const whs = xs => xs.flatMap(x => [-.78, .78].map(z => [wheel, x, .55, z, 0x2A2C2F, 0, Math.PI / 2])), bog = xs => xs.map(x => [[2.6, .4, 1.7], x, .72, 0, 0x33363A]);
const TM = {
  loco: model([...whs([-6.4, -4, 4, 6.4]), ...bog([-5.2, 5.2]), [[16.6, .9, 2.9], 0, 1.35, 0, 0x22335A], [[16.2, 1.5, 2.94], 0, 2.5, 0, 0xD8322B], [[15.4, .9, 2.8], 0, 3.6, 0, 0xF1EFE8], [[16.24, .16, 2.98], 0, 1.86, 0, 0xF1EFE8], [[.1, .85, 2.3], 7.74, 3.5, 0, 0x1C2733], [[.1, .85, 2.3], -7.74, 3.5, 0, 0x1C2733], [[13, .3, 1.6], 0, 4.15, 0, 0x7E858C], [[.12, 1.3, .12], 3.4, 4.8, .5, 0x3A3D42], [[.12, 1.3, .12], 3.4, 4.8, -.5, 0x3A3D42], [[.12, .1, 1.8], 3.4, 5.45, 0, 0x3A3D42], [[.12, .28, .28], 8.12, 2.1, .95, 0xFFF6D0], [[.12, .28, .28], 8.12, 2.1, -.95, 0xFFF6D0], ...[-4, -1.3, 1.3, 4].map(x => [[1.3, .6, 2.98], x, 3.5, 0, 0x2C3945])]),
  box: [0x2F6FA8, 0xB9512F, 0x3E7D5A, 0x8B8F94].map(c => model([...whs([-5.2, -3.4, 3.4, 5.2]), ...bog([-4.3, 4.3]), [[13.8, .35, 2.7], 0, 1.15, 0, 0x54585E], [[6.3, 2.6, 2.44], -3.4, 2.65, 0, c], [[6.3, 2.6, 2.44], 3.4, 2.65, 0, c === 0x2F6FA8 ? 0xC9762E : 0x2F6FA8], ...[-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map(x => [[.09, 2.4, 2.5], x, 2.65, 0, 0x33404C])])),
  tank: model([...whs([-5.2, -3.4, 3.4, 5.2]), ...bog([-4.3, 4.3]), [[13.8, .3, 2.5], 0, 1.1, 0, 0x54585E]]),
  hop: model([...whs([-5.2, -3.4, 3.4, 5.2]), ...bog([-4.3, 4.3]), [[13.6, .3, 2.6], 0, 1.1, 0, 0x54585E], [[13, 1.9, 2.75], 0, 2.2, 0, 0x7C5A45], [[12.6, .5, 2.3], 0, 3.25, 0, 0x5F564C], ...[-5.4, -3.6, -1.8, 0, 1.8, 3.6, 5.4].map(x => [[.16, 1.9, 2.9], x, 2.2, 0, 0x5F4434])]),
  pax: model([...whs([-6.6, -4.4, 4.4, 6.6]), ...bog([-5.5, 5.5]), [[17.4, 1.3, 2.86], 0, 1.75, 0, 0xF3F2ED], [[17.4, .25, 2.9], 0, 1.5, 0, 0xD8322B], [[17.3, .95, 2.82], 0, 2.85, 0, 0x26333F], [[17.4, .5, 2.8], 0, 3.55, 0, 0xF3F2ED], [[16.6, .25, 2.1], 0, 3.9, 0, 0xA6ABB0], ...[-7, -5, -3, -1, 1, 3, 5, 7].map(x => [[.35, .95, 2.88], x, 2.85, 0, 0xF3F2ED])])
};
{ const t = new THREE.CylinderGeometry(1.35, 1.35, 12.6, 18); t.rotateZ(Math.PI / 2); TM.tank = model([[TM.tank.clone(), 0, 0, 0, 0x54585E], [t, 0, 2.7, 0, 0xE9E7E0], [cyl(.4, .5, 12), 0, 4.2, 0, 0x8A8F94]]); }
const tMat = paint({roughness: .5});
let train = null;
function sendTrain(near) { if (train) scene.remove(train.g); const dir = near ? 1 : rnd() < .5 ? 1 : -1, pax = !near && rnd() < .35, g = new THREE.Group(), cars = [], n = pax ? 5 : 12; let o = 0; for (let i = 0; i <= n; i++) { const geo = i === 0 ? TM.loco : pax ? TM.pax : [TM.box[i % 4], TM.tank, TM.box[(i + 1) % 4], TM.hop][(i * 7 + n) % 4], L = i === 0 ? 17.4 : pax ? 18.4 : 14.8, m = new THREE.Mesh(geo, tMat); m.castShadow = m.receiveShadow = true; g.add(m); cars.push({m, o: o + L / 2}); o += L; }
  scene.add(g); train = {g, cars, dir, len: o, s: near ? LS[near] - 640 : dir > 0 ? TMIN : TMAX, v: 18}; }
const CLOSE = 560;
function trainStep(dt) { if (!train) return; train.s += train.dir * train.v * dt; const tail = train.s - train.dir * train.len; if (train.dir > 0 ? tail > TMAX : tail < TMIN) { scene.remove(train.g); train = null; gapT = 14; } }
let gapT = 0;
function trainDraw() { if (!train) return; for (const {m, o} of train.cars) { const s = train.s - train.dir * o, a = atS(MAIN, MC, s - 4.5), b = atS(MAIN, MC, s + 4.5); m.position.copy(V((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .2)); m.rotation.y = Math.atan2(b[1] - a[1], b[0] - a[0]) + (train.dir > 0 ? 0 : Math.PI); } }
function isClosed(g) { if (!train) return false; const h = (LS[g] - train.s) * train.dir; return h < CLOSE && h > -(train.len + 14); } // tren yaklasirken kapanir, son vagon gecince acilir

/* ================= araclar ================= */
const tyre = cyl(.33, .22, 12), wl = (xs, z) => xs.flatMap(x => [-z, z].map(q => [tyre, x, .33, q, 0x1B1C1E, 0, Math.PI / 2]));
const cab = (l1, l2, h, w) => { const s = new THREE.Shape([[-l1 / 2, 0], [l1 / 2, 0], [l2 / 2 - .15, h], [-l2 / 2, h]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, {depth: w, bevelEnabled: false}); g.translate(0, 0, -w / 2); return g; };
const VT = [
  {len: 4.4, p: .74, g: model([...wl([-1.35, 1.35], .82), [[4.3, .55, 1.78], 0, .66, 0, 0xFFFFFF], [[4.0, .16, 1.7], 0, .98, 0, 0xF2F2F2], [cab(2.9, 1.7, .55, 1.56), -.2, 1.03, 0, 0x1D2A35], [[1.6, .07, 1.5], -.2, 1.59, 0, 0xFFFFFF], [[.06, .16, .4], 2.16, .75, .6, 0xFFF7D8], [[.06, .16, .4], 2.16, .75, -.6, 0xFFF7D8], [[.06, .15, .38], -2.16, .8, .62, 0xE0201A], [[.06, .15, .38], -2.16, .8, -.62, 0xE0201A]])},
  {len: 6, p: .18, g: model([...wl([-1.9, 1.9], .9), [[5.7, 1.0, 1.95], 0, .95, 0, 0xFFFFFF], [[5.5, .75, 1.86], -.1, 1.8, 0, 0x1D2A35], [[5.4, .3, 1.9], -.12, 2.3, 0, 0xFFFFFF], ...[-2.3, -1.1, .1, 1.3].map(x => [[.14, .75, 1.92], x, 1.8, 0, 0xFFFFFF]), [[.06, .2, .4], 2.86, .85, .65, 0xFFF7D8], [[.06, .2, .4], 2.86, .85, -.65, 0xFFF7D8], [[.06, .3, .25], -2.86, 1, .8, 0xE0201A], [[.06, .3, .25], -2.86, 1, -.8, 0xE0201A]])},
  {len: 9, p: .08, g: model([...wl([-3.4, -2.3, 3.1], 1.0), [[8.6, .3, 2.1], 0, .8, 0, 0x3A3D42], [[2.0, 2.0, 2.2], 3.4, 1.9, 0, 0xFFFFFF], [[.1, .8, 1.9], 4.42, 2.3, 0, 0x1D2A35], [[6.2, 2.5, 2.4], -1.1, 2.25, 0, 0xE9E6DE], [[.06, .25, .4], 4.44, 1.1, .75, 0xFFF7D8], [[.06, .25, .4], 4.44, 1.1, -.75, 0xFFF7D8]])}];
const PAL = [0xF4F4F1, 0xF4F4F1, 0x9BA1A6, 0x2B2E33, 0xC22F2B, 0x2C5C94, 0xD9D4C6, 0x5B6167, 0x7A2430].map(C), TEAL = C(0x08B4C8);
/* guzergahlar: mevcut iki serit (KB: gidis, GD: gelis), alt gecit ekseni, donel kavsak */
const laneO = {now: 1.95, plan: 1.7}, lane = (pl, k) => { const c = smooth(resample(pl, 2), 3); return {c, l: offset(c, -k)}; };
const J = (...a) => a.flat(1).filter((p, i, r) => !i || hyp(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) > .2), rv = a => a.slice().reverse();
const arcRB = (p, q, R0) => { const a0 = Math.atan2(p[1] - RB.c[1], p[0] - RB.c[0]); let a1 = Math.atan2(q[1] - RB.c[1], q[0] - RB.c[0]); while (a1 < a0 + .15) a1 += 2 * Math.PI; const n = Math.max(2, Math.ceil((a1 - a0) / .18)), o = []; for (let k = 0; k <= n; k++) { const a = a0 + .12 + (a1 - a0 - .24) * k / n; o.push([RB.c[0] + R0 * Math.cos(a), RB.c[1] + R0 * Math.sin(a)]); } return o; }; // saatin tersine
const dC = p => hyp(p[0] - UP.A.center[0], p[1] - UP.A.center[1]), dR = p => hyp(p[0] - RB.c[0], p[1] - RB.c[1]), KBs = D.roads.find(r => r[3] === 'KB')[1], GDs = D.roads.find(r => r[3] === 'GD')[1];
const neA = D.approach.A[0].filter(p => dC(p) > 186), axA = []; for (let s = -182; s <= 113; s += 3) axA.push(UP.A.at(s));
const far = D.approach.A[1].filter(p => p[1] < -175), rOut = dC(RB.c) + 15.5, kbOut = J(resample(KBs, 4).filter(p => dC(p) > rOut), far), gdIn = J(rv(far), resample(GDs, 4).filter(p => dC(p) > rOut));
const hcOut = D.inanli.now[0].slice(D.inanli.now[0].findIndex(p => hyp(p[0] + 401, p[1] - 163) < 3)), mid = (pl, k) => k ? offset(resample(pl, 2), k) : pl, R0 = RB.r - 2.8;
const nowI = D.inanli.now[0], neI = nowI.slice(0, nowI.findIndex(p => dC(p) < 186)); // Inanli yolu: bugunku ile ayni baslangic
const sbA = J(rv(neA), axA), PR = { // plan guzergahlari (cizgi = yol ekseni)
  A: [J(sbA, arcRB(axA[axA.length - 1], kbOut[0], R0), kbOut), J(gdIn, arcRB(gdIn[gdIn.length - 1], axA[axA.length - 1], R0), rv(axA), neA)],
  in: [J(neI, axA, arcRB(axA[axA.length - 1], LN.A4.pl[0], R0), offset(LN.A4.pl, 1.7), offset(LN.At2.pl, 1.7), hcOut), J(rv(hcOut), offset(LN.A3.pl, 1.7), arcRB(LN.A3.pl[LN.A3.pl.length - 1], axA[axA.length - 1], R0), rv(axA), rv(neI))]
};
const neB = D.approach.B[0].filter(p => hyp(p[0] - UP.B.center[0], p[1] - UP.B.center[1]) > 186), swB = D.approach.B[1].filter(p => hyp(p[0] - UP.B.center[0], p[1] - UP.B.center[1]) > 186), axB = []; for (let s = -182; s <= 182; s += 3) axB.push(UP.B.at(s));
PR.B = [J(rv(neB), axB, swB), J(rv(swB), rv(axB), neB)];
const thA = D.approach.A[0].slice().reverse().concat(D.approach.A[1]), NOWA = [thA, J(rv(far), GDs, [[-303.8, 74.4]], D.approach.A[0])];

function mkRoute(base, m, every, kind) {
  const {c, l} = kind === 'loop' ? (q => ({c: q, l: q}))(smooth(resample(base, 2), 2)) : lane(base, laneO[m]), cum = cumOf(l), h = c.map(p => m === 'plan' && kind !== 'loop' ? depthAt(p) : 0), v = l.map((p, i) => { const a = tangent(l, Math.max(0, i - 3)), b = tangent(l, Math.min(l.length - 1, i + 3)), d = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])); return clamp(Math.sqrt(2.4 * 12 / (d + .02)), 3.6, 13); });
  for (let i = v.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 2.2 * (cum[i + 1] - cum[i])));
  const stops = []; for (const g of m === 'now' ? ['A', 'B', 'C'] : ['C']) { const ss = BAR[g].map(b => { let bd = 1e9, s = 0; l.forEach((p, i) => { const d = hyp(p[0] - b.c[0], p[1] - b.c[1]); if (d < bd) { bd = d; s = cum[i]; } }); return bd < 7 ? s : null; }); if (ss[0] != null && ss[1] != null) stops.push({g, s: Math.min(...ss) - 2.4}); }
  const ri = m === 'plan' ? l.findIndex(p => hyp(p[0] - RB.c[0], p[1] - RB.c[1]) < RB.r + 3.4) : -1;
  return {pl: l, cum, h, v, len: cum[cum.length - 1], stops, every, t: rnd() * every, kind, cars: [], ringS: ri > 3 ? cum[ri] : 0, ringA: ri > 3 ? Math.atan2(l[ri][1] - RB.c[1], l[ri][0] - RB.c[0]) : 0};
}
const SIM = {}, seqO = (g, a, b, o) => { const r = [], n = Math.ceil(Math.abs(b - a) / 3); for (let i = 0; i <= n; i++) r.push(UP[g].at(a + (b - a) * i / n, o)); return r; };
const LOOPS = [ // yan yol halkalari
  J(seqO('A', -184, -131, -1.75), LN.A1.pl, LN.At1.pl, LN.A2.pl, seqO('A', -131, -184, 1.75)),
  J(offset(gdIn.filter(p => dC(p) < 330), -1.7), arcRB(gdIn[gdIn.length - 1], LN.A4.pl[0], RB.r - 1.1), LN.A4.pl, LN.At2.pl, offset(resample(hcOut, 3), -2.2).slice(0, 60)),
  J(seqO('B', -184, -131, -1.75), LN.B1.pl, offset(LN.Bt1.pl, -1.2).slice(3, -3), LN.B2.pl, seqO('B', -131, -184, 1.75)),
  J(seqO('B', 184, 131, 1.75), LN.B4.pl, offset(LN.Bt2.pl, -1.4).slice(3, -3), LN.B3.pl, seqO('B', 131, 184, -1.75))];
for (const m of ['now', 'plan']) {
  const R = []; for (const [g, ev] of [['A', 5.2], ['B', 13], ['C', 16]]) { const ap = D.approach[g], th = ap[0].slice().reverse().concat(ap[1]); for (const b of g === 'A' ? (m === 'now' ? NOWA : PR.A) : g === 'B' && m === 'plan' ? PR.B : [th, th.slice().reverse()]) R.push(mkRoute(b, m, ev, 'x')); }
  (m === 'now' ? D.inanli.now : PR.in).forEach(b => R.push(mkRoute(b, m, 12, 'in')));
  if (m === 'plan') LOOPS.forEach((b, i) => R.push(mkRoute(b, m, i < 2 ? 19 : 27, 'loop')));
  SIM[m] = {R, wait: {A: 0, B: 0, C: 0}, mesh: VT.map(t => { const q = new THREE.InstancedMesh(t.g, paint({roughness: .32, metalness: .15}), 260); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; q.setColorAt(0, PAL[0]); W[m].add(q); return q; })};
}
{ const R = SIM.now.R, J = BAR.A[1].c; for (const k of [0, 1]) { let b = 1e9; R[k].pl.forEach((p, i) => { const d = hyp(p[0] - J[0], p[1] - J[1]); if (d < b) { b = d; R[k].sJ = R[k].cum[i]; } }); } for (const q of R[7].stops) if (q.g === 'A') q.yield = true; }
const newCar = (r, s = 0) => { const x = rnd(), k = x < .74 ? 0 : x < .92 ? 1 : 2; return {s, v: 10, k, len: VT[k].len, col: r.kind === 'in' ? TEAL : k === 0 ? PAL[rnd() * PAL.length | 0] : PAL[rnd() * 3 | 0], c2: PAL[rnd() * (k ? 3 : PAL.length) | 0], x: 0, y: 0, hx: 1, hy: 0, r}; };
const place = c => { const r = c.r, [a, b, f] = locate(r.cum, c.s), p = r.pl[a], q = r.pl[b], L = hyp(q[0] - p[0], q[1] - p[1]) || 1; c.x = p[0] + (q[0] - p[0]) * f; c.y = p[1] + (q[1] - p[1]) * f; c.hx = (q[0] - p[0]) / L; c.hy = (q[1] - p[1]) / L; c.h = r.h[a] + (r.h[b] - r.h[a]) * f; c.vm = r.v[a]; };
function carStep(m, dt, shut) {
  const S = SIM[m], all = []; S.wait.A = S.wait.B = S.wait.C = 0;
  for (const r of S.R) { r.t += dt; if (r.t > r.every) { const l = r.cars[r.cars.length - 1]; if ((!l || l.s > 14) && S.R.every(q => q === r || q.cars.every(c => Math.abs(c.x - r.pl[0][0]) + Math.abs(c.y - r.pl[0][1]) > 22))) { const c = newCar(r); r.cars.push(c); r.t = -rnd() * r.every * .5; place(c); } } for (const c of r.cars) all.push(c); }
  const busy = m === 'now' && [[0, 24, 9], [1, 15, 5]].some(([k, a, b]) => S.R[k].cars.some(c => c.s > S.R[k].sJ - a && c.s < S.R[k].sJ + b));
  for (const c of all) {
    const r = c.r, i = r.cars.indexOf(c); let gap = 1e3, lv = 13;
    if (i > 0) { const q = r.cars[i - 1]; gap = q.s - c.s - (q.len + c.len) / 2; lv = q.v; }
    for (const q of all) { if (q.r === r) continue; const dx = q.x - c.x, dy = q.y - c.y; if (dx > 40 || dx < -40 || dy > 40 || dy < -40) continue; const ah = dx * c.hx + dy * c.hy, la = Math.abs(dx * c.hy - dy * c.hx), dot = q.hx * c.hx + q.hy * c.hy; if (dot > .55 && la < 1.6 && ah < 34 && ah > .3) { const g = ah - (q.len + c.len) / 2; if (g < gap) { gap = g; lv = q.v; } } }
    let stopG = null; for (const s of r.stops) { const d = s.s - c.s - c.len / 2; if ((shut[s.g] || (s.yield && busy)) && d > -.6 && d > c.v * c.v / 9 - .8) { if (d + 1.2 < gap) { gap = d + 1.2; lv = 0; } } if (d > -1 && d < 230 && c.v < .6 && !stopG) stopG = s.g; }
    if (r.ringS) { const d = r.ringS - c.s - c.len / 2; if (d > -.4 && d < 18 && d > c.v * c.v / 9 - .8 && d + 1 < gap && all.some(q => { if (q === c || hyp(q.x - RB.c[0], q.y - RB.c[1]) > RB.r + 1) return false; const da = ((r.ringA - Math.atan2(q.y - RB.c[1], q.x - RB.c[0])) % 6.2832 + 6.2832) % 6.2832; return da < 1.45 || da > 5.95; })) { gap = d + 1; lv = 0; } } // donel kavsakta icerideki arac once gecer
    if (stopG) S.wait[stopG]++;
    const v0 = Math.max(2, c.vm), ss = 1.6 + Math.max(0, c.v * 1.15 + c.v * (c.v - lv) / 4.2), a = 1.9 * (1 - (c.v / v0) ** 4 - (ss / Math.max(gap, .25)) ** 2); c.a = clamp(a, -7, 1.9);
  }
  for (const c of all) { c.v = Math.max(0, c.v + c.a * dt); c.s += c.v * dt; place(c); }
  for (const r of S.R) while (r.cars.length && r.cars[0].s >= r.len - 1) r.cars.shift();
}
const O = new THREE.Object3D(); O.rotation.order = 'YZX';
function carDraw(m) { const S = SIM[m], n = [0, 0, 0]; for (const r of S.R) for (const c of r.cars) { if (n[c.k] >= 260) continue; const h1 = r.h[locate(r.cum, c.s + 2)[1]], h0 = r.h[locate(r.cum, Math.max(0, c.s - 2))[0]]; O.position.copy(V(c.x, c.y, c.h + .13)); const a = atS(r.pl, r.cum, Math.max(0, c.s - c.len * .35)), b = atS(r.pl, r.cum, Math.min(r.len, c.s + c.len * .35)); O.rotation.set(0, Math.atan2(b[1] - a[1], b[0] - a[0]), Math.atan2(h1 - h0, 6)); O.updateMatrix(); const M = S.mesh[c.k]; M.setMatrixAt(n[c.k], O.matrix); M.setColorAt(n[c.k]++, c === ride ? YEL : c.r.kind === 'in' && !PATH[m].g.visible ? c.c2 : c.col); } S.mesh.forEach((M, i) => { M.count = n[i]; M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }); }

/* yayalar */
const manG = model([[cyl(.2, .75, 8, .16), 0, .4, 0, 0x2F3640], [cyl(.24, .65, 8, .2), 0, 1.08, 0, 0xFFFFFF], [new THREE.SphereGeometry(.15, 8, 6), 0, 1.58, 0, 0xC99A78]]), shirts = [0xD8503A, 0x3B7BB8, 0xE8C15A, 0x5B8F5A, 0xF0EEE8, 0x7B5B8C].map(C);
const PED = {}; for (const m of ['now', 'plan']) { const L = [], add = (g, pl, h, n, s0, lo, hi) => { const cum = cumOf(pl); lo = lo || 0; hi = hi || cum[cum.length - 1]; for (let k = 0; k < n; k++) L.push({g, pl, cum, h, s0, lo, hi, s: lo + rnd() * (hi - lo), d: rnd() < .5 ? 1 : -1, v: 1.1 + rnd() * .5, o: rnd() * .7 - .35}); };
  if (m === 'now') for (const g of ['A', 'B']) for (const s of [-1, 1]) { const th = resample(D.approach[g][0].slice().reverse().concat(D.approach[g][1]), 2), c0 = UP[g].center, pl = offset(th.filter(p => hyp(p[0] - c0[0], p[1] - c0[1]) < 118), s * (roadW[g] / 2 + .9)), cum = cumOf(pl); let s0 = 0, bd = 1e9; pl.forEach((p, i) => { const d = hyp(p[0] - c0[0], p[1] - c0[1]); if (d < bd) { bd = d; s0 = cum[i]; } });
    const ok = p => D.roads.every(([hw, q, w0]) => lineD(p, q) > (w0 || RW[hw] || 5) / 2 + .35), ci = locate(cum, s0)[0]; let i = ci, j = ci; while (i > 0 && ok(pl[i - 1])) i--; while (j < pl.length - 1 && ok(pl[j + 1])) j++; if (cum[j] - cum[i] > 16) add(g, pl, pl.map(() => .06), g === 'A' ? 13 : 5, s0, cum[i], cum[j]); }
  else { for (const g of ['A', 'B']) { const at = UP[g].at, P = [], H = [], out = s => IN + WT + .25 + (g === 'A' && s > 0 ? 4.5 : 3.3) + .7; for (let s = -100; s <= 98; s += 1.5) { const a = Math.abs(s); P.push(at(s, mixS(5.1, out(s), (a - WKE + 3) / 9))); H.push(a < WKE ? walkS(s) + .04 : .1); } add(g, P, H, g === 'A' ? 15 : 7, 0);
      const Q = (([a, b]) => [[a - 6.9, 9.6, .08], [a - 4.4, 8.6, .08], [a - 1.4, 6.7, .02], [a + 3.4, 6.7, -3.76], [b - 3.4, 6.7, -3.76], [b + 1.4, 6.7, .02], [b + 4.2, 8.6, .08], [b + 5, 9.8, .08]])(KIOSK[g]), pl = [], h = []; Q.forEach((q, i) => { if (i) for (let k = i > 1 ? 1 : 0; k <= 6; k++) { const p = Q[i - 1], f = k / 6; pl.push(at(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)); h.push(p[2] + (q[2] - p[2]) * f); } }); add(g, pl, h, 4, 0); }
    for (const k of ['A1', 'A2', 'A3', 'A4', 'B1', 'B3', 'B4']) { const pl = offset(LN[k].pl, -(LN[k].w / 2 + .75)); add(LN[k].g, pl, pl.map(() => .1), k[0] === 'A' ? 5 : 3, 0); } }
  PED[m] = {L, M: inst(manG, paint({roughness: .9}), L.map(() => [0, 0, 0, 0, 1, 1, shirts[rnd() * 6 | 0]]), W[m])}; }
function pedStep(m, dt, shut) { for (const p of PED[m].L) { const d = (p.s0 - p.s) * p.d; if (m === 'now' && shut[p.g] && d > 6 && d < 8.5 + Math.abs(p.o) * 3) continue; p.s += p.d * p.v * dt; if (p.s < p.lo || p.s > p.hi) { p.d *= -1; p.s = clamp(p.s, p.lo, p.hi); } } }
function pedDraw(m) { PED[m].L.forEach((p, i) => { const [a, b, f] = locate(p.cum, p.s), A = p.pl[a], B = p.pl[b], t = tangent(p.pl, a); O.position.copy(V(A[0] + (B[0] - A[0]) * f - t[1] * p.o, A[1] + (B[1] - A[1]) * f + t[0] * p.o, p.h[a] + (p.h[b] - p.h[a]) * f + Math.abs(Math.sin(p.s * 4)) * .04)); O.rotation.set(0, 0, 0); O.updateMatrix(); PED[m].M.setMatrixAt(i, O.matrix); }); PED[m].M.instanceMatrix.needsUpdate = true; }

/* Inanli guzergahi: yol ustunde akan oklar */
const PATH = {}; const chev = (() => { const s = new THREE.Shape([[1.5, 0], [-.6, 1.5], [-1.5, 1.5], [.4, 0], [-1.5, -1.5], [-.6, -1.5]].map(p => new THREE.Vector2(...p))), g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; })();
for (const m of ['now', 'plan']) { const r = SIM[m].R[6], g = new THREE.Group(), G = new Geo(), i1 = r.pl.length; G.ribbon(r.pl, 2.7, i => r.h[i] + .22, TEAL); const a = G.mesh(lay(9, {transparent: true, opacity: .62, depthWrite: false, roughness: .6}), ''); const n = Math.floor(r.len / 13), M = new THREE.InstancedMesh(chev, new THREE.MeshBasicMaterial({color: C(0xFFFFFF)}), n); M.frustumCulled = false; g.add(a, M); W[m].add(g); PATH[m] = {g, M, n, r}; }
const LP = SIM.plan.R.slice(8).map(r => { const g = new THREE.Group(), G = new Geo(); G.ribbon(r.pl, 2.6, .24, C(0xFFB400)); const n = Math.floor(r.len / 13), M = new THREE.InstancedMesh(chev, new THREE.MeshBasicMaterial({color: C(0x14202E)}), n); M.frustumCulled = false; g.add(G.mesh(lay(9, {transparent: true, opacity: .75, depthWrite: false}), ''), M); W.plan.add(g); return {g, M, n, r}; });
function pathDraw(m, t) { flow(PATH[m], t); if (m === 'plan') LP.forEach(p => flow(p, t)); }
function flow(P, t) { if (!P.g.visible) return; for (let i = 0; i < P.n; i++) { const s = (i * 13 + t * 7) % P.r.len, [a, b, f] = locate(P.r.cum, s), p = P.r.pl[a], q = P.r.pl[b]; O.position.copy(V(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, P.r.h[a] + (P.r.h[b] - P.r.h[a]) * f + .3)); O.rotation.set(0, Math.atan2(q[1] - p[1], q[0] - p[0]), Math.atan2(P.r.h[b] - P.r.h[a], 2)); O.updateMatrix(); P.M.setMatrixAt(i, O.matrix); } P.M.instanceMatrix.needsUpdate = true; }

/* ================= durum, kamera ================= */
let split = 1, splitTo = 1, mode = 'now', step = 0, speed = 2, playing = !calm, simT = 0, ride = null, rideM = null, rideT = 0, fly = null;
const A = UP.A, B = UP.B, dirSW = (() => { const e = A.line[A.line.length - 1], c = A.center, l = hyp(e[0] - c[0], e[1] - c[1]); return [(e[0] - c[0]) / l, (e[1] - c[1]) / l]; })();
const rel = (c, f, s, h) => V(c[0] + dirSW[0] * f - dirSW[1] * s, c[1] + dirSW[1] * f + dirSW[0] * s, h); // f: guneybati, s: sol/sag
const VIEW = {
  A: () => [rel(A.center, 82, 40, 46), rel(A.center, -6, 0, 0)], Aplan: () => [rel(A.center, 78, 30, 40), rel(A.center, 6, 0, -3)],
  all: () => [V(760, -1880, 900), V(-190, -20, 0)], IN: () => [rel(A.center, 78, 128, 176), rel(A.center, 74, -4, 0)],
  B: () => [V(B.center[0] - 120, B.center[1] - 62, 62), V(B.center[0] + 4, B.center[1] + 4, -2)], C: () => [V(-930, 600, 52), V(-1000, 722, 0)],
  loopA: () => [rel(A.center, 60, 60, 300), rel(A.center, -8, 0, 0)], loopB: () => [V(B.center[0] - 150, B.center[1] - 40, 250), V(B.center[0], B.center[1], 0)],
  ped: () => [V(...A.at(-30, 40), 31), V(...A.at(-2, 5), 0)], pedIn: () => [V(...A.at(37, 5.3), walkS(37) + 2.1), V(...A.at(12, 5), -2.9)],
  cost: () => [V(...A.at(-128, 92), 118), V(...A.at(-62, 2), 0)], costSW: () => [V(...A.at(40, 128), 128), V(...A.at(64, 2), 0)], costB: () => [V(...B.at(86, 112), 122), V(...B.at(58, 2), 0)], end: () => [rel(A.center, 116, 46, 84), rel(A.center, 8, 0, 0)]
};
function goTo(v, fast) { const [p, t] = VIEW[v](); if (cv.clientWidth < 620) { p.sub(t).multiplyScalar(1.22).add(t); } if (calm || fast) { camera.position.copy(p); controls.target.copy(t); fly = null; } else fly = {p0: camera.position.clone(), t0: controls.target.clone(), p, t, k: 0}; }
controls.addEventListener('start', () => { fly = null; });

/* ================= anlatim ================= */
const M = RES, bars = rows => { const mx = Math.max(...rows.map(r => r[1])); return '<div class="bars">' + rows.map(([l, v, c, t]) => `<div class="${c || ''}"><span>${l}</span><b>${t}</b><i style="width:${Math.max(1.2, v / mx * 100)}%"></i></div>`).join('') + '</div>'; };
const SECT = `<svg class="sect" viewBox="0 0 400 214" role="img" aria-label="Alt geçidin boyuna kesiti: araçlar 6 metre, yayalar 3,8 metre aşağıdan, tren üstten geçiyor">
<rect width="400" height="214" class="sky"/><path class="soil" d="M0,86 H62 C118,86 132,156 178,156 H222 C268,156 282,86 338,86 H400 V214 H0Z"/><path class="rd" d="M0,86 H62 C118,86 132,156 178,156 H222 C268,156 282,86 338,86 H400"/>
<path d="M112,86 L190,130 H210 L288,86" fill="none" stroke="#e3b53c" stroke-width="3" stroke-dasharray="7 4"/>
<g class="trn"><rect x="184" y="34" width="32" height="42" rx="4"/><rect x="188" y="40" width="24" height="13" rx="2" class="win"/><rect x="184" y="60" width="32" height="5" fill="#fff"/><circle cx="190" cy="70" r="2.4" fill="#ffe9a8"/><circle cx="210" cy="70" r="2.4" fill="#ffe9a8"/><path d="M190,34 L200,24 L210,34" fill="none" stroke="currentColor" stroke-width="1.5"/></g>
<rect x="172" y="80" width="56" height="12" class="deck"/><path d="M190,79h20" stroke="currentColor" stroke-width="3"/>
<g class="cars"><g><rect x="-9" y="-9" width="18" height="7" rx="2.5" fill="#c22f2b"/><rect x="-5" y="-13" width="9" height="5" rx="1.5" fill="#26333f"/>${calm ? '' : '<animateMotion dur="7s" repeatCount="indefinite" rotate="auto" path="M0,86 H62 C118,86 132,156 178,156 H222 C268,156 282,86 338,86 H400"/>'}</g><g><rect x="-9" y="-9" width="18" height="7" rx="2.5" fill="#08a4b8"/><rect x="-5" y="-13" width="9" height="5" rx="1.5" fill="#26333f"/>${calm ? '' : '<animateMotion dur="7s" begin="-3.4s" repeatCount="indefinite" rotate="auto" path="M0,86 H62 C118,86 132,156 178,156 H222 C268,156 282,86 338,86 H400"/>'}</g></g>
<g class="dim"><path d="M62,186H178M62,181v10M178,181v10M222,186H338M222,181v10M338,181v10"/><path d="M356,86V156M351,86h10M338,156h23" stroke-dasharray="3 2"/></g>
<g class="lbl"><text x="120" y="204" text-anchor="middle">100 m, eğim %7</text><text x="280" y="204" text-anchor="middle">100 m, eğim %7</text><text x="366" y="125">6 m</text><text x="200" y="16" text-anchor="middle">tren üstten geçer</text></g></svg><p class="cap">Boyuna kesit, düşey ölçek büyütülmüştür. Kesikli sarı çizgi yaya koridorudur: 3,8 m derinde, eğimi %6.</p>`;
const NEED = [['Karşılıklı binaların arası', 18.5, '', '18,5 m'], ['Alt geçit ve yan yollar', 18.1, 'good', '≈18 m']];
const STEPS = [
  {n: 'Sorun', t: 'Tren gelince ilçe ikiye bölünüyor', m: 'now', v: 'A', near: 'A', h: () => `<p>Atatürk Caddesi’ndeki hemzemin geçit, hattı geçen her üç araçtan yaklaşık ikisini taşıyor. Bariyer indiğinde iki yakada da kuyruk oluşuyor. Merkezdeki manevralar bu süreyi 10 dakikanın üstüne çıkarabiliyor.</p><div class="nums"><div><b>${fmt(M.mevcut.maxq.A)}</b><span>araç, günün en uzun kuyruğu</span></div><div><b>${fmt(M.mevcut.total.p50)}</b><span>araç-saat, her gün kaybedilen süre</span></div></div>`, act: [['Tren gönder', () => sendTrain('A')]], l: ['qA']},
  {n: 'Geçitler', t: 'Üç geçit var, darboğaz tek', m: 'now', v: 'all', path: 1, h: () => `<p>Hattı ilçe içinde geçen trafik iki geçide dağılıyor. İnanlı ve Hayrabolu’ya giden araç ise hattı iki kez geçiyor: önce A’dan, sonra C’den.</p>` + bars([['A · Atatürk Cd.', M.mevcut.share.A, 'hot', '%' + fmt(M.mevcut.share.A * 100)], ['B · 2 Kasım Cd.', M.mevcut.share.B, '', '%' + fmt(M.mevcut.share.B * 100)]]) + '<p class="cap">Hattı ilçe içinde geçen araçların payı. C’yi günde 1.500–3.000 dış trafik aracı kullanıyor.</p>', l: ['A', 'B', 'C', 'st']},
  {n: 'Çözüm', t: 'Tren üstten, araç alttan geçer', m: 'plan', v: 'Aplan', near: 'A', h: () => `<p>Cadde rayın altına iner. Tren geldiğinde bariyer inmez, çünkü artık bariyer yoktur. Rayın altı ve iki yanı tek parça, yaklaşık 45 m’lik bir kapakla örtülür. Yaya, araç yolundan yüksekte ayrı bir koridordan geçer.</p>${SECT}`, act: [['Bugünle karşılaştır', () => setMode('cmp')], ['Tren gönder', () => sendTrain('A')]], l: ['deck', 'walk']},
  {n: 'Binalar', t: HIT ? `${HIT} bina etkileniyor` : 'Hiçbir bina yıkılmıyor', m: 'plan', v: 'cost', h: () => `<p>İki alt geçit, haritadaki hiçbir binaya dokunmadan sığıyor. Bunu üç özellik sağlıyor:</p><ol class="way"><li>Hendek dar, çoğu yerde 9–11 m</li><li>Yan yollar 3,3 m, tek şerit ve tek yön</li><li>Alt geçit, güneybatıda caddenin iki şeridi arasındaki boşluktan geçiyor</li></ol>` + bars(NEED) + `<p class="cap">Atatürk Caddesi’nin en dar yeri.</p><p>En yakın bina hendek duvarına 4,5 m uzakta. Bazı bahçe ve arsa payları yine de gerekebilir.</p>`, act: [['Güneybatı yakası', () => goTo('costSW')], ['2 Kasım Cd.', () => goTo('costB')]], l: ['tight', 'med']},
  {n: 'İnanlı', t: 'İnanlı’ya nasıl dönülür?', m: 'plan', v: 'IN', path: 1, h: () => `<p>Bugün araç rayı geçtikten 10 m sonra sağa dönüyor. Alt geçitte yol o noktada 6 m aşağıda kaldığı için dönüş, çıkıştaki dönel kavşaktan yapılır.</p><ol class="way"><li>Alt geçitten in, rayın altından geç</li><li>Rampanın sonundaki dönel kavşağı dolaş</li><li>Mustafa Kemal Caddesi’nin geliş şeridinden geri gel</li><li>Üst kapaktan geç, Hasan Çelikkol Caddesi’nden İnanlı ve Hayrabolu’ya devam et</li></ol><p>Yol yaklaşık ${fmt(Math.round((SIM.plan.R[6].len - SIM.now.R[6].len) / 10) * 10)} m, 30–35 saniye uzar. Karşılığında A’da bariyer beklenmez. Caddenin bugünkü tek yön düzeni değişmez.</p>`, act: [['Bu yolu araçla sür', () => startRide('plan')], ['Bugünkü yolu sür', () => startRide('now')]], l: ['w1', 'w2', 'w3', 'w4']},
  {n: 'Yan yollar', t: 'Hiçbir yan yol çıkmaz değil', m: 'plan', v: 'loopA', loop: 1, h: () => `<p>Hendeğin iki yanındaki tek şeritli yollar tek yönlü bir halka olur. Ev ve dükkân sahipleri, çöp kamyonu ve ambulans geri manevra yapmadan girip çıkar.</p><ol class="way"><li>Rampa başlamadan ana caddeden sağa ayrıl</li><li>Yan yoldan rayın yanına kadar git</li><li>Üst kapaktan hendeğin öbür yanına geç</li><li>Öbür yan yoldan ana caddeye geri katıl</li></ol><p>Güneybatı yakasında yeni yol gerekmez: bu işi Mustafa Kemal Caddesi’nin mevcut iki şeridi görür. En dar yerde kaldırım 1 m’ye iniyor; orada yaya ile yol aynı seviyede, ortak kullanılır.</p>`, act: [['Atatürk Cd.', () => goTo('loopA')], ['2 Kasım Cd.', () => goTo('loopB')]], l: ['p1', 'p2', 'n1', 'n4', 'pB']},
  {n: 'Yayalar', t: 'Yaya, araçtan ayrı ve daha kısa bir yoldan geçer', m: 'plan', v: 'ped', h: () => `<p>Yaya koridoru araç yolundan yaklaşık 2 m yüksektedir. Bu yüzden rampası 62 m ve eğimi %6 kalır; araç rampası 100 m ve %7’dir. Rayın hemen yanından geçmek isteyen merdiveni veya asansörü kullanır.</p>` + bars([['Yalnızca rampayla', 270, 'hot', '≈270 m'], ['Asansör veya merdivenle', 20, 'good', '≈20 m']]) + `<p class="cap">Ray kenarından karşı ray kenarına yürüme mesafesi.</p><p>Tekerlekli sandalye, bebek arabası ve bisiklet rampadan geçebilir. Asansör bozulursa yol kapanmaz.</p>`, act: [['Yukarıdan bak', () => goTo('ped')], ['Aşağıdan bak', () => goTo('pedIn')]], l: ['lift', 'lift2']},
  {n: 'İnşaat', t: 'İnşaatta trafik yan şeritlerden akar', m: 'plan', v: 'B', near: 'B', h: () => `<p>Önce B yapılır: daha az araç taşır, yöntem burada denenir. Asıl risk A’nın tümüyle kapanmasıdır. O durumda B hazır olsa bile araçlar ortalama 2,5 dakika dolaşır.</p><p>Bu yüzden her iki geçitte önce hendeğin yanındaki iki şerit yapılır. Araçlar bu şeritlerden gider ve rayı geçici bariyerli geçitten geçer. Hendek bu sırada ortada kazılır.</p>` + bars([['Bugün', 123, '', '123'], ['A tümüyle kapanırsa', 520, 'hot', '≈520'], ['A yan şeritlerden açık kalırsa', 26, 'good', '≈26']]) + '<p class="cap">Araç-saat / gün, B alt geçidi hazırken. Kazık işlerinde tek şeritten dönüşümlü geçiş gerekirse kayıp ≈135 olur. Geçici geçit için TCDD onayı gerekir.</p>', act: [['Tren gönder', () => sendTrain('B')]], l: ['B2']},
  {n: 'C açık', t: 'Hasan Çelikkol geçidi kapatılmaz', m: 'plan', v: 'C', near: 'C', path: 1, h: () => `<p>İlk plan bu geçidi kapatıyordu. Modelde bu, kullananları yaklaşık ${fmt(D.detourC / 60, 1)} dakika dolaştırıyor ve sonucu bugünden kötü yapıyor. Bu yüzden otomatik bariyerle açık kalır.</p>` + bars([['Bugün', M.mevcut.total.p50, '', fmt(M.mevcut.total.p50)], ['C kapatılırsa', M.plan.total.p50, 'hot', fmt(M.plan.total.p50)], ['C açık kalırsa', M.planC.total.p50, 'good', fmt(M.planC.total.p50)]]) + '<p class="cap">Araç-saat / gün, dolaşma süresi dahil. Tren ve araç yoğunluğu yönetmelik sınırına (30.000) çok yakın tahmin ediliyor. Sayım sınırı aşarsa buraya da alt geçit gerekir.</p>', act: [['Tren gönder', () => sendTrain('C')]], l: ['qC']},
  {n: 'Sonuç', t: 'Bariyer beklemesi biter, yol biraz uzar', m: 'cmp', v: 'end', near: 'A', h: () => bars([['Bugün', M.mevcut.total.p50, '', fmt(M.mevcut.total.p50)], ['0–6 ay · akıllı bariyer yönetimi', M.faz1.total.p50, '', fmt(M.faz1.total.p50)], ['6–18 ay · manevra sahası dışarı', M.faz2.total.p50, 'good', fmt(M.faz2.total.p50)], ['12–42 ay · önce B, sonra A alt geçidi', M.planC.total.p50, '', fmt(M.planC.total.p50)]]) + `<p class="cap">Araç-saat / gün. Son satırın ${fmt(M.planC.wait)}’si bekleme, kalanı rampaların ucundan dolaşma süresidir.</p><p>Zamanı asıl ilk iki adım kazandırır; ikisi de merkezde kazı istemez. Alt geçidin kazancı güvenliktir: A ve B’de tren ile araç bir daha karşılaşmaz. Yönetmelik de bunu istiyor.</p><div class="nums"><div><b>349 → 30</b><span>bin, hemzemin geçit risk puanı (seyir momenti)</span></div><div><b>${fmt(M.mevcut.ems, 1)} → ${fmt(M.planC.ems, 1)}</b><span>dk, itfaiyenin karşı yakaya en kötü %5 varış süresi</span></div></div>`, act: [['Tren gönder', () => sendTrain('A')]], l: []}
];
$('tabs').innerHTML = STEPS.map((s, i) => `<button role="tab" data-i="${i}">${s.n}</button>`).join('');
const acts = () => { $('acts').innerHTML = (STEPS[step].act || []).map((a, k) => `<button data-k="${k}">${typeof a[0] === 'function' ? a[0]() : a[0]}</button>`).join(''); };
function show(i, first) { step = i; const s = STEPS[i]; stopRide(); $('no').innerHTML = `<b>${i + 1} / ${STEPS.length}</b> <span>Ön tasarım önerisi, onaylı proje değildir</span>`; $('ttl').textContent = s.t; $('body').innerHTML = s.h(); acts();
  [...$('tabs').children].forEach((b, k) => b.setAttribute('aria-selected', k === i));
  $('prev').disabled = !i; $('next').textContent = i === STEPS.length - 1 ? 'Başa dön' : 'Devam: ' + STEPS[i + 1].n; for (const m in PATH) PATH[m].g.visible = !!s.path; for (const p of LP) p.g.visible = !!s.loop; setMode(s.m); goTo(s.v, first); if (!first) $('panel').scrollTop = 0;
  if (s.near) { const h = train && (LS[s.near] - train.s) * train.dir; if (!train || h > 700 || h < -60) sendTrain(s.near); } }
$('acts').onclick = e => { const b = e.target.closest('button'); if (b) STEPS[step].act[+b.dataset.k][1](); };
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); };
$('prev').onclick = () => show(step - 1); $('next').onclick = () => show((step + 1) % STEPS.length);
function setMode(m) { mode = m; splitTo = m === 'now' ? 1 : m === 'plan' ? 0 : .5; if (calm) split = splitTo; [...$('mode').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); }
$('mode').onclick = e => { const b = e.target.closest('button'); if (b) { stopRide(); setMode(b.dataset.m); } };
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Durdur' : 'Oynat'; }; $('play').textContent = playing ? 'Durdur' : 'Oynat';
$('spd').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 5 : 1; $('spd').textContent = 'Hız ' + speed + '×'; };
$('home').onclick = () => { stopRide(); goTo(STEPS[step].v); };
{ const H = $('handle'); const mv = e => { split = splitTo = clamp((e.clientX - cv.getBoundingClientRect().left) / cv.clientWidth, .04, .96); }; H.onpointerdown = e => { H.setPointerCapture(e.pointerId); H.onpointermove = mv; }; H.onpointerup = H.onpointercancel = () => { H.onpointermove = null; }; H.onkeydown = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { splitTo = split = clamp(split + (e.key === 'ArrowLeft' ? -.05 : .05), .04, .96); e.preventDefault(); } }; }

/* aracla sur */
function startRide(m) { stopRide(); setMode(m); split = splitTo; rideCam.t = null; const r = SIM[m].R[6], s0 = 8; r.cars = r.cars.filter(c => Math.abs(c.s - s0) > 16); ride = newCar(r, s0); ride.k = 0; ride.len = VT[0].len; r.cars.push(ride); r.cars.sort((a, b) => b.s - a.s); place(ride); rideM = m; rideT = 0; fly = null; controls.enabled = false; camera.position.copy(V(ride.x - ride.hx * 16, ride.y - ride.hy * 16, 8)); $('ride').hidden = false; if (!playing) $('play').onclick(); const t = LS.A - 360; if (m === 'now') { sendTrain('A'); train.s = t - 90; } }
function stopRide() { if (!ride) return; ride = null; controls.enabled = true; $('ride').hidden = true; controls.target.copy(V(...A.center)); }
$('rideX').onclick = () => { stopRide(); goTo('IN'); };
const near = (c, p, d) => hyp(c.x - p[0], c.y - p[1]) < d, sHC = r => { if (r.hc == null) { let b = 1e9; r.pl.forEach((p, i) => { const d = hyp(p[0] + 340, p[1] - 103); if (d < b) { b = d; r.hc = r.cum[i] - 12; } }); } return r.hc; };
function rideCam(dt) { if (!SIM[rideM].R[6].cars.includes(ride)) { $('rideX').onclick(); return; } rideT += dt; const c = ride, p = V(c.x - c.hx * 13, c.y - c.hy * 13, Math.max(c.h + 5.4, c.h < -1.5 ? c.h + 3.1 : 0)), t = V(c.x + c.hx * 14, c.y + c.hy * 14, c.h + 1), k = 1 - Math.exp(-dt * 2.6); camera.position.lerp(p, k); if (!rideCam.t) rideCam.t = t.clone(); rideCam.t.lerp(t, 1 - Math.exp(-dt * 4)); camera.lookAt(rideCam.t); controls.target.copy(rideCam.t);
  let s = 'Atatürk Caddesi’nde ilerliyor'; const onL = k => lineD([c.x, c.y], LN[k].pl) < 4; if (c.v < 1.5 && c.r.stops.some(q => q.s - c.s > -3 && q.s - c.s < 230)) s = 'Bariyerde bekliyor'; else if (rideM === 'plan') { if (c.h < -.4) s = 'Alt geçitten geçiyor'; else if (near(c, RB.c, RB.r + 5)) s = 'Dönel kavşağı dolaşıyor'; else if (onL('At2')) s = 'Üst kapaktan geçiyor'; else if (onL('A4')) s = 'Geliş şeridinden geri geliyor'; else if (c.s > sHC(c.r)) s = 'Hasan Çelikkol Caddesi: İnanlı yönü'; else if (dR([c.x, c.y]) < 40) s = 'Kavşağa yaklaşıyor'; } else if (c.s > sHC(c.r)) s = 'Hasan Çelikkol Caddesi: İnanlı yönü'; $('rideS').textContent = s; $('rideN').textContent = `${rideM === 'plan' ? 'Öneri' : 'Bugün'} · ${Math.floor(rideT / 60)}:${String(Math.floor(rideT % 60)).padStart(2, '0')}`; }

/* etiketler */
const LB = {
  qA: ['now', () => [...BAR.A[0].c, 8], () => SHUT.A ? `Bariyer kapalı: ${SIM.now.wait.A} araç bekliyor` : SIM.now.wait.A > 1 ? 'Bariyer açıldı, kuyruk eriyor' : 'Bariyer açık', () => SHUT.A ? 'red' : ''],
  A: ['*', () => [...D.lc.A.xy, 30], () => 'A · Atatürk Caddesi', () => 'red'], B: ['*', () => [...D.lc.B.xy, 30], () => 'B · 2 Kasım Caddesi'], C: ['*', () => [...D.lc.C.xy, 30], () => 'C · Hasan Çelikkol, İnanlı yönü', () => 'teal'], st: ['*', () => [28, -240, 26], () => 'İstasyon'],
  deck: ['plan', () => [...A.center, 5], () => 'Tek parça üst kapak'], walk: ['plan', () => [...A.at(40, 5.2), walkS(40) + 2.4], () => 'Yaya koridoru'],
  tight: ['plan', () => [...A.at(-91, 0), 3], () => 'En dar yer: 18,5 m'], med: ['plan', () => [...A.at(66, 0), 3], () => 'Hendek iki şeridin arasında'],
  w1: ['plan', () => [...A.center, 3], () => '1 · Rayın altından geç', () => 'teal'], w2: ['plan', () => [...RB.c, 5], () => '2 · Dönel kavşağı dolaş', () => 'teal'], w3: ['plan', () => [...LN.A4.pl[44], 3], () => '3 · Geliş şeridi', () => 'teal'], w4: ['plan', () => [...LN.At2.pl[Math.floor(LN.At2.pl.length * .8)], 4], () => '4 · Kapaktan İnanlı yönüne', () => 'teal'],
  p1: ['plan', () => [...A.at(-17.5), 3], () => 'Üstten geçiş'], p2: ['plan', () => [...A.at(17.5), 3], () => 'Üstten geçiş'], pB: ['plan', () => [...B.center, 8], () => 'B · 2 Kasım Caddesi'], n1: ['plan', () => [...LN.A1.pl[10], 2], () => 'Halkaya giriş'], n4: ['plan', () => [...LN.A2.pl[LN.A2.pl.length - 12], 2], () => 'Caddeye katılım'],
  lift: ['plan', () => [...A.at(KIOSK.A[1], 6.7), 4.2], () => 'Asansör ve merdiven'], lift2: ['plan', () => [...A.at(KIOSK.A[0], 6.7), 4.2], () => 'Asansör ve merdiven'],
  B2: ['plan', () => [...B.center, 6], () => 'B · 2 Kasım Caddesi alt geçidi'], qC: ['*', () => [...D.lc.C.xy, 10], () => SHUT.C ? `Bariyer kapalı: ${SIM.plan.wait.C} araç` : 'C · bariyerli, açık', () => SHUT.C ? 'red' : '']
};
const shiftOf = m => m === 'now' ? .5 - split / 2 : -split / 2;
const tags = $('tags'), LE = {}; for (const k in LB) { const d = document.createElement('div'); d.className = 'tag'; tags.appendChild(d); LE[k] = d; }
function labels() { const w = cv.clientWidth, h = cv.clientHeight, on = ride || camera.position.y < 0 ? [] : STEPS[step].l; for (const k in LB) { const e = LE[k], [m, p, t, c] = LB[k]; if (!on.includes(k)) { e.hidden = true; continue; } const q = V(...p()).project(camera), sd = m === '*' ? (split > .5 ? 'now' : 'plan') : m, x = (q.x + 1) / 2 - shiftOf(sd), y = (1 - q.y) / 2; const ok = q.z < 1 && x > .02 && x < .98 && y > .09 && y < .95 && (sd === 'now' ? x < split : x > split); e.hidden = !ok; if (!ok) continue; e.className = 'tag ' + (c ? c() : ''); e.textContent = t(); const hw = e.offsetWidth / 2; e.style.transform = `translate(${clamp(x * w, hw + 6, w - hw - 6)}px,${y * h}px) translate(-50%,-100%)`; }
  const c = split > .03 && split < .97; $('handle').hidden = !c; $('lN').hidden = !c || split < .12; $('lP').hidden = !c || split > .88; $('handle').style.left = split * 100 + '%'; if (mode === 'cmp') { $('lN').textContent = `Bugün: ${SIM.now.wait.A} araç bekliyor`; $('lP').textContent = `Öneri: ${SIM.plan.wait.A} araç bekliyor`; } else { $('lN').textContent = 'Bugün'; $('lP').textContent = 'Öneri'; } }

/* ================= dongu ================= */
const SHUT = {A: false, B: false, C: false};
function tick(dt) { // dt: simulasyon saniyesi
  let r = dt; while (r > 1e-4) { const h = Math.min(.1, r); r -= h; simT += h; trainStep(h); if (!train) { gapT -= h; if (gapT <= 0) sendTrain(); } for (const g in SHUT) SHUT[g] = isClosed(g); for (const m of ['now', 'plan']) { carStep(m, h, SHUT); pedStep(m, h, SHUT); }
    for (const g in BAR) for (const b of BAR[g]) { const to = SHUT[g] ? 0 : 1.4; b.phi += clamp(to - b.phi, -h * .45, h * .45); } }
}
function draw() {
  trainDraw(); for (const g in BAR) for (const b of BAR[g]) { b.arm.rotation.z = b.phi; const on = SHUT[g], f = Math.floor(simT * 2) % 2; b.L[0].color.copy(on && f ? lampOn : lampOff); b.L[1].color.copy(on && !f ? lampOn : lampOff); b.L[2].color.copy(on ? lampOn : lampOff); }
  const vis = {now: split > .001, plan: split < .999}; for (const m of ['now', 'plan']) if (vis[m]) { carDraw(m); pedDraw(m); pathDraw(m, simT); }
  const d = camera.position.distanceTo(controls.target), R = clamp(d * .95, 90, 1100), t = controls.target, q = R / 24; sun.target.position.set(Math.round(t.x / q) * q, 0, Math.round(t.z / q) * q); sun.position.copy(sun.target.position).addScaledVector(SUN, 1600); const sc = sun.shadow.camera; if (Math.abs(sc.right - R) > R * .04) { sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 200; sc.far = 3200; sc.updateProjectionMatrix(); sun.shadow.normalBias = R / 700; }
  scene.getObjectByName('sky').position.copy(camera.position); const w = cv.clientWidth, h = cv.clientHeight; renderer.setScissorTest(true);
  for (const m of ['now', 'plan']) { if (!vis[m]) continue; W.now.visible = m === 'now'; W.plan.visible = m === 'plan'; const x0 = m === 'now' ? 0 : split * w, x1 = m === 'now' ? split * w : w; renderer.setViewport(0, 0, w, h); renderer.setScissor(x0, 0, Math.max(1, x1 - x0), h); camera.setViewOffset(w, h, shiftOf(m) * w, 0, w, h); renderer.render(scene, camera); }
  camera.clearViewOffset();
  labels();
}
function size() { const w = cv.clientWidth, h = cv.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
const sizeObs = new ResizeObserver(size); sizeObs.observe(cv); size();
const LOWER = [() => { renderer.setPixelRatio(ratio = Math.min(ratio, 1)); size(); }, () => { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }, () => { renderer.setPixelRatio(ratio = .75); size(); }, () => { sun.castShadow = false; }];
let last = 0, slow = 0, live = true;
function frame(now) {
  if (!live) return; const gap = (now - last) / 1000 || .016, real = Math.min(.1, gap); last = now;
  if (gap < .9) { slow = Math.max(0, slow + (gap > .045 ? gap : -gap)); if (slow > 2.5 && LOWER.length) { LOWER.shift()(); slow = 0; } } // .9 sn ustu: tarayici arka plan penceresini kisiyor, kalite dusurulmez
  if (playing) tick(real * (ride ? Math.min(speed, 2) : speed)); split += (splitTo - split) * (1 - Math.exp(-real * 2.6)); if (Math.abs(split - splitTo) < .002) split = splitTo;
  if (ride) rideCam(playing ? real * Math.min(speed, 2) : 0); else { if (fly) { fly.k = Math.min(1, fly.k + real / 2.4); const e = fly.k < .5 ? 4 * fly.k ** 3 : 1 - (-2 * fly.k + 2) ** 3 / 2; camera.position.lerpVectors(fly.p0, fly.p, e); controls.target.lerpVectors(fly.t0, fly.t, e); if (fly.k >= 1) fly = null; } controls.update(); }
  draw(); requestAnimationFrame(frame);
}
for (const m of ['now', 'plan']) for (const r of SIM[m].R) { let s = r.len * .96; while (s > 20) { if (rnd() < .85) { const c = newCar(r, s); place(c); r.cars.push(c); } s -= 13 * r.every; } }
show(0, true); if (train) train.s = LS.A - 470; tick(14);
$('load').remove();
/*TEST*/
requestAnimationFrame(frame);
})().catch(e => { console.error(e); const l = document.getElementById('load'); if (l) l.textContent = '3B model açılamadı. Tarayıcının donanım hızlandırması (WebGL) kapalı olabilir. ' + e.message; });