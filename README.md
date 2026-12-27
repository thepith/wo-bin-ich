# Wo bin ich?

Ratespiel mit Straßenbildern für eine Person: Du siehst ein Bild und tippst auf der Karte an, wo es aufgenommen wurde. Ohne Konto, ohne eigenen Server.

**Öffnen:** https://thepith.github.io/wo-bin-ich/

## Bedienung

- **Spielgebiet:** Landkreis, kreisfreie Stadt, Bundesland oder Land. In Belgien auch Regionen und Provinzen. Dazu Punkte mit Umkreis (1 bis 150 km). Alles lässt sich kombinieren; jedes Gebiet kommt gleich oft dran. Ohne Auswahl spielst du in ganz Deutschland.
- **Runden:** 1 bis 20.
- **Bild:** Ziehen zum Umsehen, mit den Pfeilen gehst du weiter. Gesucht ist immer der Startpunkt, „Zum Start“ bringt dich zurück.
- **Mein Standort:** Der Knopf in der Karte setzt einen Umkreis um deinen Standort. Er bleibt nur auf deinem Gerät.
- **Zeit:** 10 Sekunden bis 5 Minuten pro Runde, voreingestellt 30 Sekunden. Der Countdown startet, sobald das Bild da ist. Kurz vor Ablauf werden Schild und Rahmen rot. Läuft er ab, zählt die zuletzt markierte Stelle; ohne Markierung gibt es 0 Punkte.
- **Street View lädt nicht:** ersetzt ein unbrauchbares Bild, ohne eine Runde zu verbrauchen, und setzt die Uhr zurück.
- **Auswertung:** beste und schlechteste Runde (nach Abstand), alle Runden als Liste und auf der Karte. Jeder Ort lässt sich in Street View, Google Maps oder Mapy öffnen.

Pro Runde gibt es bis zu 5.000 Punkte. Wie schnell sie mit dem Abstand sinken, hängt von der Größe des Spielgebiets ab.

## Bilder

Google Street View läuft in einem iframe, ohne Schlüssel und ohne Kosten. Diese Einbettung ist nicht offiziell dokumentiert und kann jederzeit wegfallen. Ob es an einer Stelle ein Bild gibt, kann die Seite nicht erkennen: Bleibt es schwarz, hilft „Street View lädt nicht“.

Das Spiel würfelt einen Punkt im Gebiet und nimmt die nächste normale Straße aus OpenStreetMap, keine Autobahn. So sind die Orte gleichmäßig über die Fläche verteilt. Zuletzt gezeigte Stellen meidet es, auch über mehrere Spiele. Straßendaten: [Shortbread-Kacheln](https://shortbread-tiles.org/), Ersatz: [VersaTiles](https://versatiles.org/).

## Daten

Deine Auswahl liegt nur auf deinem Gerät. Bilder kommen direkt von Google, Karten von OpenStreetMap.

Gebietsgrenzen (NUTS 2024, vereinfacht): © EuroGeographics für die Verwaltungsgrenzen, Quelle Eurostat/GISCO, nur für nicht kommerzielle Nutzung, über [Nuts2json](https://github.com/eurostat/Nuts2json). Karte: © OpenStreetMap-Mitwirkende. Kartenbibliothek: Leaflet (BSD-2).

## Tests

```
node --test
```
