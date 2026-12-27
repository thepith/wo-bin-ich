// Bildquellen: Google Street View (als iframe) und Panoramax, beide ohne Schlüssel
import { imGebiet, zufallspunkt, kachel, kacheln, liesKachel, abstand, aufAutobahn, flaeche, naechstesFeld } from './kern.js?v=202612271508';

const PX = 'https://api.panoramax.xyz/api';
const waehle = l => l[Math.floor(Math.random() * l.length)];

async function hole(url, art = 'json') {
  let r;
  for (let v = 0; ; v++) {
    try {
      r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (r.ok || (r.status < 500 && r.status !== 429)) break;
    } catch (e) { if (v) throw new Error('netz'); }
    if (v) break;
    await new Promise(r => setTimeout(r, 1000));
  }
  if (r.status === 204 || r.status === 404) return art === 'json' ? {} : new ArrayBuffer(0);
  if (!r.ok) throw new Error('netz');
  return r[art]();
}

// Straßen aus den Vektorkarten von OpenStreetMap; VersaTiles bietet dasselbe Format als Ersatz
const STRASSEN = [([z, x, y]) => `https://vector.openstreetmap.org/shortbread_v1/${z}/${x}/${y}.mvt`,
  ([z, x, y]) => `https://tiles.versatiles.org/tiles/osm/${z}/${x}/${y}`];
const strassen = new Map();
function strassenUm(ort) {
  const k = [14, ...kachel(ort, 14)], id = k.join('/');
  if (!strassen.has(id)) {
    const p = hole(STRASSEN[0](k), 'arrayBuffer').catch(() => hole(STRASSEN[1](k), 'arrayBuffer')).then(p => liesKachel(p, ...k).streets || []);
    p.catch(() => strassen.delete(id));
    strassen.set(id, p);
  }
  return strassen.get(id);
}
export async function autobahn(b) {
  try { return aufAutobahn(b.ort, await strassenUm(b.ort)); }
  catch { return false; } // ohne Straßendaten lieber weiterspielen
}

// Straßen, auf denen Street View üblich ist (keine Autobahnen, Feld- und Fußwege)
const FAHRBAR = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street']);

// Street View: Zufallspunkt in der Fläche, dann die nächste Straße. Das Bild selbst lädt Google im iframe.
export class StreetView {
  constructor(gebiete, runden, gesehen = []) { Object.assign(this, { gebiete, runden, gesehen, gezogen: [], reihe: [], quelle: {} }); }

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
        id: `${lat},${lon}`, ort: [lon, lat], google: true, urheber: '', lizenz: '',
        rahmen: `https://maps.google.com/maps?layer=c&cbll=${lat},${lon}&cbp=11,${Math.floor(Math.random() * 360)},0,0,0&hl=de&output=svembed`,
        seite: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}`,
      };
      this.gezogen.push(b); this.reihe.shift();
      return b;
    }
    throw new Error('keine');
  }
}

export function panoramax() {
  const kachelUrl = ([z, x, y]) => `${PX}/map/${z}/${x}/${y}.mvt`;
  const bild = f => {
    const p = f.properties, a = f.assets, link = rel => {
      const l = f.links.find(l => l.rel === rel && l.geometry);
      return l && abstand(l.geometry.coordinates, f.geometry.coordinates) < 120 ? l.href : null;
    };
    return {
      id: f.id, ort: f.geometry.coordinates.slice(0, 2),
      pano: p['pers:interior_orientation']?.field_of_view === 360,
      klein: a.sd.href, gross: a.hd?.href || a.sd.href, mini: a.thumb?.href || a.sd.href,
      richtung: p['view:azimuth'] || 0, urheber: f.providers?.at(-1)?.name || 'unbekannt', lizenz: p.license || '',
      seite: `https://api.panoramax.xyz/#focus=pic&pic=${f.id}`, zurueck: link('prev'), vor: link('next'),
    };
  };
  return {
    name: 'Panoramax', kachelUrl, zoom: 10, schicht: 'sequences', gitter: true,
    istPano: e => e.type === 'equirectangular',
    suche: async b => ((await hole(`${PX}/search?bbox=${b.join(',')}&limit=20`)).features || []).map(bild),
    lade: async url => bild(await hole(url)),
  };
}

// Sucht zufällige Bilder. Jedes gewählte Gebiet kommt gleich oft dran.
export class Sucher {
  constructor(quelle, gebiete, runden, status = () => {}, pruefe = async () => true, meide = async () => false, gesehen = []) {
    Object.assign(this, { quelle, gebiete, runden, status, pruefe, meide, gesehen, tot: new Set(), speicher: new Map(), lager: new Map(), reihe: [], leer: new Set(), taub: new Set(), gezogen: [] });
  }

  kachel(k) {
    const id = k.join('/');
    if (!this.speicher.has(id)) {
      const p = hole(this.quelle.kachelUrl(k), 'arrayBuffer').then(b => liesKachel(b, ...k));
      p.catch(() => this.speicher.delete(id));
      this.speicher.set(id, p);
    }
    return this.speicher.get(id);
  }

  // Punkte mit Bildern, gebündelt in Felder von rund 700 m: [{ ort, pano, punkte }]
  buendel(schichten, g) {
    const felder = new Map();
    for (const s of schichten) for (const f of s[this.quelle.schicht] || []) {
      const p = this.quelle.istPano(f.eig);
      for (const pt of f.punkte) {
        if (!imGebiet(pt, g)) continue;
        const id = `${p ? 'r' : 'f'}${Math.floor(pt[0] / 0.01)}:${Math.floor(pt[1] / 0.0065)}`;
        if (!felder.has(id)) felder.set(id, { id, ort: pt, pano: p, punkte: [] });
        felder.get(id).punkte.push(pt);
      }
    }
    return [...felder.values()];
  }

  vorrat(g) {
    if (!this.lager.has(g)) {
      const p = this.baueVorrat(g);
      p.catch(() => this.lager.delete(g));
      this.lager.set(g, p);
    }
    return this.lager.get(g);
  }

  async baueVorrat(g) {
    const q = this.quelle, liste = kacheln(g.bbox, q.zoom);
    if (liste.length <= 30) return { felder: this.buendel(await Promise.all(liste.map(k => this.kachel(k))), g) };
    if (!q.gitter) return {};
    const zellen = [];
    for (const s of await Promise.all(kacheln(g.bbox, 6).map(k => this.kachel(k))))
      for (const f of s.grid || []) if (f.punkte.length && imGebiet(f.punkte[0], g))
        zellen.push({ id: 'z' + f.punkte[0], ort: f.punkte[0], pano: f.eig.nb_360_pictures > 0 });
    return { zellen };
  }

  // Zufälliger Ort in der Fläche, davon das nächste Feld mit Bildern
  async ziehe(g, versuch) {
    const v = await this.vorrat(g), seite = Math.sqrt(flaeche(g)) * 1000;
    const weit = 0.6 * seite / Math.sqrt(Math.max(3, this.runden)) * 0.93 ** versuch;
    const meiden = [...this.gezogen.map(b => ({ ort: b.ort, meter: weit })), ...this.gesehen.map(ort => ({ ort, meter: weit * 0.35, alt: true }))];
    // 360°-Bilder nur bevorzugen, wenn sie in der Nähe des Zufallsorts liegen
    const pano = this.tot.size && versuch >= 20 ? 0 : Math.min(0.12 * seite, 25000);
    const wahl = (l, ziel) => naechstesFeld(l.filter(f => !this.taub.has(f.id)), ziel, meiden, pano);
    let ziel = zufallspunkt(g);
    if (v.felder) {
      if (!v.felder.length) throw new Error('keine');
      return wahl(v.felder, ziel);
    }
    let zelle = null;
    if (v.zellen?.length) {
      zelle = wahl(v.zellen, ziel);
      if (!zelle) return null;
      if (abstand(zelle.ort, ziel) > 8000) ziel = [zelle.ort[0] + (Math.random() - 0.5) * 0.1, zelle.ort[1] + (Math.random() - 0.5) * 0.07];
    }
    const l = this.buendel([await this.kachel([this.quelle.zoom, ...kachel(zelle?.ort || ziel, this.quelle.zoom)])], g);
    const nah = l.filter(f => abstand(f.ort, zelle?.ort || ziel) < 12000 && (zelle || f.pano || versuch >= 12));
    const f = wahl(nah, ziel);
    if (!f && zelle) this.taub.add(zelle.id);
    return f;
  }

  async naechstes() {
    let netz = 0;
    for (let v = 0; v < 90; v++) {
      const offen = this.gebiete.filter(g => !this.leer.has(g));
      if (!offen.length) break;
      this.reihe = this.reihe.filter(g => !this.leer.has(g));
      if (!this.reihe.length) this.reihe = offen.map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      const g = this.reihe[0];
      try {
        const t = await this.ziehe(g, v);
        if (!t) continue;
        const [x, y] = waehle(t.punkte), r = v < 25 ? 0.0012 : 0.003;
        const box = [x - r, y - r * 0.65, x + r, y + r * 0.65].map(n => +n.toFixed(5));
        const mindest = v < 20 ? 400 : v < 35 ? 60 : 0;
        const l = (await this.quelle.suche(box, t.pano)).filter(b => !this.tot.has(new URL(b.klein).host) && imGebiet(b.ort, g) && (!t.pano || b.pano) &&
          !this.gezogen.some(a => a.id === b.id || abstand(a.ort, b.ort) < mindest));
        if (!l.length) { if (v < 25 || this.tot.size) this.taub.add(t.id); continue; }
        let b = null;
        for (const k of l.sort((a, c) => c.pano - a.pano || Math.random() - 0.5).slice(0, 6)) if (v >= 75 || !await this.meide(k)) { b = k; break; }
        if (!b) { this.taub.add(t.id); continue; }
        // Bilder liegen auf vielen, teils privaten Servern: ausgefallene für dieses Spiel meiden
        if (!await this.pruefe(b)) { this.tot.add(new URL(b.klein).host); continue; }
        this.gezogen.push(b); this.reihe.shift();
        return b;
      } catch (e) {
        if (e.message === 'keine') { this.leer.add(g); this.status(g); }
        else if (++netz > 4) throw e;
        else await new Promise(r => setTimeout(r, 700 * netz));
      }
    }
    throw new Error(this.tot.size ? 'server' : 'keine');
  }
}
