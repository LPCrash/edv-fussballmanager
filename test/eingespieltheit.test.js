/* Prüft Eingespieltheit, die neuen Trainings und die Umstellung alter Spielstände */
import test from "node:test";
import assert from "node:assert/strict";
import { EINGESPIELT, FORMATIONEN, TRAINING } from "../src/datenbank/index.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { mannschaftswerte, starteSpieltag } from "../src/kern/spielberechnung.js";
import { eingespieltstufe } from "../src/kern/eingespieltheit.js";
import { trainiereVorDemSpiel } from "../src/kern/training.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = () => neuesSpiel([{ n: "Anna", club: 0 }]);

/** Ein Liga-Spieltag ohne Tore, damit nur das Training zählt. */
function woche(S, training, system) {
  const c = S.clubs[0];
  c.tr = training;
  c.tac.f = system;
  c.eing = Object.fromEntries(Object.keys(FORMATIONEN).map((f) => [f, 50]));
  S.vorb = 0;
  trainiereVorDemSpiel(S);
  schliesseSpieltagAb(S, starteSpieltag(S));
  return c;
}

test("Spiele und Taktiktafel verbessern das System, die anderen rosten ein", () => {
  const nurSpiel = woche(spiel(), "ball", "4-3-3").eing,
    mitTafel = woche(spiel(), "taktik", "4-3-3").eing;
  assert.ok(nurSpiel["4-3-3"] > 50);
  assert.ok(mitTafel["4-3-3"] > nurSpiel["4-3-3"]);
  for (const f of Object.keys(FORMATIONEN)) if (f !== "4-3-3") assert.ok(mitTafel[f] < 50, f);
});

test("Eingespielte Mannschaften sind stärker", () => {
  const S = spiel(),
    x = starteSpieltag(S)[0].s[0],
    werte = (eing) => mannschaftswerte({ ...x, eing });
  for (const k of ["T", "D", "M", "A"]) assert.ok(werte(90)[k] > werte(50)[k] && werte(50)[k] > werte(20)[k]);
});

test("Erholung verkürzt ältere Verletzungen, frische nicht", () => {
  const S = spiel(),
    [p, q] = S.clubs[0].pl;
  p.inj = 3;
  Object.assign(q, { inj: 3, nu: 1 });
  woche(S, "erholung", "4-4-2");
  assert.deepEqual([p.inj, q.inj], [1, 3]);
});

test("Spielstand mit Grillabend als Training bekommt Eingespieltheit", () => {
  const S = JSON.parse(JSON.stringify(spiel()));
  S.v = 3;
  S.rd = 10;
  for (const c of S.clubs) {
    delete c.eing;
    delete c.schuss;
  }
  S.clubs[0].tr = "grill";
  const neu = aktualisiereSpielstand(S);
  assert.equal(neu.v, 12);
  assert.ok(neu.clubs.every((c) => TRAINING[c.tr] && c.eing[c.tac.f] > 60));
});

test("Jeder Wert von 0 bis 100 hat eine Stufe, jede Stufe kommt vor", () => {
  const stufen = Array.from({ length: 1001 }, (_, n) => eingespieltstufe(n / 10));
  assert.deepEqual([...new Set(stufen)], EINGESPIELT.map((_, i) => i));
});
