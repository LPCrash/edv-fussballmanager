/* Prüft das geheime Talent: Jeder hat eines, gezeigt wird nur die Schätzung der Mitarbeiter */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JUGEND, MITARBEITER } from "../src/datenbank/index.js";
import { urteilUeber } from "../src/kern/jugend.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { geschaetztesTalent } from "../src/kern/mitarbeiter.js";
import { neuerSpieler } from "../src/kern/spieler.js";
import { schaetzeTalent } from "../src/kern/talent.js";

globalThis.document ??= { querySelector: () => null };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { ansichtAufstellung: team } = await import("../src/bereiche/team.js"),
  { ansicht: buero } = await import("../src/bereiche/buero.js"),
  { ansicht: markt } = await import("../src/bereiche/markt.js");

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
const mitKoennen = (posten, n) => MITARBEITER.personen.find((p) => p.posten === posten && p.koennen === n).id;
const alleSpieler = (S) => [
  ...S.clubs.flatMap((c) => c.pl),
  ...S.markt.liste.map((e) => e.p).filter(Boolean),
  ...S.hum.flatMap((h) => (h.jugend || []).map((a) => a.p).filter(Boolean)),
];
const hatTalent = (p) => [1, 2, 3, 4, 5].includes(p.tal) && Math.abs(p.blick) <= 1;
const sterne = (html) => 
  /* Halbe Sterne zurück in die fünf Stufen des Spiels */
  [...html.matchAll(/Talent etwa ([\d,]+) von 3 Sternen/g)].map((x) => x[1].replace(",", ".") * 2 - 1);

test("Alle Spieler haben Talent", () => {
  assert.ok(alleSpieler(spiel(0, 25)).every(hatTalent));
});

test("Je höher die Liga, desto mehr Talent", () => {
  const S = spiel(0),
    anteil = S.ligen.slice(0, 3).map((l) => {
      const pl = l.cl.flatMap((i) => S.clubs[i].pl);
      return pl.filter((p) => p.tal >= 3).length / pl.length;
    });
  assert.ok(anteil[0] > 0.8 && anteil[0] > anteil[1] && anteil[1] > anteil[2], anteil.join(" "));
  assert.ok(anteil[2] > 0.2, "Auch unten gibt es Talente");
});

test("Je besser man einen Spieler kennt, desto öfter stimmt die Schätzung, aber nie immer", () => {
  const pl = Array.from({ length: 20000 }, () => neuerSpieler("M", 5, 20)),
    quote = [0, 1, 2, 3, 4].map((k) => pl.filter((p) => schaetzeTalent(p, k) === p.tal).length / pl.length);
  [0.225, 0.34, 0.477, 0.73, 0.91].forEach((soll, k) => assert.ok(Math.abs(quote[k] - soll) < 0.03, `${k}: ${quote[k]}`));
  for (const p of pl) for (const k of [2, 3, 4]) assert.ok(Math.abs(schaetzeTalent(p, k) - p.tal) <= 1);
});

test("Mannschaft schätzt der Co-Trainer, Jugend der Jugendleiter, Fremde der Scout", () => {
  const S = spiel(20),
    [h] = S.hum;
  Object.assign(zustand, { spiel: S, partie: null });
  /* Einer, bei dem jeder Posten zu einem anderen Ergebnis kommt */
  const p = { tal: 2, blick: 0.7 };
  h.mit = { co: mitKoennen("co", 3), jugend: mitKoennen("jugend", 1) };
  assert.deepEqual(["co", "jugend", "scout"].map((k) => geschaetztesTalent(h, p, k)), [2, 3, 4]);

  for (const q of S.clubs[h.club].pl) Object.assign(q, p);
  const [a] = h.jugend;
  h.jugend = [a];
  Object.assign(a.p, p);
  assert.deepEqual([...new Set(sterne(team()))], [2]);
  assert.deepEqual(sterne(buero()), [3]);
  assert.equal(urteilUeber(h, a), JUGEND.talent[3][a.urteil]);
  h.mit = { co: mitKoennen("co", 1), jugend: mitKoennen("jugend", 3) };
  assert.deepEqual([...new Set(sterne(team()))], [3]);
  assert.deepEqual(sterne(buero()), [2]);
  assert.equal(urteilUeber(h, a), JUGEND.talent[2][a.urteil]);

  for (const c of S.clubs) for (const q of c.pl) Object.assign(q, p);
  for (const e of S.markt.liste) if (e.p) Object.assign(e.p, p);
  h.mit = { co: mitKoennen("co", 1), scout: mitKoennen("scout", 3) };
  zustand.markt.teil = "kaufen";
  assert.deepEqual([...new Set(sterne(markt()))], [2]);
  zustand.markt.teil = "verkaufen";
  assert.deepEqual([...new Set(sterne(markt()))], [3]);
});

test("Je besser man die Spieler kennt, desto heller die Sterne, eigene besser als fremde", () => {
  const S = spiel(20),
    [h] = S.hum,
    helle = (html) => [...new Set([...html.matchAll(/sterne kennt(\d)/g)].map((x) => +x[1]))];
  Object.assign(zustand, { spiel: S, partie: null });
  zustand.markt.teil = "kaufen";
  h.mit = {};
  assert.deepEqual([team(), buero(), markt()].map(helle), [[1], [0], [0]]);
  h.mit = { co: mitKoennen("co", 3), jugend: mitKoennen("jugend", 2), scout: mitKoennen("scout", 1) };
  assert.deepEqual([team(), buero(), markt()].map(helle), [[4], [2], [1]]);
});

test("Spielstand aus Version 0.2.4: Alle bekommen Talent, Jugendspieler behalten ihres", () => {
  const S = spiel(20),
    [h] = S.hum,
    a = h.jugend[0];
  S.v = 9;
  for (const p of alleSpieler(S)) {
    delete p.blick;
    if (p !== a.p) delete p.tal;
  }
  a.p.tal = 3;
  a.urteil = "Ein Rohdiamant! Bitte nicht fallen lassen.";
  const neu = aktualisiereSpielstand(JSON.parse(JSON.stringify(S)));
  assert.equal(neu.v, 12);
  assert.ok(alleSpieler(neu).every(hatTalent));
  assert.equal(neu.hum[0].jugend[0].p.tal, 5, "Drei von drei Sternen werden fünf von fünf");
  assert.ok(urteilUeber(neu.hum[0], neu.hum[0].jugend[0]));
  assert.equal(neu.markt.woche, S.markt.woche, "Der Markt läuft weiter");
});

for (const v of ["v1", "v2"])
  test(`Alter Spielstand ${v} bekommt Talent`, async () => {
    const S = aktualisiereSpielstand(
      JSON.parse(await readFile(new URL(`spielstand-${v}.json`, import.meta.url), "utf8")),
    );
    assert.equal(S.v, 12);
    assert.ok(alleSpieler(S).every(hatTalent));
  });
