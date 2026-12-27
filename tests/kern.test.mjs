import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abstand, rahmen, kreisRahmen, imGebiet, zufallspunkt, punkte, besteUndSchlechteste, kachel, liesKachel, aufAutobahn, flaeche } from '../kern.js';

const alle = JSON.parse(readFileSync(new URL('../data/gebiete.json', import.meta.url)));
for (const g of alle) g.bbox = rahmen(g.p);
const nimm = n => alle.find(g => g.n === n);

test('Gebiete vollständig', () => {
  assert.equal(alle.filter(g => g.s).length, 400);
  assert.equal(alle.filter(g => g.t === 'Bundesland').length, 16);
  assert.equal(new Set(alle.map(g => g.n + g.t)).size, alle.length);
});
test('Punkte liegen im richtigen Gebiet', () => {
  const ulm = [9.9916, 48.3984], ehingen = [9.7236, 48.2833], berlin = [13.405, 52.52];
  assert.ok(imGebiet(ulm, nimm('Ulm')) && !imGebiet(ulm, nimm('Alb-Donau-Kreis'))); // Loch im Landkreis
  assert.ok(imGebiet(ehingen, nimm('Alb-Donau-Kreis')) && imGebiet(ehingen, nimm('Baden-Württemberg')) && imGebiet(ehingen, nimm('Deutschland')));
  assert.ok(imGebiet(berlin, nimm('Deutschland')) && !imGebiet(berlin, nimm('Bayern')));
  assert.ok(imGebiet([10.32, 50.975], nimm('Wartburgkreis'))); // Eisenach
});
test('Zufallspunkte bleiben im Gebiet', () => {
  const k = { mitte: [10, 48.4], km: 5, bbox: kreisRahmen([10, 48.4], 5) };
  for (const g of [k, nimm('Alb-Donau-Kreis'), nimm('Österreich')])
    for (let i = 0; i < 200; i++) assert.ok(imGebiet(zufallspunkt(g), g));
});
test('Abstand und Punkte', () => {
  assert.ok(Math.abs(abstand([9.9916, 48.3984], [9.1829, 48.7758]) - 73000) < 1500); // Ulm - Stuttgart
  assert.equal(punkte(0, 60000), 5000);
  assert.ok(punkte(1000, 60000) > punkte(5000, 60000) && punkte(5000, 900000) > punkte(5000, 60000));
});
test('Beste und schlechteste Runde', () => {
  assert.deepEqual(besteUndSchlechteste([{ meter: 50 }, { meter: 9 }, { meter: 900 }]), { beste: 1, schlechteste: 2 });
});
test('Vektorkachel lesen', () => {
  const ort = [9.846, 48.4078], [x, y] = kachel(ort, 10);
  const s = liesKachel(readFileSync(new URL('./kachel.mvt', import.meta.url)), 10, x, y);
  assert.deepEqual(s.sequences.map(f => f.eig.type), ['equirectangular', 'flat']);
  assert.equal(s.sequences[0].eig.nb, 12);
  assert.equal(s.sequences[0].punkte.length, 3);
  assert.ok(abstand(s.sequences[0].punkte[0], ort) < 15);
});
test('Ausgefallene Bildserver werden gemieden', async () => {
  const { Sucher } = await import('../bilder.js');
  const g = { mitte: [10, 48.4], km: 5, bbox: kreisRahmen([10, 48.4], 5) };
  let n = 0;
  const bild = (host, ort, pano) => ({ id: ++n, ort, pano, klein: `https://${host}/${n}.jpg` });
  const quelle = { suche: async b => { const o = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; return [bild('tot.de', o, true), bild('lebt.de', o, false)]; } };
  const s = new Sucher(quelle, [g], 3, undefined, async b => !b.klein.includes('tot.de'));
  const felder = Array.from({ length: 200 }, (_, i) => { const ort = [10 + Math.random() * 0.04, 48.4 + Math.random() * 0.02]; return { id: i, ort, pano: i % 2 === 0, punkte: [ort] }; });
  s.vorrat = async () => ({ felder });
  for (let i = 0; i < 3; i++) assert.match((await s.naechstes()).klein, /lebt/);
  assert.deepEqual([...s.tot], ['tot.de']);
  const t = new Sucher(quelle, [g], 3, undefined, async () => false);
  t.vorrat = s.vorrat;
  await assert.rejects(t.naechstes(), /server/);
});
test('Autobahn erkennen', () => {
  const s = (kind, lat, mehr = {}) => ({ eig: { kind, ...mehr }, linien: [[[9.99, lat], [10.01, lat]]] });
  const m = 1 / 111200, pt = [10, 48.4];
  assert.ok(aufAutobahn(pt, [s('motorway', 48.4 + 12 * m), s('residential', 48.4 + 60 * m)]));
  assert.ok(aufAutobahn(pt, [s('motorway', 48.4 + 12 * m), s('rail', 48.4 + 5 * m, { rail: true })]));
  assert.ok(!aufAutobahn(pt, [s('motorway', 48.4 + 20 * m), s('track', 48.4 + 4 * m)]));
  assert.ok(!aufAutobahn(pt, [s('motorway', 48.4 + 80 * m)]) && !aufAutobahn(pt, []));
});
test('Autobahnbilder werden übersprungen', async () => {
  const { Sucher } = await import('../bilder.js');
  const g = { mitte: [10, 48.4], km: 5, bbox: kreisRahmen([10, 48.4], 5) };
  let n = 0;
  const s = new Sucher({ suche: async b => ['bahn', 'dorf'].map(a => ({ id: ++n, art: a, ort: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], pano: true, klein: 'https://a.de/1.jpg' })) },
    [g], 5, undefined, undefined, async b => b.art === 'bahn');
  const felder = Array.from({ length: 80 }, (_, i) => { const ort = [10 + Math.random() * 0.05, 48.4 + Math.random() * 0.02]; return { id: i, ort, pano: true, punkte: [ort] }; });
  s.vorrat = async () => ({ felder });
  for (let i = 0; i < 5; i++) assert.equal((await s.naechstes()).art, 'dorf');
});
test('Belgien', () => {
  const eupen = [6.036, 50.63], gent = [3.725, 51.054];
  assert.ok(imGebiet(eupen, nimm('Lüttich')) && imGebiet(eupen, nimm('Wallonien')) && imGebiet(eupen, nimm('Belgien')));
  assert.ok(imGebiet(gent, nimm('Ostflandern')) && !imGebiet(gent, nimm('Wallonien')));
});
test('Bilder verteilen sich über die Fläche, nicht nach Bildmenge', async () => {
  const { Sucher } = await import('../bilder.js');
  const g = nimm('Alb-Donau-Kreis');
  assert.ok(Math.abs(flaeche(g) - 1359) < 60);
  // Eine Stadt mit 400 Feldern voller 360°-Bilder, 60 einzelne Fotostellen im ganzen Kreis
  const stadt = [9.72, 48.28], felder = [];
  for (let i = 0; i < 460; i++) {
    const inStadt = i < 400;
    const ort = inStadt ? [stadt[0] + (Math.random() - 0.5) * 0.06, stadt[1] + (Math.random() - 0.5) * 0.04] : zufallspunkt(g);
    felder.push({ id: i, ort, pano: inStadt, punkte: [ort] });
  }
  let n = 0, inStadt = 0, gesamt = 0; const gesehen = [];
  const quelle = { suche: async b => [{ id: ++n, ort: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], pano: true, klein: 'https://a.de/1.jpg' }] };
  for (let spiel = 0; spiel < 30; spiel++) {
    const s = new Sucher(quelle, [g], 5, undefined, undefined, undefined, gesehen.slice(-150));
    s.vorrat = async () => ({ felder });
    const orte = [];
    for (let r = 0; r < 5; r++) { const b = await s.naechstes(); orte.push(b.ort); gesehen.push(b.ort); gesamt++; if (abstand(b.ort, stadt) < 4000) inStadt++; }
    let min = Infinity;
    for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) min = Math.min(min, abstand(orte[i], orte[j]));
    assert.ok(min > 3000, `Abstand nur ${min} m`);
  }
  console.log('Anteil Stadt', inStadt / gesamt);
  assert.ok(inStadt / gesamt < 0.2); // vorher praktisch 100 %
});
test('Street View: Orte auf Straßen, gleichmäßig verteilt', async () => {
  const { StreetView } = await import('../bilder.js');
  const alt = globalThis.fetch;
  globalThis.fetch = async () => new Response(readFileSync(new URL('./strassen.mvt', import.meta.url)));
  try {
    const g = nimm('Alb-Donau-Kreis'), s = new StreetView([g], 5);
    for (let i = 0; i < 5; i++) await s.naechstes();
    for (const b of s.gezogen) { assert.ok(imGebiet(b.ort, g)); assert.match(b.rahmen, /svembed$/); }
    let min = Infinity;
    s.gezogen.forEach((a, i) => s.gezogen.slice(0, i).forEach(b => { min = Math.min(min, abstand(a.ort, b.ort)); }));
    assert.ok(min > 3000);
  } finally { globalThis.fetch = alt; }
});
