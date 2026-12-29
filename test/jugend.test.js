/* Prüft das Jugendangebot zum Saisonstart: Angebot, Übernahme, Sperre, Talent, ältere Spielstände */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JUGEND } from "../src/datenbank/index.js";
import { schickeWeg, uebernimm, urteilUeber } from "../src/kern/jugend.js";
import { KADER_MAX, zugangVerboten } from "../src/kern/kader.js";
import { aktualisiereSpielstand, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import { nachname, neuerSpieler, sommerwachstum } from "../src/kern/spieler.js";
import { inDerLehre, istFrisch, schalteVerkauf, zugaenge } from "../src/kern/transfers.js";
import { vereinsstaerke } from "../src/kern/verein.js";
import { naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";
import { zumEndspiel } from "./hilfe.js";

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
const verein = (S, h) => S.clubs[h.club];

function vorbereitungswoche(S) {
  spieleVorbereitungswoche(S);
  naechsteVorbereitungswoche(S);
}

function spieleSaison(S) {
  while (S.phase !== "end") {
    for (const h of S.hum) verein(S, h).board = 80;
    if (S.vorb) vorbereitungswoche(S);
    else if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
    else schliesseSpieltagAb(S, starteSpieltag(S));
    zumEndspiel(S);
  }
}

test("Texte der Jugend sind vollständig", () => {
  for (const pos of "TAMS") assert.ok(JUGEND.auf[pos].length >= 3);
  for (const tal of [1, 2, 3, 4, 5]) assert.equal(JUGEND.talent[tal].length, 4);
  for (const art of ["ja", "nein", "zuspaet"]) for (const t of JUGEND[art]) assert.ok(t.includes("{n}"));
});

test("Jeder Manager bekommt ein bis zwei passende Angebote", () => {
  const zahlen = new Set();
  for (let i = 0; i < 25; i++) {
    const S = spiel(0, 25, 50);
    for (const h of S.hum) {
      const c = verein(S, h),
        namen = [...c.pl, ...h.jugend.map((a) => a.p)].map(nachname);
      zahlen.add(h.jugend.length);
      assert.equal(new Set(namen).size, namen.length);
      assert.equal(new Set(h.jugend.map((a) => a.p.pos)).size, h.jugend.length, "Verschiedene Positionen");
      assert.equal(new Set(h.jugend.map((a) => urteilUeber(h, a))).size, h.jugend.length, "Verschiedene Urteile");
      for (const { p, auf, urteil } of h.jugend) {
        assert.ok(p.age <= 18 && [1, 2, 3, 4, 5].includes(p.tal) && auf && JUGEND.talent[1][urteil]);
        assert.ok(p.s < vereinsstaerke(c), "Keine fertigen Stars");
        assert.equal(zugangVerboten(c, p), "");
      }
    }
  }
  assert.deepEqual([...zahlen].sort(), [1, 2]);
});

test("Übernehmen kostet nichts, zählt nicht als Neuzugang und sperrt den Verkauf für die Saison", () => {
  const S = spiel(20),
    [h] = S.hum,
    c = verein(S, h),
    { p } = h.jugend[0],
    vorher = [c.cash, c.pl.length, c.eing[c.tac.f]];
  uebernimm(S, h, 0);
  uebernimm(S, h, 0);
  assert.deepEqual([c.cash, c.pl.length - 1, c.eing[c.tac.f]], vorher);
  assert.ok(c.pl.includes(p) && h.jugend[0].done.includes(p.n));
  assert.equal(new Set(S.clubs.flatMap((x) => x.pl.map((q) => q.id))).size, S.clubs.flatMap((x) => x.pl).length);
  assert.equal(zugaenge(S, h), 0);
  schalteVerkauf(S, h, p.id);
  assert.equal(h.kauf.filter((a) => a.id === p.id).length, 0);
  S.rd = 17;
  S.vorb = 0;
  assert.ok(istFrisch(S, p), "Auch im Winter noch gesperrt");
  S.season++;
  S.rd = 0;
  assert.ok(!inDerLehre(S, p) && !istFrisch(S, p));
});

test("Bei vollem Kader geht nichts, Absagen und Abwarten lassen das Angebot verfallen", () => {
  const S = spiel(20),
    [h] = S.hum,
    c = verein(S, h);
  while (c.pl.length < KADER_MAX) c.pl.push(neuerSpieler("M", 5, 25, undefined, c.pl));
  uebernimm(S, h, 0);
  assert.ok(h.jugend[0].p, "Angebot steht noch");
  const { p } = h.jugend[0];
  vorbereitungswoche(S);
  assert.equal(h.jugend[0].p, p, "Gilt auch in der zweiten Woche");
  vorbereitungswoche(S);
  assert.equal(h.jugend, undefined);
  assert.ok(h.news.some((t) => t.includes(p.n)));

  const T = spiel(20),
    [g] = T.hum,
    n = verein(T, g).pl.length;
  schickeWeg(g, 0);
  uebernimm(T, g, 0);
  assert.equal(verein(T, g).pl.length, n);
});

test("Mehr Talent wächst schneller", () => {
  const schnitt = (tal) => Array.from({ length: 2000 }, () => sommerwachstum({ tal })).reduce((a, b) => a + b) / 2000;
  assert.ok([1, 2, 3, 4].every((t) => schnitt(t) < schnitt(t + 1)));
});

test("Zur neuen Saison klopft die nächste Jugend an", () => {
  const S = spiel(0, 50);
  spieleSaison(S);
  neueSaison(S);
  for (const h of S.hum) {
    assert.ok(h.jugend.length >= 1 && h.jugend.every((a) => a.p));
    assert.ok(h.news.length >= 2);
  }
});

for (const v of ["v1", "v2"])
  test(`Alter Spielstand ${v} bekommt ab der nächsten Saison Jugendangebote`, async () => {
    const S = aktualisiereSpielstand(
      JSON.parse(await readFile(new URL(`spielstand-${v}.json`, import.meta.url), "utf8")),
    );
    spieleSaison(S);
    neueSaison(S);
    assert.ok(S.hum.every((h) => h.jugend.length >= 1));
    uebernimm(S, S.hum[0], 0);
    vorbereitungswoche(S);
  });
