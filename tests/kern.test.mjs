import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { abstand, rahmen, kreisRahmen, imGebiet, zufallspunkt, punkte, besteUndSchlechteste, kachel, liesKachel } from '../kern.js';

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
  assert.deepEqual(besteUndSchlechteste([{ meter: Infinity }, { meter: 9 }, { meter: 900 }]), { beste: 1, schlechteste: 0 }); // Zeit abgelaufen
});
test('Vektorkachel lesen', () => {
  const ort = [9.846, 48.4078], [x, y] = kachel(ort, 10);
  const s = liesKachel(readFileSync(new URL('./kachel.mvt', import.meta.url)), 10, x, y);
  assert.deepEqual(s.sequences.map(f => f.eig.type), ['equirectangular', 'flat']);
  assert.equal(s.sequences[0].eig.nb, 12);
  assert.equal(s.sequences[0].punkte.length, 3);
  assert.ok(abstand(s.sequences[0].punkte[0], ort) < 15);
});
test('Belgien', () => {
  const eupen = [6.036, 50.63], gent = [3.725, 51.054];
  assert.ok(imGebiet(eupen, nimm('Lüttich')) && imGebiet(eupen, nimm('Wallonien')) && imGebiet(eupen, nimm('Belgien')));
  assert.ok(imGebiet(gent, nimm('Ostflandern')) && !imGebiet(gent, nimm('Wallonien')));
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
