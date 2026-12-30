/* Prüft die Sprüche für ruhige Minuten */
import test from "node:test";
import assert from "node:assert/strict";
import { DORFPLATZ, FORMATIONEN, LEERLAUF } from "../src/datenbank/index.js";
import { leerlauf, leerlauflagen, schlusswort } from "../src/kern/leerlauf.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";

const partie = (spiel) => starteSpieltag(spiel).find((q) => q.s.some((x) => x.hu));
const texte = [...LEERLAUF.alle, ...Object.values(LEERLAUF.lagen).flat()];

test("Sprüche sind kurz, einmalig und kündigen keine Chance an", () => {
  assert.equal(new Set(texte).size, texte.length);
  for (const t of texte) {
    assert.ok(t.length <= 65, `${t.length}: ${t}`);
    assert.doesNotMatch(t.replace(/{[vgbdk]}/g, ""), /[{}…]/, t);
    assert.doesNotMatch(t, /Schuss|Chance|Freie Bahn|Konter!|Elfmeter|gefährlich/, t);
    assert.doesNotMatch(t, /{\w}s\b/, t);
  }
  for (const t of LEERLAUF.alle) assert.doesNotMatch(t, /führt|0:0|Verlängerung|Pokal|Tabelle|Halbzeit/, t);
});

test("Sprüche nennen kein Spielsystem, das klänge nach dem Co-Trainer", () => {
  assert.doesNotMatch(JSON.stringify([LEERLAUF.alle, Object.values(LEERLAUF.lagen), LEERLAUF.anlass]), /\d-\d-\d/);
});

test("Lagen passen zu Spielstand, Minute und Wettbewerb, und jede hat Texte", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]),
    m = partie(spiel),
    lagen = (stand, min, ex = {}) =>
      leerlauflagen({ m: { ...m, ...ex }, stand, min, rd: 5, finale: false }).map(([k, s]) => k + (s < 0 ? "" : s));
  assert.ok(lagen([0, 0], 30).includes("nullnull"));
  assert.ok(!lagen([1, 0], 30).includes("nullnull"));
  assert.ok(lagen([1, 0], 85).includes("spaetvorn0") && !lagen([1, 0], 85).includes("vorn1"));
  assert.ok(lagen([0, 4], 50).includes("deutlich1"));
  assert.ok(lagen([1, 1], 50).includes("remis"));
  assert.ok(lagen([0, 0], 210, { pokal: {} }).includes("verlaengerung"));
  assert.ok(!lagen([0, 0], 50, { pokal: {} }).includes("liga"));
  const bekannt = new Set(),
    systeme = Object.keys(FORMATIONEN);
  let nr = 0;
  for (const sw of ["kurz", "flug", "konter", "lang"])
    for (const aus of [-1, 1, 2])
      for (const fan of [20, 50, 90])
        for (const [min, rd] of [[5, 0], [40, 31], [50, 5], [70, 5], [85, 5], [225, 5]])
          for (const stand of [[0, 0], [1, 1], [1, 0], [4, 1]])
            for (const [pokal, dorf] of [[null], [{}], ...Object.keys(DORFPLATZ.macken).map((k) => [{}, k])]) {
              const [x, y] = m.s,
                fall = {
                  ...m,
                  pokal,
                  wb: pokal && !dorf ? "U" : "d3",
                  dorf,
                  s: [{ ...x, c: { ...x.c, fan, land: "Amateure" }, xi: x.xi.slice(0, 10), tac: { f: systeme[nr++ % systeme.length], sw, aus, ein: aus } }, y],
                };
              for (const p of x.c.pl) p.fit = 40;
              for (const [k] of leerlauflagen({ m: fall, stand, min, rd, finale: !!pokal })) bekannt.add(k);
            }
  assert.deepEqual([...bekannt].sort(), Object.keys(LEERLAUF.lagen).sort());
});

test("In einem Spiel wiederholt sich kein Spruch", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  for (let runde = 0; runde < 30; runde++) {
    const m = partie(spiel),
      gesehen = [];
    for (let min = 1; min <= 90; min++) {
      const los = spieleMinute(spiel, m, min).some((l) => l.kurz);
      if (los || min % 6 === 0) {
        const { t, teile } = leerlauf({ m, stand: m.g, min, rd: 3, finale: false });
        assert.doesNotMatch(t, /[{}?]|undefined/);
        /* Namen dürfen wechseln, der Spruch nicht wiederkommen */
        gesehen.push(teile.map((x) => (x.n ? "X" : x)).join(""));
      }
    }
    assert.equal(new Set(gesehen).size, gesehen.length);
    for (const c of spiel.clubs) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, fit: 100 });
  }
});

test("Das Schlusswort nennt den Sieger, nach Rückspielen bleibt es allgemein", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]),
    m = partie(spiel);
  for (let n = 0; n < 60; n++) {
    const { t, teile } = schlusswort(m, [0, 2]),
      erster = teile.find((x) => x.n);
    if (erster) assert.equal(erster.n, m.s[1].c.s, t);
    assert.ok(!schlusswort({ ...m, pokal: { hin: [0, 1] } }, [2, 1]).teile.some((x) => x.n));
  }
});
