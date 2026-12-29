/* Prüft Sponsoren, Bandenwerbung, Fernsehgeld und die Saisonübersicht */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { BANDEN, SPONSOREN } from "../src/datenbank/index.js";
import {
  POSTEN,
  bandengeld,
  fernsehgeld,
  neueVertraege,
  vertragstext,
  waehleBande,
  waehleSponsor,
} from "../src/kern/finanzen.js";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { aktualisiereSpielstand, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { zumEndspiel } from "./hilfe.js";

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
const verein = (S, h) => S.clubs[h.club];
const summe = (h) => Object.values(h.buch.posten).reduce((s, v) => s + v, 0);

function spieleWoche(S) {
  for (const h of S.hum) verein(S, h).board = 80;
  if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
  else schliesseSpieltagAb(S, starteSpieltag(S));
}

test("Firmen und Verträge sind vollständig", () => {
  const namen = [...SPONSOREN.firmen.map((f) => f.name), ...BANDEN.firmen];
  assert.equal(new Set(namen).size, namen.length, "Keine Firma doppelt");
  for (const f of SPONSOREN.firmen) assert.ok(f.spruch && f.name.length <= 34, f.name);
  for (const [k, v] of Object.entries(SPONSOREN.vertraege)) {
    for (const [, w] of v.text.matchAll(/{(\w+)}/g)) assert.ok(v.werte[w], `${k}: ${w}`);
  }
});

test("Immer drei Firmen mit verschiedenen Verträgen, jede Saison und für jeden Manager andere", () => {
  const S = spiel(0, 1, 20, 40),
    gesehen = [];
  for (let saison = 1; saison <= 3; saison++) {
    for (const h of S.hum) {
      assert.equal(h.angebote.length, 3);
      assert.equal(new Set(h.angebote.map((a) => a.art)).size, 3);
      gesehen.push(...h.angebote.map((a) => a.name));
      for (const a of h.angebote) assert.doesNotMatch(vertragstext(a), /undefined|{/);
    }
    for (const h of S.hum) neueVertraege(S, h);
  }
  const normal = gesehen.filter((n) => !SPONSOREN.firmen.find((f) => f.name === n).peinlich);
  assert.equal(new Set(normal.slice(0, 24)).size, Math.min(24, normal.length));
  assert.ok(new Set(gesehen).size >= 33, "Kaum Wiederholungen");
});

test("Sponsor und Bande lassen sich nur einmal wählen", () => {
  const S = spiel(0),
    [h] = S.hum,
    c = verein(S, h),
    kasse = c.cash;
  h.angebote[1] = { name: "Test", art: "sofort", woche: 50, sofort: 1000 };
  waehleSponsor(S, h, 1);
  waehleSponsor(S, h, 0);
  assert.equal(c.sp.name, "Test");
  assert.equal(c.cash, kasse + 1000);
  waehleBande(S, h, "huette");
  waehleBande(S, h, "ort");
  assert.equal(c.bande.art, "huette");
  assert.ok(bandengeld(S, h.club, "huette", 0.5) < bandengeld(S, h.club, "ort"));
});

test("Fernsehgeld steigt mit Platz und Liga", () => {
  const S = spiel(0);
  assert.ok(fernsehgeld(S, 0, 1) > fernsehgeld(S, 0, 18));
  assert.ok(fernsehgeld(S, 0, 18) > fernsehgeld(S, 20, 18));
  assert.ok(fernsehgeld(S, 20, 18) > fernsehgeld(S, 40, 18));
});

test("Die Saisonübersicht erklärt jede Mark, zur Rückrunde sind die Banden frei", () => {
  const S = spiel(0, 20, 40),
    start = S.hum.map((h) => verein(S, h).cash);
  while (S.vorb) {
    spieleVorbereitungswoche(S);
    naechsteVorbereitungswoche(S);
  }
  while (S.phase !== "end") {
    spieleWoche(S);
    zumEndspiel(S);
    for (const h of S.hum)
      assert.equal(!!h.banden, S.rd === 0 || !verein(S, h).bande, "Angebote nur ohne Vertrag");
    if (S.rd === 17 && !S.europawoche) assert.ok(S.hum.every((h) => h.banden));
  }
  S.hum.forEach((h, i) => {
    assert.equal(summe(h), verein(S, h).cash - start[i]);
    for (const k of Object.keys(h.buch.posten)) assert.ok(POSTEN[k], k);
    assert.ok(h.buch.posten.tv > 0 && h.buch.posten.bande > 0 && h.buch.posten.kiosk > 0);
  });
  const alt = S.hum[0].buch;
  neueSaison(S);
  assert.equal(S.hum[0].vorbuch, alt);
  assert.deepEqual(S.hum[0].buch, { season: 2, ab: 1, posten: {} });
  assert.equal(verein(S, S.hum[0]).sp, null);
});

test("Nach einer Entlassung beginnen Verträge und Übersicht neu", () => {
  const S = spiel(0),
    [h] = S.hum;
  schliesseSpieltagAb(S, starteSpieltag(S));
  verein(S, h).cash = -99999;
  verein(S, h).board = 1;
  for (let i = 0; i < 9 && h.club === 0; i++) {
    verein(S, h).board = Math.min(1, verein(S, h).board);
    schliesseSpieltagAb(S, starteSpieltag(S));
  }
  assert.notEqual(h.club, 0);
  assert.equal(h.angebote.length, 3);
  assert.equal(h.buch.ab, S.rd + 1);
  assert.equal(verein(S, h).cash - 900, summe(h));
});

for (const v of ["v1", "v2"])
  test(`Alter Spielstand ${v}: Der gewählte Sponsor zahlt weiter`, async () => {
    const alt = JSON.parse(await readFile(new URL(`spielstand-${v}.json`, import.meta.url), "utf8")),
      { club } = alt.hum[0];
    alt.clubs[club].sp = 1;
    const S = aktualisiereSpielstand(alt),
      [h] = S.hum,
      c = verein(S, h);
    assert.deepEqual(c.sp, { name: "Prösterchen Pils", art: "sieg", woche: 60, sieg: 130 });
    assert.equal(h.angebote, undefined);
    const kasse = c.cash;
    spieleWoche(S);
    assert.equal(summe(h), verein(S, h).cash - kasse);
    aktualisiereSpielstand(S);
    assert.equal(c.sp.name, "Prösterchen Pils");
  });
