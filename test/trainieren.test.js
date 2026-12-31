/* Prüft den Ablauf vor dem Spiel: erst trainieren, dann aufstellen */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";
import { trainiereJetzt, trainiereVorDemSpiel } from "../src/kern/training.js";

const app = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document = { querySelector: (q) => (q === "#app" ? app : null), activeElement: null };
globalThis.scrollY = 0;
globalThis.scrollTo = () => {};
globalThis.setTimeout = () => 1;
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { aktionen, zeichne } = await import("../src/oberflaeche/anzeige.js"),
  { aktionen: buero } = await import("../src/bereiche/buero.js");

const fit = (c) => c.pl.map((p) => p.fit);

/** Ein Ligaspieltag steht an, alle haben Luft nach oben bei der Fitness. */
function spiel(...namen) {
  const S = neuesSpiel(namen.map((n, i) => ({ n, club: i })));
  Object.assign(S, { vorb: 0, lose: [], europawoche: false });
  for (const h of S.hum) {
    S.clubs[h.club].tr = "lauf";
    for (const p of S.clubs[h.club].pl) p.fit = 70;
  }
  return S;
}

test("Das Training wirkt vor der Aufstellung und nur einmal", () => {
  const S = spiel("Anna", "Bert"),
    [anna, bert] = S.hum.map((h) => S.clubs[h.club]);
  trainiereJetzt(S, S.hum[0]);
  assert.ok(fit(anna).every((f) => f === 79));
  assert.deepEqual(S.hum[0].trainiert.fit, [70, 79]);
  trainiereJetzt(S, S.hum[0]);
  /* Bert hat nicht selbst trainiert, etwa in Tests und Simulationen: Er kommt vor dem Anpfiff dran */
  trainiereVorDemSpiel(S);
  for (const c of [anna, bert]) assert.ok(fit(c).every((f) => f === 79));
  assert.ok(S.hum.every((h) => !h.trainiert && h.geuebt), "Nächste Woche wird wieder trainiert");
});

test("In der Pokalwoche wirkt es halb, in der Vorbereitung gibt es den Schritt nicht", () => {
  const S = spiel("Anna");
  S.vorb = 1;
  trainiereJetzt(S, S.hum[0]);
  assert.ok(!S.hum[0].trainiert);
  Object.assign(S, { vorb: 0, europawoche: true });
  trainiereJetzt(S, S.hum[0]);
  assert.deepEqual(S.hum[0].trainiert.fit, [70, 75]);
});

test("Der Knopf führt vom Büro über die Teamseite zum nächsten Manager und zum Spiel", () => {
  const S = (zustand.spiel = spiel("Anna", "Bert"));
  Object.assign(zustand, { partie: null, bereit: true, reiter: "buero" });
  zeichne();
  assert.match(app.innerHTML, /data-a="trainieren">Trainieren: Waldlauf</);
  assert.doesNotMatch(app.innerHTML, /data-a="done"/);
  aktionen.trainieren();
  zeichne();
  assert.equal(zustand.reiter, "team");
  assert.match(app.innerHTML, /Nach dem Training/);
  assert.match(app.innerHTML, /data-a="done">Fertig, weiter an Bert</);
  buero.train("ball");
  assert.equal(S.clubs[0].tr, "lauf", "Das Training steht fest");

  aktionen.done();
  assert.equal(S.turn, 1);
  aktionen.ready();
  assert.equal(zustand.reiter, "buero");
  aktionen.trainieren();
  /* Nach dem Neuladen: wieder auf der Teamseite */
  aktionen.ready();
  assert.equal(zustand.reiter, "team");
  zeichne();
  assert.match(app.innerHTML, /data-a="done">Zum Spieltag</);
  aktionen.done();
  assert.ok(zustand.partie && S.hum.every((h) => !h.trainiert));
  assert.ok(fit(S.clubs[0]).every((f) => f === 79));
});
