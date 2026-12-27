import { abstand, rahmen, kreisRahmen, gesamtRahmen, punkte, besteUndSchlechteste } from './kern.js?v=202612271539';
import { StreetView } from './bilder.js?v=202612271539';

const L = window.L, $ = id => document.getElementById(id);
const RADIEN = [1, 2, 3, 5, 7, 10, 15, 20, 30, 40, 50, 75, 100, 150];
const ZEITEN = [10, 15, 20, 30, 45, 60, 90, 120, 180, 300]; // Sekunden je Runde
const zahl = new Intl.NumberFormat('de-DE');
const meter = m => m < 1000 ? `${Math.round(m)} m` : `${new Intl.NumberFormat('de-DE', { maximumFractionDigits: m < 1e5 ? 1 : 0 }).format(m / 1000)} km`;
const dauer = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const el = (art, text, klasse) => { const e = document.createElement(art); if (text != null) e.textContent = text; if (klasse) e.className = klasse; return e; };

// ---------- Einstellungen ----------
const merk = { gebiete: [], runden: 5, km: 10, zeit: 30, gesehen: [] };
try { Object.assign(merk, JSON.parse(localStorage.getItem('wobinich') || '{}')); } catch { /* ohne Speicher spielbar */ }
let alle = [], gewaehlt = [];
const sichere = () => {
  merk.gebiete = gewaehlt.map(g => g.mitte ? { mitte: g.mitte, km: g.km, hier: g.hier } : { n: g.n, t: g.t });
  try { localStorage.setItem('wobinich', JSON.stringify(merk)); } catch { /* siehe oben */ }
};
// hier: Kreis um den eigenen Standort, davon gibt es höchstens einen
const kreis = (mitte, km, hier) => ({ n: hier ? `${km} km um mich` : `${km} km Umkreis`, t: 'Umkreis', mitte, km, hier, bbox: kreisRahmen(mitte, km) });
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
const nadel = (ort, text, ziel, tippbar = false) => L.marker(ort, { icon: L.divIcon({ className: '', html: `<div class="nadel${ziel ? ' ziel' : ''}">${text}</div>`, iconSize: [30, 30] }), interactive: tippbar, keyboard: tippbar, zIndexOffset: tippbar ? 1000 : 0, title: tippbar ? `Runde ${text}` : '' });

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
  if (i >= 0 && !punktModus) gewaehlt[i] = kreis(gewaehlt[i].mitte, merk.km, gewaehlt[i].hier);
  zeigeWahl(!punktModus);
};
function zeigeRunden(d = 0) {
  merk.runden = Math.max(1, Math.min(20, merk.runden + d));
  $('runden').textContent = merk.runden; $('weniger').disabled = merk.runden === 1; $('mehr').disabled = merk.runden === 20;
  sichere();
}
$('weniger').onclick = () => zeigeRunden(-1);
$('mehr').onclick = () => zeigeRunden(1);
function zeigeZeit(d = 0) {
  const i = Math.max(0, Math.min(ZEITEN.length - 1, Math.max(0, ZEITEN.indexOf(merk.zeit)) + d));
  merk.zeit = ZEITEN[i];
  $('zeitwahl').textContent = `${dauer(merk.zeit)}`; $('kuerzer').disabled = !i; $('laenger').disabled = i === ZEITEN.length - 1;
  sichere();
}
$('kuerzer').onclick = () => zeigeZeit(-1);
$('laenger').onclick = () => zeigeZeit(1);

function standort(knopf) {
  const meldung = t => { $('fehler').textContent = t; $('fehler').hidden = false; };
  if (!navigator.geolocation) return meldung('Dieser Browser kann deinen Standort nicht bestimmen.');
  knopf.disabled = true; knopf.textContent = 'Suche Standort …';
  const fertig = () => { knopf.disabled = false; knopf.textContent = 'Mein Standort'; };
  navigator.geolocation.getCurrentPosition(({ coords: c }) => {
    fertig();
    gewaehlt = [...gewaehlt.filter(g => !g.hier), kreis([+c.longitude.toFixed(5), +c.latitude.toFixed(5)], merk.km, true)];
    punktModus = false; zeigeWahl(false);
    vorschau.fitBounds(grenzen(gewaehlt.slice(-1)), { padding: [14, 14], animate: false });
  }, e => {
    fertig();
    meldung(e.code === 1 ? 'Der Standort ist für diese Seite nicht freigegeben. Erlaube ihn in den Einstellungen deines Browsers.' : 'Dein Standort wurde nicht gefunden. Versuche es noch einmal.');
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
}
const seite = id => { for (const s of ['start', 'spiel', 'schluss']) $(s).hidden = s !== id; scrollTo(0, 0); };

// ---------- Spiel ----------
let karte, kartenLage, tippNadel, spiel = null;
const FEHLER = {
  keine: 'In diesem Gebiet gibt es keine passende Straße. Wähle ein größeres Gebiet.',
  netz: 'Die Straßendaten laden nicht. Prüfe deine Verbindung und versuche es noch einmal.',
};

function starte() {
  const gebiete = spielgebiete(), b = gesamtRahmen(gebiete);
  punktModus = false;
  spiel = { gebiete, name: gebietsname(), weite: abstand([b[0], b[1]], [b[2], b[3]]), anzahl: merk.runden, zeit: merk.zeit, runden: [] };
  spiel.sucher = new StreetView(gebiete, merk.runden, merk.gesehen);
  spiel.naechstes = holeBild(spiel);
  seite('spiel');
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
// Countdown je Runde: startet, sobald das Bild da ist, und beginnt bei einem neuen Bild von vorn
let uhrStart = 0, uhrTakt = 0;
const sekunden = () => uhrStart ? (Date.now() - uhrStart) / 1000 : 0;
function zeigeUhr() {
  const rest = Math.max(0, (spiel?.zeit || 0) - sekunden());
  $('zeit').textContent = dauer(Math.ceil(rest)); $('zeit').className = rest <= 10 ? 'knapp' : '';
  if (!rest && uhrStart && spiel?.bild && !spiel.geraten) aufloesen(true);
}
function uhr(an) {
  clearInterval(uhrTakt);
  if (an) { uhrStart = Date.now(); clearInterval(uhrTakt); uhrTakt = setInterval(zeigeUhr, 250); }
  else if (an === null) uhrStart = 0;
  zeigeUhr();
}
const holeBild = s => { const p = s.sucher.naechstes(); p.catch(() => {}); return p; };

async function runde() {
  const s = spiel;
  uhr(null);
  Object.assign(s, { bild: null, tipp: null, geraten: false });
  tippNadel = null; kartenLage.clearLayers();
  s.gebiete.forEach(g => umriss(g, 0.06).addTo(kartenLage));
  $('blatt').className = ''; $('tipp').hidden = false; $('ergebnis').hidden = true;
  $('raten').disabled = true; $('raten').textContent = 'Tippe auf die Karte';
  $('rnr').textContent = `Runde ${s.runden.length + 1} von ${s.anzahl}`; $('rgebiet').textContent = s.name;
  $('laden').hidden = false; $('ladetext').textContent = 'Suche ein Bild …';
  for (const b of $('fuss').querySelectorAll('button')) b.disabled = true;
  requestAnimationFrame(() => { karte.invalidateSize({ pan: false }); karte.fitBounds(grenzen(s.gebiete), { padding: [10, 10], animate: false }); });
  try {
    const b = await s.naechstes;
    if (spiel !== s) return;
    s.naechstes = s.runden.length + 1 < s.anzahl ? holeBild(s) : null;
    await zeigeBild(b);
    if (spiel !== s) return;
    s.bild = b; merk.gesehen = [...merk.gesehen, b.ort].slice(-150); sichere();
  } catch (e) {
    if (spiel !== s) return;
    if (s.runden.length) { s.abbruch = (FEHLER[e.message] || FEHLER.netz); return auswertung(); }
    spiel = null; seite('start'); vorschau.invalidateSize();
    $('fehler').textContent = (FEHLER[e.message] || FEHLER.netz); $('fehler').hidden = false;
    $('fehler').scrollIntoView({ block: 'center' });
    return;
  }
  $('laden').hidden = true;
  uhr(true);
  for (const b of $('fuss').querySelectorAll('button')) b.disabled = false;
}

// Jedes Mal ein neuer iframe, damit die Zurück-Taste nicht durch alte Bilder läuft
function zeigeBild(b) {
  const f = document.createElement('iframe');
  f.title = 'Google Street View'; f.allow = 'accelerometer; gyroscope'; f.src = b.rahmen;
  $('google').replaceChildren(f);
  return new Promise(ja => { f.onload = ja; setTimeout(ja, 8000); });
}
$('anfang').onclick = () => zeigeBild(spiel.bild);
$('anderes').onclick = () => { spiel.naechstes ||= holeBild(spiel); runde(); };
$('aufkarte').onclick = () => $('blatt').classList.add('offen');
$('zubild').onclick = () => $('blatt').classList.remove('offen');

// abgelaufen: Zeit vorbei, 0 Punkte, auch wenn schon eine Stelle markiert war
function aufloesen(abgelaufen) {
  const s = spiel, b = s.bild;
  if (!b || s.geraten || (!abgelaufen && !s.tipp)) return;
  s.geraten = true;
  const zeit = Math.min(sekunden(), s.zeit), tipp = abgelaufen ? null : s.tipp;
  clearInterval(uhrTakt);
  const m = tipp ? abstand(tipp, b.ort) : Infinity, p = tipp ? punkte(m, s.weite) : 0;
  s.runden.push({ zeit, meter: m, punkte: p, tipp, ort: b.ort, seite: b.seite });
  const z = [b.ort[1], b.ort[0]], a = tipp ? [tipp[1], tipp[0]] : z;
  if (tipp) L.polyline([a, z], { color: '#161616', weight: 3, dashArray: '6 7', interactive: false }).addTo(kartenLage);
  else if (tippNadel) { tippNadel.remove(); tippNadel = null; }
  nadel(z, '★', true).addTo(kartenLage);
  $('blatt').className = 'offen fertig'; $('tipp').hidden = true; $('ergebnis').hidden = false;
  $('abstand').textContent = tipp ? `${meter(m)} daneben` : 'Zeit abgelaufen';
  $('pkt').textContent = tipp ? `${zahl.format(p)} von 5.000 Punkten, ${dauer(zeit)} min` : '0 von 5.000 Punkten';
  $('ansehen').href = b.seite;
  $('weiter').textContent = s.runden.length < s.anzahl ? 'Nächste Runde' : 'Zur Auswertung';
  setTimeout(() => { karte.invalidateSize({ pan: false }); karte.fitBounds([a, z], { padding: [50, 50], maxZoom: tipp ? 16 : 12, animate: false }); }, 60);
  $('weiter').focus({ preventScroll: true });
}
$('raten').onclick = () => aufloesen(false);
$('weiter').onclick = () => spiel.runden.length < spiel.anzahl ? runde() : auswertung();
$('ende').onclick = () => {
  if (spiel.runden.length) { if (confirm('Spiel beenden und die gespielten Runden auswerten?')) auswertung(); }
  else { uhr(null); spiel = null; seite('start'); vorschau.invalidateSize(); }
};

// ---------- Auswertung ----------
let uebersicht, uebersichtLage;
function auswertung() {
  uhr(null);
  const s = spiel, r = s.runden, mit = r.filter(x => x.tipp); spiel = null;
  const ergebnis = x => x.tipp ? `${meter(x.meter)} daneben, ${dauer(x.zeit)}` : 'Zeit abgelaufen';
  const zuStreetView = (x, text) => { const a = el('a', text, 'sv'); a.href = x.seite; a.target = '_blank'; a.rel = 'noopener'; return a; };
  seite('schluss');
  $('summe').textContent = `${zahl.format(r.reduce((a, x) => a + x.punkte, 0))} Punkte`;
  $('schnitt').textContent = `${s.name}: ${r.length} ${r.length === 1 ? 'Runde' : 'Runden'}, ${mit.length ? `im Schnitt ${meter(mit.reduce((a, x) => a + x.meter, 0) / mit.length)} daneben` : 'nie rechtzeitig geraten'}.` +
    (mit.length && mit.length < r.length ? ` Zeit abgelaufen: ${r.length - mit.length}-mal.` : '') +
    (s.abbruch ? ` Früher beendet: ${s.abbruch}` : '');
  const { beste, schlechteste } = besteUndSchlechteste(r);
  $('extreme').replaceChildren(...(beste !== schlechteste ? [[beste, 'Am besten geraten', 'gut'], [schlechteste, 'Am schlechtesten geraten', 'schlecht']] : []).map(([i, titel, k]) => {
    const d = el('div', null, `extrem ${k}`), t = el('div');
    t.append(el('h2', titel), el('b', `Runde ${i + 1}`), el('p', ergebnis(r[i])), zuStreetView(r[i], 'In Street View ansehen'));
    d.append(t); return d;
  }));
  $('liste').replaceChildren(...r.map((x, i) => {
    const li = el('li', null, beste === schlechteste ? '' : i === beste ? 'gut' : i === schlechteste ? 'schlecht' : ''), mitte = el('div', ergebnis(x));
    mitte.append(zuStreetView(x, 'In Street View ansehen'));
    li.append(el(li.className ? 'em' : 'span', `${i + 1}.`), mitte, el('span', `${zahl.format(x.punkte)} Punkte`)); return li;
  }));
  if (!uebersicht) { uebersicht = neueKarte('uebersicht'); uebersichtLage = L.layerGroup().addTo(uebersicht); }
  uebersichtLage.clearLayers(); uebersicht.invalidateSize();
  s.gebiete.forEach(g => umriss(g, 0.06).addTo(uebersichtLage));
  const ecken = [];
  r.forEach((x, i) => {
    const z = [x.ort[1], x.ort[0]]; ecken.push(z);
    // Die gelben Punkte sind antippbar und führen zu Street View
    const ziel = nadel(z, i + 1, true, true).addTo(uebersichtLage), blase = el('div', `Runde ${i + 1}: ${ergebnis(x)}`);
    blase.append(zuStreetView(x, 'In Street View ansehen')); ziel.bindPopup(blase, { autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [66, 10] });
    if (!x.tipp) return;
    const a = [x.tipp[1], x.tipp[0]]; ecken.push(a);
    L.polyline([a, z], { color: '#161616', weight: 2, dashArray: '5 6', interactive: false }).addTo(uebersichtLage);
    nadel(a, i + 1).addTo(uebersichtLage);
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
    const r = await fetch('data/gebiete.json?v=202612271539');
    if (!r.ok) throw 0;
    alle = await r.json();
  } catch { $('fehler').textContent = 'Die Gebiete konnten nicht geladen werden. Lade die Seite neu.'; $('fehler').hidden = false; return; }
  for (const g of alle) { g.bbox = rahmen(g.p); g.such = glatt(`${g.n} ${g.a || ''}`); }
  gewaehlt = merk.gebiete.map(m => m.mitte ? kreis(m.mitte, m.km, m.hier) : alle.find(g => g.n === m.n && g.t === m.t)).filter(Boolean);
  vorschau = neueKarte('vorschau'); vorschauLage = L.layerGroup().addTo(vorschau);
  vorschau.on('click', e => {
    if (!punktModus) return;
    const o = e.latlng.wrap();
    gewaehlt.push(kreis([+o.lng.toFixed(5), +o.lat.toFixed(5)], merk.km)); punktModus = false; zeigeWahl();
  });
  const hier = L.control({ position: 'bottomleft' });
  hier.onAdd = () => {
    const b = el('button', 'Mein Standort', 'hier'); b.type = 'button';
    L.DomEvent.disableClickPropagation(b); b.onclick = () => standort(b);
    return b;
  };
  hier.addTo(vorschau);
  $('radius').value = Math.max(0, RADIEN.indexOf(merk.km));
  zeigeRunden(); zeigeZeit(); zeigeWahl();
  $('los').disabled = false;
}
beginn();
