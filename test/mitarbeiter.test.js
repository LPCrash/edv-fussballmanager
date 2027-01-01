/* Prüft Mitarbeiter, Gegnerbeobachtung und Saisonvorbereitung */
import test from "node:test";
import assert from "node:assert/strict";
import { FORMATIONEN, MITARBEITER, SCHWACHSTELLEN, TESTSPIELE } from "../src/datenbank/index.js";
import { bericht, planeGegner, meinungZumPlan, planurteil, zaehlePlan } from "../src/kern/beobachtung.js";
import { DEUTSCHE_LIGEN, aktualisiereSpielstand, ligaVon, neueSaison, neuesSpiel } from "../src/kern/liga.js";
import {
  abfindung,
  bewerber,
  entlasse,
  mitarbeiterAuf,
  personalkosten,
  stelleEin,
} from "../src/kern/mitarbeiter.js";
import { mannschaftswerte, starteSpieltag } from "../src/kern/spielberechnung.js";
import { WOCHEN, naechsteVorbereitungswoche, spieleVorbereitungswoche } from "../src/kern/vorbereitung.js";
import { spieleDurch, starteEuropa } from "../src/kern/europa.js";
import { schliesseEuropawocheAb, schliesseSpieltagAb } from "../src/kern/woche.js";

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));

function bereiteVor(S, wahl = "gleich") {
  let wochen = 0;
  while (S.vorb) {
    wochen++;
    for (const h of S.hum) h.test.wahl = wahl;
    spieleVorbereitungswoche(S);
    assert.equal(S.phase, "test");
    naechsteVorbereitungswoche(S);
  }
  /* Zwischen Vorbereitung und 1. Spieltag liegt die 1. Runde im deutschen Pokal */
  if (S.europawoche) schliesseEuropawocheAb(S, spieleDurch(S, starteEuropa(S)));
  planeGegner(S);
  return wochen;
}

test("Mitarbeiter und Schwachstellen sind vollständig", () => {
  const { posten, personen } = MITARBEITER;
  assert.equal(new Set(personen.map((p) => p.id)).size, personen.length);
  for (const k of Object.keys(posten)) assert.ok(personen.filter((p) => p.posten === k).length >= 4, k);
  for (const p of personen) {
    assert.ok(posten[p.posten] && [1, 2, 3].includes(p.koennen) && p.gehalt > 0, p.id);
    assert.ok(p.macke.kurz && p.macke.meldung.includes("{n}"), p.id);
    for (const k of Object.keys(p.macke.wirkung))
      assert.ok(["form", "fit", "fan", "board", "geld"].includes(k));
  }
  for (const [k, s] of Object.entries(SCHWACHSTELLEN)) {
    assert.ok(s.systeme || s.aus || s.ein, k);
    for (const f of s.systeme || []) assert.ok(FORMATIONEN[f], f);
  }
});

test("Einstellen, bezahlen, entlassen; niemand arbeitet für zwei Manager", () => {
  const S = spiel(0, 40),
    [a, b] = S.hum,
    p = bewerber(S, "co")[0];
  stelleEin(S, a, p.id);
  stelleEin(S, b, p.id);
  assert.equal(mitarbeiterAuf(a, "co"), p);
  assert.equal(mitarbeiterAuf(b, "co"), undefined);
  assert.ok(!bewerber(S, "co").includes(p));
  schliesseSpieltagAb(S, starteSpieltag(S));
  assert.deepEqual(
    a.bill.find((z) => z[0] === "Mitarbeiter"),
    ["Mitarbeiter", -personalkosten(S, a), "personal"],
  );
  assert.ok(!b.bill.some((z) => z[0] === "Mitarbeiter"));
  const kasse = S.clubs[0].cash;
  entlasse(S, a, "co");
  assert.equal(S.clubs[0].cash, kasse - abfindung(S, a, p));
  assert.ok(bewerber(S, "co").includes(p));
});

test("Das Urteil zum Plan zählt die Minuten, in denen die Taktik gepasst hat", () => {
  const urteil = (treffer, sonst) => {
    const x = { hu: true, ziel: "abwehr", tac: { aus: 1 } };
    for (let n = 0; n < treffer; n++) zaehlePlan(x);
    x.tac = { aus: 0 };
    for (let n = 0; n < sonst; n++) zaehlePlan(x);
    return planurteil(x);
  };
  assert.deepEqual([urteil(90, 0), urteil(45, 45), urteil(5, 85), urteil(0, 0)], ["ja", "teils", "nein", null]);
});

test("Der Co-Trainer verschätzt sich beim Plan um höchstens eine Stufe, ein guter seltener", () => {
  const N = 4000,
    falsch = [1, 2, 3].map((koennen) => {
      const h = { mit: { co: MITARBEITER.personen.find((p) => p.posten === "co" && p.koennen === koennen).id } };
      let n = 0;
      for (let i = 0; i < N; i++) {
        const sagt = meinungZumPlan(h, { gepasst: [90, 90] });
        assert.notEqual(sagt, "nein");
        if (sagt !== "ja") n++;
      }
      return n / N;
    });
  [0.25, 0.15, 0.06].forEach((soll, i) => assert.ok(Math.abs(falsch[i] - soll) < 0.04, `${falsch}`));
});

test("Jeder Scout irrt sich mal, ein guter seltener", () => {
  const S = spiel(0),
    h = S.hum[0];
  bereiteVor(S);
  const daneben = ["schlapphut", "fernrohr", "lupe"].map((scout) => {
    h.mit = { scout };
    let n = 0;
    for (let i = 0; i < 1000; i++) {
      h.geg.r = i / 1000;
      if (bericht(S, h).kennung === h.geg.irrtum.s) n++;
    }
    return n / 1000;
  });
  assert.deepEqual(daneben, [0.35, 0.2, 0.08]);
});

test("Der Scoutbericht stimmt, und die passende Taktik macht stärker", () => {
  const S = spiel(0),
    h = S.hum[0];
  bereiteVor(S);
  assert.equal(bericht(S, h), null, "Ohne Scout kein Bericht");
  h.mit = { scout: "lupe" };
  h.geg.r = 0.5;
  const b = bericht(S, h);
  assert.deepEqual([b.kennung, b.sw], [h.geg.meld.s, h.geg.meld.sw]);
  assert.ok(!("rat" in b.schwach), "Was hilft, findet der Manager selbst heraus");
  const vorher = JSON.stringify(h.geg);
  planeGegner(S);
  assert.equal(JSON.stringify(h.geg), vorher, "Der Plan steht für die ganze Woche fest");
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    ich = m.s.find((x) => x.hu),
    gegner = m.s.find((x) => !x.hu);
  assert.equal(gegner.tac.f, h.geg.f);
  const staerke = (tac, ziel) => mannschaftswerte({ ...ich, tac: { ...ich.tac, ...tac }, ziel }).M;
  assert.ok(staerke({ aus: 1 }, "abwehr") > staerke({ aus: 0 }, "abwehr"));
  assert.ok(staerke({ f: "3-5-2" }, "mitte") > staerke({ f: "4-4-2" }, "mitte"));
});

test("Vorbereitung: zwei Wochen vor jeder Saison, ohne Karten und Tore in der Statistik", () => {
  const S = spiel(0, 20, 40);
  for (const art of Object.keys(TESTSPIELE.arten)) {
    const ausland = () => S.clubs.filter((k, i) => !DEUTSCHE_LIGEN.includes(ligaVon(S, i)?.id) && k.land !== "Amateure"),
      vorher = S.clubs[0].eing[S.clubs[0].tac.f];
    assert.equal(bereiteVor(S, art), WOCHEN);
    const c = S.clubs[0];
    assert.ok(c.pl.every((p) => !p.g && !p.yel && !p.sus && !p.red && !p.nu));
    assert.ok(art === "frei" || c.eing[c.tac.f] > vorher);
    assert.ok(
      ausland().every((k) => !k.pl.length),
      "Testgegner bleiben unberührt",
    );
    assert.equal(S.phase, "result", "Der Pokalabend ist gespielt");
    assert.ok(S.hum.every((h) => h.geg && !h.test));
    neueSaison(S);
    assert.equal(S.vorb, 1);
  }
});

test("Spielstand ohne Mitarbeiter und Vorbereitung läuft weiter", () => {
  const S = spiel(0);
  S.v = 4;
  S.rd = 3;
  delete S.vorb;
  delete S.hum[0].test;
  const neu = aktualisiereSpielstand(JSON.parse(JSON.stringify(S)));
  assert.equal(neu.v, 12);
  planeGegner(neu);
  assert.ok(neu.hum[0].geg && !neu.vorb);
  assert.equal(personalkosten(neu, neu.hum[0]), 0);
  neu.hum[0].mit = { scout: "fernrohr" };
  assert.ok(bericht(neu, neu.hum[0]).schwach);
});
