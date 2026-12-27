# Wo bin ich?

Ratespiel mit Straßenbildern für eine Person: Du siehst ein Bild und tippst auf der Karte an, wo es aufgenommen wurde. Ohne Konto, ohne eigenen Server.

**Öffnen:** https://thepith.github.io/wo-bin-ich/

## Bedienung

- **Spielgebiet:** Landkreis, kreisfreie Stadt, Bundesland oder Land. In Belgien auch Regionen und Provinzen. Dazu Punkte mit Umkreis (1 bis 150 km). Alles lässt sich kombinieren; jedes Gebiet kommt gleich oft dran. Ohne Auswahl spielst du in ganz Deutschland.
- **Runden:** 1 bis 20.
- **Bild:** Ziehen zum Umsehen, zwei Finger zum Zoomen. Die Pfeile gehen entlang der Aufnahmestrecke. Gesucht ist immer der Startpunkt.
- **Anderes Bild:** ersetzt ein unbrauchbares Bild, ohne eine Runde zu verbrauchen.
- **Auswertung:** beste und schlechteste Runde (nach Abstand), alle Runden als Liste und auf der Karte.

Pro Runde gibt es bis zu 5.000 Punkte. Wie schnell sie mit dem Abstand sinken, hängt von der Größe des Spielgebiets ab.

## Bilder

Die Orte sind gleichmäßig über die Fläche verteilt: Das Spiel würfelt einen Punkt im Gebiet und nimmt die nächste Stelle mit Bildern. Orte mit sehr vielen Bildern kommen dadurch nicht öfter dran. Zuletzt gezeigte Stellen meidet es, auch über mehrere Spiele.

Bilder von der Autobahn lässt das Spiel möglichst weg. Dafür vergleicht es den Aufnahmeort mit den Straßen aus OpenStreetMap ([Shortbread-Kacheln](https://shortbread-tiles.org/), Ersatz: [VersaTiles](https://versatiles.org/)).

360°-Bilder haben Vorrang, wenn es in der Nähe des gewürfelten Punkts welche gibt. Sonst kommen normale Fotos.

- [Panoramax](https://panoramax.fr/): ohne Schlüssel, in manchen Landkreisen nur wenige Bilder.
- [Mapillary](https://www.mapillary.com/): meist mehr Bilder, braucht einen kostenlosen Schlüssel. Er bleibt auf deinem Gerät.

## Daten

Auswahl und Schlüssel liegen nur auf deinem Gerät. Bilder kommen direkt von Panoramax oder Mapillary, Karten von OpenStreetMap.

Gebietsgrenzen (NUTS 2024, vereinfacht): © EuroGeographics für die Verwaltungsgrenzen, Quelle Eurostat/GISCO, nur für nicht kommerzielle Nutzung, über [Nuts2json](https://github.com/eurostat/Nuts2json). Karte: © OpenStreetMap-Mitwirkende. Kartenbibliothek: Leaflet (BSD-2).

## Tests

```
node --test
```
