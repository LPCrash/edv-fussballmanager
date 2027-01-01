/* Ein Spielstand der Balance-Simulation, läuft in einem eigenen Thread (siehe balance.js).
   Der Zufall hat einen festen Startwert: Dieselbe Fassung liefert immer dieselben Zahlen.
   Importiert den Spielkern der gewünschten Fassung, deshalb hier nur benutzen, was auch ältere Fassungen
   haben, oder mit `?.` absichern. */
import { parentPort, workerData } from "node:worker_threads";

const { quelle, nr, saisons } = workerData;

/* mulberry32. Muss vor dem Import stehen, weil `helfer.js` sich Math.random dort merkt. */
let stand = (nr + 1) * 0x9e3779b9;
Math.random = () => {
  stand = (stand + 0x6d2b79f5) | 0;
  let t = Math.imul(stand ^ (stand >>> 15), 1 | stand);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Teile, die es in einer älteren Fassung noch nicht gab, sind leer. */
const kern = (datei) =>
    import(new URL(`kern/${datei}.js`, quelle)).catch((e) => {
      if (e.code === "ERR_MODULE_NOT_FOUND" && e.message.includes(`kern/${datei}.js' imported from`)) return {};
      throw e;
    }),
  [liga, spiel, woche, vorbereitung, europa, aufstellung, training, finanzen, ereignisse, vorstand, jugend, transfers, kader, beobachtung, nachspielzeit] =
    await Promise.all(
      ["liga", "spielberechnung", "woche", "vorbereitung", "europa", "aufstellung", "training", "finanzen", "ereignisse", "vorstand", "jugend", "transfers", "kader", "beobachtung", "nachspielzeit"].map(kern),
    );

const LIGEN = ["d1", "d2", "d3"],
  KANTERSIEG = 4,
  MINUTEN = 92;

/** Je Kennzahl Summe und Anzahl, damit sich viele Spielstände richtig zusammenrechnen lassen. */
const werte = {};
function zaehle(name, summe, anzahl = 1) {
  const w = (werte[name] ??= [0, 0]);
  w[0] += summe;
  w[1] += anzahl;
}

/* ---------- Der Manager: ordentlich, aber ohne Finesse ----------
   Er nimmt den ersten Sponsor, übernimmt die Jugend, ersetzt Abgänge, stellt die beste Elf auf und schont müde
   Beine. Kein Personal, kein Ausbau, keine Taktik. Änderungen hier machen alte Messwerte unvergleichbar. */

/** So viele Spieler hält er je Position, wie die Computervereine. */
const KADER = { T: 2, A: 6, M: 6, S: 4 },
  MUEDE = 80,
  HOECHSTENS = 0.5;

/** Holt für jede Lücke den besten Spieler, der höchstens die halbe Kasse kostet. */
function kaufeEin(S, h) {
  const c = S.clubs[h.club];
  for (const [pos, soll] of Object.entries(KADER))
    for (let fehlen = soll - kader.anzahl(c, pos); fehlen > 0; fehlen--) {
      const wahl = transfers
        .angebotFuer(S, h)
        .filter(({ e, p }) => p.pos === pos && e.forderung <= c.cash * HOECHSTENS && !transfers.kaufhindernis(S, h, p))
        .sort((a, b) => b.p.s - a.p.s)[0];
      if (!wahl) break;
      transfers.biete(S, h, wahl.e.nr, "voll");
      if (!transfers.unterschreibe(S, h, wahl.e.nr)) break;
    }
}

/** Immer nur Ballarbeit wird ab 0.2.18 langweilig, ein wenig Abwechslung schadet auch älteren Fassungen nicht. */
const WOCHENPLAN = ["ball", "schuss", "ball", "zwei", "ball", "standard"];

function arbeiteImBuero(S, h) {
  const c = S.clubs[h.club];
  finanzen.waehleSponsor(S, h, 0);
  finanzen.waehleBande(S, h, "ort");
  if (h.ev) ereignisse.beantworte(S, h, Math.random() < 0.5 ? 1 : 2);
  vorstand.antworteDemChef?.(S, h, "wort");
  h.jugend?.forEach((_, i) => jugend.uebernimm(S, h, i));
  if (transfers.marktOffen(S)) kaufeEin(S, h);
  c.tr = c.pl.reduce((s, p) => s + p.fit, 0) / c.pl.length < MUEDE ? "erholung" : WOCHENPLAN[S.rd % WOCHENPLAN.length];
  c.xi = aufstellung.besteElf(c, europa.naechstesKonto?.(S, h.club));
}

/* ---------- Eine Saison ---------- */

const wechsleVerletzte = (partien) => {
  for (const m of partien) for (const x of m.s) if (x.hu) spiel.ersetzeVerletzte(x);
};

function spieleLiga(S) {
  for (const h of S.hum) zaehle("fehlende", S.clubs[h.club].pl.filter((p) => p.inj).length);
  const partien = spiel.starteSpieltag(S);
  const minute = (gruppe, min) => {
      for (const m of gruppe) spiel.spieleMinute(S, m, min);
      wechsleVerletzte(gruppe);
    },
    /* Ab 0.2.15.9 hat jede Partie ihre eigene Nachspielzeit */
    nach = nachspielzeit.setzeNachspielzeit;
  for (let min = 1; min <= (nach ? 90 : MINUTEN); min++) {
    minute(partien, min);
    if (nach && min === 45)
      for (const m of partien) {
        const n = nach(m, "pause");
        zaehle("vorpause", n);
        for (let i = 1; i <= n; i++) minute([m], 45 + i / 100);
      }
  }
  if (nach)
    for (const m of partien) {
      const n = nach(m, "nach");
      zaehle("nachspielzeit", n);
      for (let i = 1; i <= n; i++) minute([m], 90 + i);
    }
  for (const m of partien) {
    const alle = m.s.flatMap((x) => x.c.pl);
    zaehle("verletzte", alle.filter((p) => p.nu).length);
    zaehle("platzverweise", alle.filter((p) => p.red).length);
  }
  woche.schliesseSpieltagAb(S, partien);
}

function spielePokal(S) {
  const partien = europa.starteEuropa(S);
  europa.spieleDurch(S, partien);
  woche.schliesseEuropawocheAb(S, partien);
}

/** Zählt unter `name` mit, wer bei `was` den Verein verliert. */
function mitEntlassungen(S, gefeuert, name, was) {
  const vorher = S.hum.map((h) => h.club);
  was();
  S.hum.forEach((h, i) => {
    if (h.club === vorher[i]) return;
    zaehle(name, 1, 0);
    gefeuert.add(h);
  });
}

function spieleSaison(S, gefeuert) {
  for (;;) {
    while (["result", "finals"].includes(S.phase)) woche.beginneWoche(S);
    if (S.phase === "end") return;
    for (const h of S.hum) arbeiteImBuero(S, h);
    if (S.vorb) {
      vorbereitung.spieleVorbereitungswoche(S);
      vorbereitung.naechsteVorbereitungswoche(S);
      continue;
    }
    beobachtung.planeGegner(S);
    training.trainiereVorDemSpiel(S);
    mitEntlassungen(S, gefeuert, "entlassungen", () => (S.europawoche ? spielePokal(S) : spieleLiga(S)));
  }
}

/* ---------- Auswertung ---------- */

function werteLigaAus(S) {
  for (const id of LIGEN) {
    const l = S.ligen.find((x) => x.id === id);
    for (const [a, b] of l.res.flat()) {
      zaehle(`tore.${id}`, a + b);
      if (id !== "d1") continue;
      zaehle("heimsiege", 100 * (a > b));
      zaehle("remis", 100 * (a === b));
      zaehle("kantersiege", 100 * (Math.abs(a - b) >= KANTERSIEG));
    }
    if (id !== "d1") continue;
    const tabelle = liga.berechneTabelle(S, l),
      differenzen = tabelle.map((z) => z.gf - z.ga);
    zaehle("besteDifferenz", Math.max(...differenzen));
    zaehle("schlechtesteDifferenz", Math.min(...differenzen));
    zaehle("vorsprung", tabelle[0].p - tabelle[1].p);
  }
}

/* Jeder Manager in einer anderen Liga. Nach 18 Spielständen war jeder Verein genau einmal dran. */
const S = liga.neuesSpiel(
  LIGEN.map((id, i) => {
    const vereine = liga.vereineAusDatenbank(id);
    return { n: `Manager ${i + 1}`, club: vereine[nr % vereine.length], farbe: i };
  }),
);
for (let saison = 1; saison <= saisons; saison++) {
  const gefeuert = new Set();
  spieleSaison(S, gefeuert);
  werteLigaAus(S);
  S.hum.forEach((h, i) => {
    zaehle("entlassungen", 0);
    zaehle("amateure", 0);
    if (gefeuert.has(h)) return;
    const { cash } = S.clubs[h.club];
    zaehle("minus", 100 * (cash < 0));
    /* Später spielen die Manager vielleicht in einer anderen Liga */
    if (saison === 1) zaehle(`kasse.${LIGEN[i]}`, cash);
  });
  /* Wer aus der 3. Liga absteigt, verliert seinen Verein erst im Sommer */
  mitEntlassungen(S, gefeuert, "amateure", () => liga.neueSaison(S));
}
parentPort.postMessage(werte);
