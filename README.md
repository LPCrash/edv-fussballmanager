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
| `src/kern/` | Spielregeln ohne Oberfläche: Spielberechnung, Ligen, Europapokale, Aufstellung, Wochenabschluss |
| `src/oberflaeche/` | Gemeinsame Bausteine, Zustand und Spielstand, Stil, Schrift, Titelbild |
| `werkzeug/` | Baut die eine HTML-Datei |
| `test/` | Prüft Datenbank und Spielablauf |

## Ligen und Europapokale

- **Deutschland:** 1. bis 3. Liga mit je 18 Vereinen, drei Auf- und drei Absteiger. Aus der 3. Liga steigt niemand ab. Drei Punkte pro Sieg.
- **Ausland:** Erste Ligen aus England, Spanien, Italien, Frankreich, den Niederlanden, Portugal, Belgien, der Türkei und Schottland laufen im Hintergrund, nur mit Ergebnissen.
- **OHA-Pokal (Pokal der Landesmeister):** 16 Teilnehmer: Meister, Titelverteidiger und Gäste aus kleineren Ländern. Finale in einem Spiel.
- **UFF-Pokal:** 32 Teilnehmer: Plätze 2 bis 5 aus Deutschland, England, Spanien, Italien und Frankreich, Plätze 2 und 3 der übrigen Ligen (`uffplaetze` in `ligen.json`), Titelverteidiger und Gäste. Auch das Finale mit Hin- und Rückspiel.
- Bei Gleichstand zählen Auswärtstore doppelt, dann folgen Verlängerung und Elfmeterschießen. In der ersten Saison entscheidet die Stärke über die Teilnahme.

Namen, Teilnehmerzahl und Prämien stehen in `ligen.json` und `pokale.json`, Termine und Regeln in `src/kern/europa.js`.

## Training und Eingespieltheit

- Jeder Verein hat für jedes Spielsystem einen Wert von 0 bis 100. Bei 50 ist er neutral, bei 100 spielt die Mannschaft 10 % stärker, bei 20 6 % schwächer.
- Jedes Spiel und die Taktiktafel verbessern das gespielte System. Jeder Liga-Spieltag ohne Einsatz kostet ein System 1,5 Punkte (nicht unter 20), die Sommerpause alle 15.
- Computervereine bleiben meist bei ihrem besten System und gehen selbst an die Taktiktafel.
- Die Werte stehen in `src/kern/eingespieltheit.js`, die Wirkung der Trainings in `src/kern/woche.js`, ihre Namen in `training.json`.

## Bauen und testen

Einmalig `npm install`, danach:

```
npm run build   # erzeugt index.html (und dist/artefakt.html für das Claude-Artefakt)
npm test
```

## Datenbank pflegen

- **Vereine** (`vereine.json`): Die `id` verbindet den Verein mit seinem Kader in `spieler.json`. `liga` ist eine Liga aus `ligen.json` oder `gast` für Pokalgäste. Ausländische Vereine brauchen keinen Kader, ihre Spieler entstehen erst für ein Spiel gegen einen Manager.
- **Spieler** (`spieler.json`): `pos` ist T, A, M oder S (Tor, Abwehr, Mittelfeld, Sturm), `staerke` geht von 1.5 bis 9.9. `eigenschaft` ist leer oder ein Kürzel aus `eigenschaften.json`.
- **Nachnamen** (`nachnamen.json`): Daraus entstehen die Nachwuchsspieler, die am Saisonende nachrücken.
- Änderungen an Vereinen und Spielern gelten erst für neu begonnene Spiele. Laufende Spielstände behalten ihre Mannschaften.
- Spielstände merken sich Vereine, Sponsoren und Ereignisse nach ihrer Reihenfolge. Einträge nicht umsortieren oder löschen; neue Sponsoren und Ereignisse nur am Ende anfügen.
- Jede Liga hat genau 18 Vereine. Neue Vereine nur am Ende anfügen. Eine weitere Auslandsliga braucht einen Eintrag in `ligen.json`, 18 Vereine und Nachnamen in `namen-europa.json`. Wer Vereine ergänzt, muss `aktualisiereSpielstand` in `src/kern/liga.js` für laufende Spielstände erweitern.
