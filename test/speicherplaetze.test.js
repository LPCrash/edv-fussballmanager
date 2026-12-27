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
const { SPEICHERNAMEN, speicher, standname, zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, ansicht } = await import("../src/bereiche/start.js"),
  { ansicht: buero } = await import("../src/bereiche/buero.js"),
  { neuesSpiel } = await import("../src/kern/liga.js");

function beginne(name, manager) {
  Object.assign(zustand.einrichtung, { stand: name, n: 1, names: [manager, "", "", ""] });
  aktionen.start();
}

test("Drei benannte Spielstände nebeneinander, der alte bleibt erhalten", () => {
  assert.equal(SPEICHERNAMEN[0], "anstoss1530");
  /* Ein Stand aus Version 2.4 kennt keinen Namen */
  inhalt.set("anstoss1530", JSON.stringify(neuesSpiel([{ n: "Anna", club: 0 }])));
  speicher.liesAlle();
  assert.match(ansicht(), /Anna[^]*Platz 2: frei[^]*Platz 3: frei/);

  beginne(" Mit <Freunden> ", "Bernd");
  assert.equal(zustand.platz, 1);
  assert.match(buero(), /Spielstand: Mit &#60;Freunden&#62;/);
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
