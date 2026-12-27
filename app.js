import { abstand, rahmen, kreisRahmen, gesamtRahmen, punkte, besteUndSchlechteste } from './kern.js?v=202612271508';
import { panoramax, autobahn, Sucher, StreetView } from './bilder.js?v=202612271508';
import { Rundblick, ladeBild } from './rundblick.js?v=202612271508';

const L = window.L, $ = id => document.getElementById(id);
const RADIEN = [1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 75, 100, 150];
const zahl = new Intl.NumberFormat('de-DE');
const meter = m => m < 1000 ? `${Math.round(m)} m` : `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: m < 1e5 ? 1 : 0 }).format(m / 1000)} km`;
const el = (art, text, klasse) => { const e = document.createElement(art); if (text != null) e.textContent = text; if (klasse) e.className = klasse; return e; };

// ---------- Einstellungen ----------
const merk = { gebiete: [], runden: 5, km: 10, quelle: 'google', gesehen: [] };
try { Object.assign(merk, JSON.parse(localStorage.getItem('wobinich') || '{}')); } catch { /* ohne Speicher spielbar */ }
let alle = [], gewaehlt = [];
const sichere = () => {
  merk.gebiete = gewaehlt.map(g => g.mitte ? { mitte: g.mitte, km: g.km } : { n: g.n, t: g.t });
  try { localStorage.setItem('wobinich', JSON.stringify(merk)); } catch { /* siehe oben */ }
};
const kreis = (mitte, km) => ({ n: `${km} km Umkreis`, t: 'Umkreis', mitte, km, bbox: kreisRahmen(mitte, km) });
const spielgebiete = () => gewaehlt.length ? gewaehlt : alle.slice(0, 1);
const gebietsname = () => spielgebiete().map(g => g.n).join(' + ');

// ---------- Karten ----------
function neueKarte(id) {
  const m = L.map(id, { zoomControl: false, worldCopyJump: true }).setView([51.2, 10.3], 5);
  m.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
  L.control.zoom({ position: 'topright', zoomInTitle: 'Vergrößern', zoomOutTitle: 'Verkleinern' }).addTo(m);
  return m;
}
const umriss = (g, fuellung) => {
  const stil = { color: '#161616', weight: 2, fillColor: '#ffcc00', fillOpacity: fuellung, interactive: false };
  return g.mitte ? L.circle([g.mitte[1], g.mitte[0]], { ...stil, radius: g.km * 1000 })
    : L.polygon(g.p.map(p => p.map(r => r.map(([x, y]) => [y, x]))), stil);
};
const grenzen = l => { const b = gesamtRahmen(l); return [[b[1], b[0]], [b[3], b[2]]]; };
const nadel = (ort, text, ziel) => L.marker(ort, { icon: L.divIcon({ className: '', html: `<div class="nadel${ziel ? ' ziel' : ''}">${text}</div>`, iconSize: [30, 30] }), interactive: false, keyboard: false });

// ---------- Startseite ----------
let vorschau, vorschauLage, punktModus = false;
function zeigeWahl(passe = true) {
  $('wahl').replaceChildren(...gewaehlt.map(g => {
    const b = el('button', g.n); b.type = 'button'; b.setAttribute('aria-label', `${g.n} entfernen`);
    b.onclick = () => { gewaehlt = gewaehlt.filter(x => x !== g); zeigeWahl(); };
    return b;
  }));
  if (!gewaehlt.length) $('wahl').append(el('p', 'Nichts gewählt: Du spielst in ganz Deutschland.'));
  vorschauLage.clearLayers();
  for (const g of spielgebiete()) umriss(g, 0.35).addTo(vorschauLage);
  if (passe) vorschau.fitBounds(grenzen(spielgebiete()), { padding: [14, 14], animate: false });
  const k = gewaehlt.some(g => g.mitte);
  $('umkreis').hidden = !(k || punktModus);
  $('radiuswert').textContent = `${merk.km} km`;
  $('punkt').setAttribute('aria-pressed', punktModus);
  $('punkt').textContent = punktModus ? 'Tippe auf die Karte' : k ? 'Weiteren Punkt setzen' : 'Punkt mit Umkreis setzen';
  $('fehler').hidden = true;
  sichere();
}
const glatt = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
function suche() {
  const q = glatt($('suche').value), box = $('treffer');
  box.hidden = !q; $('suche').setAttribute('aria-expanded', !!q);
  if (!q) return;
  const l = alle.map(g => { const i = (' ' + g.such).indexOf(' ' + q); return [i < 0 ? (g.such.includes(q) ? 99 : -1) : i, g]; })
    .filter(e => e[0] >= 0 && !gewaehlt.includes(e[1])).sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length).slice(0, 6);
  box.replaceChildren(...l.map(([, g]) => {
    const b = el('button', g.n); b.type = 'button'; b.append(el('span', g.t));
    b.onclick = () => { gewaehlt.push(g); $('suche').value = ''; suche(); zeigeWahl(); };
    return b;
  }));
  if (!l.length) box.append(el('p', 'Kein Gebiet gefunden.'));
}
$('suche').oninput = suche;
$('suche').onkeydown = e => { if (e.key === 'Enter') $('treffer').querySelector('button')?.click(); };
$('punkt').onclick = () => { punktModus = !punktModus; zeigeWahl(false); };
$('radius').oninput = e => {
  merk.km = RADIEN[e.target.value];
  // Der Regler ändert den zuletzt gesetzten Punkt
  const i = gewaehlt.findLastIndex(g => g.mitte);
  if (i >= 0 && !punktModus) gewaehlt[i] = kreis(gewaehlt[i].mitte, merk.km);
  zeigeWahl(!punktModus);
};
function zeigeRunden(d = 0) {
  merk.runden = Math.max(1, Math.min(20, merk.runden + d));
  $('runden').textContent = merk.runden; $('weniger').disabled = merk.runden === 1; $('mehr').disabled = merk.runden === 20;
  sichere();
}
$('weniger').onclick = () => zeigeRunden(-1);
$('mehr').onclick = () => zeigeRunden(1);
const quellen = [...document.querySelectorAll('[data-quelle]')];
const zeigeQuelle = () => {
  for (const b of quellen) b.setAttribute('aria-pressed', b.dataset.quelle === merk.quelle);
  $('qtext').textContent = merk.quelle === 'google' ? 'Fast überall Bilder. Bleibt eines schwarz, tippe auf „Anderes Bild“.'
    : 'Von Panoramax. Um Ulm viele, in manchen Kreisen nur wenige Bilder.';
};
for (const b of quellen) b.onclick = () => { merk.quelle = b.dataset.quelle; zeigeQuelle(); $('fehler').hidden = true; sichere(); };

const seite = id => { for (const s of ['start', 'spiel', 'schluss']) $(s).hidden = s !== id; scrollTo(0, 0); };

// ---------- Spiel ----------
let rund, karte, kartenLage, tippNadel, spiel = null;
const FEHLER = {
  keine: () => merk.quelle === 'google' ? 'In diesem Gebiet gibt es keine passende Straße. Wähle ein größeres Gebiet.' : 'In diesem Gebiet gibt es zu wenige freie Bilder. Wähle Street View oder ein größeres Gebiet.',
  server: () => 'Die Server mit den Bildern aus diesem Gebiet sind gerade nicht erreichbar. Versuche es später noch einmal oder wähle Street View.',
  netz: () => 'Die Bildquelle antwortet nicht. Prüfe deine Verbindung und versuche es noch einmal.',
};

function starte() {
  const gebiete = spielgebiete(), b = gesamtRahmen(gebiete);
  punktModus = false;
  spiel = { gebiete, name: gebietsname(), weite: abstand([b[0], b[1]], [b[2], b[3]]), anzahl: merk.runden, runden: [], leer: [] };
  const google = merk.quelle === 'google';
  $('spiel').classList.toggle('sv', google);
  spiel.sucher = google ? new StreetView(gebiete, merk.runden, merk.gesehen) : new Sucher(panoramax(), gebiete, merk.runden, g => spiel?.leer.push(g.n),
    b => ladeBild(b.klein, b.pano, 12000).catch(() => ladeBild(b.klein, false, 12000)).then(() => true, () => false), autobahn, merk.gesehen);
  spiel.naechstes = holeBild(spiel);
  seite('spiel');
  rund ||= new Rundblick($('rund'), $('foto'), $('google'));
  if (!karte) {
    karte = neueKarte('karte'); kartenLage = L.layerGroup().addTo(karte);
    karte.on('click', e => {
      if (!spiel?.bild || spiel.geraten) return;
      const o = e.latlng.wrap();
      spiel.tipp = [o.lng, o.lat];
      if (tippNadel) tippNadel.setLatLng(o); else tippNadel = nadel(o, '').addTo(kartenLage);
      $('raten').disabled = false; $('raten').textContent = 'Hier ist es';
    });
    new ResizeObserver(() => karte.invalidateSize({ pan: false })).observe($('karte'));
  }
  runde();
}
const holeBild = s => { const p = s.sucher.naechstes(); p.catch(() => {}); return p; };

async function runde() {
  const s = spiel;
  Object.assign(s, { bild: null, tipp: null, geraten: false });
  tippNadel = null; kartenLage.clearLayers();
  s.gebiete.forEach(g => umriss(g, 0.06).addTo(kartenLage));
  $('blatt').className = ''; $('tipp').hidden = false; $('ergebnis').hidden = true;
  $('raten').disabled = true; $('raten').textContent = 'Tippe auf die Karte';
  $('rnr').textContent = `Runde ${s.runden.length + 1} von ${s.anzahl}`; $('rgebiet').textContent = s.name;
  $('laden').hidden = false; $('laden').textContent = 'Suche ein Bild …';
  $('urheber').textContent = ''; $('anfang').hidden = true; $('anderes').hidden = false;
  for (const b of $('fuss').querySelectorAll('button')) b.disabled = true;
  requestAnimationFrame(() => { karte.invalidateSize({ pan: false }); karte.fitBounds(grenzen(s.gebiete), { padding: [10, 10], animate: false }); });
  try {
    for (let v = 0; ; v++) {
      const b = await s.naechstes;
      if (spiel !== s) return;
      s.naechstes = s.runden.length + 1 < s.anzahl || v ? holeBild(s) : null;
      try { await rund.zeige(b); if (spiel !== s) return; s.bild = s.jetzt = b; merk.gesehen = [...merk.gesehen, b.ort].slice(-150); sichere(); break; }
      catch { if (v > 4) throw new Error('netz'); s.naechstes ||= holeBild(s); }
    }
  } catch (e) {
    if (spiel !== s) return;
    if (s.runden.length) { s.abbruch = (FEHLER[e.message] || FEHLER.netz)(); return auswertung(); }
    spiel = null; seite('start'); vorschau.invalidateSize();
    $('fehler').textContent = (FEHLER[e.message] || FEHLER.netz)(); $('fehler').hidden = false;
    $('fehler').scrollIntoView({ block: 'center' });
    return;
  }
  $('laden').hidden = true;
  $('aufkarte').disabled = $('anderes').disabled = false;
  zeigeSchritt(s);
}

function zeigeSchritt(s) {
  const b = s.jetzt;
  $('urheber').textContent = b.urheber && `© ${b.urheber}${b.lizenz ? ', ' + b.lizenz : ''}`;
  $('anfang').hidden = b.id === s.bild.id; $('anfang').disabled = false; $('anderes').hidden = !$('anfang').hidden;
  if (b.google) { $('anfang').hidden = false; return; }
  $('vor').disabled = !b.vor; $('zurueck').disabled = !b.zurueck;
}
async function schritt(ziel) {
  const s = spiel;
  if (!s?.bild || s.laeuft) return;
  s.laeuft = true; $('vor').disabled = $('zurueck').disabled = true;
  const start = s.bild;
  try {
    const b = typeof ziel === 'string' ? await s.sucher.quelle.lade(ziel) : ziel;
    if (spiel === s && s.bild === start && await rund.zeige(b, true)) s.jetzt = b;
  } catch { /* beim bisherigen Bild bleiben */ }
  s.laeuft = false;
  if (spiel === s && s.bild === start) zeigeSchritt(s);
}
$('vor').onclick = () => schritt(spiel.jetzt.vor);
$('zurueck').onclick = () => schritt(spiel.jetzt.zurueck);
$('anfang').onclick = () => schritt(spiel.bild);
$('anderes').onclick = () => { spiel.naechstes ||= holeBild(spiel); runde(); };
$('aufkarte').onclick = () => $('blatt').classList.add('offen');
$('zubild').onclick = () => $('blatt').classList.remove('offen');

$('raten').onclick = () => {
  const s = spiel, b = s.bild;
  if (!s.tipp || s.geraten) return;
  s.geraten = true;
  const m = abstand(s.tipp, b.ort), p = punkte(m, s.weite);
  s.runden.push({ meter: m, punkte: p, tipp: s.tipp, ort: b.ort, mini: b.mini, google: b.google, seite: b.seite });
  const a = [s.tipp[1], s.tipp[0]], z = [b.ort[1], b.ort[0]];
  L.polyline([a, z], { color: '#161616', weight: 3, dashArray: '6 7', interactive: false }).addTo(kartenLage);
  nadel(z, '★', true).addTo(kartenLage);
  $('blatt').className = 'offen fertig'; $('tipp').hidden = true; $('ergebnis').hidden = false;
  $('abstand').textContent = `${meter(m)} daneben`; $('pkt').textContent = `${zahl.format(p)} von 5.000 Punkten`;
  $('ansehen').href = b.seite; $('ansehen').textContent = b.google ? 'In Google Maps' : 'Bild im Original';
  $('weiter').textContent = s.runden.length < s.anzahl ? 'Nächste Runde' : 'Zur Auswertung';
  setTimeout(() => { karte.invalidateSize({ pan: false }); karte.fitBounds([a, z], { padding: [50, 50], maxZoom: 16, animate: false }); }, 60);
  $('weiter').focus({ preventScroll: true });
};
$('weiter').onclick = () => spiel.runden.length < spiel.anzahl ? runde() : auswertung();
$('ende').onclick = () => {
  if (spiel.runden.length) { if (confirm('Spiel beenden und die gespielten Runden auswerten?')) auswertung(); }
  else { spiel = null; seite('start'); vorschau.invalidateSize(); }
};

// ---------- Auswertung ----------
let uebersicht, uebersichtLage;
function auswertung() {
  const s = spiel, r = s.runden; spiel = null;
  seite('schluss');
  $('summe').textContent = `${zahl.format(r.reduce((a, x) => a + x.punkte, 0))} Punkte`;
  $('schnitt').textContent = `${s.name}: ${r.length} ${r.length === 1 ? 'Runde' : 'Runden'}, im Schnitt ${meter(r.reduce((a, x) => a + x.meter, 0) / r.length)} daneben.` +
    (s.leer.length ? ` Ohne Bilder: ${s.leer.join(', ')}.` : '') + (s.abbruch ? ` Früher beendet: ${s.abbruch}` : '');
  const { beste, schlechteste } = besteUndSchlechteste(r);
  $('extreme').replaceChildren(...(r.length > 1 ? [[beste, 'Am besten geraten', 'gut'], [schlechteste, 'Am schlechtesten geraten', 'schlecht']] : []).map(([i, titel, k]) => {
    const d = el('div', null, `extrem ${k}`), img = new Image(), t = el('div');
    if (r[i].mini) img.src = r[i].mini; img.alt = `Bild aus Runde ${i + 1}`;
    t.append(el('h2', titel), el('b', `Runde ${i + 1}`), el('span', `${meter(r[i].meter)} daneben`));
    if (r[i].mini) d.append(img); else d.classList.add('ohne');
    d.append(t); return d;
  }));
  $('liste').replaceChildren(...r.map((x, i) => {
    const li = el('li', null, r.length < 2 ? '' : i === beste ? 'gut' : i === schlechteste ? 'schlecht' : ''), a = el('a', x.google ? 'Street View' : 'Bild'), mitte = el('span', `${meter(x.meter)} `);
    a.href = x.seite; a.target = '_blank'; a.rel = 'noopener';
    mitte.append(a);
    li.append(el(li.className ? 'em' : 'span', `${i + 1}.`), mitte, el('span', `${zahl.format(x.punkte)} Punkte`)); return li;
  }));
  if (!uebersicht) { uebersicht = neueKarte('uebersicht'); uebersichtLage = L.layerGroup().addTo(uebersicht); }
  uebersichtLage.clearLayers(); uebersicht.invalidateSize();
  s.gebiete.forEach(g => umriss(g, 0.06).addTo(uebersichtLage));
  const ecken = [];
  r.forEach((x, i) => {
    const a = [x.tipp[1], x.tipp[0]], z = [x.ort[1], x.ort[0]]; ecken.push(a, z);
    L.polyline([a, z], { color: '#161616', weight: 2, dashArray: '5 6', interactive: false }).addTo(uebersichtLage);
    nadel(a, i + 1).addTo(uebersichtLage); nadel(z, i + 1, true).addTo(uebersichtLage);
  });
  uebersicht.fitBounds(ecken, { padding: [30, 30], maxZoom: 15, animate: false });
  $('summe').focus({ preventScroll: true });
}
$('nochmal').onclick = starte;
$('aendern').onclick = () => { seite('start'); vorschau.invalidateSize(); zeigeWahl(); };
$('los').onclick = starte;

// ---------- Los geht's ----------
async function beginn() {
  $('los').disabled = true;
  try {
    const r = await fetch('data/gebiete.json?v=202612271508');
    if (!r.ok) throw 0;
    alle = await r.json();
  } catch { $('fehler').textContent = 'Die Gebiete konnten nicht geladen werden. Lade die Seite neu.'; $('fehler').hidden = false; return; }
  for (const g of alle) { g.bbox = rahmen(g.p); g.such = glatt(`${g.n} ${g.a || ''}`); }
  gewaehlt = merk.gebiete.map(m => m.mitte ? kreis(m.mitte, m.km) : alle.find(g => g.n === m.n && g.t === m.t)).filter(Boolean);
  vorschau = neueKarte('vorschau'); vorschauLage = L.layerGroup().addTo(vorschau);
  vorschau.on('click', e => {
    if (!punktModus) return;
    const o = e.latlng.wrap();
    gewaehlt.push(kreis([+o.lng.toFixed(5), +o.lat.toFixed(5)], merk.km)); punktModus = false; zeigeWahl();
  });
  $('radius').value = Math.max(0, RADIEN.indexOf(merk.km));
  zeigeQuelle(); zeigeRunden(); zeigeWahl();
  $('los').disabled = false;
}
beginn();
