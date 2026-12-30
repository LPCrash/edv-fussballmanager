/* Prüft Spielsysteme, den Wechsel des Systems im Spiel und die Trainer der Computervereine */
import test from "node:test";
import assert from "node:assert/strict";
import { FORMATIONEN, SPIELWEISEN, SYSTEME } from "../src/datenbank/index.js";
import { stelleUmAuf } from "../src/kern/aufstellung.js";
import { bankansicht, fuehreAus, merkeSystemVor, merkeVor } from "../src/kern/bank.js";
import { eingespieltImSpiel, spielanteile } from "../src/kern/eingespieltheit.js";
import { denkeNach, plane, stelleSystemUm } from "../src/kern/gegnertrainer.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { bankspieler, mannschaftswerte, spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { spielerVon } from "../src/kern/spieler.js";
import { chancenfaktor, einsatz, laufpensum, raumfaktor } from "../src/kern/spielweise.js";
import { schlecht, systemwirkung } from "../src/kern/system.js";

const ALLE = Object.keys(FORMATIONEN);

function partie() {
  const S = neuesSpiel([{ n: "Anna", club: 0 }]);
  S.vorb = 0;
  const m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
    i = m.s.findIndex((x) => x.hu);
  return { S, m, x: m.s[i], y: m.s[1 - i] };
}
const zaehle = (sl) => [..."AMS"].map((p) => sl.filter((q) => q === p).length);

test("Jedes System schlägt zwei andere und unterliegt zweien, jede Spielweise passt zu zweien", () => {
  assert.deepEqual(Object.keys(SYSTEME), ALLE);
  for (const f of ALLE) {
    assert.equal(new Set(SYSTEME[f].schlaegt).size, 2);
    assert.equal(schlecht(f).length, 2, f);
    for (const g of SYSTEME[f].schlaegt) assert.ok(FORMATIONEN[g] && !SYSTEME[g].schlaegt.includes(f), `${f} ${g}`);
  }
  assert.deepEqual(Object.values(SPIELWEISEN).flatMap((w) => w.systeme).sort(), [...ALLE].sort());
  const t = (f) => ({ tac: { f } });
  assert.ok(systemwirkung(t("4-4-2"), t("4-2-4")) > 1);
  assert.equal(systemwirkung(t("4-2-4"), t("4-4-2")), 1);
});

test("Beim Umstellen bleiben dieselben Spieler auf dem Platz, der Torwart im Tor, die Lücke im Mannschaftsteil", () => {
  const { x } = partie(),
    elf = [...x.xi];
  for (const f of ALLE) {
    const { sl, xi } = stelleUmAuf(x, f);
    assert.deepEqual(zaehle(sl), FORMATIONEN[f]);
    assert.equal(xi[0], elf[0]);
    assert.deepEqual([...xi].sort(), [...elf].sort());
  }
  for (const pos of "TAMS") {
    const q = { ...x, xi: [...elf] };
    q.xi[q.sl.indexOf(pos)] = null;
    for (const f of ALLE) {
      const { sl, xi } = stelleUmAuf(q, f);
      assert.equal(xi.filter((id) => id == null).length, 1);
      assert.equal(sl[xi.indexOf(null)], pos, f);
    }
  }
  /* Mehr Lücken im Sturm, als das System Plätze hat */
  const q = { ...x, xi: x.xi.map((id, i) => (x.sl[i] === "S" ? null : id)) },
    { xi } = stelleUmAuf(q, "4-5-1");
  assert.equal(new Set(xi.filter((id) => id != null)).size, q.xi.filter((id) => id != null).length);
});

test("Ein Systemwechsel wird vorgemerkt, kostet keinen Wechsel und gilt nur für dieses Spiel", () => {
  const { x } = partie(),
    vorher = x.c.tac.f,
    elf = [...x.xi],
    [neu, anderes] = ALLE.filter((f) => f !== vorher);
  merkeSystemVor(x, anderes);
  merkeSystemVor(x, neu);
  assert.deepEqual(x.vor, [{ f: neu }], "Nur das letzte zählt");
  assert.equal(x.tac.f, vorher);
  assert.equal(bankansicht(x).tac.f, neu);
  assert.deepEqual([x.tac.f, x.xi], [vorher, elf], "Die Vorschau ändert nichts");
  merkeSystemVor(x, vorher);
  assert.equal(x.vor, undefined, "Zurück zum alten: nichts mehr vorgemerkt");

  merkeSystemVor(x, neu);
  const v = bankansicht(x),
    raus = v.xi.at(-1),
    rein = bankspieler(v).find((p) => p.pos !== "T");
  merkeVor(x, raus, rein.id);
  const getan = fuehreAus(x);
  assert.deepEqual(getan[0], { f: neu });
  assert.equal(getan[1].rein.id, rein.id);
  assert.deepEqual([x.tac.f, x.subs, x.c.tac.f, x.xi.at(-1)], [neu, 2, vorher, rein.id]);
  assert.equal(x.eing, eingespieltImSpiel(x.c, neu));
  stelleSystemUm(x, vorher);
  assert.equal(x.eing, x.c.eing[vorher], "Zurück ohne Verlust");
});

test("Im Spiel nimmt die Mannschaft die Hälfte mit, gelernt wird nach Minuten", () => {
  const c = { tac: { f: "4-4-2" }, eing: { "4-4-2": 80, "3-4-3": 30, "5-3-2": 90 } };
  assert.equal(eingespieltImSpiel(c, "3-4-3"), 55);
  assert.equal(eingespieltImSpiel(c, "5-3-2"), 90);
  assert.deepEqual(spielanteile({ zeit: { a: 60, b: 20 } }), { a: 0.75, b: 0.25 });
  assert.deepEqual(spielanteile({ tac: { f: "4-4-2" } }), { "4-4-2": 1 });
});

test("Computertrainer: bei Rückstand nach vorn, bei Führung nach hinten", () => {
  const { x, y } = partie();
  assert.equal(plane(y, x, -1, 80).aus, 1);
  assert.equal(plane(y, x, 1, 80).aus, -1);
  assert.equal(plane(y, x, 0, 80).aus, y.plan);
  const z = { ...x, xi: [null, ...x.xi.slice(1)] };
  assert.equal(plane(y, z, 0, 30).aus, 1, "In Überzahl auf Sieg");
  assert.equal(plane(z, y, 0, 30).aus, -1);
  y.plan = 2;
  for (const p of y.c.pl) p.fit = 90;
  assert.equal(plane(y, x, 0, 30).aus, 2);
  for (const p of y.c.pl) p.fit = 60;
  assert.equal(plane(y, x, 0, 60).aus, 0, "Mit müden Beinen presst niemand mehr");
});

test("Computervereine wechseln in manchen Spielen das System, höchstens zweimal, und bleiben zu elft", () => {
  let spiele = 0,
    gewechselt = 0;
  for (let n = 0; n < 6; n++) {
    const S = neuesSpiel([{ n: "Anna", club: 0 }]);
    S.vorb = 0;
    const d = starteSpieltag(S);
    for (const m of d) for (let min = 1; min <= 92; min++) spieleMinute(S, m, min);
    for (const x of d.flatMap((m) => m.s)) {
      if (x.hu) {
        assert.equal(x.tac.f, x.c.tac.f, "Beim Manager stellt niemand ungefragt um");
        continue;
      }
      spiele++;
      gewechselt += !!x.umgestellt;
      assert.ok(!x.umgestellt || x.umgestellt.mal <= 2);
      assert.deepEqual(zaehle(x.sl), FORMATIONEN[x.tac.f]);
      assert.equal(Object.values(x.zeit).reduce((a, b) => a + b), 92);
      const elf = x.xi.filter((id) => id != null);
      assert.equal(new Set(elf).size, elf.length);
      assert.equal(elf.length, 11 - x.c.pl.filter((p) => p.red).length);
      assert.ok(elf.every((id) => spielerVon(x.c, id)));
    }
  }
  const anteil = gewechselt / spiele;
  assert.ok(anteil > 0.15 && anteil < 0.8, `${anteil}`);
});

test("Vor der 15. Minute schaut der Computertrainer nur zu", () => {
  const { x, y } = partie();
  for (let n = 0; n < 50; n++) assert.equal(denkeNach(y, x, -3, 14, () => 0), false);
});

test("Pressing stört Kurzpass, lange Bälle überspielen es, und es kostet Kraft", () => {
  const q = (sw, aus = 0, ein = 0) => ({ tac: { sw, aus, ein } }),
    gegen = (sw) => chancenfaktor(q(sw), q("flug", 2)) / chancenfaktor(q(sw), q("flug"));
  assert.ok(gegen("kurz") < gegen("flug") && gegen("flug") < gegen("lang"));
  assert.ok(raumfaktor(q("flug", 2)) > 1);
  for (const aus of [-1, 0, 1]) assert.ok(laufpensum(q("flug", 2).tac) > laufpensum(q("flug", aus).tac));
});

test("Abgezockt schindet bei Führung Zeit und holt Freistöße", () => {
  const q = (ein) => ({ tac: { sw: "flug", aus: 0, ein } });
  assert.ok(chancenfaktor(q(0), q(2), -1) < chancenfaktor(q(0), q(2), 1), "Der Rückstand macht den Gegner nervös");
  assert.ok(einsatz(q(2).tac).holt.frei > 0 && einsatz(q(2).tac).karten > 1);
});

test("Ältere Spielstände lernen die neuen Systeme kennen, alle Werte bleiben endlich", () => {
  const S = JSON.parse(JSON.stringify(neuesSpiel([{ n: "Anna", club: 0 }])));
  for (const c of S.clubs) for (const f of ["3-4-3", "5-4-1", "4-2-4"]) delete c.eing[f];
  const alt = { ...S.clubs[0].eing },
    neu = aktualisiereSpielstand(S);
  for (const c of neu.clubs) for (const f of ALLE) assert.ok(c.eing[f] >= 20, f);
  for (const f in alt) assert.equal(neu.clubs[0].eing[f], alt[f]);
  const { x, y } = partie();
  for (const f of ALLE) {
    stelleSystemUm(x, f);
    assert.ok(Object.values(mannschaftswerte(x, y)).every((w) => w > 0 && Number.isFinite(w)), f);
  }
});
