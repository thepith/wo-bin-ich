// Zeigt 360°-Bilder (WebGL) und normale Fotos (verschiebbar über Leaflet) im selben Element
const VS = 'attribute vec2 p; varying vec2 v; void main(){ v = p; gl_Position = vec4(p, 0., 1.); }';
const FS = `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 f; uniform vec2 b;
void main(){
  vec3 r = normalize(vec3(v.x * f.x, v.y * f.y, 1.));
  float c = cos(b.y), s = sin(b.y);
  r = vec3(r.x, r.y * c + r.z * s, r.z * c - r.y * s);
  float l = atan(r.x, r.z) + b.x;
  gl_FragColor = texture2D(t, vec2(fract(l / 6.2831853 + .5), .5 - asin(clamp(r.y, -1., 1.)) / 3.1415927));
}`;
const GROSS = 5760; // breiter kann eine Zeichenfläche auf dem iPhone nicht sein

export const ladeBild = (url, cors, frist = 20000) => new Promise((ja, nein) => {
  const i = new Image();
  if (cors) i.crossOrigin = 'anonymous';
  const uhr = setTimeout(() => { i.src = ''; nein(new Error('bild')); }, frist);
  i.onload = () => { clearTimeout(uhr); ja(i); }; i.onerror = () => { clearTimeout(uhr); nein(new Error('bild')); }; i.src = url;
});

export class Rundblick {
  constructor(flaeche, foto, google) {
    Object.assign(this, { c: flaeche, foto, google, gier: 0, nick: 0, blick: 1.35, lauf: 0, finger: new Map() });
    this.start();
    flaeche.addEventListener('webglcontextlost', e => e.preventDefault());
    flaeche.addEventListener('webglcontextrestored', () => { this.start(); if (this.bild) this.zeige(this.bild, true); });
    new ResizeObserver(() => { this.male(); this.karte?.invalidateSize(); }).observe(flaeche.parentElement);
    this.gesten();
  }

  start() {
    const g = this.gl = this.c.getContext('webgl', { antialias: false });
    if (!g) return;
    const p = g.createProgram();
    for (const [a, q] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const s = g.createShader(a); g.shaderSource(s, q); g.compileShader(s); g.attachShader(p, s);
    }
    g.linkProgram(p); g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.bindAttribLocation(p, 0, 'p');
    g.vertexAttribPointer(g.getAttribLocation(p, 'p'), 2, g.FLOAT, false, 0, 0);
    this.uf = g.getUniformLocation(p, 'f'); this.ub = g.getUniformLocation(p, 'b');
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR);
    this.voll = false;
  }

  haut(img) {
    const g = this.gl, max = Math.min(GROSS, g.getParameter(g.MAX_TEXTURE_SIZE));
    let q = img;
    if (img.width > max) {
      q = document.createElement('canvas'); q.width = max; q.height = max / 2;
      q.getContext('2d').drawImage(img, 0, 0, q.width, q.height);
    }
    g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, q);
    if (q !== img) q.width = 0;
    this.voll = true; this.male();
  }

  // weiter: Blickrichtung beibehalten (nach einem Schritt vor oder zurück)
  async zeige(b, weiter) {
    const lauf = ++this.lauf, alt = this.bild;
    this.google.replaceChildren(); this.google.hidden = !b.google;
    if (b.google) {
      this.bild = b; this.c.hidden = this.foto.hidden = true;
      const f = document.createElement('iframe'); // jedes Mal neu, damit die Zurück-Taste nicht durch alte Bilder läuft
      f.title = 'Google Street View'; f.allow = 'accelerometer; gyroscope'; f.src = b.rahmen;
      const fertig = new Promise(ja => { f.onload = ja; setTimeout(ja, 8000); });
      this.google.append(f);
      await fertig;
      return lauf === this.lauf;
    }
    const pano = b.pano && this.gl;
    if (pano) {
      try {
        const img = await ladeBild(b.klein, true);
        if (lauf !== this.lauf) return false;
        this.c.hidden = false; this.foto.hidden = true;
        if (weiter && alt) this.gier += (alt.richtung - b.richtung) * Math.PI / 180;
        else { this.gier = 0; this.nick = 0; this.blick = this.c.clientHeight > this.c.clientWidth ? 1.75 : 1.35; }
        this.bild = b;
        this.haut(img);
        if (b.gross !== b.klein) ladeBild(b.gross, true, 90000).then(i => { if (lauf === this.lauf) this.haut(i); }).catch(() => {});
        return true;
      } catch (e) { if (lauf !== this.lauf) return false; }
    }
    const img = await ladeBild(b.klein);
    if (lauf !== this.lauf) return false;
    this.bild = b;
    this.c.hidden = true; this.foto.hidden = false;
    this.zeigeFoto(b, img);
    return true;
  }

  zeigeFoto(b, img) {
    const L = window.L, w = 1000, h = w * img.height / img.width, r = [[0, 0], [h, w]];
    this.karte?.remove();
    const m = this.karte = L.map(this.foto, { crs: L.CRS.Simple, zoomControl: false, attributionControl: false, zoomSnap: 0, maxBoundsViscosity: 1, minZoom: -5, maxZoom: 4 });
    const lage = L.imageOverlay(b.klein, r).addTo(m);
    const passe = innen => m.getBoundsZoom(r, innen);
    m.setView([h / 2, w / 2], b.pano ? passe(true) : passe(false), { animate: false });
    m.setMinZoom(passe(false)); m.setMaxBounds(r);
    if (b.gross !== b.klein) ladeBild(b.gross, false, 90000).then(() => { if (this.bild === b && this.karte === m) lage.setUrl(b.gross); }).catch(() => {});
  }

  male() {
    if (!this.gl || !this.voll || this.wartet) return;
    this.wartet = requestAnimationFrame(() => {
      this.wartet = 0;
      const c = this.c, g = this.gl, d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d);
      if (!w || !h) return;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.viewport(0, 0, w, h);
      const k = Math.tan(this.blick / 2), m = Math.max(w, h);
      g.uniform2f(this.uf, k * w / m, k * h / m); g.uniform2f(this.ub, this.gier, this.nick);
      g.drawArrays(g.TRIANGLES, 0, 3);
    });
  }

  drehe(dx, dy) {
    const s = 2 * Math.tan(this.blick / 2) / Math.max(this.c.clientWidth, this.c.clientHeight, 1);
    this.gier -= dx * s; this.nick = Math.max(-1.5, Math.min(1.5, this.nick + dy * s)); this.male();
  }

  zoome(f) { this.blick = Math.max(0.35, Math.min(2.1, this.blick * f)); this.male(); }

  gesten() {
    const c = this.c, F = this.finger;
    const weite = () => { const [a, b] = [...F.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); });
    c.addEventListener('pointermove', e => {
      const a = F.get(e.pointerId);
      if (!a) return;
      const vorher = F.size === 2 && weite();
      F.set(e.pointerId, [e.clientX, e.clientY]);
      if (vorher) this.zoome(vorher / Math.max(weite(), 1));
      else if (F.size === 1) this.drehe(e.clientX - a[0], e.clientY - a[1]);
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, e => F.delete(e.pointerId));
    c.addEventListener('wheel', e => { e.preventDefault(); this.zoome(Math.exp(e.deltaY * 0.0015)); }, { passive: false });
    c.addEventListener('keydown', e => {
      const t = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
      if (t) { this.drehe(...t); e.preventDefault(); } else if (e.key === '+') this.zoome(0.85); else if (e.key === '-') this.zoome(1.18);
    });
  }
}
