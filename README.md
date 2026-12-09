# ONU

Online-Kartenspiel für 2–8 Spieler. Reines HTML/CSS/JS, kein Build-Schritt.

## Dateien
- `index.html` – Grundgerüst + Hauptmenü
- `style.css` – Layout + 4 Designs (Cartoon, Neon, Casino, Pixel)
- `engine.js` – komplette Spiellogik (Regeln, Chaos-Karten, Timer, ONU, Bots)
- `app.js` – UI, Animationen, Sounds/Musik (WebAudio, selbst generiert), Netzwerk

## Online
- Supabase Realtime Broadcast (eigenes Projekt „ONU“, nur Realtime, keine Tabellen).
  URL/Key oben in `app.js` (`CFG`) – bei eigenem Projekt dort tauschen.
- Der Host-Browser rechnet das Spiel, alle anderen schicken Aktionen.
  Fällt der Host weg, wird nach ~7 s automatisch ein anderer Spieler Host.
- Reload / Verbindungsabbruch: gleicher Link → zurück auf den eigenen Platz.

## Testen ohne Internet
`index.html?local` → läuft über BroadcastChannel, mehrere Tabs im selben Browser.
Lokal starten: `python3 -m http.server` im Ordner, dann `http://localhost:8000/?local`.

## Veröffentlichen
Ordner z. B. auf Netlify Drop (app.netlify.com/drop) ziehen, oder GitHub Pages.
Muss über http(s) laufen (nicht `file://`), wegen ES-Modulen.
