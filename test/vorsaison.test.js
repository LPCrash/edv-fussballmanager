/* Prüft Saison 0 und den Rückblick auf die Vorsaison */
import test from "node:test";
import assert from "node:assert/strict";
import { LIGEN, POKALE, VEREINE } from "../src/datenbank/index.js";
import {
  AMATEURE,
  DEUTSCHE_LIGEN,
  aufUndAbstieg,
  berechneTabelle,
  ligaVon,
  neueSaison,
  neuesSpiel,
  spieleHintergrund,
} from "../src/kern/liga.js";
import { neuePokalsaison, spielePokaleDurch, spielklasse } from "../src/kern/europa.js";
import { vorjahreserfolge } from "../src/kern/vorsaison.js";

const teilnehmer = (S, k) => S.eu[k].runden[0].flatMap((p) => [p.a, p.b]);

/** Tabelle, Auf- und Abstieg und Europapokale müssen zu den Ligen der laufenden Saison passen. */
function pruefeVorsaison(S) {
  const { tab, auf, ab, sieger, season } = S.vor;
  assert.equal(season, S.season - 1);
  for (const { id } of LIGEN) {
    const t = tab[id];
    assert.equal(new Set(t.map((z) => z.i)).size, 18);
    assert.ok(t.every((z) => z.sp === 34));
    assert.equal(
      t.reduce((s, z) => s + z.gf - z.ga, 0),
      0,
    );
    for (let k = 1; k < 18; k++) {
      const d = t[k - 1].p - t[k].p || t[k - 1].gf - t[k - 1].ga - (t[k].gf - t[k].ga);
      assert.ok(d >= 0, "Nach Punkten und Tordifferenz sortiert");
    }
    const stufe = DEUTSCHE_LIGEN.indexOf(id);
    t.forEach((z, k) => {
      const rauf = stufe > 0 && k < 3,
        runter = stufe >= 0 && k >= 15,
        neu = rauf ? DEUTSCHE_LIGEN[stufe - 1] : runter ? DEUTSCHE_LIGEN[stufe + 1] || AMATEURE : id;
      assert.equal(ligaVon(S, z.i)?.id || AMATEURE, neu);
      assert.equal(auf.includes(z.i), rauf);
      assert.equal(ab.includes(z.i), runter);
      assert.equal(vorjahreserfolge(S, z.i).includes("meister"), k === 0 && stufe < 1);
    });
    if (stufe < 1) assert.ok(teilnehmer(S, "L").includes(t[0].i), "Meister im ESC-Pokal");
  }
  /* Meister, Pokalsieger oder Finalist, dann die nächsten der Liga */
  const [L, C, U] = ["L", "C", "U"].map((k) => teilnehmer(S, k));
  for (const { id, europaplaetze } of LIGEN.filter((l) => l.europaplaetze)) {
    const [erster, zweiter] = S.vor.pokal[id] || [];
    if (erster != null) {
      assert.notEqual(erster, zweiter);
      if (!L.includes(erster)) assert.ok(C.includes(erster), "Pokalsieger");
      else if (!L.includes(zweiter)) assert.ok(C.includes(zweiter), "Finalist rückt nach");
    }
    const rest = tab[id].map((z) => z.i).filter((i) => !L.includes(i) && !C.includes(i) && i !== sieger.U);
    assert.deepEqual(
      rest.filter((i) => U.includes(i)),
      rest.slice(0, europaplaetze),
    );
  }
  for (const k of Object.keys(POKALE))
    if (sieger[k] != null) {
      assert.ok(vorjahreserfolge(S, sieger[k]).includes(k));
      assert.ok(Object.keys(POKALE).some((q) => teilnehmer(S, q).includes(sieger[k])));
    }
}

test("Saison 0 passt zu Ligen und Europapokalen der ersten Saison", () => {
  for (let n = 0; n < 40; n++) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]);
    pruefeVorsaison(S);
    assert.ok(Object.keys(POKALE).every((k) => S.vor.sieger[k] != null));
    assert.ok(teilnehmer(S, "L").includes(S.vor.sieger.L), "Titelverteidiger");
    assert.ok(S.ligen.every((l) => !l.res.length && l.cl.every((i) => VEREINE[i].liga === l.id)));
  }
});

test("Der Rückblick entspricht dem Endstand der gespielten Saison", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  for (let n = 0; n < 3; n++) {
    for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
    const tab = Object.fromEntries(S.ligen.map((l) => [l.id, berechneTabelle(S, l)])),
      wechsel = aufUndAbstieg(S);
    neueSaison(S);
    assert.deepEqual(S.vor.tab, tab);
    assert.deepEqual(
      S.vor.auf,
      wechsel.flatMap((w) => w.auf),
    );
    pruefeVorsaison(S);
  }
});

test("Ohne Vorsaison gibt es keine Markierungen, nach dem Saisonende schon", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  delete S.vor;
  assert.ok(S.clubs.every((c, i) => !vorjahreserfolge(S, i).length));
  for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
  S.eu = null;
  neueSaison(S);
  pruefeVorsaison(S);
});

test("DAU-Pokal: Töpfe, Heimrecht für die tiefere Liga in jeder Runde", () => {
  for (let n = 0; n < 40; n++) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]),
      amateur = (i) => !ligaVon(S, i),
      { tab } = S.vor,
      oben = [...tab.d1, ...tab.d2.slice(0, 14)].map((z) => z.i),
      runde = S.eu.P.runden[0];
    assert.equal(runde.length, 32);
    assert.equal(runde.flatMap((p) => [p.a, p.b]).filter(amateur).length, 10);
    for (const p of runde) {
      assert.equal([p.a, p.b].filter((i) => oben.includes(i)).length, 1);
      assert.ok(!amateur(p.b), "Amateure spielen zu Hause");
    }
    spielePokaleDurch(S);
    for (const p of S.eu.P.runden.flat()) assert.ok(spielklasse(S, p.a) >= spielklasse(S, p.b));
  }
});

test("Titelverteidiger aus Gastländern spielen nur in einem Europapokal", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    gaeste = VEREINE.flatMap((v, i) => (v.liga === "gast" ? [i] : []));
  for (let n = 0; n < 50; n++) {
    [S.vor.sieger.L, S.vor.sieger.C, S.vor.sieger.U] = gaeste.slice(n % 14);
    neuePokalsaison(S, S.vor);
    assert.equal(new Set(["L", "C", "U"].flatMap((k) => teilnehmer(S, k))).size, 64);
    for (const k of ["L", "C", "U"]) assert.ok(teilnehmer(S, k).includes(S.vor.sieger[k]));
  }
});
