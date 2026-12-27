// Orte für Google Street View (als iframe, ohne Schlüssel)
import { imGebiet, zufallspunkt, kachel, liesKachel, abstand, flaeche } from './kern.js?v=202612271526';

async function hole(url) {
  for (let v = 0; v < 2; v++) {
    if (v) await new Promise(r => setTimeout(r, 1000));
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (r.ok) return r.arrayBuffer();
      if (r.status === 404) return new ArrayBuffer(0);
    } catch { /* noch ein Versuch */ }
  }
  throw new Error('netz');
}

// Straßen aus den Vektorkarten von OpenStreetMap; VersaTiles bietet dasselbe Format als Ersatz
const STRASSEN = [([z, x, y]) => `https://vector.openstreetmap.org/shortbread_v1/${z}/${x}/${y}.mvt`,
  ([z, x, y]) => `https://tiles.versatiles.org/tiles/osm/${z}/${x}/${y}`];
const strassen = new Map();
function strassenUm(ort) {
  const k = [14, ...kachel(ort, 14)], id = k.join('/');
  if (!strassen.has(id)) {
    const p = hole(STRASSEN[0](k)).catch(() => hole(STRASSEN[1](k))).then(p => liesKachel(p, ...k).streets || []);
    p.catch(() => strassen.delete(id));
    strassen.set(id, p);
  }
  return strassen.get(id);
}
// Straßen, auf denen Street View üblich ist (keine Autobahnen, Feld- und Fußwege)
const FAHRBAR = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street']);

// Street View: Zufallspunkt in der Fläche, dann die nächste Straße. Das Bild selbst lädt Google im iframe.
export class StreetView {
  constructor(gebiete, runden, gesehen = []) { Object.assign(this, { gebiete, runden, gesehen, gezogen: [], reihe: [] }); }

  async naechstes() {
    let netz = 0;
    for (let v = 0; v < 60; v++) {
      if (!this.reihe.length) this.reihe = this.gebiete.map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      const g = this.reihe[0], ziel = zufallspunkt(g);
      const weit = 0.6 * Math.sqrt(flaeche(g)) * 1000 / Math.sqrt(Math.max(3, this.runden)) * 0.93 ** v;
      const zuNah = pt => this.gezogen.some(b => abstand(b.ort, pt) < weit) || this.gesehen.some(o => abstand(o, pt) < weit * 0.35 * 0.8 ** v);
      if (zuNah(ziel)) continue;
      let netzStrassen;
      try { netzStrassen = await strassenUm(ziel); }
      catch { if (++netz > 4) throw new Error('netz'); continue; }
      let ort = null, min = Infinity;
      for (const { eig, linien } of netzStrassen) {
        if (!FAHRBAR.has(eig.kind) || eig.rail || eig.tunnel) continue;
        for (const l of linien) for (let i = 1; i < l.length; i++) {
          const t = Math.random(), pt = [l[i - 1][0] + t * (l[i][0] - l[i - 1][0]), l[i - 1][1] + t * (l[i][1] - l[i - 1][1])];
          const d = abstand(pt, ziel);
          if (d < min && imGebiet(pt, g)) { min = d; ort = pt; }
        }
      }
      if (!ort) continue;
      const [lon, lat] = ort.map(n => +n.toFixed(6));
      const b = {
        id: `${lat},${lon}`, ort: [lon, lat],
        rahmen: `https://maps.google.com/maps?layer=c&cbll=${lat},${lon}&cbp=11,${Math.floor(Math.random() * 360)},0,0,0&hl=de&output=svembed`,
        seite: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}`,
      };
      this.gezogen.push(b); this.reihe.shift();
      return b;
    }
    throw new Error('keine');
  }
}
