#!/bin/sh
# Vor jedem Push: neue Versionsnummer, damit Browser keine alten Dateien mischen
v=$(date +%Y%m%d%H%M)
sed -i -E "s/(app\.js|stil\.css)(\?v=[0-9]+)?\"/\1?v=$v\"/" index.html
sed -i -E "s/(kern|bilder|rundblick)\.js(\?v=[0-9]+)?'/\1.js?v=$v'/; s/gebiete\.json(\?v=[0-9]+)?'/gebiete.json?v=$v'/" app.js bilder.js
