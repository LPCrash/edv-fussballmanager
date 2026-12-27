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
  { ansicht: team } = await import("../src/bereiche/team.js"),
  { ansicht: buero } = await import("../src/bereiche/buero.js"),
  { ansicht: markt } = await import("../src/bereiche/markt.js");

const spiel = (...clubs) => neuesSpiel(clubs.map((club, i) => ({ n: "M" + i, club })));
const mitKoennen = (posten, n) => MITARBEITER.personen.find((p) => p.posten === posten && p.koennen === n).id;
const alleSpieler = (S) => [
  ...S.clubs.flatMap((c) => c.pl),
  ...S.markt.liste.map((e) => e.p).filter(Boolean),
  ...S.hum.flatMap((h) => (h.jugend || []).map((a) => a.p).filter(Boolean)),
];
const hatTalent = (p) => [1, 2, 3].includes(p.tal) && Math.abs(p.blick) <= 1;
const sterne = (html) => [...html.matchAll(/Talent ca\. <span class="y">(★+)<\/span>/g)].map((x) => x[1].length);

test("Alle Spieler haben Talent", () => {
  assert.ok(alleSpieler(spiel(0, 25)).every(hatTalent));
});

test("Je besser der Mitarbeiter, desto öfter stimmt die Schätzung, aber nie immer", () => {
  const pl = Array.from({ length: 20000 }, () => neuerSpieler("M", 5, 20)),
    quote = [0, 1, 2, 3].map((k) => pl.filter((p) => schaetzeTalent(p, k) === p.tal).length / pl.length);
  [0.46, 0.6, 0.73, 0.88].forEach((soll, k) => assert.ok(Math.abs(quote[k] - soll) < 0.03, `${k}: ${quote[k]}`));
  for (const p of pl) for (const k of [1, 2, 3]) assert.ok(Math.abs(schaetzeTalent(p, k) - p.tal) <= 1);
});

test("Mannschaft schätzt der Co-Trainer, Jugend der Jugendleiter, Fremde der Scout", () => {
  const S = spiel(20),
    [h] = S.hum;
  Object.assign(zustand, { spiel: S, partie: null });
  /* Einer, bei dem jeder Posten zu einem anderen Ergebnis kommt */
  const p = { tal: 1, blick: 0.7 };
  h.mit = { co: mitKoennen("co", 3), jugend: mitKoennen("jugend", 1) };
  assert.deepEqual(["co", "jugend", "scout"].map((k) => geschaetztesTalent(h, p, k)), [1, 2, 2]);

  for (const q of S.clubs[h.club].pl) Object.assign(q, p);
  const [a] = h.jugend;
  h.jugend = [a];
  Object.assign(a.p, p);
  assert.deepEqual([...new Set(sterne(team()))], [1]);
  assert.deepEqual(sterne(buero()), [2]);
  assert.equal(urteilUeber(h, a), JUGEND.talent[2][a.urteil]);
  h.mit = { co: mitKoennen("co", 1), jugend: mitKoennen("jugend", 3) };
  assert.deepEqual([...new Set(sterne(team()))], [2]);
  assert.deepEqual(sterne(buero()), [1]);
  assert.equal(urteilUeber(h, a), JUGEND.talent[1][a.urteil]);

  for (const c of S.clubs) for (const q of c.pl) Object.assign(q, p);
  for (const e of S.markt.liste) if (e.p) Object.assign(e.p, p);
  h.mit = { co: mitKoennen("co", 1), scout: mitKoennen("scout", 3) };
  zustand.markt.teil = "kaufen";
  assert.deepEqual([...new Set(sterne(markt()))], [1]);
  zustand.markt.teil = "verkaufen";
  assert.deepEqual([...new Set(sterne(markt()))], [2]);
});

test("Spielstand aus Version 2.4: Alle bekommen Talent, Jugendspieler behalten ihres", () => {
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
  assert.equal(neu.v, 10);
  assert.ok(alleSpieler(neu).every(hatTalent));
  assert.equal(neu.hum[0].jugend[0].p.tal, 3);
  assert.ok(urteilUeber(neu.hum[0], neu.hum[0].jugend[0]));
  assert.equal(neu.markt.woche, S.markt.woche, "Der Markt läuft weiter");
});

for (const v of ["v1", "v2"])
  test(`Alter Spielstand ${v} bekommt Talent`, async () => {
    const S = aktualisiereSpielstand(
      JSON.parse(await readFile(new URL(`spielstand-${v}.json`, import.meta.url), "utf8")),
    );
    assert.equal(S.v, 10);
    assert.ok(alleSpieler(S).every(hatTalent));
  });
