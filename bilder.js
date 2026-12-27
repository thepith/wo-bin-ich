// Bildquellen: Panoramax (ohne Schlüssel) und Mapillary (kostenloser Schlüssel)
import { imGebiet, zufallspunkt, kachel, kacheln, liesKachel, abstand, aufAutobahn } from './kern.js?v=202612271418';

const PX = 'https://api.panoramax.xyz/api', MG = 'https://graph.mapillary.com';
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
  if (r.status === 401 || r.status === 403 || (r.status === 400 && url.startsWith(MG))) throw new Error('schluessel');
  if (!r.ok) throw new Error('netz');
  return r[art]();
}

// Straßen aus den Vektorkarten von OpenStreetMap; VersaTiles bietet dasselbe Format als Ersatz
const STRASSEN = [([z, x, y]) => `https://vector.openstreetmap.org/shortbread_v1/${z}/${x}/${y}.mvt`,
  ([z, x, y]) => `https://tiles.versatiles.org/tiles/osm/${z}/${x}/${y}`];
const strassen = new Map();
export async function autobahn(b) {
  const k = [14, ...kachel(b.ort, 14)], id = k.join('/');
  if (!strassen.has(id)) strassen.set(id, hole(STRASSEN[0](k), 'arrayBuffer').catch(() => hole(STRASSEN[1](k), 'arrayBuffer'))
    .then(p => liesKachel(p, ...k).streets || []));
  try { return aufAutobahn(b.ort, await strassen.get(id)); }
  catch { strassen.delete(id); return false; } // ohne Straßendaten lieber weiterspielen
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

export function mapillary(schluessel) {
  const t = encodeURIComponent(schluessel);
  const felder = 'id,geometry,computed_geometry,is_pano,compass_angle,computed_compass_angle,sequence,thumb_256_url,thumb_2048_url,thumb_original_url,creator';
  const bild = f => ({
    id: f.id, ort: (f.computed_geometry || f.geometry).coordinates.slice(0, 2), pano: !!f.is_pano,
    klein: f.thumb_2048_url, gross: f.thumb_original_url || f.thumb_2048_url, mini: f.thumb_256_url,
    richtung: f.computed_compass_angle ?? f.compass_angle ?? 0,
    urheber: `${f.creator?.username || 'unbekannt'} / Mapillary`, lizenz: 'CC-BY-SA-4.0',
    seite: `https://www.mapillary.com/app/?pKey=${f.id}`, folge: f.sequence,
  });
  const folgen = {};
  return {
    name: 'Mapillary', zoom: 12, schicht: 'sequence', gitter: false,
    kachelUrl: ([z, x, y]) => `https://tiles.mapillary.com/maps/vtp/mly1_public/2/${z}/${x}/${y}?access_token=${t}`,
    istPano: e => e.is_pano === true,
    suche: async (b, pano) => ((await hole(`${MG}/images?access_token=${t}&fields=${felder}&bbox=${b.join(',')}&limit=20${pano ? '&is_pano=true' : ''}`)).data || []).filter(f => f.thumb_2048_url).map(bild),
    lade: async id => bild(await hole(`${MG}/${id}?access_token=${t}&fields=${felder}`)),
    nachbarn: async b => {
      const ids = folgen[b.folge] ||= ((await hole(`${MG}/image_ids?access_token=${t}&sequence_id=${b.folge}`)).data || []).map(i => i.id);
      const i = ids.indexOf(b.id);
      return i < 0 ? {} : { zurueck: ids[i - 1] || null, vor: ids[i + 1] || null };
    },
  };
}

// Sucht zufällige Bilder. Jedes gewählte Gebiet kommt gleich oft dran.
export class Sucher {
  constructor(quelle, gebiete, runden, status = () => {}, pruefe = async () => true, meide = async () => false) {
    Object.assign(this, { quelle, gebiete, runden, status, pruefe, meide, tot: new Set(), speicher: new Map(), lager: new Map(), reihe: [], leer: new Set(), gezogen: [] });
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

  // Punkte mit Bildern, gebündelt in Felder von rund 700 m, damit dichte Orte nicht alles dominieren
  buendel(schichten, g) {
    const pano = new Map(), alle = new Map();
    for (const s of schichten) for (const f of s[this.quelle.schicht] || []) {
      const p = this.quelle.istPano(f.eig);
      for (const pt of f.punkte) {
        if (!imGebiet(pt, g)) continue;
        const k = Math.floor(pt[0] / 0.01) + ':' + Math.floor(pt[1] / 0.0065);
        for (const m of p ? [pano, alle] : [alle]) { if (!m.has(k)) m.set(k, []); m.get(k).push(pt); }
      }
    }
    return { pano: [...pano.values()], alle: [...alle.values()] };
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
    if (liste.length <= 16) {
      const b = this.buendel(await Promise.all(liste.map(k => this.kachel(k))), g);
      return { fest: b, nurPano: b.pano.length >= Math.max(6, this.runden) };
    }
    if (!q.gitter) return {};
    const grob = [];
    for (const s of await Promise.all(kacheln(g.bbox, 6).map(k => this.kachel(k))))
      for (const f of s.grid || []) if (f.punkte.length && imGebiet(f.punkte[0], g)) grob.push(f);
    const mit360 = grob.filter(f => f.eig.nb_360_pictures > 0), nurPano = mit360.length >= Math.max(6, this.runden);
    return { zellen: (nurPano ? mit360 : grob).map(f => f.punkte[0]), nurPano };
  }

  // Liefert { feld, pano } oder null; wirft 'keine', wenn das Gebiet nichts hergibt
  async ziehe(g, versuch) {
    const v = { ...await this.vorrat(g) };
    if (this.tot.size && versuch >= 20) v.nurPano = false; // 360°-Bilder liegen auf einem ausgefallenen Server
    if (v.fest) {
      const l = v.nurPano ? v.fest.pano : v.fest.alle;
      if (!l.length) throw new Error('keine');
      return { feld: waehle(l), pano: v.nurPano };
    }
    const pt = v.zellen?.length ? waehle(v.zellen) : zufallspunkt(g);
    const b = this.buendel([await this.kachel([this.quelle.zoom, ...kachel(pt, this.quelle.zoom)])], g);
    const nurPano = v.zellen?.length ? v.nurPano : versuch < 12;
    const l = nurPano ? b.pano : b.alle;
    if (!l.length) return null;
    const nah = l.filter(f => abstand(f[0], pt) < 12000);
    return { feld: waehle(nah.length ? nah : l), pano: nurPano };
  }

  async naechstes() {
    let netz = 0;
    for (let v = 0; v < 60; v++) {
      const offen = this.gebiete.filter(g => !this.leer.has(g));
      if (!offen.length) break;
      this.reihe = this.reihe.filter(g => !this.leer.has(g));
      if (!this.reihe.length) this.reihe = offen.map(g => [Math.random(), g]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
      const g = this.reihe[0];
      try {
        const t = await this.ziehe(g, v);
        if (!t) continue;
        const [x, y] = waehle(t.feld), r = v < 25 ? 0.0012 : 0.003;
        const box = [x - r, y - r * 0.65, x + r, y + r * 0.65].map(n => +n.toFixed(5));
        const mindest = v < 20 ? 400 : v < 35 ? 60 : 0;
        const l = (await this.quelle.suche(box, t.pano)).filter(b => !this.tot.has(new URL(b.klein).host) && imGebiet(b.ort, g) && (!t.pano || b.pano) &&
          !this.gezogen.some(a => a.id === b.id || abstand(a.ort, b.ort) < mindest));
        if (!l.length) continue;
        let b = null;
        for (const k of l.sort(() => Math.random() - 0.5).slice(0, 6)) if (v >= 50 || !await this.meide(k)) { b = k; break; }
        if (!b) continue;
        // Bilder liegen auf vielen, teils privaten Servern: ausgefallene für dieses Spiel meiden
        if (!await this.pruefe(b)) { this.tot.add(new URL(b.klein).host); continue; }
        this.gezogen.push(b); this.reihe.shift();
        return b;
      } catch (e) {
        if (e.message === 'keine') { this.leer.add(g); this.status(g); }
        else if (e.message === 'schluessel' || ++netz > 4) throw e;
        else await new Promise(r => setTimeout(r, 700 * netz));
      }
    }
    throw new Error(this.tot.size ? 'server' : 'keine');
  }
}
