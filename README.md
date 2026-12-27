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

- **Street View (Standard):** Google zeigt das Bild in einem iframe, ohne Schlüssel und ohne Kosten. Diese Einbettung ist nicht offiziell dokumentiert und kann jederzeit wegfallen. Das Spiel würfelt einen Punkt im Gebiet und nimmt die nächste normale Straße aus OpenStreetMap, keine Autobahn. Ob es dort ein Bild gibt, kann die Seite nicht erkennen: Bleibt es schwarz, hilft „Anderes Bild“.
- **Freie Bilder:** von [Panoramax](https://panoramax.fr/), in manchen Landkreisen nur wenige.

In beiden Fällen sind die Orte gleichmäßig über die Fläche verteilt. Zuletzt gezeigte Stellen meidet das Spiel, auch über mehrere Spiele. Straßendaten: OpenStreetMap ([Shortbread-Kacheln](https://shortbread-tiles.org/), Ersatz: [VersaTiles](https://versatiles.org/)).

## Daten

Deine Auswahl liegt nur auf deinem Gerät. Bilder kommen direkt von Google oder Panoramax, Karten von OpenStreetMap.

Gebietsgrenzen (NUTS 2024, vereinfacht): © EuroGeographics für die Verwaltungsgrenzen, Quelle Eurostat/GISCO, nur für nicht kommerzielle Nutzung, über [Nuts2json](https://github.com/eurostat/Nuts2json). Karte: © OpenStreetMap-Mitwirkende. Kartenbibliothek: Leaflet (BSD-2).

## Tests

```
node --test
```
