# EDV – Elfmeter, Dusel, Verlängerung

Arcade-Fußballmanager im Textmodus, im Look der frühen 90er. Ein bis vier Manager spielen abwechselnd an einem Gerät.

**Spielen:** https://lpcrash.github.io/edv-fussballmanager/

Das fertige Spiel steckt in `index.html` und läuft in jedem modernen Browser, auch offline. Spielstände bleiben im Browser des jeweiligen Geräts. Vereine und Spieler sind frei erfunden.

## Aufbau

`index.html` wird aus `src/` gebaut. Änderungen deshalb immer in `src/` machen, nie direkt in `index.html`.

| Ordner | Inhalt |
| --- | --- |
| `src/datenbank/` | Vereine, Spieler, Sponsoren, Training, Texte, Ereignisse |
| `src/bereiche/` | Die Seiten des Spiels: Start, Büro, Team, Geld, Tabelle, Spieltag, Saison |
| `src/kern/` | Spielregeln ohne Oberfläche: Spielberechnung, Liga, Aufstellung, Wochenabschluss |
| `src/oberflaeche/` | Gemeinsame Bausteine, Zustand und Spielstand, Stil, Schrift, Titelbild |
| `werkzeug/` | Baut die eine HTML-Datei |
| `test/` | Prüft Datenbank und Spielablauf |

## Bauen und testen

Einmalig `npm install`, danach:

```
npm run build   # erzeugt index.html (und dist/artefakt.html für das Claude-Artefakt)
npm test
```

## Datenbank pflegen

- **Vereine** (`vereine.json`): Die `id` verbindet den Verein mit seinem Kader in `spieler.json`.
- **Spieler** (`spieler.json`): `pos` ist T, A, M oder S (Tor, Abwehr, Mittelfeld, Sturm), `staerke` geht von 1.5 bis 9.9. `eigenschaft` ist leer oder ein Kürzel aus `eigenschaften.json`.
- **Nachnamen** (`nachnamen.json`): Daraus entstehen die Nachwuchsspieler, die am Saisonende nachrücken.
- Änderungen an Vereinen und Spielern gelten erst für neu begonnene Spiele. Laufende Spielstände behalten ihre Mannschaften.
- Spielstände merken sich Vereine, Sponsoren und Ereignisse nach ihrer Reihenfolge. Einträge nicht umsortieren oder löschen; neue Sponsoren und Ereignisse nur am Ende anfügen.
- Die Liga ist auf genau 18 Vereine ausgelegt.
