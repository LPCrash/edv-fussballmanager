/* Prüft die drei Speicherplätze: Namen, Wechseln, Löschen, alter Spielstand auf Platz 1 */
import test from "node:test";
import assert from "node:assert/strict";

const inhalt = new Map();
let voll = false;
globalThis.localStorage = {
  getItem: (k) => inhalt.get(k) ?? null,
  setItem: (k, v) => {
    if (voll) throw new Error("voll");
    inhalt.set(k, v);
  },
  removeItem: (k) => inhalt.delete(k),
};
globalThis.document = { querySelector: () => null };
/* Das Claude-Artefakt lädt über die Umgebung herunter */
let antwort;
globalThis.claude = { use: async () => ({ save: async (d) => antwort(d) }) };
const { SPEICHERNAMEN, UNLESBAR, speicher, standname, zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, ansicht } = await import("../src/bereiche/start.js"),
  { aktionen: bueroaktionen, ansicht: buero, ansichtManager } = await import("../src/bereiche/buero.js"),
  { neuesSpiel } = await import("../src/kern/liga.js");

function beginne(name, manager) {
  Object.assign(zustand.einrichtung, { stand: name, n: 1, names: [manager, "", "", ""] });
  aktionen.start();
}

test("Drei benannte Spielstände nebeneinander, der alte bleibt erhalten", () => {
  assert.equal(SPEICHERNAMEN[0], "anstoss1530");
  /* Ein Stand aus Version 0.2.4 kennt keinen Namen */
  inhalt.set("anstoss1530", JSON.stringify(neuesSpiel([{ n: "Anna", club: 0 }])));
  speicher.liesAlle();
  assert.match(ansicht(), /Anna[^]*Platz 2: frei[^]*Platz 3: frei/);

  beginne(" Mit <Freunden> ", "Bernd");
  assert.equal(zustand.platz, 1);
  assert.match(ansichtManager(), /Spielstand: Mit &#60;Freunden&#62;/);
  zustand.spiel.season = 4;
  aktionen.menue();
  assert.equal(zustand.spiel, null);
  beginne("", "Carla");
  assert.equal(zustand.platz, 2);
  aktionen.menue();
  assert.deepEqual(zustand.gespeichert.map(standname), ["Anna", "Mit <Freunden>", "Carla"]);
  assert.match(ansicht(), /Alle drei Speicherplätze sind belegt/);
  const vorher = [...inhalt.values()];
  beginne("Vierter", "Dora");
  assert.deepEqual([...inhalt.values()], vorher, "Nichts wird überschrieben");

  aktionen.load("1");
  assert.equal(zustand.spiel.season, 4);
  aktionen.menue();
});

test("Umbenennen und Löschen betreffen nur den gewählten Platz", () => {
  aktionen.sumb("0");
  assert.match(ansicht(), /id="umbau"[^>]*value="Anna"/);
  zustand.umbau.name = "Solo";
  aktionen.sname("0");
  aktionen.sfrag("1");
  assert.match(ansicht(), /Wirklich löschen/);
  aktionen.szu();
  assert.ok(inhalt.has(SPEICHERNAMEN[1]));
  aktionen.sfrag("1");
  aktionen.sweg("1");
  assert.deepEqual(zustand.gespeichert.map((S) => S && standname(S)), ["Solo", null, "Carla"]);
});

test("Kann der Browser nicht speichern, bleibt das Spiel offen und warnt", () => {
  aktionen.load("0");
  voll = true;
  aktionen.menue();
  assert.ok(zustand.spiel);
  assert.match(buero(), /speichert gerade nicht/);
  voll = false;
  aktionen.menue();
  assert.equal(zustand.spiel, null);
});

/** Führt `tu` aus, während der Browser höchstens `grenze` Zeichen annimmt. */
function mitGrenze(grenze, tu) {
  const { setItem } = localStorage;
  localStorage.setItem = (k, text) => {
    if (text.length > grenze) throw Object.assign(new Error("voll"), { name: "QuotaExceededError" });
    setItem.call(localStorage, k, text);
  };
  try {
    tu();
  } finally {
    localStorage.setItem = setItem;
  }
}

test("Ist der Speicher voll, weichen erst die Noten, dann ganze Saisons, und das Büro sagt es", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    { z } = S.archiv[0];
  S.archiv = [0, 1, 2, 3].map((season) => ({ season, z, ...(season && { n: "x".repeat(5000) }) }));
  const ganz = JSON.stringify(S).length;

  mitGrenze(ganz - 8000, () => speicher.set(S, 2));
  assert.deepEqual(S.archiv.map((a) => [a.season, !!a.n]), [[0, false], [1, false], [2, false], [3, true]]);
  assert.deepEqual(S.geraeumt, { noten: 2 });
  assert.equal(zustand.ungesichert, false);
  zustand.spiel = S;
  assert.match(buero(), /Weg sind Noten, Karten und Torschützen bis Saison 2\. Tabellen und Ergebnisse sind noch da/);

  mitGrenze(ganz - 15000 - z.length, () => speicher.set(S, 2));
  assert.deepEqual(S.archiv.map((a) => a.season), [2, 3]);
  assert.match(buero(), /Ganz weg sind die Saisons bis Saison 1\./);
  assert.deepEqual(JSON.parse(inhalt.get(SPEICHERNAMEN[2])).geraeumt, { noten: 3, saison: 1 });

  bueroaktionen.geraeumt();
  assert.doesNotMatch(buero(), /Speicher voll/);

  mitGrenze(10, () => speicher.set(S, 2));
  assert.deepEqual(S.archiv.map((a) => a.season), [3], "Die letzte Saison bleibt");
  assert.equal(zustand.ungesichert, true);
  zustand.spiel = null;
  zustand.ungesichert = false;
  localStorage.removeItem(SPEICHERNAMEN[2]);
});

test("Ein beschädigter Spielstand gilt nie als frei und weicht nur auf Wunsch", () => {
  const ganz = JSON.stringify(neuesSpiel([{ n: "Anna", club: 0 }]));
  for (const kaputt of [ganz.slice(0, 5000), "", "null", "{}", '{"v":12,"clubs":[],"hum":[{"club":3}],"ligen":[]}']) {
    inhalt.clear();
    inhalt.set(SPEICHERNAMEN[0], kaputt);
    speicher.liesAlle();
    assert.equal(zustand.gespeichert[0], UNLESBAR);
    assert.match(ansicht(), /Platz 1: nicht lesbar[^]*Platz 2: frei/);

    beginne("Neu", "Bernd");
    assert.equal(zustand.platz, 1, "Das neue Spiel nimmt den nächsten freien Platz");
    aktionen.menue();
    beginne("Neuer", "Carla");
    aktionen.menue();
    beginne("Zu viel", "Dora");
    assert.equal(zustand.spiel, null);
    assert.match(ansicht(), /Alle drei Speicherplätze sind belegt/);
    assert.equal(inhalt.get(SPEICHERNAMEN[0]), kaputt, "Der Inhalt bleibt Zeichen für Zeichen");

    aktionen.sfrag("0");
    assert.match(ansicht(), /Wirklich freigeben/);
    aktionen.szu();
    assert.equal(inhalt.get(SPEICHERNAMEN[0]), kaputt);
    aktionen.sfrag("0");
    aktionen.sweg("0");
    assert.equal(zustand.gespeichert[0], null);
  }
  inhalt.clear();
});

test("Herunterladen liefert den gespeicherten Text Zeichen für Zeichen, auch den nicht lesbaren", async () => {
  const S = neuesSpiel([{ n: "Jörg", club: 0 }]);
  S.name = "Mit: Freunden/!";
  inhalt.set(SPEICHERNAMEN[0], JSON.stringify(S));
  inhalt.set(SPEICHERNAMEN[1], '{"kaputt\ud800');
  inhalt.set(SPEICHERNAMEN[2], "");
  const vorher = [...inhalt];
  speicher.liesAlle();
  let datei;
  antwort = (d) => (datei = d);
  for (const [platz, name] of [`Mit-Freunden-Saison-${S.season}`, "nicht-lesbar", "nicht-lesbar"].entries()) {
    await aktionen.sdatei(String(platz));
    assert.equal(datei.filename, `EDV-Platz-${platz + 1}-${name}.json`);
    /* Einmal durch UTF-8, wie auf der Festplatte */
    assert.equal(JSON.parse(Buffer.from(datei.data).toString()).inhalt, inhalt.get(SPEICHERNAMEN[platz]));
    assert.match(ansicht(), new RegExp(`id="datei${platz}"[^>]*>Datei: EDV-Platz-${platz + 1}`));
  }
  assert.deepEqual([...inhalt], vorher);

  antwort = () => Promise.reject({ code: "declined" });
  await aktionen.sdatei("0");
  assert.match(ansicht(), /Nicht heruntergeladen/);
  inhalt.clear();
});
