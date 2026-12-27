// Rechenkern ohne Browser-Abhängigkeiten (wird von tests/ geprüft)
const RAD = Math.PI / 180;

export function abstand(a, b) { // Meter zwischen [lon, lat]
  const s = Math.sin((b[1] - a[1]) * RAD / 2) ** 2 +
    Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin((b[0] - a[0]) * RAD / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function rahmen(polygone) {
  const r = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of polygone) for (const [x, y] of p[0]) {
    r[0] = Math.min(r[0], x); r[1] = Math.min(r[1], y); r[2] = Math.max(r[2], x); r[3] = Math.max(r[3], y);
  }
  return r;
}

export function kreisRahmen([lon, lat], km) {
  const dy = km / 111.2, dx = dy / Math.cos(lat * RAD);
  return [lon - dx, lat - dy, lon + dx, lat + dy];
}

function imRing([x, y], ring) {
  let drin = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

// Gebiet: { mitte, km } oder { p: [Polygone mit Ringen] }, dazu bbox
export function imGebiet(pt, g) {
  const b = g.bbox;
  if (pt[0] < b[0] || pt[0] > b[2] || pt[1] < b[1] || pt[1] > b[3]) return false;
  if (g.mitte) return abstand(pt, g.mitte) <= g.km * 1000;
  return g.p.some(p => imRing(pt, p[0]) && !p.slice(1).some(loch => imRing(pt, loch)));
}

export function zufallspunkt(g, zufall = Math.random) {
  const b = g.bbox;
  let pt;
  for (let i = 0; i < 500; i++) {
    pt = [b[0] + zufall() * (b[2] - b[0]), b[1] + zufall() * (b[3] - b[1])];
    if (imGebiet(pt, g)) return pt;
  }
  return pt;
}

export function gesamtRahmen(gebiete) {
  return gebiete.reduce((r, { bbox: b }) =>
    [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])],
  [Infinity, Infinity, -Infinity, -Infinity]);
}

// 5000 Punkte bei Volltreffer; der Abfall richtet sich nach der Größe des Spielgebiets
export function punkte(meter, rahmenMeter) {
  if (meter <= 25) return 5000;
  return Math.round(5000 * Math.exp(-10 * (meter - 25) / Math.max(rahmenMeter, 1000)));
}

export function besteUndSchlechteste(runden) { // Index nach Abstand
  let b = 0, s = 0;
  runden.forEach((r, i) => { if (r.meter < runden[b].meter) b = i; if (r.meter > runden[s].meter) s = i; });
  return { beste: b, schlechteste: s };
}

export function kachel([lon, lat], z) {
  const n = 2 ** z, s = Math.sin(lat * RAD);
  return [Math.floor((lon + 180) / 360 * n), Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n)];
}

export function kacheln(b, z) {
  const [x0, y0] = kachel([b[0], b[3]], z), [x1, y1] = kachel([b[2], b[1]], z), aus = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) aus.push([z, x, y]);
  return aus;
}

// Kleiner Leser für Mapbox Vector Tiles: { schicht: [{ eig, punkte: [[lon, lat]], linien }] }
export function liesKachel(puffer, z, x, y) {
  const d = new Uint8Array(puffer), text = new TextDecoder(), aus = {};
  const sicht = new DataView(d.buffer, d.byteOffset, d.byteLength);
  let o = 0;
  const zahl = () => { let w = 0, f = 1, b; do { b = d[o++]; w += (b & 127) * f; f *= 128; } while (b > 127); return w; };
  const felder = (ende, lies) => {
    while (o < ende) {
      const k = zahl(), art = k & 7;
      if (art === 2) { const l = zahl(), e = o + l; lies(k >> 3, e, art); o = e; }
      else if (art === 0) lies(k >> 3, zahl(), art);
      else { const start = o; o += art === 1 ? 8 : 4; const e = o; lies(k >> 3, start, art); o = e; }
    }
  };
  const n = 2 ** z;
  felder(d.length, (f, ende) => {
    if (f !== 3) return;
    let name = '', extent = 4096; const namen = [], werte = [], roh = [];
    felder(ende, (g, e) => {
      if (g === 1) name = text.decode(d.subarray(o, e));
      else if (g === 3) namen.push(text.decode(d.subarray(o, e)));
      else if (g === 5) extent = e;
      else if (g === 4) {
        let w = null;
        felder(e, (h, v) => {
          if (h === 1) w = text.decode(d.subarray(o, v));
          else if (h === 2) w = sicht.getFloat32(v, true);
          else if (h === 3) w = sicht.getFloat64(v, true);
          else if (h === 7) w = !!v;
          else if (h === 6) w = v % 2 ? -(v + 1) / 2 : v / 2;
          else w = v;
        });
        werte.push(w);
      } else if (g === 2) {
        const m = { tags: [], geo: [] };
        felder(e, (h, v) => {
          if (h === 2) while (o < v) m.tags.push(zahl());
          else if (h === 4) while (o < v) m.geo.push(zahl());
        });
        roh.push(m);
      }
    });
    (aus[name] ||= []).push(...roh.map(({ tags, geo }) => {
      const eig = {}, pts = [], linien = [];
      for (let i = 0; i < tags.length; i += 2) eig[namen[tags[i]]] = werte[tags[i + 1]];
      let i = 0, px = 0, py = 0;
      while (i < geo.length) {
        const c = geo[i++], befehl = c & 7;
        if (befehl === 7) continue;
        if (befehl === 1) linien.push([]);
        for (let k = c >> 3; k > 0; k--) {
          const a = geo[i++], b = geo[i++];
          px += (a >> 1) ^ -(a & 1); py += (b >> 1) ^ -(b & 1);
          const pt = [(x + px / extent) / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + py / extent) / n))) / RAD];
          linien.at(-1).push(pt);
          if (px >= 0 && py >= 0 && px <= extent && py <= extent) pts.push(pt); // Kachelrand: Nachbarkachel hat den Punkt
        }
      }
      return { eig, punkte: pts, linien };
    }));
  });
  return aus;
}

function zurLinie([lon, lat], linie) { // Meter vom Punkt zur Linie
  const kx = 111320 * Math.cos(lat * RAD), ky = 111200;
  let min = Infinity;
  for (let i = 1; i < linie.length; i++) {
    const ax = (linie[i - 1][0] - lon) * kx, ay = (linie[i - 1][1] - lat) * ky;
    const dx = (linie[i][0] - lon) * kx - ax, dy = (linie[i][1] - lat) * ky - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return min;
}

// Autobahn (samt Auffahrt), wenn sie höchstens 35 m entfernt und näher als jede andere Straße ist.
// Bilder von Brücken darüber oder Wegen daneben bleiben so erhalten.
export function aufAutobahn(pt, strassen) {
  let bahn = Infinity, andere = Infinity;
  for (const { eig, linien } of strassen) {
    if (eig.rail) continue;
    const d = Math.min(...linien.map(l => zurLinie(pt, l)));
    if (eig.kind === 'motorway') bahn = Math.min(bahn, d); else andere = Math.min(andere, d);
  }
  return bahn <= 35 && bahn < andere;
}

export function flaeche(g) { // km²
  if (g.mitte) return Math.PI * g.km ** 2;
  let summe = 0;
  for (const p of g.p) p.forEach((r, nr) => {
    const kx = 111.32 * Math.cos(r[0][1] * RAD);
    let f = 0;
    for (let i = 1; i < r.length; i++) f += (r[i - 1][0] - r[0][0]) * (r[i][1] - r[0][1]) - (r[i][0] - r[0][0]) * (r[i - 1][1] - r[0][1]);
    summe += (nr ? -1 : 1) * Math.abs(f / 2) * kx * 111.2;
  });
  return summe;
}

// Gleichmäßig über die Fläche: Es zählt, wo der Zufallspunkt landet, nicht wie viele Bilder ein Ort hat.
// felder: [{ ort, pano }]; meiden: [{ ort, meter, alt }] (schon gezeigte Stellen, alt = früheres Spiel)
export function naechstesFeld(felder, ziel, meiden, panoMeter) {
  let frei = [];
  // Wird es eng, zuerst bei früheren Spielen nachgeben, dann erst bei den Runden dieses Spiels
  const verhaeltnis = k => { const n = [Infinity, Infinity]; for (const m of meiden) n[+!!m.alt] = Math.min(n[+!!m.alt], abstand(m.ort, k.ort) / m.meter); return n; };
  const naehe = felder.map(verhaeltnis);
  for (const f of [1, 0.6, 0.36, 0.2, 0.05]) for (const alt of [1, 0.6, 0.3, 0.1, 0])
    if (!frei.length) frei = felder.filter((k, i) => naehe[i][0] >= f && naehe[i][1] >= alt);
  if (!frei.length) frei = felder;
  let nah = null, nahPano = null, d1 = Infinity, d2 = panoMeter;
  for (const k of frei) {
    const d = abstand(k.ort, ziel);
    if (d < d1) { d1 = d; nah = k; }
    if (k.pano && d < d2) { d2 = d; nahPano = k; }
  }
  return nahPano || nah;
}
