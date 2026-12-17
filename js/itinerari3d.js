/* Neomarine · Itinerari: rilievo 3D del Lago di Como (three.js)
   Dati altimetrici: AWS Terrain Tiles (Terrarium, z11) già inclusi nel sito (img/itin/lago-dem.png).
   Percorsi: indicativi, tracciati automaticamente sull'acqua tra le tappe (DA VALIDARE con il cantiere). */
(function () {
  'use strict';
  const DEMW = 657, DEMH = 797, N = 2048 * 256, DX0 = 1075 * 256 + 51, DY0 = 727 * 256 + 31;
  const gx = (lon) => (lon + 180) / 360 * N;
  const gy = (lat) => { const r = lat * Math.PI / 180; return (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * N; };
  /* parte del lago mostrata (dove passano gli itinerari): da Colico a sopra Como */
  const CROP = { lonMin: 9.10, lonMax: 9.43, latMin: 45.935, latMax: 46.145 };
  const OX = Math.max(0, Math.floor(gx(CROP.lonMin) - DX0)), OY = Math.max(0, Math.floor(gy(CROP.latMax) - DY0));
  const W = Math.min(DEMW, Math.floor(gx(CROP.lonMax) - DX0)) - OX, H = Math.min(DEMH, Math.floor(gy(CROP.latMin) - DY0)) - OY;
  const GX0 = DX0 + OX, GY0 = DY0 + OY;
  const MPP = 40075016.686 / N * Math.cos(46 * Math.PI / 180);            /* metri a terra per pixel ≈ 53 */
  const mx = (lon) => gx(lon) - GX0;
  const my = (lat) => gy(lat) - GY0;
  const EXAG = 2.1, WATER_MAX = 192.5, BASE = -7;

  /* tappe di ogni itinerario (lat, lon); i punti vengono agganciati all'acqua più vicina */
  const WP = {
    dervio: [46.0720, 9.2960], corenno: [46.0870, 9.3025], bellano: [46.0408, 9.2965], varenna: [46.0107, 9.2800],
    bellagio: [45.9890, 9.2600], menaggio: [46.0200, 9.2330], tremezzo: [45.9870, 9.2230], comacina: [45.9780, 9.1930], mid1: [46.0620, 9.2900], mid2: [46.0500, 9.2860]
  };
  const ROUTES = {
    breve: ['dervio', 'corenno', 'mid1', 'bellano', 'mid2', 'dervio'],
    bellagio: ['dervio', 'bellagio'],
    orientale: ['dervio', 'bellano', 'varenna', 'bellagio'],
    sei: ['dervio', 'varenna', 'bellagio', 'menaggio', 'dervio'],
    giornata: ['dervio', 'bellagio', 'tremezzo', 'comacina', 'menaggio', 'dervio']
  };
  const LABELS = [['Colico', 46.1330, 9.3720], ['Bellagio', 45.9870, 9.2625], ['Varenna', 46.0107, 9.2837], ['Menaggio', 46.0195, 9.2395], ['Bellano', 46.0408, 9.2998]];

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  function create(opt) {
    const THREE = window.THREE, host = opt.canvasHost, pinsHost = opt.pinsHost, reduce = !!opt.reduce;
    const out = { ready: null }; out._cam = null;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    const cv = renderer.domElement; cv.className = 'itx__canvas'; cv.setAttribute('aria-hidden', 'true');
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(26, 1, 50, 14000); out._camera = camera;
    scene.add(new THREE.HemisphereLight(0xffffff, 0xaebfa4, 0.78));
    const sun = new THREE.DirectionalLight(0xfff4e0, 0.95); sun.position.set(-520, 760, 420); scene.add(sun);

    /* ---------- camera orbitale ---------- */
    const cam = { tx: 0, ty: 0, tz: 0, dist: 1500, yaw: -0.34, pitch: 0.86 }; out._cam = cam;
    const home = { tx: 0, ty: 0, tz: 0, dist: 1500, yaw: -0.34, pitch: 0.86 };
    let vw = 1, vh = 1, off = { l: 0, r: 0, t: 0, b: 0 }, dirty = true, tween = null, visible = true, idle = 0, drag = null, interacted = false;
    const place = () => {
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.tx + cam.dist * Math.sin(cam.yaw) * cp, cam.ty + cam.dist * Math.sin(cam.pitch), cam.tz + cam.dist * Math.cos(cam.yaw) * cp);
      camera.lookAt(cam.tx, cam.ty, cam.tz);
    };
    const resize = () => {
      const r = host.getBoundingClientRect(); vw = Math.max(1, Math.round(r.width)); vh = Math.max(1, Math.round(r.height));
      renderer.setSize(vw, vh, false); cv.style.width = vw + 'px'; cv.style.height = vh + 'px';
      camera.aspect = vw / vh;
      const o = opt.offsets ? opt.offsets() : { l: 0, r: 0, t: 0, b: 0 }; off = o;
      camera.setViewOffset(vw, vh, -(o.l - o.r) / 2, (o.b - o.t) / 2, vw, vh);
      camera.updateProjectionMatrix(); dirty = true;
    };
    const flyTo = (to, ms) => {
      if (reduce || !ms) { Object.assign(cam, to); dirty = true; return; }
      tween = { from: Object.assign({}, cam), to: Object.assign({}, cam, to), t0: performance.now(), ms };
    };
    out.zoomBy = (f) => { flyTo({ dist: clamp(cam.dist * f, 260, 4400) }, 380); interacted = true; };
    const fitDist = () => { const asp = vw / vh; return clamp(1400 / Math.min(1, asp / 1.6), 1200, 3300); };
    out.resetView = () => flyTo(home, 1100);

    /* ---------- dati altimetrici ---------- */
    let hgt = null, nx = 0, ny = 0, vh_ = null, water = null, shore = null, terrain = null;
    const hAt = (x, z) => {            /* altezza (unità di scena) del rilievo nel punto (x,z) */
      const gi = clamp((x + W / 2) / 2, 0, nx - 1.001), gj = clamp((z + H / 2) / 2, 0, ny - 1.001), i = Math.floor(gi), j = Math.floor(gj), fi = gi - i, fj = gj - j;
      const a = vh_[j * nx + i], b = vh_[j * nx + i + 1], c = vh_[(j + 1) * nx + i], d = vh_[(j + 1) * nx + i + 1];
      return lerp(lerp(a, b, fi), lerp(c, d, fi), fj);
    };
    const loadDem = () => new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, im.width, im.height).data;
        hgt = new Float32Array(W * H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = ((OY + y) * DEMW + OX + x) * 4; hgt[y * W + x] = (d[q] * 256 + d[q + 1]) / 16; }
        res();
      };
      im.onerror = () => rej(new Error('dem'));
      im.src = opt.demUrl;
    });

    /* ---------- colori del rilievo (toni sage/oliva del marchio) ---------- */
    const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const C = { low: [0.74, 0.81, 0.60], mid: [0.55, 0.65, 0.42], high: [0.67, 0.65, 0.50], rock: [0.72, 0.69, 0.62], snow: [0.93, 0.93, 0.90], steep: [0.45, 0.52, 0.34], bedNear: [0.70, 0.83, 0.80], bedDeep: [0.22, 0.50, 0.56] };
    const landColor = (h, slope, n) => {
      let c = mix(C.low, C.mid, smooth(260, 650, h));
      c = mix(c, C.high, smooth(900, 1400, h));
      c = mix(c, C.rock, smooth(1400, 1900, h));
      c = mix(c, C.snow, smooth(2100, 2500, h));
      c = mix(c, C.steep, smooth(0.30, 0.78, slope) * (1 - smooth(1800, 2300, h)) * 0.8);
      const k = 0.94 + 0.12 * n;                  /* leggerissima variazione, come un rilievo dipinto */
      return [c[0] * k, c[1] * k, c[2] * k];
    };

    /* ---------- costruzione della scena ---------- */
    const build = () => {
      nx = Math.floor((W - 1) / 2) + 1; ny = Math.floor((H - 1) / 2) + 1;
      const NV = nx * ny, pos = new Float32Array(NV * 3), col = new Float32Array(NV * 3);
      vh_ = new Float32Array(NV); water = new Uint8Array(NV); shore = new Float32Array(NV);
      const hm = new Float32Array(NV);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const px = Math.min(W - 1, i * 2), py = Math.min(H - 1, j * 2); let s = 0, n = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const qx = clamp(px + di, 0, W - 1), qy = clamp(py + dj, 0, H - 1); s += hgt[qy * W + qx]; n++; }
        hm[j * nx + i] = s / n; water[j * nx + i] = hgt[py * W + px] <= WATER_MAX ? 1 : 0;
      }
      /* distanza dalla riva (in celle) per colorare il fondale */
      const q = []; shore.fill(-1);
      for (let k = 0; k < NV; k++) if (!water[k]) { shore[k] = 0; q.push(k); }
      for (let h = 0; h < q.length; h++) {
        const k = q[h], i = k % nx, j = (k / nx) | 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) return; const kk = jj * nx + ii; if (shore[kk] < 0) { shore[kk] = shore[k] + 1; q.push(kk); } });
      }
      out._shore = shore; out._water = water;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i, x = i * 2 - W / 2, z = j * 2 - H / 2; let y, c;
        if (water[k]) {
          const d = shore[k]; y = -(0.5 + Math.min(d, 14) * 0.09); c = mix(C.bedNear, C.bedDeep, smooth(0, 16, d));
        } else {
          y = Math.max(0.14, (hm[k] - 189) / MPP * EXAG); c = null;
        }
        vh_[k] = y; pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        if (c) { col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2]; }
      }
      const idx = new Uint32Array((nx - 1) * (ny - 1) * 6); let p = 0;
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c2 = a + nx, d = c2 + 1; idx[p++] = a; idx[p++] = c2; idx[p++] = b; idx[p++] = b; idx[p++] = c2; idx[p++] = d; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeVertexNormals();
      /* colori della terraferma: servono le pendenze (dalle normali) */
      const nor = geo.attributes.normal.array;
      for (let k = 0; k < NV; k++) if (!water[k]) {
        const slope = 1 - clamp(nor[k * 3 + 1], 0, 1);
        const i = k % nx, j = (k / nx) | 0, nz = Math.sin(i * 0.37) * Math.cos(j * 0.29) * 0.5 + Math.sin(i * 0.11 + j * 0.17) * 0.5;
        const c = landColor(hm[k], slope * 1.6, nz); col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
      }
      geo.attributes.color.needsUpdate = true;
      terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
      scene.add(terrain);

      /* acqua: piano semitrasparente con riflesso, sopra il fondale */
      const wgeo = new THREE.PlaneGeometry((nx - 1) * 2, (ny - 1) * 2); wgeo.rotateX(-Math.PI / 2);
      const wm = new THREE.Mesh(wgeo, new THREE.MeshPhongMaterial({ color: 0x74aeb7, transparent: true, opacity: 0.66, shininess: 110, specular: 0xbfeaf0, depthWrite: false }));
      wm.position.set((nx - 1) - W / 2, 0, (ny - 1) - H / 2); wm.renderOrder = 1; scene.add(wm);

      /* zoccolo: pareti del blocco */
      const wallPos = [], wallCol = [], wallIdx = [];
      const edge = [];
      for (let i = 0; i < nx; i++) edge.push([i, 0]);
      for (let j = 1; j < ny; j++) edge.push([nx - 1, j]);
      for (let i = nx - 2; i >= 0; i--) edge.push([i, ny - 1]);
      for (let j = ny - 2; j > 0; j--) edge.push([0, j]);
      const wallLand = [0.47, 0.46, 0.32], wallWater = [0.28, 0.58, 0.66];
      edge.forEach(([i, j], e) => {
        const k = j * nx + i, top = water[k] ? 0 : vh_[k], c = water[k] ? wallWater : wallLand;
        wallPos.push(i * 2 - W / 2, top, j * 2 - H / 2, i * 2 - W / 2, BASE, j * 2 - H / 2); wallCol.push(c[0], c[1], c[2], c[0] * 0.8, c[1] * 0.8, c[2] * 0.8);
        const a = e * 2, b = ((e + 1) % edge.length) * 2; wallIdx.push(a, a + 1, b, b, a + 1, b + 1);
      });
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wallPos, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wallCol, 3)); wg.setIndex(wallIdx); wg.computeVertexNormals();
      scene.add(new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      const bg = new THREE.PlaneGeometry(W, H); bg.rotateX(-Math.PI / 2);
      const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x59603f })); bm.position.y = BASE; scene.add(bm);
      /* ombra morbida sotto il blocco */
      const sc = document.createElement('canvas'); sc.width = sc.height = 256; const sg = sc.getContext('2d');
      const gr = sg.createRadialGradient(128, 128, 40, 128, 128, 128); gr.addColorStop(0, 'rgba(1,40,52,.30)'); gr.addColorStop(1, 'rgba(1,40,52,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 256, 256);
      const shg = new THREE.PlaneGeometry(W * 1.55, H * 1.45); shg.rotateX(-Math.PI / 2);
      const sh = new THREE.Mesh(shg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); sh.position.y = BASE - 0.5; sh.position.x = 30; sh.position.z = 30; scene.add(sh);
    };

    /* ---------- percorsi: A* sull'acqua, lontano dalle rive ---------- */
    const toCell = (lat, lon) => [clamp(Math.round((mx(lon)) / 2), 0, nx - 1), clamp(Math.round((my(lat)) / 2), 0, ny - 1)];
    const snap = (c) => {
      let best = null, bd = 1e9;
      for (let r = 0; r < 60 && !best; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const i = c[0] + di, j = c[1] + dj; if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
        const k = j * nx + i; if (water[k] && shore[k] >= 2) { const d = di * di + dj * dj; if (d < bd) { bd = d; best = [i, j]; } }
      }
      return best || c;
    };
    const astar = (a, b) => {
      const key = (c) => c[1] * nx + c[0], goal = key(b), g = new Map(), from = new Map(), open = [[0, a]];
      g.set(key(a), 0);
      const hF = (c) => Math.hypot(c[0] - b[0], c[1] - b[1]);
      const push = (it) => { open.push(it); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
      const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      let guard = 0;
      while (open.length && guard++ < 400000) {
        const cur = pop()[1], ck = key(cur); if (ck === goal) break;
        for (const [di, dj] of dirs) {
          const i = cur[0] + di, j = cur[1] + dj; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const k = j * nx + i; if (!water[k]) continue;
          const step = (di && dj ? 1.414 : 1) * (1 + 7 * Math.max(0, 7 - shore[k]) / 7); const ng = g.get(ck) + step;
          if (!g.has(k) || ng < g.get(k)) { g.set(k, ng); from.set(k, ck); push([ng + hF([i, j]), [i, j]]); }
        }
      }
      const path = []; let k = goal; if (!from.has(k) && key(a) !== goal) return [a, b];
      while (k !== undefined) { path.push([k % nx, (k / nx) | 0]); k = from.get(k); }
      return path.reverse();
    };
    const routes = {}; out._routes = routes;
    const buildRoutes = () => {
      Object.keys(ROUTES).forEach((id, n) => {
        const wps = ROUTES[id].map((w) => snap(toCell(WP[w][0], WP[w][1]))); let pts = [];
        for (let s = 0; s < wps.length - 1; s++) { const seg = astar(wps[s], wps[s + 1]); pts = pts.concat(s ? seg.slice(1) : seg); }
        /* alleggerisce e ammorbidisce */
        let P = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).map(([i, j]) => [i * 2 - W / 2, j * 2 - H / 2]);
        for (let it = 0; it < 2; it++) { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(P[P.length - 1]); P = Q; }
        /* le linee che percorrono lo stesso tratto di lago vengono affiancate, non sovrapposte */
        const sep = (n - 2) * 2.4;
        P = P.map((q, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; return [q[0] - dz / l * sep, q[1] + dx / l * sep]; });
        const y = 1.1 + n * 0.2;
        const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
        const color = opt.colors[id] || '#ffffff';
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(80, P.length * 2), 1.0, 8, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true }));
        const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(80, P.length * 2), 1.9, 8, false), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
        tube.renderOrder = 3 + n; halo.renderOrder = 2; scene.add(halo); scene.add(tube);
        const bb = new THREE.Box3().setFromPoints(P.map(([x, z]) => new THREE.Vector3(x, 0, z)));
        routes[id] = { tube, halo, bb };
      });
    };
    let view = null, hover = null;
    const style = () => {
      Object.keys(routes).forEach((id) => {
        const r = routes[id]; let o = 0.95, ha = 0;
        if (view) { o = id === view ? 1 : 0; ha = id === view ? 0.85 : 0; } else if (hover) { o = id === hover ? 1 : 0.14; ha = id === hover ? 0.85 : 0; }
        r.tube.material.opacity = o; r.halo.material.opacity = ha; r.tube.visible = o > 0.01; r.halo.visible = ha > 0.01;
        const s = (id === (view || hover)) ? 1.45 : 1; r.tube.scale.set(1, s, 1);
      });
      dirty = true;
    };
    out.setHover = (id) => { if (view) return; hover = id; style(); labelsVisible(); };

    /* ---------- segnaposto e nomi (HTML sopra la scena) ---------- */
    const mkEl = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; pinsHost.appendChild(d); return d; };
    const anchors = [];                  /* { el, x, y, z, kind } */
    const addAnchor = (el, lat, lon, kind, lift) => { const x = mx(lon) - W / 2, z = my(lat) - H / 2; anchors.push({ el, x, y: Math.max(0, hAt(x, z)), z, kind, lift: lift || 0 }); };
    let towns = [], startEl = null, pins = [];
    const labelsVisible = () => { towns.forEach((t) => { t.style.opacity = view ? 0 : 1; }); if (startEl) startEl.style.opacity = 1; };
    out.openRoute = (id, pois) => {
      view = id; hover = null; style(); labelsVisible(); clearPins(); resize();
      pois.forEach((p, i) => {
        const im = p.img;
        const el = mkEl('itx-pin' + (im ? '' : ' itx-pin--ph'), '<button type="button" tabindex="-1" aria-label="' + p.name.replace(/"/g, '') + '"><i' + (im ? ' style="background-image:url(' + im + ')"' : '') + '>' + (im ? '' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 18.5 10C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.4"/></svg>') + '</i></button><span>' + p.name + '</span>');
        el.style.setProperty('--d', (0.55 + i * 0.12) + 's');
        el.querySelector('button').addEventListener('click', () => opt.onPin && opt.onPin(i));
        addAnchor(el, p.lat, p.lon, 'pin', 6); pins.push({ el, p, a: anchors[anchors.length - 1] });
      });
      /* inquadra il percorso e i luoghi */
      const bb = routes[id].bb.clone();
      pins.forEach((q) => bb.expandByPoint(new THREE.Vector3(q.a.x, 0, q.a.z)));
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, ext = Math.max(bb.max.x - bb.min.x, (bb.max.z - bb.min.z) * 0.95);
      flyTo({ tx: cx, ty: 0, tz: cz, dist: clamp((ext * 2.9 + 250) * (vw < 700 ? 1.5 : 1), 480, 3600), pitch: 0.95 }, 1250);
      interacted = true;
    };
    const clearPins = () => { pins.forEach((q) => { const i = anchors.indexOf(q.a); if (i >= 0) anchors.splice(i, 1); q.el.remove(); }); pins = []; };
    out.closeRoute = () => { view = null; hover = null; clearPins(); style(); labelsVisible(); resize(); flyTo(home, 1250); };
    out.hlPin = (i, on) => { if (i < 0) { pins.forEach((q) => q.el.classList.remove('is-hl')); return; } if (pins[i]) pins[i].el.classList.toggle('is-hl', !!on); };
    out.focusPin = () => {};   /* la camera resta ferma: il popup si apre senza spostare la mappa */

    const tmp = new THREE.Vector3();
    const project = () => {
      anchors.forEach((a) => {
        tmp.set(a.x, a.y + a.lift, a.z).project(camera);
        const sx = (tmp.x * 0.5 + 0.5) * vw, sy = (-tmp.y * 0.5 + 0.5) * vh, ok = tmp.z < 1 && sx > -60 && sx < vw + 60 && sy > -60 && sy < vh + 60;
        a.el.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0)'; a.el.style.visibility = ok ? '' : 'hidden';
      });
    };

    /* ---------- cicli di disegno ---------- */
    const frame = (now) => {
      requestAnimationFrame(frame);
      if (!visible) return;
      if (tween) {
        const t = clamp((now - tween.t0) / tween.ms, 0, 1), e = ease(t);
        Object.keys(tween.to).forEach((k) => { cam[k] = lerp(tween.from[k], tween.to[k], e); }); if (t >= 1) tween = null; dirty = true;
      } else if (!reduce && !drag && !interacted) { idle += 0.0016; cam.yaw = home.yaw + Math.sin(idle) * 0.07; dirty = true; }
      if (!dirty) return;
      dirty = false; place(); renderer.render(scene, camera); project();
    };

    /* trascinamento per ruotare (su telefono solo in orizzontale: lo scorrimento verticale resta alla pagina) */
    cv.style.touchAction = 'pan-y';
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, id: e.pointerId }; interacted = true; cv.setPointerCapture(e.pointerId); cv.classList.add('is-drag'); });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; tween = null; cam.yaw = clamp(drag.yaw - (e.clientX - drag.x) * 0.006, -1.3, 1.3); if (e.pointerType !== 'touch') cam.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.005, 0.42, 1.3); dirty = true; });
    const endDrag = () => { drag = null; cv.classList.remove('is-drag'); };
    cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
    cv.addEventListener('wheel', (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); out.zoomBy(e.deltaY > 0 ? 1.12 : 0.89); }, { passive: false });
    if ('IntersectionObserver' in window) new IntersectionObserver((en) => en.forEach((x) => { visible = x.isIntersecting; dirty = true; }), { threshold: 0.01 }).observe(host);
    if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); }).observe(host);
    out.resize = resize;
    out.dispose = () => { renderer.dispose(); };

    out.ready = loadDem().then(() => {
      build(); buildRoutes();
      LABELS.forEach(([n, la, lo]) => { const el = mkEl('itx-lbl', n); addAnchor(el, la, lo, 'town', 2); towns.push(el); });
      startEl = mkEl('itx-start', '<i></i><span>Dervio · partenza</span>'); addAnchor(startEl, 46.0720, 9.2960, 'start', 1);
      resize(); style();
      /* inquadratura iniziale: tutto il lago */
      home.dist = fitDist(); cam.dist = home.dist; home.yaw = cam.yaw; place(); dirty = true;
      requestAnimationFrame(frame);
      return out;
    });
    out.refit = () => { home.dist = fitDist(); if (!view) flyTo(home, 0); };
    return out;
  }
  window.nmItn3d = { create };
})();
