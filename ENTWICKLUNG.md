# EDV entwickeln

Technik und Spielregeln für alle, die am Spiel bauen. Für Spieler gibt es die [README](README.md).

## Aufbau

`index.html` wird aus `src/` gebaut. Änderungen deshalb immer in `src/` machen, nie direkt in `index.html`.

| Ordner | Inhalt |
| --- | --- |
| `src/datenbank/` | Vereine, Spieler, Mitarbeiter, Sponsoren, Bandenwerbung, Training, Testspiele, Texte, Torszenen, Ereignisse, Transfermarkt, Jugend |
| `src/bereiche/` | Die Seiten des Spiels: Start, Büro, Team, Markt, Verein, Hinweise, Tabelle, Spieltag, Saison |
| `src/kern/` | Spielregeln ohne Oberfläche: Finanzen, Transfers, Jugend, Talent, Spielberechnung, Ligen, Europapokale, Aufstellung, Wochenabschluss |
| `src/oberflaeche/` | Gemeinsame Bausteine, Zustand und Spielstand, Stil, Schrift, Titelbild |
| `bilder/` | Bilder für die README |
| `werkzeug/` | Baut die eine HTML-Datei |
| `test/` | Prüft Datenbank und Spielablauf |

## Ligen und Europapokale

- **Deutschland:** 1. bis 3. Liga mit je 18 Vereinen, drei Auf- und drei Absteiger. Drei Punkte pro Sieg. Aus der 3. Liga geht es zu den Amateuren (`amateure` in `liga.js`): kein Spielbetrieb, nur ein Topf aus 24 Vereinen. Drei davon steigen am Saisonende per Los auf (`loseAufsteiger`), Absteiger können zurückkehren. Heutige Amateure erkennt man an der fehlenden Liga, nie an `liga` in `vereine.json`.
- **Ausland:** Erste Ligen aus England, Spanien, Italien, Frankreich, den Niederlanden, Portugal, Belgien, der Türkei und Schottland laufen im Hintergrund, nur mit Ergebnissen.
- **Vereinsnamen:** Tabellen, Ergebnisse, Anzeigetafel und Zeitung zeigen den vollen Namen (`listenname` in `bausteine.js`), Ticker und Fließtexte den kurzen (`kurz`). Vereine aus nicht deutschsprachigen Ländern tragen keine deutschen Namen. Wer einen Verein umbenennt, behält die `id` und trägt den alten Namen in `umbenannt.json` ein, dann heißt er auch in laufenden Spielständen neu.
- **ESC-Pokal (Europas Stolzeste Champions, Pokal der Landesmeister):** 16 Teilnehmer: Meister, Titelverteidiger und Gäste aus kleineren Ländern. Finale in einem Spiel.
- **EPS-Pokal (Europas Pokal-Sieger):** 16 Teilnehmer: Pokalsieger, Titelverteidiger und Gäste. Spielt der Pokalsieger schon im ESC-Pokal, rückt der Finalist nach. Format wie im ESC-Pokal.
- **Landespokale im Ausland** (`src/kern/landespokale.js`, `S.landespokale`, Namen unter `pokal` in `ligen.json`): 32 Vereine, 18 Erstligisten und 14 Amateure (`liga: "landespokal"` in `vereine.json`), fünf Runden mit je einem Spiel, an denselben Abenden wie der DAU-Pokal ab dessen 2. Runde. In der 1. Runde treffen die besten 16 der Vorsaison auf die übrigen 16, Amateure haben gegen Erstligisten Heimrecht. Gespielt wird im Hintergrund, sobald die Pokalwoche vorbei ist. Spielstände von vor 0.2.16.2 holen vergangene Runden beim Laden nach. Im Archiv steht jede Partie mit sechs Zeichen.
- Wer für IDE-Plätze schon anderweitig qualifiziert ist, macht Platz für den Nächsten der Liga. Niemand spielt in zwei Europapokalen.
- **IDE-Pokal (Irgendwie Doch Europa):** 32 Teilnehmer: Plätze 2 bis 5 aus Deutschland, England, Spanien, Italien und Frankreich, Plätze 2 und 3 der übrigen Ligen (`europaplaetze` in `ligen.json`), Titelverteidiger und Gäste. Finale in einem Spiel, bis 0.2.14 mit Hin- und Rückspiel.
- **DAU-Pokal (Dorfplatz, Amateure, Underdogs, deutscher Pokal):** 64 Teilnehmer, ein Spiel pro Runde, Finale auf neutralem Platz. In der 1. Runde treffen die besten 32 der Vorsaison auf die übrigen 22 Vereine der drei Ligen (Aufsteiger der Amateure zuletzt) und zehn zufällige Amateurvereine, danach wird frei gelost. Heimrecht hat immer der Verein aus der tieferen Liga (`spielklasse`), bei gleicher Liga entscheidet das Los. Einnahmen werden geteilt. Der Sieger spielt im EPS-Pokal.
- Bei Gleichstand zählen in Europa Auswärtstore doppelt, dann folgen Verlängerung und Elfmeterschießen. In der ersten Saison zählt dafür die Saison 0.

- **Namen:** Im Code heißen die Pokale P, L, C und U. Bis 0.2.12.1 hießen sie PUH-, OHA-, HUI- und UFF-Pokal. `untertitel` ist die Bedeutung des Namens, `zeichen` der Buchstabe in der Tabelle, `art` die Erklärung hinter dem „?“.
- **1. Runde im deutschen Pokal:** immer das erste Pflichtspiel der Saison, am Mittwoch vor dem 1. Spieltag (`TERMINE`, Tag 0). `eu.P.frueh` im Spielstand und `frueh` im Archiv stehen für diesen Termin. Saisons ohne das Zeichen haben sie nach dem 1. Spieltag.

## Endspiele

- **Termine** (`TERMINE` in `europa.js`): Alle vier Endspiele liegen nach dem 34. Spieltag, jedes an einem eigenen Abend: Tag 34 IDE (21. Mai), 35 DAU (24. Mai), 36 EPS (28. Mai), 37 ESC (31. Mai). `S.rd` läuft dafür über 34 hinaus, für die Liga zählt überall `SPIELTAGE`.
- **Zeichen `spaet`:** Jeder Pokal einer Saison mit diesen Terminen trägt es, im Archiv steht es einmal je Saison. Ohne das Zeichen gelten `TERMINE_FRUEHER`, so laufen angefangene Saisons aus 0.2.14 zu Ende. Die alten Termine nie löschen, frühere Saisons im Archiv brauchen sie.
- **Ablauf** (`beginneFinalwoche` in `woche.js`): Endspiele ohne Manager laufen im Hintergrund und stehen gemeinsam auf einer Seite (Phase `finals`, `S.endspiele`). Vor dem Endspiel eines Managers kommt das Büro mit Training, Aufstellung und einem Finalereignis. Erst nach dem letzten Endspiel beginnt der Saisonabschluss (Phase `end`).
- **Vorstand** (`urteile`): Solange der Verein ein ausgelostes Endspiel vor sich hat, wird niemand entlassen. Steht der Vorstand nach dem Finale immer noch bei 0, ist Schluss. Nach dem 34. Spieltag gibt es als neuen Verein keinen, der selbst noch im Endspiel steht.

## Pokalauslosung

- **Wann:** nach der ersten Woche der Sommervorbereitung und nach jeder Runde, bevor das Büro öffnet, aber nur für Pokale, in denen noch ein Manager dabei ist. `losaus` in `europa.js` lost sofort aus und merkt den Pokal in `S.lose` vor. `src/bereiche/auslosung.js` zeigt nur, was feststeht, und ändert nichts an den Paarungen.
- **Ablauf:** je Paarung eines Managers erst der eigene Verein, dann der Gegner, zuletzt alle Paarungen. Treffen zwei Manager aufeinander, ist es ein Los. Nach dem Neuladen beginnt der laufende Pokal von vorn, mit denselben Paarungen.
- **Zeitung:** Nach „Alle Paarungen“ steht bei jedem Manager, der noch dabei ist, Runde, Termin und Gegner in der Zeitung (`meldeGegner`).
- **Nichts verraten:** Solange ein Los verdeckt ist, lässt „Stats“ die neue Runde bei den Pokalen weg (`gezogenePokale` in `tabelle.js`), unter „Spiele“ fehlt nur der Gegner. In der ersten Woche (`vorErsterAuslosung`) steht dort bei allen Pokalen nur ein Hinweis.
- **Weiter-Knöpfe** nennen überall die Seite, die wirklich als Nächstes kommt: „Weiter zur Auslosung“, „Zum Büro“, „Zu den Ergebnissen“, „Zum Saisonende“, „Zum Spieltag“. Den Pokal nennt erst der Knopf im Büro.
- **Doppeltipp:** Nach einem Seitenwechsel ignoriert `main.js` eine halbe Sekunde lang einen zweiten Tipp an derselben Stelle. Sonst überspringt er zum Beispiel das Testspielergebnis vor der Auslosung.
- **Texte** (`auslosung.json`): Losfeen, Sprüche zum Heimrecht (`eigener`) und zum Gegner (`gegner`). `{v}` ist der eigene Verein, `{g}` der Gegner.

Namen, Teilnehmerzahl und Prämien stehen in `ligen.json` und `pokale.json`, Termine und Regeln in `src/kern/europa.js`.

## Vorsaison

- `vor` im Spielstand enthält die Abschlusstabellen aller Ligen, Auf- und Absteiger, Pokalsieger und Pokalfinalisten der letzten Saison. Die Seite „Stats“ markiert damit die Erfolge. Farbstreifen, Zeichen (A Aufsteiger, Ab Absteiger) und Reiter der Tabellenseite stehen in `src/bereiche/tabelle.js`. Pfeile in der Tabelle heißen nur: Plätze rauf oder runter seit dem Spieltag davor (`platzwechsel` in `liga.js`).
- **Einstellungen** (`einstellungen` in `buero.js`, `src/oberflaeche/einstellungen.js`): Kasten im Büro unter „Manager“ mit der Managerfarbe und der Seite der Trainerbank (`h.bankseite`, ohne Eintrag rechts). Sie gilt, wenn am Spieltag nur ein Manager spielt; links ist die Knopfzeile gespiegelt.
- **Übersicht der Spiele** (`spieluebersicht` in `bausteine.js`): Die Partien der Manager stehen oben, der Rest unter einer Linie. Das gilt am Spieltag (`uebersicht` in `spieltag.js`, dort auch mit Managerspielen aus anderen Ligen) und je Liga unter „Stats“, „Spieltag“.
- **Nachspielzeit** (`src/kern/nachspielzeit.js`): Am Ende jedes Abschnitts legt `setzeNachspielzeit` für jede Partie die Minuten fest: `m.pause` (0 bis 3), `m.nach` (1 bis 6) und `m.verlaengert` (0 bis 2), aus Verletzungen, Platzverweisen, Toren und Wechseln dieses Abschnitts, „Abgezockt“ und etwas Zufall. `m.nachgrund` wählt nach der 90. den Spruch (`nachspielzeit…` in `leerlauf.json`). Jeder Abschnitt endet mit der letzten Partie, die ein Manager in der Konferenz sieht. Partien anderer Wettbewerbe richten sich danach. Fertige Partien ruhen so lange (`vorbei`, `inPause` in `spieltag.js`). Partien im Hintergrund (`m.schnell`) kennen nur Tore, der Rest ist geschätzt (`UNGESEHEN`). Ihre Tore in der Nachspielzeit legt `setzeNachspielzeit` gleich mit fest. Schaut niemand zu, spielt `spieleNach` sie durch. Nur die Ligen im Ausland (`spieleHintergrund`) haben bloß Ergebnisse ohne Nachspielzeit.
- **Minuten** (`src/kern/spielzeit.js`): 91 bis 96 ist die Nachspielzeit, 201 bis 230 die Verlängerung. Vor der Pause und nach der Verlängerung zählen Hundertstel: 45.02 ist „45+2“, 230.01 „120+1“. Zum Anzeigen `spielminute` oder `torminute` nehmen.
- **Tagesform und Noten** (`src/kern/noten.js`, Sprüche in `noten.json`): `x.tag` hält je Spieler Tagesform (höchstens ±1,6 Punkte Stärke, meist unter 0,7, Diven mehr. Kleiner merkt man beim Wechseln nichts davon) und Eindruck (reines Glück für die Note). Die Tagesform wirkt in `mannschaftswerte` und `schusskraft` und wird nirgends angezeigt, auch nicht auf Umwegen. Die Note entsteht aus Tagesform, Eindruck, Fitness, Spielstand und den Szenen in `x.erl`; `WERT` sagt, was eine Szene zählt. Sie gibt es ab 15 Minuten auf dem Platz (`x.dauer`). `x.gesehen` begrenzt sie auf Szenen, die schon zu sehen waren. `vergibNoten` legt nach dem Abpfiff, bevor sich die Spieler erholen, `m.noten` für die Zeitung an (nur der Spieler des Spiels) und `S.noten` mit Torschützen, Karten beider Mannschaften (`kartenIm` in `karten.js`, Minuten aus `x.wann`) und Noten der Managermannschaften. Das zeigt „Stats“, „Spiele“ beim Antippen, die eigenen Karten hinter dem Namen, die des Gegners in einer Zeile darüber. Das angetippte Spiel bleibt dabei an seiner Stelle (`haltSpielImBlick`). Alles wandert mit ins Archiv. Die Statistik am Spieltag zeigt dieselben Karten (`gezeigteKarten`), jede erst nach ihrer Szene. Im Duell zweier Manager zeigt die Statistik bis zum Abpfiff nur die Besten, und der Co-Trainer meldet keine Ausfälle.
- **Fitness in Kästchen** (`fitnessfeld` in `bausteine.js`): Angezeigt wird nie die Zahl, nur eine von fünf Stufen, ab 0 platt, 50 müde, 65 angeschlagen, 80 fit, 90 topfit. Das Wort steht beim Antippen. Der Trainingsbericht (`zustandDerBeine` in `kabine.js`) nutzt für den Schnitt der Mannschaft dieselben Grenzen.
- **Wechsel der Computervereine** (`wechsleAutomatisch` in `src/kern/spielberechnung.js`): bei einer Verletzung, in der 70. Minute und nach späten Systemwechseln. Erst die Verletzten, dann der Tausch mit dem größten Gewinn. Eine ganze Note unter 3,5 zählt wie 0,5 Punkte Stärke weniger, eine bessere wie mehr, außer beim Torwart. Der Trainer kennt nur die Note, die auch ein Manager sähe, nie die Tagesform. Gegen die alte Regel brachte das in 25.000 Spielen 0,03 Tore je Spiel (± 0,012).
- **Rückfrage beim Abpfiff** (`abpfiffkasten` in `spieltag.js`): `skip` öffnet nur den Kasten, erst `abpfeifen` springt ans Ende. Solange `zustand.abpfifffrage` gesetzt ist, plant `taktgeber` keinen Schritt. Das Feld wird nicht gespeichert.
- **Managerfarben** (`src/oberflaeche/markierung.js`): Jeder Manager wählt beim Spielstart eine von acht Farben (`h.farbe`, Nummer in `MANAGERFARBEN`) und kann sie im Büro ändern. Jede gibt es nur einmal. Spielstände ohne `farbe` behalten Gelb, Türkis, Rosa und Orange in der Reihenfolge der Manager. In dieser Farbe steht ihr Verein in allen Listen unter „Stats“ und in der Konferenz, in früheren Saisons der Verein von damals. Gegner bleiben ohne Farbe, außer es ist ein anderer Manager. In den Ligatabellen steht hinter dem Gegner des gezeigten Spieltags ein Punkt in der Farbe des Managers (`gegnerpunkt` in `tabelle.js`).
- Ein neues Spiel bekommt eine Saison 0. Die drei schwächsten Vereine der 1. und 2. Liga gelten als Aufsteiger, die drei stärksten der 2. und 3. Liga als Absteiger, dazu drei der 3. Liga und drei zufällige Amateurvereine, damit alles zu den Ligen der Saison 1 passt. Tabellen und Pokalsieger werden im Hintergrund ausgespielt.
- Ältere Spielstände haben bis zum nächsten Saisonende keine Vorsaison. Regeln in `src/kern/vorsaison.js`.

## Kalender und Saisonspiele

- **Kalender** (`src/kern/kalender.js`): Liga samstags vom 24. August bis 17. Mai, Pokale am Mittwoch nach dem Liga-Spieltag aus `TERMINE`, die Endspiele mittwochs und samstags bis 31. Mai, Winterpause nach dem 17. Spieltag, Wintervorbereitung vom 6. bis 19. Januar, 18. Spieltag am 25. Januar. Nur Anzeige, ohne Jahr und in jeder Saison gleich. In der Kopfzeile steht der heutige Tag (`heute`): montags vor dem Spiel, nach einem Pokalabend und vor einem Finale am Samstag donnerstags. Testspiele haben kein eigenes Datum.
- **Anzeigetafel** (`unterzeile` in `spieltag.js`): Unter dem Vereinsnamen steht im Ligaspiel der Platz, der sich mit jedem Tor ändert, dahinter ein Pfeil mit den Plätzen seit dem Anpfiff (am 1. Spieltag kein Pfeil und vor dem Anpfiff nichts), im deutschen Pokal die Liga oder „Amateure“, in Europa das Land. Unter dem Spielstand steht die Uhr (`uhr`), kurz als „67. Min.“, „Elfmeter“ oder „Endstand“. Über dem Spielstand stehen die Platzverweise (`verweiskarten`), links die der Heimelf, rechts die der Gäste: rote Karte für Rot, schräg geteilte in gleicher Größe für Gelb-Rot. Sie erscheinen mit ihrer Szene (`rot` an der Tickerzeile), nie vorher. Die Uhr macht die Spalte nicht breiter, damit lange Vereinsnamen ihren Platz behalten. Die Torschüsse stehen im Reiter „Statistik“ (`statistik`), jede weitere Zahl wäre dort eine Zeile mit `vergleich`. Sie gehören immer zur Partie auf der Anzeigetafel, auch bei mehreren Managern, und zählen erst, wenn ihre Szene läuft.
- **Live-Tabelle** (`src/kern/livetabelle.js`, `unten` in `spieltag.js`): die Tabelle, die bei jetzigem Schlusspfiff gälte. Am Handy schaltet man zwischen Ticker, Spieltag, Tabelle und Statistik um, zuerst ist der Ticker zu sehen. Ab 700 px Breite steht der Ticker immer links, umgeschaltet wird rechts daneben. Die Wahl gilt bis zum Neuladen auch für die nächsten Spieltage. Es zählen nur gezeigte Tore (`P.sc`), nie `m.g`, sonst verriete die Tabelle ein Tor vor seiner Szene. „Live“ ist der Spielstand aus Sicht des Vereins. Bei mehreren Managern gehört die Tabelle zur Liga der Partie auf der Anzeigetafel. Im Pokal gibt es keine Tabelle.
- **Kopf der Seiten unter „Stats“** (`titel` in `tabelle.js`): genau eine große Überschrift mit einer kleinen zweiten Zeile, darunter Saison und Spieltag, dann die Reiter der Seite. Zwischenzeilen im Inhalt bleiben klein, Erklärungen und die Langfassung der Pokalnamen stehen hinter dem Fragezeichen.
- **Saisonspiele** (`src/kern/saisonspiele.js`, Reiter „Spiele“ unter „Stats“): alle Pflichtspiele des heutigen Vereins eines Managers, auch die kommenden. Liegt eine Pokalrunde noch in der Lostrommel, steht sie mit Datum da, aber ohne Gegner und Heimrecht (`verdeckt`). Nach einer Entlassung sind es die Spiele des neuen Vereins. Frühere Saisons kommen aus dem Archiv. „Stats“ öffnet mit diesem Reiter, die Seiten nach dem Spieltag und am Saisonende mit Liga oder Pokal.

## Aufstellung

- Jede Position hat eine feste Farbe (`--pos` in `stil.css`): Tor weiß, Abwehr blau, Mittelfeld grün, Sturm gelb. Überschrift und Streifen zeigen, was der Platz verlangt, das Kürzel, was der Spieler gelernt hat. Rot bleibt für Fehler, und zu jeder Farbe gehört ein Text.
- Nach dem ersten Antippen steht „passt“ bei jedem Tausch, der jemanden auf seine gelernte Position bringt (`tauschPasst` in `src/kern/aufstellung.js`).
- Nach einer Roten Karte bleibt der Platz leer. Die Lücke lässt sich auf der Trainerbank wie ein Spieler antippen und mit jedem aus der Elf tauschen, das kostet keinen Wechsel. Von der Bank darf sie niemand füllen. Beispiel: Rot für einen Verteidiger, Lücke in den Sturm schieben, den Stürmer auf dem Abwehrplatz gegen einen Verteidiger auswechseln.
- Computervereine machen das nach denselben Regeln sofort selbst (`ordneNachRot` in `src/kern/spielberechnung.js`) und wechseln dabei, wenn es sich lohnt. Gegen einen Manager steht es im Ticker.
- Jeder leere Platz in der Abwehr kostet hinten zusätzlich 35 % (`LOCH`). Laut Simulation bringen Lücke hinten und Lücke im Sturm dadurch etwa gleich viele Punkte: hinten offen heißt mehr Tore auf beiden Seiten, vorn offen weniger. Ein Loch im Mittelfeld ist am schlechtesten.

## Trainerbank während einer Szene

- **Vormerken** (`src/kern/bank.js`): `spieleMinute` rechnet eine Minute samt Tor fertig, bevor ihre Zeilen (`P.q`) erscheinen. Wechsel und Umstellungen auf dem Platz stehen deshalb erst in `x.vor` und werden ausgeführt, wenn alle Zeilen gezeigt sind (`wechsleJetzt` in `spieltag.js`), in der Halbzeit beim Verlassen der Bank. So trifft im Ticker niemand mehr nach seiner Auswechslung.
- **Nichts verraten:** Vorgemerkt wird immer, auch wenn gerade nichts passiert. Bank und Ticker („Gleich: …“) sehen in beiden Fällen gleich aus. Solange Zeilen ausstehen, zeigt die Bank den Stand vor der Minute (`x.davor`), also auch noch kein Tor, keine Karte und keine Verletzung. Jede gezeigte Zeile mit `wen` deckt den Spieler auf (`enthuelle`). Neue Ereignisse, die einen Spieler ändern, brauchen deshalb `wen`.
- **Anzeigen:** für die Bank immer `bankansicht(x)` nehmen, nie `x` selbst. Fliegt der Spieler in der Szene vom Platz, platzt der Wechsel und kostet nichts. Spielweise, Ausrichtung, Einsatz und Rufe wirken wie bisher ab der nächsten Minute, Rufe richten sich nach dem gezeigten Spielstand.

## Karten, Karriereende, Entlassung

- **Karten** (`src/kern/karten.js`): Gelbe und Sperren zählen je Wettbewerb auf eigenen Konten: Liga (`yel`, `sus`), DAU-Pokal (`yelP`, `susP`), Europapokal (`yelE`, `susE`). Ein Spiel Pause gibt es nach der fünften, zweiten und dritten Gelben. Das Konto der Liga hieß schon früher so, deshalb gelten Karten und Sperren aus Spielständen bis 0.2.11.1 dort weiter.
- **Rot:** Gelb-Rot sperrt ein Spiel, Notbremse zwei, grobes Foul drei, Tätlichkeit vier (`SPERREN`), nur im selben Wettbewerb. Bei Gelb-Rot wird die Gelbe aus diesem Spiel gestrichen (`streicheGelb`), bei glatt Rot zählt sie. Kommt Rot zur letzten Gelben vor der Sperre, zählt nur Rot, und der Spieler steht wieder eine Karte davor. Abgesessen wird nur, wenn der Verein in diesem Wettbewerb spielt. Im Sommer verfallen Gelbe und Gelbsperren, der Rest einer Rotsperre gilt in der neuen Saison weiter (`kartenImSommer`, Merker `rotL`, `rotP`, `rotE`). Testspiele sitzen nichts ab, und wer in der Liga gesperrt ist, fehlt auch dort.
- **Welches Konto gilt**, sagt im Spiel `x.konto` und im Büro `naechstesKonto`. Es muss an `einsatzbereit`, `besteElf` und `ergaenzeElf` weitergegeben werden, ohne Angabe zählt die Liga. Gelbe stehen ab der ersten unter dem Namen, vor der drohenden Sperre in Rot. Wer im laufenden Spiel verwarnt ist (`x.yel`), hat auf der Trainerbank eine kleine Gelbe Karte neben dem Namen.
- **Karriereende:** Mit 36 ist Schluss. Zur Winterpause steht es in der Zeitung und danach unter dem Namen (`hoertAuf`). Bei Computervereinen rückt Nachwuchs nach, bei Managern niemand: Kaderplanung ist ihre Sache. Das Büro warnt in der Vorbereitung. Fehlen am 1. Spieltag immer noch Spieler zu den Mindestzahlen (`fehlendeSpieler`), hilft je Lücke ein Amateur mit höchstens 2,0 Stärke aus.
- **Entlassung** (`src/kern/amt.js`): Der Vorstand prüft nach jedem Pflichtspiel des Managers, in der Liga auch nach dem letzten und im Pokal nach Hin- wie Rückspiel. Bei 0 % übernimmt der Manager den schlechtesten Computerverein der Liga, am Saisonende den schlechtesten, der drin bleibt. Wer bleiben darf, bekommt im Sommer 10 Punkte dazu. Wer aus der 3. Liga absteigt, wird entlassen und übernimmt einen Aufsteiger.
- **Tore** zählen für die Liga, in der sie gefallen sind. Wechselt jemand die Liga, bleiben sie dort in `liga.weg` stehen (`lasseToreDa` in `kader.js`). Jeder neue Weg aus einem Kader muss das aufrufen.
- **Elfmeterschießen:** Vor dem ersten Schuss wählt jeder Manager fünf Schützen (`x.schuetzen`), danach folgt der Rest nach `schuetzenfolge`. Ein Punkt Stärke gegenüber dem Schnitt der Mitspieler ändert die Quote um 4 Punkte, höchstens 8.

## Vorstand

- **Präsidenten** (`vorstand.json`, Regeln in `src/kern/vorstand.js`): Jeder deutsche Verein, auch jeder Amateurverein, hat einen festen Präsidenten mit Name und einem von fünf Typen. Beides hängt an der `id` des Vereins und steht nicht im Spielstand. Neue deutsche Vereine brauchen dort einen Eintrag, ein Test prüft das.
- **Anzeige:** Vorstand und Fans stehen im Büro nur als Stufe da, nie in Prozent, je eine Zeile weit unten. Ein Tipp klappt Präsident, Gründe und Wirkung auf (`zustand.laune`). Oben erscheint nur die Einbestellung, ein laufendes Versprechen oder die unterste Stufe (`chefwarnung`). Gerechnet wird mit `c.board` und `c.fan` (0 bis 100). Sechs Stufen für den Vorstand ab 0, 10, 25, 45, 65 und 85 (`vorstandsstufe`), Namen in `vorstand.json`.
- **Typen** (`TYPEN`), Punkte je Ligaspiel für Sieg / Niederlage / Minus auf dem Konto: Gemütlicher 3/−2/−6, Schleudersitz 7/−8/−6, Pfennigfuchser 3/−4/−12, Pokalnarr 3/−4/−6, Fanversteher 3/−4/−6. Dazu bei allen ±1 für das Saisonziel. Beim Pfennigfuchser zählt eine Niederlage nur −2, wenn mindestens 500 T in der Kasse liegen (2. Liga 350, 3. Liga 250). Beim Fanversteher kommen je nach Stimmung der Fans −3 bis +3 dazu.
- **Gegner:** Die Erwartung (siehe „Fans“) dreht jedes Ergebnis um höchstens 4 Punkte beim Schleudersitz, 3 beim Fanversteher, 2 beim Pokalnarren, 1 beim Gemütlichen, 0 beim Pfennigfuchser. Ein Sieg bringt immer mindestens 1, eine Niederlage kostet mindestens 1.
- **Pokal** (`POKAL`): Weiterkommen 6, Pokalsieg 30, Ausscheiden −2, jeweils nach Erwartung verschoben, im DAU-Pokal gegen einen Verein aus einer tieferen Liga weitere −6. Beim Pokalnarren zählt alles doppelt.
- **Einbestellung** (`h.chef`): Unter 25 („Vollstes Vertrauen“) bestellt der Präsident den Manager nach einem Pflichtspiel ein. Der verspricht 3, 4 oder 5 Punkte (je nach Saisonziel) aus den nächsten drei Ligaspielen oder sitzt es aus. Gehalten bringt 10, gebrochen kostet 10, Aussitzen oder keine Antwort 3. Danach ist fünf Spieltage Ruhe. Ein Versprechen schützt nicht vor der Entlassung. Nach dem 30. Spieltag gibt es keine Einbestellung mehr, damit jedes Versprechen in der Saison endet.
- **Balance:** Simuliert mit je 100 bis 120 Saisons ohne Eingriffe des Managers. Entlassungen pro Saison: Gemütlicher 0,01, Pokalnarr 0,04, Pfennigfuchser 0,06, Fanversteher 0,13, Schleudersitz 0,25, bis 0.2.13.1 für alle 0,15. Entlassungen nach Pokalspielen sind selten.

## Fans

- **Erwartung** (`erwartung` in `src/kern/fans.js`): −1 (chancenlos) bis 1 (Pflichtsieg) aus Stärke der besten Elf, Heimrecht und ab dem 5. Spieltag dem Abstand in der Tabelle vor dem Spiel. Fans und Vorstand benutzen dieselbe Zahl. Das Büro nennt sie beim nächsten Spiel in Worten. Im Pokal (`pokalerwartung`) erwarten die Fans im Hinspiel eine gute Ausgangslage, danach das Weiterkommen; jedes Tor aus dem Hinspiel zählt dabei wie 0,7 Punkte Stärke. Fällt die Entscheidung, zählt für ihre Laune das Weiterkommen, nicht das Ergebnis des Rückspiels.
- **Ergebnisse** (`bewerteErgebnis`): Liga ±4, Pokalspiel ±3, minus Erwartung mal 3 oder 2. Ab drei Toren Unterschied ±2, ab dem dritten Ligasieg in Folge +1. Ab 70 ist die Kurve verwöhnt, dann zählt ein gutes Ergebnis nur halb.
- **Eintrittspreis** (`murreUeberPreise`): Ab 19 Mark kostet jedes Heimspiel in Liga und Pokal 2 Punkte je Mark über 18, auswärts und im neutralen Finale nichts. Bis 0.2.16.7 war es 1 Punkt nach jedem Ligaspiel, auch auswärts.
- **Fünf Stufen** (`GRENZEN`, Namen in `fans.json`) ab 0, 15, 35, 55 und 88, im Code Boykott, Pfiffe, Skepsis, gute Laune, Ekstase. Boykott: 25 % weniger Andrang. Ekstase: 25 % mehr für Wurst, Bier, Schals.
- **Heimspiel** (`HEIMSPIEL`): Die Stufe ändert die Chancen der Heimelf, ab Minute 76 stärker: Boykott −5/−12 %, Pfiffe −3/−9 %, Ekstase +3/+14 %. Auf neutralem Platz gilt nichts davon. Computervereine bleiben bei 60, also ohne Wirkung. Simuliert mit je 2.700 Spielen: 41,6 % Heimsiege normal, 44,0 % in Ekstase, 39,5 % beim Boykott.
- **Publikumsliebling** (`c.lieb`): gewählt nach dem 5. Spieltag, nach einem Verkauf erst wieder nach dem 22. oder in der nächsten Saison. Es zählen Tore, Stärke, Vereinsurgestein und eigene Jugend (`p.eigen`). Spielt er zu Hause, +1, sitzt er gesund auf der Bank, −1. Geht er, −10. Hört er im Sommer auf, meldet es die Zeitung, und die Stimmung bleibt. Ohne Liebling sagt das Büro, wann die Kurve wählt (`ohneLiebling`). Gekennzeichnet ist er unter „Team“, auf der Trainerbank und im Markt unter „Verkaufen“, in Angeboten und in Geboten der Kollegen.
- **Gründe** (`c.gruende`): Jede Änderung über `bucheStimmung` oder `aendereStimmung` nennt einen Grund, das Büro zeigt die drei wichtigsten seit dem letzten Spiel mit ein bis drei Pfeilen, die Zeile selbst die Summe. Vor jedem Spiel des Managers beginnt die Liste neu.

## Fähigkeiten der Spieler

- Etwa vier von zehn Spielern haben eine Fähigkeit, nie mehr als eine. Name, Positionen und Erklärung stehen in `eigenschaften.json`, Werte und Wirkung im Spiel in `src/kern/eigenschaften.js`. Allrounder (`kannPosition`), Gläserne Knochen (`effektiveStaerke`) und Vereinsurgestein (`gehaltVon`, `sommerwachstum`) stehen in `spieler.js`.
- **Regel:** Keine Fähigkeit ist nur schlecht. Wer einen Nachteil hat, bekommt auch eine starke Seite.
- **Großes Spiel** für die Diva: jedes Pokalspiel und in der Liga jeder Gegner, der gerade auf Platz 1 bis 3 steht.
- **Heißsporn und Abräumer** senken die Zahl der gegnerischen Chancen, zusammen höchstens um 20 %.
- **Vereinsurgestein** wird man erst ab 30. Jeden Sommer trifft es 6 % der älteren Spieler ohne Fähigkeit, sonst stürbe die Sorte aus. Mehrere im Kader zählen beim Lernen nicht doppelt. Beim Vereinswechsel endet es (`nimmAuf`), und die Fans des alten Vereins verlieren 8 Punkte Stimmung, bei einem Star zusätzlich 4.
- **Balance:** Simuliert wurden je 40.000 Spiele zweier gleicher Mannschaften, bei denen ein Spieler die Fähigkeit hat. Ein Punkt mehr Stärke bringt rund 0,09 Tore Unterschied pro Spiel. Die meisten Fähigkeiten liegen zwischen 0,05 und 0,12, der Chancentod bei 0,03. Zauberfuß, Knipser und Turbo liegen zwischen 0,05 und 0,1, „Eiskalt“ bei 0,03 und dafür im Elfmeterschießen vorn. Der Fliegenfänger kostet 0,05 und bringt dafür Zuschauer. Allrounder und Vereinsurgestein wirken nur über Aufstellung, Gehalt und Nachwuchs.

## Standards

- **Vier Aufgaben** (`standards.json`, Regeln in `src/kern/standards.js`): Elfmeter, direkter Freistoß, Freistoßflanke (Szene `halbfeld`) und Ecke. Je Aufgabe gibt es einen Ersten und einen Zweiten. Fehlen beide auf dem Platz, tritt an, wen der Co-Trainer nähme. Einwürfe und das Elfmeterschießen haben damit nichts zu tun.
- **`standards`** enthält nur, was der Manager selbst gewählt hat, beim Verein für alle Spiele, in der Partie (`x.standards`) nur für dieses. Für den Rest gilt `vorschlag`. Beides fehlt in älteren Spielständen, das ist erlaubt.
- **„Automatisch“** ist absichtlich nicht perfekt: Je Aufgabe findet der Co-Trainer mit 0 bis 3 Sternen in 40, 55, 70 oder 85 % der Wochen den Besten (`CO_STANDARDS`), sonst nimmt er den Zweit- bis Viertbesten. Das Los gilt die ganze Woche, auch bei geänderter Elf. Die Anzeige darf nicht verraten, dass er danebenliegt.
- **Computervereine** nehmen immer den Besten laut `eignung`. Sie rechnet mit denselben Werten wie `spieleMinute`; wer dort etwas ändert, muss es hier auch tun.
- **Wirkung:** Der Freistoßgott trifft direkte Freistöße dreimal so oft, ein Flankengott macht den Kopfball nach Ecke und Freistoßflanke um 30 % gefährlicher, mal Kopfballungeheuer. Eiskalt und Chancentod zählen vom Punkt. Stärke, Form und Fitness ändern höchstens rund 10 %. Wer flankt, köpft nicht selbst.
- **Balance:** Weil jetzt immer ein guter Schütze antritt, liegt die Grundquote im Spiel bei 72 statt 75 % (`ELFMETER`). Simuliert mit je 21.600 Spielen: 3,42 Tore pro Spiel, vorher 3,39, verwandelte Elfmeter unverändert 75 %.

## Übung: Fähigkeiten verändern sich

- **`ks`** (0 bis 100) sagt, wie ausgeprägt die Fähigkeit eines Spielers ist. Bei 60 wirkt sie wie in `eigenschaften.js` angegeben, bei 100 um 40 % stärker, kurz vor 0 um 60 % schwächer (`grad` in `spieler.js`). Bei 0 ist sie weg. Fehlt der Wert wie in älteren Spielständen, gilt 60. Angezeigt werden nur fünf Stufen in Worten (`AUSPRAEGUNG` in `bausteine.js`). Regeln in `src/kern/uebung.js`.
- **Training:** `training` in `eigenschaften.json` ordnet jede Fähigkeit einer Trainingsart zu. Passendes Training holt 20 % des Rests bis 100 auf, jede andere Woche kostet 1,6 Punkte. Wer nie übt, verliert sie nach etwa einer Saison.
- **`macke`:** Chancentod, Heißsporn, Gläserne Knochen und Fliegenfänger gewöhnt das passende Training ab, sonst kommen sie langsam bis 60 zurück. Aus einem geheilten Chancentod wird mit 20 % ein Knipser.
- **Charaktersache:** Diva, Joker und Vereinsurgestein haben kein `training` und ändern sich nur durch Ereignisse, Joker und Urgestein entstehen auch von selbst.
- **Spiele:** `merke` notiert in `x.erl`, was ein Spieler erlebt. Nach dem Abpfiff verändert das seine Fähigkeit (`ERLEBNIS`) oder weckt selten eine neue (`WECKT`). Testspiele zählen nicht.
- **Neue Fähigkeiten** entstehen umso seltener, je mehr der Kader schon hat, ab 60 % der Spieler durch Training und Spiele gar nicht mehr.
- **Computervereine** pendeln um 60, ohne dass man ihr Training sieht.
- **Balance:** Simuliert kommen je Manager und Saison rund ein bis anderthalb Fähigkeiten dazu, null bis eine geht verloren. Der Anteil der Könner steigt bei Computervereinen in fünf Jahren von 38 auf rund 45 %.
- **Ereignisse:** `ks` ändert die Ausprägung (mindestens 5 bleiben), `neu` gibt eine Fähigkeit, `weg` nimmt sie. Bedingungen dazu: `ohne` (noch keine Fähigkeit) und `pos`.

## Training und Eingespieltheit

- **Ablauf der Woche:** Montag trainiert der Manager mit „Woche starten“ (`trainiereJetzt` in `src/kern/training.js`), das gilt bis zum Ligaspiel, auch für ein Pokalspiel dazwischen. Der Tag wird nicht gespeichert, er ergibt sich je Manager: ohne `h.trainiert` ist Montag, sonst der Tag des nächsten Spiels (`heute` in `kalender.js`). `neueTrainingswoche` löscht `h.trainiert` und die Boni, `c.trainiert` merkt sich Computervereine, die schon vor dem Pokal trainiert haben. Wer nicht selbst trainiert, kommt vor dem Anpfiff dran (`trainiereVorDemSpiel`). In der Vorbereitung laufen Training und Testspiel zusammen. Erholung nach dem Spiel (`erhole`) ist davon getrennt.
- **Mehrere Manager** (`naechsterDran`, `hatMontag` in `europa.js`): Erst haben alle Montag, auch wer am Mittwoch nicht spielt. Mit dem letzten beginnt die Woche, dann kommen am Mittwoch nur die Pokalteilnehmer dran und am Samstag wieder alle. Ob das nächste Spiel eines Vereins ein Pokalspiel ist, sagt `istImPokal`, nicht `S.europawoche`. In den Finalwochen haben alle ohne Endspiel frei.
- **Berichte** (`src/kern/kabine.js`, `berichte.json`): kurz im Büro, ausführlich unter „Team“, nie mit Zahlen, nur Spielsysteme sind erlaubt (ein Test prüft das). Sprüche bleiben einen Tag lang gleich. `h.kabine` merkt sich frisch Verletzte, Rückkehrer und Meldungen vom Physio seit dem letzten Spiel.
- **Zeitung:** `h.trainiert.news` ist die Zahl der Meldungen, die montags schon da standen. Ist seitdem nichts gespielt worden, steht am Spieltag eine Vorschau da (`zeitung`).
- **Reiter** (`BEREICHE` in `src/oberflaeche/anzeige.js`): Ein Unterreiter braucht dort nur eine Zeile, Ziele heißen „team/taktik“. `src/bereiche/hinweise.js` sammelt, wo etwas zu entscheiden ist, daraus werden die Punkte an den Reitern und der Kasten „Hinweise“.
- Acht Trainingsarten. Torschuss, Standards (samt Elfmeter) und Zweikampf wirken in allen Spielen der Woche (`TRAINIERT` in `spielberechnung.js`): Torschuss 15 % mehr eigene und 5 % weniger gegnerische Treffer, Standards 50 % mehr eigene und 25 % weniger gegnerische Treffer nach Freistoß, Ecke, Halbfeldflanke und Einwurf, Zweikampf 15 % weniger gegnerische Chancen. Das sind rund 0,2, 0,15 und 0,15 Tore pro Spiel.
- Jeder Verein hat für jedes Spielsystem einen Wert von 0 bis 100. Bei 50 ist er neutral, bei 100 spielt die Mannschaft 10 % stärker, bei 20 6 % schwächer. Angezeigt wird nie die Zahl, nur eine von fünf Stufen (`eingespieltheit.json`, Wunsch von Gernot), auf den Knöpfen als Kästchen.
- Jedes Spiel und die Taktiktafel verbessern das gespielte System. Jeder Liga-Spieltag ohne Einsatz kostet ein System 1,5 Punkte (nicht unter 20), die Sommerpause alle 15.
- Computervereine bleiben meist bei ihrem besten System und gehen selbst an die Taktiktafel.
- Die Werte stehen in `src/kern/eingespieltheit.js`, die Wirkung der Trainings in `src/kern/training.js`, ihre Namen und die Texte hinter dem Fragezeichen (`erklaerung`) in `training.json`. Wer Werte ändert, prüft auch diese Texte.

- **Lernen** (`lernen.js`, nur Manager): Jedes Training übt die Werte unter `werte` in `training.json`. Tempo nach Alter, Talent und Einsätzen (`p.rh`). `c.int` ist die Intensität (−1, 0, 1), `c.serie` zählt Wochen mit demselben Training (ab der dritten weniger Wirkung), `c.einzel` ist das Einzeltraining `[[Nummer, Wert], …]`. Computervereine lernen nebenbei. Normales, abwechslungsreiches Training bringt unterm Strich so viel wie in 0.2.17.2: unter 24 rund +0,34 je Saison, ab 30 rund −0,3.
- **Einstudierte Standards** (`einstudiert.js`, `c.einst`): steigen durch das Training, sinken jede andere Woche, im Sommer stärker.
- **Trainingslager** (`trainingslager.js`, `lager.json`): nur bei `S.vorb === 1`. Der Schwerpunkt ersetzt dort das Training der Woche: `training` in `lager.json` nennt das passende, `trainingDerWoche` liefert es, Intensität und Eintönigkeit zählen nicht. `fahreInsLager` bucht, was das Lager zusätzlich bringt. Danach gibt es genau ein Ereignis mit `lager`.
- **Mentor** (`mentor.js`): entsteht nur durch ein Ereignis mit der Wirkung `mentor`.
- **Trainingsmomente** (`trainingsmomente.js`, `.json`): höchstens zwei je Spiel, passend zu `c.woche`.
- **Tipp** (`tagesform.js`): Die Tagesform fürs nächste Spiel steht schon am Montag fest, der Co-Trainer ahnt ein bis zwei Namen und irrt sich je nach Können.

## Verborgene Spielerwerte

- **Werte** (`src/kern/werte.js`): `p.we` enthält beim Feldspieler Abschluss, Technik, Zweikampf, Kopfball und Athletik, beim Torwart Reflexe, Strafraum, Herauslaufen und Spieleröffnung, `p.nv` die Nerven. `p.s` ist der nach Position gewichtete Schnitt. Wer `p.s` direkt setzt, zieht damit alle Werte mit (`werteVon`).
- **Alte Spielstände** bekommen beim Laden zufällige Werte, die genau zur Stärke passen.
- **Fremde Position** (`effektiveStaerke`): die eigenen Werte nach den Gewichten der neuen Position, dazu 1 Punkt Abzug. Im Schnitt kostet das rund 1,5 Punkte, mit einer Spanne von etwa 0,75 bis 2,6.
- **Anzeige** (`beschreibung.js`): nur Worte, nie Zahlen. Der Irrtum hängt am Namen und an der Kenntnis, bleibt also gleich.
- **Duelle** (`duell.js`): Faktor auf die Trefferquote aus Schütze, Vorlagengeber, genanntem Gegenspieler und Torwart. Der Gegenspieler kommt meist aus der Abwehr, sonst aus dem Mittelfeld (`MITTELFELD_HILFT` in `spielberechnung.js`). Dabei zählt der Platz auf dem Feld, verglichen wird immer mit einem gelernten Abwehrspieler. `mitte` gleicht aus, was Schützen im Schnitt mitbringen. Wer Werte ändert, lässt die Balance-Simulation laufen.

## Spielweisen, Rufe, Halbzeitansprache

- **Spielsysteme** (`formationen.json`, `systeme.json`, Werte in `src/kern/system.js`): acht Stück. `CHARAKTER` gewichtet Abwehr, Mittelfeld und Angriff so, dass alle im Schnitt gleich viele Punkte holen. Jedes schlägt zwei andere (`schlaegt`) und bringt dann 4 % Stärke. Gerechnet wird mit dem Durchschnitt je Mannschaftsteil, die Zahl der Spieler steckt im Charakter.
- **Umstellen im Spiel** kostet keinen Wechsel und wird wie ein Wechsel vorgemerkt (`merkeSystemVor`). Die Mannschaft nimmt die Hälfte ihrer Eingespieltheit mit (`eingespieltImSpiel`). `x.zeit` zählt die Minuten je System, danach wird geübt und verlernt.
- **Spielweise** (`spielweisen.json`, Werte in `src/kern/spielweise.js`): Kurzpass, Flügel, Konter, Lang und weit. Jede schlägt genau eine andere (`schlaegt`) und bringt dann 5 % Stärke, passt sie zum System, noch einmal 3 %. Dazu hat jede eigene Vor- und Nachteile bei Zahl und Güte der Chancen, Fitness und Art der Szenen.
- **Ausrichtung** (`tac.aus`: Mauern −1, Normal 0, Alle vor 1, Pressing 2) und **Einsatz** (`tac.ein`: Brav −1, Normal 0, Eisenhart 1, Abgezockt 2): Die Zahlen sind keine Reihenfolge, immer mit den Konstanten vergleichen. Pressing bringt mehr Chancen, kostet Kraft, lässt Platz dahinter, stört Kurzpass und wird von langen Bällen überspielt. Abgezockt bringt Freistöße, Elfmeter und Karten und schindet Zeit.
- **Computervereine** planen System, Ausrichtung, Spielweise und Einsatz vor dem Spiel (`planDesComputers`). Im Spiel schaut ihr Trainer etwa alle acht Minuten hin (`src/kern/gegnertrainer.js`): Er reagiert auf Spielstand, Überzahl, müde Beine, Spielweise und System des Gegners und stellt höchstens zweimal das System um. Was davon der Manager erfährt, steht unter „Gegnerbeobachtung“.
- **Rufe** (`rufe.json`, Werte in `src/kern/rufe.js`): drei pro Spiel. `passt` rechnet aus Spielstand, Minute, Taktik, Fitness und dem, was gerade zu sehen war (`merkeAnlass`), eine Passung von −1 bis 3 aus. Passend wirkt ein Ruf 7 bis 15 Minuten, sonst 5 bis 9, jede Wirkung schwankt um ±30 %. Bei −1 schadet er. Derselbe Ruf wirkt jedes weitere Mal halb so stark. „Schiri, Brille!“ führt je nach Anlass mit rund 10, 30 oder 50 % auf die Tribüne.
- **Halbzeitansprache:** sechs zur Wahl, einmal pro Spiel und Manager, gleiche Passung und Schwankung wie bei den Rufen, wirkt bis Minute 90. „Kabine verlassen“ ist Glückssache (`glueck`).
- **Antworten** stehen als `ruf…` und `rede…` in `spieltexte.json`: Ruf, Ton (`gut`, `matt`, `nix`, `schlecht`) und Lage (`fuehrung`, `remis`, `rueckstand`, `heim`, `gast`, `neutral`, `nochmal`), ohne Zusatz passen sie immer. `rufgut`, `redegut` usw. passen zu jedem Ruf und jeder Ansprache, `kurzgut` usw. stehen im Ticker. Keine festen Wörter wie „wirkt“ oder „verpufft“, sondern Bilder. Ein Test prüft jede Lage.
- **Erklärtexte** auf Trainerbank, Team und in der Kabine bleiben eine kurze Zeile. Was gegen was gut ist oder wann ein Ruf passt, steht dort nicht (Wunsch von Gernot). Auch der Scout beschreibt seit 0.2.17.1 nur die Schwachstelle und gibt keinen Rat.
- Beim Ändern der Werte `node werkzeug/balance.js --taktik` laufen lassen: Kein System, keine Spielweise, keine Ausrichtung und kein Einsatz soll mehr als etwa 3 Punkte pro Saison über den anderen liegen.

## Schiedsrichter und Fehlentscheidungen

- **`S.schiris`** sind zwölf aktive aus `schiris.json`: Nummer, Alter, Können von 1 bis 10. Das Können steht nirgends, die Zeile vor dem Anpfiff deutet es nur an (`schiriansage`), manchmal gar nicht. Einen Schiri haben nur Partien mit Manager, Testspiele keinen.
- **Sommer** (`altereSchiris`): Alle werden ein Jahr älter, Junge lernen dazu, ab 42 lassen sie nach, spätestens mit 47 ist Schluss. Der Nächste aus der Datenbank rückt nach. Die Zeitung meldet beides.
- **Europapokal** (`S.euschiris`, Namen unter `europa` in `schiris.json`): Es pfeift jemand aus einem Drittland, also aus keinem der beiden beteiligten Länder. Je Auslandsliga gibt es zwei aktive und zwei Nachfolger, die sich im Sommer ohne Zeitungsmeldung ablösen. Jeder hat eine `linie`: Faktor auf Karten, Freistöße und Elfmeter, im Schnitt rund 0,8, je Spiel um bis zu ein Viertel anders, also manchmal auch strenger als daheim. Dazu passiert eine Art Fehler (`stark`) selten und eine (`schwach`) oft. Das Land steht bei der Ansage und auf der Trainerbank (`mitHerkunft`). Ein neues Land braucht Einträge unter `europa` und `aus`.
- **Fehler** (`irrt`): Elfmeter verweigert oder geschenkt, Tor zu Unrecht aberkannt, Wembley-Tor, Gelb für den Falschen. Im Schnitt alle drei bis vier Spiele einer, für beide Seiten gleich oft, bei schwachen Schiris viel häufiger. Sie passieren nur in ruhigen Minuten. Die Zeile mit `fehler` nennt den Verein, dem Unrecht geschieht: Ihm hilft „Schiri, Brille!“ zehn Minuten lang besonders, dem anderen schadet der Ruf. Danach ruft manchmal jemand nach dem Videobeweis, und die Zeitung berichtet.

## Stärkeunterschied und Kantersiege

- **`GEWICHT`** in `spielberechnung.js` sagt, wie stark der Unterschied zwischen zwei Mannschaften durchschlägt: `chancen` und `treffer` in ausführlichen Partien, `schnell` in denen im Hintergrund. Alle drei gemeinsam ändern und danach die Tore pro Spiel über die Grundwerte (0,0588 und 0,014) wieder angleichen. Dieselben Gewichte benutzt `ordnung`.
- **`SCHONGANG`:** Ab drei Toren Vorsprung hat eine Mannschaft ein Drittel weniger Chancen, auch die eines Managers.
- **Balance (0.2.14.4):** Simuliert mit je 96 Saisons, Werte der 1. Liga vorher und nachher: beste Tordifferenz +64 und +52, schlechteste −60 und −50, Siege mit vier oder mehr Toren Unterschied 11,9 und 7,9 %, Tore pro Spiel 3,34 und 3,31. Heimsiege und Remis bleiben gleich, Entlassungen im Rahmen der Schwankung. Der Vorsprung des Meisters auf den Zweiten ändert sich nicht (7 Punkte). Bessere Spieler und passende Taktik zählen etwas weniger als vorher, lohnen sich aber weiter deutlich.
## Mitarbeiter, Gegnerbeobachtung, Vorbereitung

- **Mitarbeiter** (`mitarbeiter.json`): Co-Trainer, Physio, Jugendleiter und Scout, je mit ein bis drei Sternen, Wochengehalt (in der 2. und 3. Liga weniger) und Macke. Sie gehören zum Manager und ziehen bei einer Entlassung mit um. Die Wirkung steht in `src/kern/mitarbeiter.js`.
- **Gegnerbeobachtung** (`schwachstellen.json`): Jeder Gegner eines Managers hat pro Spiel eine Schwachstelle. Die passende Ausrichtung oder der passende Einsatz bringt 6 %, das passende Spielsystem 12 %. Das gilt auch ohne Scout, nur weiß man es dann nicht. Computervereine nutzen keine Schwachstellen. Schwachstelle und Taktik passen zusammen: „konter“ nur gegen „Alle vor“ und Pressing, „spitzen“ nur gegen zwei Stürmer. Regeln in `src/kern/beobachtung.js`.
- **Scout:** meldet, was der Gegner üblicherweise spielt, und irrt sich je nach Können in 35, 20 oder 8 % der Fälle (bis 0.2.17 in 30, 15 oder 0 %). In jedem fünften Spiel weicht der Gegner davon ab (`ueberrasche`), das weiß auch der beste nicht.
- **Urteil zum Plan** (seit 0.2.17.1): `zaehlePlan` zählt je Minute, ob die Taktik die Schwachstelle trifft (`x.gepasst`). Daraus macht `planurteil` „ja“ (ab zwei Dritteln der Minuten), „teils“ (ab einem Viertel) oder „nein“, es steht in `h.kabine.plan`. Der Co-Trainer sagt es im Büro am Montag und nach einem Pokalspiel am Samstag, unabhängig vom Ergebnis. Mit einem, zwei oder drei Sternen verschätzt er sich in 25, 15 oder 6 % der Spiele um eine Stufe (`meinungZumPlan`), nie von „ja“ auf „nein“. Was geholfen hätte, sagt er nicht.
- **Co-Trainer:** erkennt im Spiel die wirkliche Taktik mit 2, 5 oder 10 % je Minute (`beobachte`). Nach jeder Umstellung beginnt er von vorn, bis dahin gilt sein alter Stand. Spielen zwei Manager gegeneinander, nennt die Zeile keine Taktik (`coduell`), sie steht nur auf der Trainerbank. Ohne Co-Trainer erfährt man nichts. Alle Hinweise eines Spiels stehen in `x.hinweise` und mit Minute auf der Trainerbank, die Meldung im Spiel bleibt doppelt so lange stehen wie andere Texte (`dauer`).
- **Physio:** lindert eine frische Verletzung mit 5, 10 oder 20 % sofort um eine Woche, später jede Woche mit 15, 30 oder 45 %. Es steht dann in der Zeitung. „Erholung“ verkürzt nur ältere Verletzungen.
- **Rückkehr nach Verletzung** (`src/kern/verletzung.js`): `ausfall` zählt die Wochen, die jemand wirklich fehlt. Nach einer Woche kostet das 0,3 Form und 5 % Fitness, nach zwei bis drei 1,5 und 15 %, ab vier 2,5 und 35 %. Der Physio mildert den Einbruch um 15, 25 oder 35 %. In den ersten drei Einsätzen (`praxis`) kommt zusätzlich Form zurück. Der Physio meldet jeden Rückkehrer. Computervereine trifft es genauso, ohne Physio.
- **Balance (0.2.14.3):** Simuliert mit rund 750 Saisons je Fassung. Ein Physio bringt mit ein, zwei oder drei Sternen etwa 1,5, 2,3 und 3,4 Punkte pro Saison, vorher 1,1, 2,8 und 3,7 (jeweils ±0,6). Im Schnitt fehlen mit ihm 0,57, 0,53 oder 0,46 Spieler, ohne ihn 0,64. Entlassungen bleiben im Rahmen der Schwankung gleich.
- **Winterpause:** Sind alle Spiele nach dem 17. Spieltag gespielt, beginnt `beginneWoche` in `woche.js` zwei Wochen Vorbereitung (`beginneWinter`). Sie laufen wie im Sommer über `S.vorb`, `istWinter` unterscheidet beide. Alle verlieren 6 Fitness (`WINTERSPECK`, im Sommer 12), Verletzungen heilen je Woche eine Woche ab, Sperren bleiben, Gehälter und Fernsehgeld ruhen, nur Testspiele bringen etwas ein. Ereignisse mit `winter` gibt es nur dann. Simuliert gehen Manager mit rund 80 % Fitness in die Rückrunde, etwa 5 Punkte mehr als vor der Pause.
- **Vorbereitung im Sommer** (`testspiele.json`): Zwei Wochen vor der 1. Pokalrunde, je ein Training und ein Testspiel. Karten und Tore zählen nicht, Verletzungen schon. Gehälter fallen keine an. Computervereine bereiten sich ebenfalls vor. Regeln in `src/kern/vorbereitung.js`.

## Finanzen

- **Trikotsponsor** (`sponsoren.json`): Jede Saison liegen jedem Manager drei Firmen mit drei verschiedenen Vertragsarten vor. `S.firmen` merkt sich, wer schon da war, deshalb sehen zwei Manager nie dieselbe Firma und Namen kehren erst nach Jahren zurück. Firmen mit `peinlich` gehören nur zur gleichnamigen Vertragsart. Der fertige Vertrag steht in `c.sp`.
- **Bandenwerbung** (`banden.json`): eine Wahl je Halbserie, bezahlt pro Heimspiel. „Volle Hütte“ zahlt nach dem Quadrat der Auslastung, die beiden anderen fest, mit Wirkung auf die Fans.
- **Fernsehen:** pro Spieltag Sockel plus Zuschlag je Tabellenplatz, mal `tv` aus `ligen.json`. Im Pokal je Abend `tv` aus `pokale.json`: Grundbetrag und Zuschlag je Runde.
- **Wurst, Bier, Schals:** ein bis drei Mark je Zuschauer, je nach Stimmung der Fans.
- **Ausgaben:** Gehälter, Mitarbeiter, Siegprämie der Mannschaft (35 % der Wochengehälter) und Stadionbetrieb (5 T je 1.000 Plätze und Heimspiel).
- **Buchen:** Jede Änderung der Kasse geht durch `buche` in `src/kern/finanzen.js`, sonst stimmt die Saisonübersicht (`h.buch`, Vorsaison `h.vorbuch`) nicht. Ein Test prüft das.
- **Balance:** Die neuen Ausgaben fangen die neuen Einnahmen etwa auf. Beim Ändern der Werte den Saisongewinn in allen drei Ligen simulieren.

## Transfermarkt

- **Fenster:** offen in beiden Wochen der Vorbereitung im Sommer und in der Winterpause, sonst zu. `neueMarktwoche` läuft nach jedem Liga-Spieltag und jeder Woche der Vorbereitung. Alles zum Markt steht in `S.markt`, Verhandlungen eines Managers in `h.verh`, Angebote für seine Spieler in `h.kauf`.
- **Marktwert** (`src/kern/kader.js`): wächst mit der Stärke, jeder Punkt mehr kostet gut das Doppelte. Talente kosten Aufschlag, ab 30 fällt der Wert. Fähigkeiten machen wenige Prozent aus.
- **Kaufen:** Die Liste zeigt jedem Manager mindestens 14 Spieler, die zur Stärke seiner Mannschaft passen. Erst wird mit dem Verein um die Ablöse gefeilscht, dann mit dem Berater ums Handgeld. Höchstens vier Neue je Fenster.
- **Verkaufen:** Computervereine bieten für Spieler auf der Verkaufsliste 72 bis 100 % des Marktwerts, unaufgefordert 100 bis 120 %. Wer im laufenden Fenster kam, darf erst im nächsten weiter. Kaufpreis und Handgeld liegen im Schnitt über dem Erlös, ein Test prüft das.
- **Unter Managern:** Ein Gebot geht hin und her (`dran`), bis einer annimmt oder ablehnt. Nach dem Ende des Fensters gilt es noch eine Woche.
- **Kadergrenzen für Manager:** 16 bis 24 Spieler, je Position siehe `JE_POSITION`. Nachnamen bleiben im Kader eindeutig. Computervereine haben immer 18 Spieler (2/6/6/4): Nach einem Abgang kommt Ersatz von auswärts, bei einem Zugang geht der Schwächste derselben Position. Untereinander tauschen sie je Marktwoche bis zu vier Spielerpaare.
- **Eingespieltheit:** Jeder Neue kostet alle Systeme 4 Punkte, jeder verkaufte Stammspieler 3.
- **Texte** (`transfers.json`): Wechselgründe, Berater mit Macke und Sprüche. `faktor` steuert das Handgeld, `weich` die Chance auf Nachlass, `platzt` das Risiko. Spielstände merken sich die Reihenfolge, deshalb nur am Ende anfügen.

## Jugend

- **Angebot:** Zu Beginn jeder Saison, auch der ersten, stehen jedem Manager ein bis zwei Spieler (17 oder 18 Jahre) zur Übernahme bereit. Sie stehen in `h.jugend` und verfallen nach der Vorbereitung. Regeln in `src/kern/jugend.js`, Texte in `jugend.json`.
- **Stärke und Talent:** Die Stärke liegt gut anderthalb Punkte unter der Mannschaft, ein Jugendleiter hebt sie an. Wer mehr Talent hat, ist anfangs etwas schwächer. Das Urteil (`urteil`, Nummer des Spruchs) passt zur Schätzung des Jugendleiters, nicht zum wahren Talent.
- **Übernehmen:** kostet keine Ablöse und keine Eingespieltheit und zählt nicht zu den vier Neuen je Fenster. Es gelten die Kadergrenzen. In der ersten Saison (`lehre`) ist ein Verkauf gesperrt, damit niemand die Jugend sofort zu Geld macht.
- Computervereine bekommen keine Angebote, ihr Nachwuchs rückt in `altereKader` nach.

## Talent

- **Geheim:** Jeder Spieler hat Talent in fünf Stufen (`tal`, 1 bis 5), angezeigt als 1, 1½, 2, 2½ oder 3 Sterne (`talentsterne` in `bausteine.js`), auch bei Computervereinen und im Ausland. Der wahre Wert darf nirgends erscheinen, auch nicht indirekt über Preise oder Texte. Regeln in `src/kern/talent.js`.
- **Verteilung:** richtet sich nach der Grundstärke des Vereins (`niveau`). In der 1. Liga ist es im Schnitt knapp Stufe 4, in der 2. Stufe 3, in der 3. gut Stufe 2. Ausreißer gibt es überall.
- **Schätzung:** Die Sterne (Spalte „Tal“ in Team und Markt) zeigen, was ein Mitarbeiter glaubt: der Jugendleiter bei Jugendangeboten, der Co-Trainer bei der eigenen Mannschaft, der Scout am Markt und bei Kollegen. Wie gut man jemanden kennt (`kenntnis`, 0 bis 4), hängt am Können des Zuständigen, bei der eigenen Mannschaft kommt eine Stufe dazu. Die Schätzung stimmt damit in rund 26, 37, 50, 74 und 91 % der Fälle. Je besser man ihn kennt, desto heller leuchten die Sterne (`kennt0` bis `kennt4` in `stil.css`).
- **`blick`** ist der feste Irrtum je Spieler. Deshalb ändert sich die Schätzung nur, wenn der Mitarbeiter wechselt oder ein anderer zuständig wird.
- **Wirkung:** Bis 23 bestimmt Talent, wie viel jemand im Training und im Sommer dazulernt. Von 24 bis 27 zählt das jedes Jahr ein Fünftel weniger (`lernanteil`), ab 28 macht es nur noch −0,06 bis +0,04 Stärke pro Sommer aus.
- Neue Spieler entstehen immer über `spieler.js` und bekommen dort ihr Talent. In `spieler.json` steht keines: Es wird bei jedem neuen Spiel ausgelost, sonst wäre es beim zweiten Mal nicht mehr geheim.

## Zuschauer und Torzähler

- **Zuschauer** (`src/kern/zuschauer.js`): Die Zahl steht beim Anpfiff fest (`m.zu`, nur Partien mit Manager) und wird genau so abgerechnet. Liga: Tabellenplatz und Laune vor dem Spiel, Preis, Liga, Fliegenfänger im Tor der Startelf. Pokal: Laune, Preis, Runde. Das neutrale Finale hat immer 70.000, abgerechnet wird dort ein fester Anteil. Vor der ersten Minute steht die Zahl mit einem Spruch aus `zuschauer.json` im Szenenfeld (Zeile mit `vor`), danach in der Zeitung. In der Kopfzeile (neben Liga und Spieltag oder Pokal und Runde) steht dahinter die Auslastung in Prozent, 100 % nur bei ausverkauftem Haus. Nach dem Abpfiff merkt sich `S.besuch` Zuschauer und Plätze je Partie für die Saisonspiele, im Sommer wandern sie ins Archiv. Für Spiele aus älteren Versionen fehlen sie.
- **Torzähler** (`src/kern/torzaehler.js`): Ligatore in `p.g`, Pokaltore in `p.gp` je Wettbewerb, beide bis zum Sommer. Eigentore und Elfmeterschießen zählen nicht. Im Pokal gibt es die Zahl nur für Spieler der Manager. `null` heißt unbekannt: Der Spieler war bei einem Computerverein, der im Hintergrund getroffen hat. `S.torzaehler` ist die Saison, in der Pokaltore von Anfang an gezählt wurden, ältere Spielstände zeigen sie erst ab der nächsten. „Der Knoten ist geplatzt!“ steht nur da, wenn ein Stürmer 5 oder ein Mittelfeldspieler 8 eigene Pflichtspiele ohne Tor hinter sich hat (`TORFLAUTE`, gezählt in `p.ot`, im Sommer wieder bei null). Sprüche zum 1., 10., 20. und 30. Tor und ab drei Toren in einem Spiel stehen in `torzaehler.json`, höchstens drei Zeilen bei großer Handyschrift. Ein langer Zähler verdrängt „Die Führung“ aus der Torszene.

## Spieltagstexte und Trikots

- **Texte** (`spieltexte.json`): `{a}` Schütze, `{b}` Mitspieler und `{v}` Verein gehören zur handelnden Mannschaft, `{k}` Torwart, `{d}` Abwehrspieler und `{g}` Verein zum Gegner. `src/kern/spieltexte.js` füllt sie und merkt sich zu jedem Namen die Seite. Die ersten Sätze einer Szene (`auf`) und alle Tore nennen `{v}`.
- **Trikots** (`src/oberflaeche/trikot.js`): Namensschilder zeigen die Hauptfarbe als Fläche und die Zweitfarbe als Schrift. Wäre das schlecht lesbar, wird die Schrift schwarz oder weiß und die Zweitfarbe bleibt als Streifen. Bei ähnlichen Farben spielt der Gast in der Zweitfarbe, notfalls in Weiß oder Schwarz.
- **Zeitung:** Zwischen Kopf und Schlagzeile steht klein das letzte Ergebnis (`h.bericht` aus `src/kern/spielbericht.js`): Anlass, Heim, Gast, Torschützen mit Minute (`torminute`), „n.V.“ oder „n.E.“. Es bleibt bis zum nächsten Spiel oder Saisonwechsel stehen und fehlt nach einer Woche ohne Testspiel. Ältere Spielstände zeigen es ab dem nächsten Spiel. Ein Klick auf die Zeitung öffnet „Stats“. Der Kopf bleibt in einer Zeile, `passeZeitungskopfAn` misst dafür seine Breite, auch bei vergrößerter Schrift.
- **Jubel:** Nach einem Heimtor freut sich das Stadion (`jubelheim`), nach einem Auswärtstor nur der Gästeblock (`jubelgast`), auf neutralem Platz die eine Hälfte (`jubelneutral`).
- **Tempo:** Ein Szenentext bleibt je nach Länge stehen (`lesezeit` in `src/bereiche/spieltag.js`), mindestens so lange wie sein `w` in Millisekunden. „Schneller“ teilt alle Zeiten durch 2,2.
- **Ticker:** Eine kurze Zeile je Ereignis, Heim links, Gast rechts, Allgemeines in der Mitte. Wechsel zeigen ▲ für den neuen und ▼ für den ausgewechselten Spieler. Wechsel der Computervereine liefert `spieleMinute` als `wechsel` an der Zeile, nach der sie kommen, oder an der Liste selbst, wenn die Minute damit beginnt. Sie stehen nur im Ticker, ohne Szene. Die Kurzformen stehen in `kurztexte.json`, `src/kern/kurztexte.js` liest den Ausgang einer Chance (gehalten, drüber, geklärt …) am Szenentext ab. Bei neuen `nix`-Texten dort prüfen, ob der Ausgang erkannt wird, sonst steht „vergeben“ da.

## Torszenen

- **Ablauf:** Aufbau (`auf`), Chance (`chance`), Moment (`mom`), manchmal eine Wendung, dann Tor (`tor`) oder nicht (`nix`). Angriffe, die im Sande verlaufen, haben nur `auf` und `aus`. Alle Texte stehen in `szenen.json`, die Auswahl in `src/kern/szenen.js`.
- **Ausgang:** Tore entscheidet allein `spielberechnung.js` nach Chancenart (Schuss, Kopfball, Konter, Freistoß, Elfmeter). Szene und Wendung ändern daran nichts, und kein Text vor dem Ausgang darf ihn verraten. Fehlalarme nutzen denselben Aufbau wie echte Chancen.
- **`szenen`:** Die 15 ältesten stehen in `HAEUFIGKEIT`, je nach Spielweise verschieden oft. Alle anderen tragen `art` und `gewicht`, die zu einem Anlass dazu `nur`. `dabei` verlangt für eine Rolle (`a`, `b`, `d`) jemanden aus einem Mannschaftsteil, etwa `{ "b": "M" }`. `ohne` schließt unpassende Wendungen aus, `standard` markiert ruhende Bälle.
- **`umschalten`:** Ein Teil der Konter beginnt als Angriff des Gegners und kippt dann. `{s}` ist der Angreifer, der den Ball verliert, `{t}` und `{h}` sind Torwart und Abwehrspieler der Kontermannschaft. Das passiert öfter mit der Spielweise Konter und gegen „Alle vor“ (`kippt`). Der erste Teil nutzt normale Szenentexte, damit der Wechsel überrascht.
- **`wendungen`:** `text`, dann der passende Ausgang. `gewicht` steuert die Häufigkeit. Beim Eigentor zählt der Treffer für keinen Spieler. Mit `faelle` bekommt jeder `text` eigene Ausgänge, gemeinsame stehen daneben. `torquote` ist der Richtwert für den Anteil der Tore nach diesem Text in Prozent (`waehleFall`). Er steuert nur, welcher Text kommt, nicht, ob ein Tor fällt. Der Schnitt einer Wendung sollte bei knapp 30 liegen, der Trefferquote aller Chancen, sonst weichen die Anteile stärker ab. `abstauber` heißt: Der Schütze trifft im Nachschuss, beim direkten Freistoß nicht erlaubt.
- **`lagen`:** Texte zu Minute, Spielstand, Spielweise, Pokal oder Fähigkeit des Schützen. Die Bedingungen stehen in `lagenVon`.
- **`alle`:** Texte, die zu jeder Szene außer dem Elfmeter passen.
- **Abwechslung:** `waehleFrisch` nimmt einen Text, der lange nicht zu sehen war. Das Gedächtnis gilt bis zum Neuladen und steht nicht im Spielstand.
- **Neue Texte:** Vereinsnamen ohne Artikel und ohne Genitiv verwenden, Längen prüft `test/szenen.test.js`.
- **Szenen zu einem Anlass:** Trägt eine Szene in `szenen.json` ein `nur` (`pokal`, `finale`, `dorf`, `europa`), kommt sie nur dann vor, mit `gewicht` neben den anderen ihrer `art`. Dasselbe gibt es für die Taktik des Angreifers oder seines Gegners (`taktikanlaesse`), etwa `pressing`, `beton` oder `viererangriff`. `europa` heißt: zwei Vereine aus verschiedenen Ländern. Lagen: `europa` für beide, `reise` nur für den, der nicht zu Hause spielt.

## Dorfplatz, Finale, Pokalsensation

- **Dorfplatz** (`src/kern/dorfplatz.js`, `dorfplatz.json`): Nur im DAU-Pokal bei einem Amateurverein, dort steht `m.dorf`. Jeder Amateurverein hat unter `plaetze` eine feste Macke: Maulwürfe, tiefer Acker, Hang, Traktor als Flutlicht, enger Platz, Pfützen oder Baum. Name und ein Spruch stehen vorher im Büro und auf der Trainerbank, die Wirkung nicht (Wunsch von Gernot). Ein neuer Amateurverein braucht einen Eintrag, ein Test prüft das.
- **Wirkung:** Beim Gast bringt Kurzpass weniger und langer Ball etwas mehr. Dazu kommt die Macke, am Hang spielt jede Mannschaft eine Halbzeit bergab (der Gast die erste). `holperer` ändern die Trefferquote wirklich (`faktor`), höchstens drei `zwischenfaelle` je Spiel bringen Verschnaufen, Müdigkeit oder Mut.
- **Fähigkeiten:** Beim Gast zählen Zauberfuß, Flankengott, Turbo und Freistoßgott eine Stärke weniger, Heißsporn, Abräumer, Pferdelunge, Kopfballungeheuer und Vereinsurgestein eine mehr (`TYPEN`). Das Büro nennt die eigenen Spieler.
- **Balance** (je 500 Spiele, Heimsiege der Amateure je nach Macke): gegen einen starken Erstligisten 0 bis 3 %, gegen einen Zweitligisten 7 bis 23 % (ohne Dorfplatz 10 bis 15 %), gegen einen Drittligisten 27 bis 68 % (ohne 43 %). Am gefährlichsten ist der Traktor.
- **Finale** (`src/kern/finale.js`, `finale.json`): `m.finale` gilt in jedem Pokal. Vor dem Anpfiff laufen Einlauf und Hymne, danach kommt die Siegerehrung (`src/bereiche/siegerehrung.js`). In 40 % der Fälle fällt der Pokal herunter, dann steht es auch in der Zeitung (`m.delle`). Zum Schluss sieht jeder Manager seine Rückkehr: Rathausbalkon oder Heimfahrt im Bus. Der Ablauf liegt in `P.ehrung` und übersteht das Neuladen.
- **Finalwoche:** Steht der Verein in dieser Woche im Endspiel (`istFinalwoche`), klopft es immer, und zwar mit einem Ereignis mit `"wenn": {"finale": true}`.
- **Pokalsensation** (`src/kern/sensation.js`, `sensation.json`): Nur im DAU-Pokal und nur mit Manager. Zwei Klassen Unterschied reichen immer, eine nur bei Amateuren oder klarem Außenseiter. Der Artikel ersetzt die normale Schlagzeile.

## Feiern, Trophäen, Saisonabschluss

- **Trophäen** (`trophaeen.json`, `src/oberflaeche/trophaeen.js`): Jede Liga, auch im Ausland, und jeder Pokal hat ein eigenes Pixelbild mit Namen, alle aus der Computerwelt. Wo Manager gewinnen können, gibt es eigene Sprüche für die Übergabe (`hoch`, in der Hälfte der Fälle). Schlüssel ist die Kennung der Liga oder des Pokals. Zu sehen bei Siegerehrung und Meisterfeier, im Saisonabschluss, hinter dem Fragezeichen unter „Stats“, in der Ehrentafel und im Trophäenschrank.
- **Trophäenschrank** (`src/kern/schrank.js`, `schrank.json`, Büro): `h.titel` sammelt die Titel des Managers als [Trophäe, Saison, Verein] und bleibt ihm nach einer Entlassung. Ältere Spielstände bekommen ihre Titel beim Laden aus dem Archiv. Wer nach einem Titel noch in derselben Saison den Verein wechselte, dem fehlt dieser eine.
- **Feiern** (`src/kern/saisonfeier.js`, `saison.json`): Nach jedem Ligaspieltag prüft `feieranlass`, ob ein Manager vorzeitig oder am Ende Meister ist, aufsteigt, absteigt oder sich am letzten Spieltag rettet. Gerettet heißt: vorher auf einem Abstiegsplatz oder weniger als drei Punkte davor. Die fertigen Texte liegen in `S.feiern` und kommen vor der Ergebnisseite oder dem Saisonabschluss. Entlassene feiern nicht.
- **Vorzeitiger Titel:** Bierdusche sofort, Übergabe erst am letzten Spieltag, dann ohne zweite Dusche.
- **Meisterrede:** Drei Möglichkeiten, die Wirkung (`h.rede`) kommt erst mit der neuen Saison (`wirkeRede`), nach dem frischen Vertrauen des Vorstands. Sonst wäre sie bei 100 % verpufft.
- **Saisonabschluss** (`src/bereiche/saisonende.js`): Eine Seite je Manager, dann alle Titel mit Auf- und Absteigern, dann die Tabelle. `S.seite` ist die offene Seite.

## Ereignisse im Büro

- **Ablauf:** Nach jedem Liga-Spieltag klopft es mit 75 %, ebenso vor beiden Wochen der Vorbereitung ab der zweiten Saison und vor der zweiten Woche in der ersten. Regeln in `src/kern/ereignisse.js`, Inhalte in `ereignisse.json`.
- **`wenn`:** Bedingungen zur Lage, alle müssen erfüllt sein (`BEDINGUNGEN`), `heim` heißt: Das nächste Ligaspiel ist zu Hause. `taktik` prüft die übliche Taktik des Vereins, `schiri` kündigt einen für das nächste Ligaspiel an, `fehler` heißt: Fehlentscheidung im letzten Ligaspiel, `gegner`: Der nächste ist ein Computerverein. Passende Ereignisse kommen 2,5-mal so oft wie allgemeine. In der Vorbereitung gibt es nur solche mit `vorb`, in der Winterpause nur solche mit `winter`.
- **Antworten:** immer zwei, beide mit Vor- und Nachteil. `wirkung` gilt sofort, `faelle` lost einen Ausgang aus (`gewicht`, sonst 1).
- **Wirkung:** `geld` in Tausend Mark der 1. Liga (darunter weniger), `fan`, `board`, `form`, `fit`, `eing`, `preis` sowie `p` und `q` für einzelne Spieler. `system` übt das System `{f}`, `schiri` ändert die Laune des angekündigten Schiris (−1 bis 1: Karten und Fehler), `zettel` füllt `{taktik}` mit dem, was der nächste Gegner spielt. Geld aus `wirkung` steht automatisch auf dem Knopf, bei `faelle` und Spätfolgen muss `{geld}` im Text stehen.
- **`spaeter`:** Folge nach `wochen` Spieltagen, entweder als Meldung in der Zeitung (`faelle`) oder als eigenes Ereignis (`ereignis`, dort `folge`). Fälle mit `wenn` gelten nur, wenn die Bedingung dann zutrifft, zum Beispiel ob die versprochene Offensive kam. Sie tritt immer noch in derselben Saison ein und verfällt bei einer Entlassung.
- **Platzhalter:** `{p}` und `{q}` Spieler, `{m}` Mitarbeiter, `{r}` anderer Manager, `{v}` Verein, `{sponsor}`, `{platz}`, `{alter}`, `{tore}`, `{gelb}`, `{geld}`, `{f}` ein anderes System, `{s}` Schiri, `{g}` nächster Gegner, `{taktik}`. Namen ohne Genitiv verwenden, bei `{m}` und `{r}` kein „er“ oder „sie“.
- **Folgen:** Jede Antwort hat eine Wirkung, auch das Ignorieren (`ignoriere`). Ein Test prüft das. Der Text auf dem Knopf verrät sie nicht.
- **Training:** Bedingungen `training`, `int`, `eintoenig`, `einzel`, `mentor`, `lager` und `punkt` (Schwerpunkt im Lager), Wirkungen `lern`, `einst`, `frisch` und `mentor`, bei Spielern `w` (Wert) und `nv` (Nerven).
- **Abwechslung:** `evh` im Spielstand merkt sich für alle Manager, was schon da war. Wiederholt wird erst, wenn nichts Neues mehr passt.

## Archiv

- `archiv` im Spielstand enthält jede beendete Saison: alle Spieltage und Pokalrunden, die 15 besten Torjäger je deutscher Liga und die Vereine der Manager. Gepackt und gelesen wird es nur in `src/kern/archiv.js`. Die Tabelle eines Spieltags wird beim Anzeigen berechnet.
- **Komprimiert** (`src/kern/packer.js`, Deflate aus der Bibliothek `fflate`, 15 Bit je Zeichen): Ein Eintrag ist `{ season, z, n }`. `n` enthält Noten, Karten und Torschützen je Spiel, `z` alles andere. Mit vier Managern braucht eine Saison rund 12.000 statt 83.000 Zeichen, je etwa zur Hälfte `z` und `n`. Lesen nur über `beendeteSaison` und `ehrentafel`, die merken sich das Ausgepackte. Ältere Spielstände komprimiert `aktualisiereSpielstand` beim Laden.
- Neue Spiele beginnen mit einer vollständigen Saison 0, nur ohne Torjäger. Spielstände bis Version 0.2.5 kennen aus ihrer letzten Saison nur den Rückblick (`vor`).
- Die Ehrentafel (`ehrentafel` in `src/kern/archiv.js`) liest Meister und Pokalsieger aller Saisons aus dem Archiv.
- Ist der Speicher des Browsers voll, ruft `speicher.set` so lange `raeumeArchiv` auf, bis das Speichern klappt: erst fällt `n` der ältesten Saison weg (dann steht `ohne` im Eintrag), und wenn keine mehr eines hat, die ältesten ganzen Saisons. `S.geraeumt` merkt sich, was weg ist, bis im Büro jemand „Verstanden“ tippt.

## Leerlauf

- Solange nichts passiert, zeigt das Szenenfeld Sprüche aus `leerlauf.json`. `alle` passt immer, `lagen` nur unter den Bedingungen in `leerlauflagen` (`src/kern/leerlauf.js`), `anlass` zu Anpfiff, Halbzeit, Verlängerung, Elfmeterschießen und Abpfiff.
- `{v}` und `{b}` sind Verein und Spieler, um die es geht, `{g}`, `{d}` und `{k}` Verein, Feldspieler und Torwart des Gegners.
- Ein Spruch steht sechs Spielminuten oder bis zum nächsten Ereignis. Er darf keine Chance ankündigen, und in `alle` nichts über Spielstand, Minute oder Wettbewerb behaupten. Höchstens 65 Zeichen.

## Spielstände

- Drei Plätze im `localStorage` (`SPEICHERNAMEN` in `src/oberflaeche/zustand.js`). Der erste trägt den Schlüssel aus Version 0.1.0 und darf nie anders heißen.
- **Nicht lesbar:** Scheitert das Lesen oder Aktualisieren, liefert `speicher.get` `UNLESBAR` statt null. Der Platz gilt als belegt, sein Inhalt bleibt unverändert, bis der Spieler ihn auf der Startseite selbst freigibt. Nie einen solchen Platz von selbst löschen: Vielleicht liegt der Fehler in der neuen Version.
- `S.name` ist der Name, ohne ihn stehen die Namen der Manager da. Ein neues Spiel nimmt den ersten freien Platz und überschreibt nie etwas. Sind alle belegt, muss erst einer gelöscht werden.
- **Herunterladen** (`src/oberflaeche/ausgabe.js`): Die Datei ist JSON mit `version`, `platz`, `datum` und `inhalt`. `inhalt` ist der unveränderte Text aus dem `localStorage`, der Spielstand ist also `JSON.parse(JSON.parse(datei).inhalt)`, das Archiv darin bleibt gepackt. Im Artefakt läuft der Download über `claude.use("downloads")`, dafür muss das Artefakt `downloads` angemeldet haben.
- **Laufendes Spiel:** `S.live` enthält die Partien ab dem Anpfiff (`src/kern/unterbrechung.js`). Gesichert wird nach jedem Knopfdruck, während des Spiels alle zwei Sekunden und beim Verlassen der Seite (warum nicht bei `pagehide`, steht in `src/main.js`). „Weiterspielen“ setzt das Spiel pausiert an derselben Stelle fort. In `zustand.spiel` steht `live` nie, nur im Speicher.
- Bekommt `zustand.partie` ein Feld, das auf Vereine, Spieler oder Mannschaften verweist, muss `packePartie` es durch eine Nummer ersetzen. Passen alte unterbrochene Spiele nicht mehr, `FORMAT` erhöhen: Dann beginnt der Spieltag wieder im Büro.

## Bauen und testen

Einmalig `npm install`, danach:

```
npm run build   # erzeugt index.html (und dist/artefakt.html für das Claude-Artefakt)
npm test
node werkzeug/klicktest.js # klickt index.html im Browser durch, rund eine Minute, braucht Chrome
node werkzeug/balance.js # Balance-Simulation, ein bis vier Minuten
node werkzeug/balance.js --taktik # Taktiken im Vergleich, ein bis zwei Minuten
```

## Klicktest

Die Tests prüfen Regeln, aber kaum Knöpfe. Das macht `werkzeug/klicktest.js` am fertigen `index.html`, vor jeder Veröffentlichung.

- **Fester Ablauf:** drückt der Reihe nach die wichtigen Knöpfe von der Startseite bis zur Ergebnisseite und prüft die Wirkung im Spielstand. Ein neuer wichtiger Knopf bekommt hier eine Zeile.
- **Streifzüge:** Vier Spielstände (Vorbereitung, Hinrunde, Winterpause, Saisonende) mit je 700 zufälligen Klicks. Fehler sind Abstürze, „undefined“ oder „NaN“ im Text, Seiten breiter als 360 Pixel, Sackgassen und Knöpfe, die nie etwas tun. `--knoepfe` zeigt, welche Knöpfe dran waren.
- Chrome wird gesucht, sonst hilft die Umgebungsvariable `CHROME` mit dem Pfad zum Programm.

## Balance-Simulation

Tests prüfen, ob eine Regel stimmt. Die Simulation prüft, ob sich das Spiel noch richtig anfühlt.

- **`node werkzeug/balance.js`** spielt 18 Spielstände mit je drei Saisons ohne Oberfläche und vergleicht die Kennzahlen mit `werkzeug/balance-rahmen.json`: Tore, Heimsiege, Kantersiege, Tordifferenzen, Verletzte, Platzverweise, Entlassungen und Kasse. Liegt ein Wert außerhalb, steht „ZU HOCH“ oder „ZU NIEDRIG“ dabei, und der Befehl endet mit einem Fehler. Kein Eintrag in `package.json`, denn die steckt samt Skripten in `index.html`.
- **`node werkzeug/balance.js --gegen 0.2.14.3`** misst zusätzlich eine andere Version, einen Branch oder einen Commit mit denselben Vereinen und zeigt den Unterschied. „Deutlich“ heißt: größer als drei Standardfehler, also kaum Zufall. Dauert doppelt so lang und braucht die ganze Historie (`git fetch --unshallow`). Geht zurück bis 0.2.13, davor war der Ablauf einer Saison anders.
- **`--taktik`** lässt zwei gleich starke Mannschaften jede Wahl gegen jede andere spielen und zeigt Punkte pro Saison, Tore, Müdigkeit und Karten.
- **`--spiele 36`** macht die Zahlen genauer, `--saisons` ändert die Länge. Bei Vielfachen von 18 kommt jeder Verein gleich oft dran. Der Rahmen passt zu drei Saisons.
- **Der Manager in der Simulation** (`arbeiteImBuero` in `balance-spiel.js`) macht das Nötigste: Sponsor, Jugend, Ersatz für Abgänge, beste Elf, Erholung bei müden Beinen. Kein Personal, kein Stadionausbau, keine Taktik. In jeder der drei Ligen sitzt einer. Wer sein Verhalten ändert, macht alte Messwerte unvergleichbar. Werte aus früheren Einzelsimulationen in diesem Dokument hatten teils andere Manager.
- **Fester Zufall:** Dieselbe Fassung liefert immer dieselben Zahlen, auf jedem Rechner. Eine kleine Änderung am Spiel würfelt aber alles neu, deshalb zählt immer auch der Fehler hinter dem Wert.
- **Rahmen ändern** nur, wenn sich die Balance absichtlich verschiebt, zusammen mit der Änderung und einer Begründung hier. Er ist um die Werte von 0.2.14.6 gelegt und so breit, dass Zufall allein ihn kaum verlässt.
- **Gegenprobe (36 Spielstände):** Gegen 0.2.14.3 erkennt die Simulation die Abmilderung der Kantersiege: 12,3 auf 8,1 % Siege mit vier oder mehr Toren, beste Tordifferenz 66 auf 53, Tore pro Spiel unverändert.

## Datenbank pflegen

- **Vereine** (`vereine.json`): Die `id` verbindet den Verein mit seinem Kader in `spieler.json`. `liga` ist eine Liga aus `ligen.json`, `gast` für Pokalgäste aus dem Ausland oder `amateur`, jeweils zu Beginn eines neuen Spiels. `silben` trennt lange Namen für die Anzeigetafel („Schwarz|wald|heim“), Teile samt Trennstrich höchstens zehn Zeichen, damit es auch bei großer Handyschrift passt. Ausländische Vereine brauchen keinen Kader, ihre Spieler entstehen erst für ein Spiel gegen einen Manager.
- **Spieler** (`spieler.json`): `pos` ist T, A, M oder S (Tor, Abwehr, Mittelfeld, Sturm), `staerke` geht von 1.5 bis 9.9. `eigenschaft` ist leer oder ein Kürzel aus `eigenschaften.json`. Jeder Nachname kommt im Kader nur einmal vor, jeder volle Name im ganzen Spiel nur einmal; Tests melden Dopplungen.
- **Nachnamen** (`nachnamen.json`): Daraus entstehen Nachwuchs, Amateure und Aushilfen. In `spieler.json` kommt jeder höchstens zweimal vor, in einer Liga nur einmal. Anfangsbuchstabe und Nachname sollen keinen echten Fußballer ergeben.
- **Mitarbeiter** (`mitarbeiter.json`): Spielstände merken sich die `id`, deshalb keine löschen oder umbenennen.
- Änderungen an Vereinen und Spielern gelten erst für neu begonnene Spiele. Laufende Spielstände behalten ihre Mannschaften.
- Spielstände merken sich Vereine und Ereignisse nach ihrer Reihenfolge. Einträge nicht umsortieren oder löschen; neue Ereignisse nur am Ende anfügen. Firmen dürfen sich ändern, laufende Verträge stehen im Spielstand. Firmennamen sind erfunden, keine echten Marken.
- Jede Liga hat genau 18 Vereine. Neue Vereine nur am Ende anfügen. Eine weitere Auslandsliga braucht einen Eintrag in `ligen.json`, 18 Vereine und Nachnamen in `namen-europa.json`, dazu 14 Amateurvereine, `pokal` in `ligen.json` und zwei Trophäen in `trophaeen.json`. Wer Vereine ergänzt, muss `aktualisiereSpielstand` in `src/kern/liga.js` für laufende Spielstände erweitern.

## Version und Veröffentlichung

- Die Versionsnummer steht nur in `package.json`, der Startbildschirm liest sie über `src/version.js`.
- **Welche Zahl zählt hoch** (Vorgabe von Gernot, 30. Dezember 2026), am Beispiel 0.2.14.7:

  | Stelle | Zählt hoch, wenn | Beispiel |
  | --- | --- | --- |
  | 0 | die Beta vorbei ist, das entscheidet nur Gernot | 1.0 |
  | 2 | sich das Spiel grundlegend ändert oder alte Spielstände nicht mehr laufen | neue Spielberechnung |
  | 14 | ein neuer Spielbereich oder ein größeres Paket dazukommt | Vorstand und Fans, Winterpause und Auslosung |
  | 7 | etwas Vorhandenes besser wird: Fehler, Balance, Texte, Anzeige, kleine Extras | Physio, Uhr, Live-Tabelle |

  Faustregel: Müsste man Freunden erklären, dass es etwas ganz Neues gibt, zählt die dritte Zahl. Reicht „läuft jetzt runder“, zählt die vierte. Zählt eine Stelle hoch, beginnen die dahinter wieder bei null. Im Zweifel gilt die vierte Zahl, vor einer höheren wird Gernot gefragt. Was gleichzeitig fertig wird, kommt zusammen in eine Version.
- Ablauf: `npm version 0.2.8 --no-git-tag-version` (vier Zahlen lehnt der Befehl ab, dann die Nummer in `package.json` und zweimal in `package-lock.json` von Hand ändern), Abschnitt unter „Versionen“ in der README samt Sprungmarke `<a id="v0.2.8"></a>` ergänzen (die Versionsnummer auf der Startseite führt dorthin), `npm run build`, `npm test`, `node werkzeug/klicktest.js`, `node werkzeug/balance.js`, alles zusammen committen. Meldet die Simulation einen Wert außerhalb des Rahmens, erst klären, dann veröffentlichen. Die Tests prüfen, ob die README die aktuelle Version nennt.
- GitHub Pages veröffentlicht den Branch `main`. Was dort landet, sehen alle Spieler nach wenigen Minuten.
- Ändert sich der Spielstand, muss `aktualisiereSpielstand` in `src/kern/liga.js` ältere Stände umstellen. Die Beispiele `test/spielstand-v1.json` und `test/spielstand-v2.json` prüfen das.
