/* Prüft Eingespieltheit, die neuen Trainings und die Umstellung alter Spielstände */
import test from "node:test";
import assert from "node:assert/strict";
import { FORMATIONEN, TRAINING } from "../src/datenbank/index.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { mannschaftswerte, starteSpieltag } from "../src/kern/spielberechnung.js";
import { schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = () => neuesSpiel([{ n: "Anna", club: 0 }]);

/** Ein Liga-Spieltag ohne Tore, damit nur das Training zählt. */
function woche(S, training, system) {
  const c = S.clubs[0];
  c.tr = training;
  c.tac.f = system;
  c.eing = Object.fromEntries(Object.keys(FORMATIONEN).map((f) => [f, 50]));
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

test("Torschuss und Elfmeterschießen gelten genau ein Spiel, Erholung verkürzt Verletzungen", () => {
  const S = spiel();
  assert.equal(woche(S, "schuss", "4-4-2").schuss, 1);
  const c = woche(S, "elf", "4-4-2");
  assert.deepEqual([c.schuss, c.pen], [0, 1]);
  S.europawoche = false;
  c.pl[0].inj = 3;
  woche(S, "erholung", "4-4-2");
  assert.equal(c.pl[0].inj, 1);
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
  assert.equal(neu.v, 11);
  assert.ok(neu.clubs.every((c) => TRAINING[c.tr] && c.eing[c.tac.f] > 60));
});
