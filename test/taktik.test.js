/* Prüft Spielweisen, Ausrichtung, Rufe und Halbzeitansprache */
import test from "node:test";
import assert from "node:assert/strict";
import { RUFE, SPIELTEXTE, SPIELWEISEN } from "../src/datenbank/index.js";
import { bericht, planeGegner } from "../src/kern/beobachtung.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { RUFE_PRO_SPIEL, halteAnsprache, rufe, stimmwirkung, verhalle } from "../src/kern/rufe.js";
import { mannschaftswerte, spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { chancenfaktor, mittelGegen, planDesComputers, reagiere } from "../src/kern/spielweise.js";

function partie() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    i = m.s.findIndex((x) => x.hu);
  return { S, m, i, x: m.s[i], y: m.s[1 - i] };
}

test("Jede Spielweise schlägt genau eine andere und wird von einer geschlagen", () => {
  const alle = Object.keys(SPIELWEISEN),
    { x, y } = partie();
  assert.deepEqual(alle.map((k) => SPIELWEISEN[k].schlaegt).sort(), [...alle].sort());
  for (const k of alle) {
    assert.equal(SPIELWEISEN[mittelGegen(k)].schlaegt, k);
    const staerke = (sw) =>
      mannschaftswerte({ ...x, eing: 60, tac: { ...x.tac, sw } }, { ...y, tac: { ...y.tac, sw: k } }).M;
    for (const sw of alle.filter((q) => q !== mittelGegen(k)))
      assert.ok(staerke(mittelGegen(k)) > staerke(sw));
  }
});

test("Konter lebt von „Alle vor“, Kurzpass von Eingespieltheit", () => {
  const { x, y } = partie(),
    chancen = (aus) =>
      chancenfaktor({ ...x, tac: { sw: "konter", aus: 0 } }, { ...y, tac: { sw: "kurz", aus } }),
    normal = (aus) =>
      chancenfaktor({ ...x, tac: { sw: "kurz", aus: 0 } }, { ...y, tac: { sw: "kurz", aus } });
  assert.ok(
    chancen(1) / normal(1) > chancen(0) / normal(0) && chancen(0) / normal(0) > chancen(-1) / normal(-1),
  );
  const verhaeltnis = (eing) =>
    mannschaftswerte({ ...x, eing, tac: { ...x.tac, sw: "kurz" } }).M /
    mannschaftswerte({ ...x, eing, tac: { ...x.tac, sw: "flug" } }).M;
  assert.ok(verhaeltnis(30) < 1 && verhaeltnis(50) === 1);
});

test("Computervereine planen, reagieren, und der Scout meldet den Plan", () => {
  const { S, x, y } = partie(),
    plan = planDesComputers(S, y.ci, x.ci);
  assert.ok(SPIELWEISEN[plan.sw] && [-1, 0, 1].includes(plan.aus));
  x.tac.sw = "kurz";
  y.tac = { ...y.tac, sw: "lang", aus: 0 };
  assert.deepEqual(reagiere(y, x, -1), ["umvor", "umflug"]);
  assert.deepEqual([y.tac.aus, y.tac.sw], [1, "flug"]);
  planeGegner(S);
  S.hum[0].mit = { scout: "lupe" };
  const b = bericht(S, S.hum[0]),
    gegner = starteSpieltag(S)
      .flatMap((m) => m.s)
      .find((q) => q.ci === S.hum[0].geg.ci);
  assert.deepEqual([gegner.tac.sw, gegner.tac.aus], [b.sw, b.aus]);
});

test("Rufe hängen von der Lage ab, nutzen sich ab und sind begrenzt", () => {
  const wirkung = (k, eigene, gegner) => {
    const { m, i, x } = partie();
    m.g[i] = eigene;
    m.g[1 - i] = gegner;
    const erst = (rufe(m, x, k), stimmwirkung(x)),
      zweit = (rufe(m, x, k), stimmwirkung(x));
    return [erst, zweit];
  };
  const [a, b] = wirkung("auf", 0, 1);
  assert.ok(a > b && b > 1);
  assert.equal(wirkung("auf", 1, 0)[0], 1);
  assert.ok(wirkung("ruhig", 1, 0)[0] > 1);
  assert.equal(wirkung("ruhig", 0, 1)[0], 1);

  const { m, x } = partie(),
    fit = () => x.c.pl.filter((p) => x.xi.includes(p.id)).reduce((s, p) => s + p.fit, 0),
    vorher = fit();
  rufe(m, x, "lauft");
  for (let min = 1; min <= 12; min++) verhalle(x, min);
  assert.ok(!x.ruf && fit() < vorher, "Die Rechnung kommt nach zwölf Minuten");
  for (let n = 1; n < RUFE_PRO_SPIEL; n++) assert.ok(rufe(m, x, "ruhig"));
  assert.equal(rufe(m, x, "auf"), null);
});

test("Auf der Tribüne sind alle Rufe weg", () => {
  for (let n = 0; n < 200; n++) {
    const { m, x } = n ? { ...partie.letzte } : (partie.letzte = partie());
    Object.assign(x, { rufe: RUFE_PRO_SPIEL, gerufen: {}, tribuene: false });
    rufe(m, x, "schiri");
    if (!x.tribuene) continue;
    assert.equal(rufe(m, x, "auf"), null);
    return;
  }
  assert.fail("Der Schiri war 200-mal schwerhörig");
});

test("Ansprache wirkt einmal, nach Spielstand, und alle Antworten haben Texte", () => {
  const lage = (k, d) => {
    const { m, i, x } = partie();
    m.g[i] = 2 + d;
    m.g[1 - i] = 2;
    assert.ok(halteAnsprache(m, x, k).t);
    assert.equal(halteAnsprache(m, x, k), null);
    return stimmwirkung(x);
  };
  assert.ok(lage("loben", 1) > 1 && lage("loben", -1) < 1);
  assert.ok(lage("eimer", -1) > 1 && lage("eimer", 1) < 1);
  for (const k of Object.keys(RUFE.rufe))
    for (const t of ["gut", "matt", "nix"]) assert.ok(SPIELTEXTE["ruf" + k + t]);
  for (const k of Object.keys(SPIELWEISEN)) assert.ok(SPIELTEXTE["um" + k]);
});

test("Spielstand ohne Spielweisen bekommt welche", () => {
  const S = JSON.parse(JSON.stringify(neuesSpiel([{ n: "Anna", club: 0 }])));
  S.v = 6;
  S.vorb = 0;
  for (const c of S.clubs) delete c.tac.sw;
  S.hum[0].geg = { wann: "1/0/0/0", ci: 1, f: "4-4-2", s: "mitte", irrtum: "zart", r: 0 };
  const neu = aktualisiereSpielstand(S);
  assert.ok(neu.clubs.every((c) => SPIELWEISEN[c.tac.sw]));
  planeGegner(neu);
  for (const m of starteSpieltag(neu)) for (let min = 1; min <= 90; min++) spieleMinute(neu, m, min);
});
