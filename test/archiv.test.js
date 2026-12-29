/* Prüft das Archiv: jede beendete Saison lässt sich Spieltag für Spieltag nachlesen */
import test from "node:test";
import assert from "node:assert/strict";
import { beendeteSaison, ehrentafel, saisons, torjaeger } from "../src/kern/archiv.js";
import { spielePokaleDurch } from "../src/kern/europa.js";
import { berechneTabelle, neueSaison, neuesSpiel, spieleHintergrund } from "../src/kern/liga.js";

const kopie = (x) => JSON.parse(JSON.stringify(x));

/** Spielt Ligen und Pokale im Hintergrund zu Ende und verteilt ein paar Tore. */
function spieleSaison(S) {
  spielePokaleDurch(S);
  for (const l of S.ligen) while (l.res.length < 34) spieleHintergrund(S, l);
  S.clubs[0].pl[3].g = 12;
}

test("Archivierte Saisons stimmen Spieltag für Spieltag, auch nach dem Laden", () => {
  let S = neuesSpiel([{ n: "Anna", club: 0 }]);
  const gemerkt = [];
  for (let n = 0; n < 3; n++) {
    spieleSaison(S);
    gemerkt.push(
      kopie({
        season: S.season,
        ligen: S.ligen.map(({ id, fx, res }) => ({ id, fx, res })),
        eu: S.eu,
        tab: Object.fromEntries(S.ligen.map((l) => [l.id, berechneTabelle(S, l)])),
        tore: torjaeger(S, S.ligen[0]),
      }),
    );
    neueSaison(S);
    S = kopie(S);
  }
  assert.deepEqual(saisons(S), [0, 1, 2, 3, 4]);
  for (const g of gemerkt) {
    const b = beendeteSaison(S, g.season);
    assert.deepEqual(
      b.ligen.map(({ id, fx, res }) => ({ id, fx, res })),
      g.ligen,
    );
    assert.deepEqual(b.tab, g.tab);
    assert.deepEqual(b.eu, g.eu);
    assert.deepEqual(b.tore.d1, g.tore);
    assert.deepEqual(b.hum, [[0, "Anna"]]);
    assert.equal(berechneTabelle(S, b.ligen[0], 7)[0].sp, 7);
  }
  assert.ok(JSON.stringify(S.archiv.at(-1)).length < 20000, "Eine Saison bleibt klein");
});

test("Saison 0 ist vollständig und passt zu ihrer Abschlusstabelle", () => {
  for (let n = 0; n < 10; n++) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]),
      b = beendeteSaison(S, 0);
    assert.deepEqual(b.tab, S.vor.tab);
    assert.ok(b.ligen.every((l) => l.res.length === 34));
    for (const k of ["P", "L", "C", "U"]) assert.equal(b.eu[k].runden.at(-1)[0].w, S.vor.sieger[k]);
  }
});

test("Ältere Spielstände behalten den Rückblick auf ihre letzte Saison", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]),
    { vor } = S;
  delete S.archiv;
  assert.deepEqual(saisons(S), [0, 1]);
  spieleSaison(S);
  neueSaison(S);
  assert.deepEqual(saisons(S), [0, 1, 2]);
  assert.equal(beendeteSaison(S, 0), vor);
  assert.equal(beendeteSaison(S, 0).ligen, undefined);
  assert.equal(beendeteSaison(S, 1).ligen.length, S.ligen.length);
});

test("Die Ehrentafel nennt alle Meister und Pokalsieger, auch die der laufenden Saison", () => {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  assert.deepEqual(
    ehrentafel(S).map((e) => e.season),
    [0],
  );
  spieleSaison(S);
  const pokale = Object.fromEntries(Object.entries(S.eu).map(([k, e]) => [k, e.sieger]));
  S.rd = 33;
  assert.deepEqual(ehrentafel(S)[0].sieger, pokale);
  assert.deepEqual(ehrentafel(S)[0].meister, {}, "Vor dem letzten Spieltag gibt es keinen Meister");
  S.rd = 34;
  assert.equal(ehrentafel(S)[0].meister.d1, berechneTabelle(S, S.ligen[0])[0].i, "In den Finalwochen schon");
  S.phase = "end";
  const vorher = ehrentafel(S);
  assert.equal(vorher[0].meister.d1, berechneTabelle(S, S.ligen[0])[0].i);
  neueSaison(S);
  assert.deepEqual(ehrentafel(S), vorher, "Aus dem Archiv kommt dasselbe wie am Saisonende");
  delete S.archiv;
  assert.deepEqual(ehrentafel(S)[0].meister, vorher[0].meister);
});
