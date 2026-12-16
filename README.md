# 🃏 ONU – Online-Kartenspiel für 2–8 Spieler

**▶️ Jetzt spielen: [hennesonu.netlify.app](https://hennesonu.netlify.app/)** · auch auf [itch.io](https://elhemsho.itch.io/onu)

![ONU Hauptmenü](docs/screenshot.png)

ONU ist ein Online-Multiplayer-Kartenspiel im Browser: Lobby erstellen, Code teilen, losspielen – ohne Download und ohne Account, am PC und am Handy.

## Features

- 🌐 **Online-Multiplayer** für 2–8 Spieler in Echtzeit, Beitritt per Lobby-Code
- 🤖 **Bots** füllen freie Plätze auf (auch „Schnelles Spiel“ alleine)
- 💥 **Chaos-Karten** mit eigenen Effekten, z. B. Bombe, Röntgen, Schild, Spiegel, Tausch, +10
- 🎨 **4 Designs**: Cartoon, Neon, Casino, Pixel
- 🔊 Sounds und Musik, komplett **selbst generiert** mit der WebAudio API
- 🔄 **Reconnect**: Nach Reload oder Verbindungsabbruch kommt man über denselben Link auf den eigenen Platz zurück
- 📱 Läuft auf jedem Gerät, kein Build-Schritt nötig

## Technik

| Bereich | Umsetzung |
|---|---|
| Frontend | HTML, CSS, Vanilla JavaScript (ES-Module) |
| Netzwerk | Supabase Realtime Broadcast (nur Realtime, keine Datenbank-Tabellen) |
| Hosting | Netlify, itch.io |

### Wie der Multiplayer funktioniert

- **Host-Modell:** Der Browser des Hosts berechnet das Spiel, alle anderen schicken nur ihre Aktionen.
- **Host-Migration:** Fällt der Host weg, wird nach ca. 7 Sekunden automatisch ein anderer Spieler Host – das Spiel läuft weiter.
- **Offline testen:** Mit `index.html?local` läuft alles über den `BroadcastChannel` des Browsers, also mehrere Tabs im selben Browser, ganz ohne Internet.

## Projektstruktur

| Datei | Inhalt |
|---|---|
| `index.html` | Grundgerüst und Hauptmenü |
| `style.css` | Layout und die 4 Designs |
| `engine.js` | Komplette Spiellogik: Regeln, Chaos-Karten, Timer, ONU-Ruf, Bots |
| `app.js` | UI, Animationen, Sounds/Musik, Netzwerk |

## Lokal starten

```bash
python3 -m http.server
```

Dann `http://localhost:8000/?local` öffnen. Das Spiel muss über http(s) laufen (nicht `file://`), wegen der ES-Module.

Supabase-URL und -Key stehen oben in `app.js` (`CFG`) – für ein eigenes Projekt dort austauschen.

---

ONU ist ein Fan-Projekt und steht in keiner Verbindung zu Mattel oder UNO®.

© 2026 Henrik Seebach
