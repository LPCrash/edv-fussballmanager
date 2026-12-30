/* Prüft Schiedsrichter, ihre Fehlentscheidungen und was daraus folgt */
import test from "node:test";
import assert from "node:assert/strict";
import KADER from "../src/datenbank/spieler.json" with { type: "json" };
import { LIGEN, MITARBEITER, NACHNAMEN, NAMEN_EUROPA, SCHIRIS } from "../src/datenbank/index.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { merkeAnlass, waereFalsch } from "../src/kern/rufe.js";
import { altereEuroschiris, altereSchiris, fehlentscheidung, fehlerbericht, fehlergewichte, fehlerquote, irrt, mitHerkunft, neueEuroschiris, neueSchiris, schiriansage, schirilaune, schirilinie, teileEin } from "../src/kern/schiri.js";
import { neuePartie, starteSpieltag } from "../src/kern/spielberechnung.js";

const S = neuesSpiel([{ n: "Anna", club: 0 }]);
S.vorb = 0;
const vorlage = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
  /* Frische Partie, ohne jedes Mal ein neues Spiel anzulegen */
  partie = () => {
    const s = vorlage.s.map((x) => ({ ...x, yel: [], shots: 0, gerufen: {}, anlass: undefined }));
    return { ...vorlage, s, g: [0, 0], sc: [], fehler: undefined };
  };

test("Namen sind eindeutig, und niemand heißt wie ein Spieler", () => {
  const nach = [...SCHIRIS.personen, ...SCHIRIS.europa].map((p) => p.name.split(" ").at(-1)),
    text = JSON.stringify([KADER, NAMEN_EUROPA, MITARBEITER.personen]);
  assert.equal(new Set(nach).size, nach.length);
  for (const n of nach) assert.ok(!NACHNAMEN.includes(n) && !new RegExp(`[ "]${n}"`).test(text), n);
});

test("Schwache Schiris irren öfter, im Schnitt alle drei bis vier Spiele einmal, für beide Seiten gleich", () => {
  assert.ok(fehlerquote(1) > 3 * fehlerquote(7) && fehlerquote(10) < 0.05);
  const alle = neueSchiris(),
    N = 6000,
    opfer = [0, 0];
  let fehler = 0;
  for (let n = 0; n < N; n++) {
    const m = partie();
    m.schiri = { n: "X", ...alle[n % alle.length] };
    /* In etwa jeder fünften Minute passiert schon etwas anderes */
    for (let min = 1; min <= 92; min++) if (min % 5) fehlentscheidung(S, m, min);
    for (const [, , i] of m.fehler || []) {
      fehler++;
      opfer[i]++;
    }
  }
  assert.ok(fehler / N > 0.23 && fehler / N < 0.36, `${fehler / N}`);
  assert.ok(Math.abs(opfer[0] / fehler - 0.5) < 0.05);
});

test("Jeder Fehler erzählt sich vollständig, zählt richtig und landet in der Zeitung", () => {
  for (const art of Object.keys(SCHIRIS.fehler))
    for (const i of [0, 1])
      for (let n = 0; n < 30; n++) {
        const m = partie(),
          vorher = m.s.map((x) => x.c.pl.map((p) => [p.g, p.yel])),
          zeilen = irrt(S, m, 60, art, i),
          tore = zeilen.filter((l) => l.sc);
        for (const l of zeilen) {
          assert.doesNotMatch(l.t + (l.kurz?.t || ""), /[{}?]{1}\w}|undefined/, l.t);
          assert.ok(l.t.length <= 105, l.t);
          if (l.who) assert.ok(zeilen.some((q) => q.t.includes(l.who)), `${l.who} fehlt: ${l.t}`);
          if (!l.calm) assert.doesNotMatch(l.t, /\d\d/, "Das Alter des Schiris gehört hier nicht hin");
          if (l.kurz) assert.ok(l.kurz.t.length <= 36, l.kurz.t);
        }
        assert.equal(tore.length, m.g[0] + m.g[1]);
        assert.equal(m.g[1 - i], 0);
        if (art === "wembley") assert.deepEqual(m.g[i], 1);
        if (art === "verweigert" || art === "abseits" || art === "gelb") assert.deepEqual(m.g, [0, 0]);
        if (art === "gelb") assert.equal(m.s[i].yel.length, 1);
        const auf = zeilen.filter((l) => l.fehler != null);
        assert.equal(auf.length, 1);
        assert.equal(auf[0].fehler, m.s[m.fehler[0][2]].ci);
        for (const s of [0, 1]) assert.doesNotMatch(fehlerbericht(m, s)[0], /[{}]/);
        m.s.forEach((x, s) => x.c.pl.forEach((p, j) => ([p.g, p.yel] = vorher[s][j])));
      }
});

test("„Schiri, Brille!“: für Betrogene goldrichtig, für Beschenkte ganz falsch", () => {
  const m = partie(),
    x = m.s.find((q) => q.hu),
    zeile = (fehler) => ({ min: 50, ci: x.ci, fehler });
  merkeAnlass(x, zeile(x.ci));
  assert.ok(!waereFalsch(m, x, "schiri", [0, 0], 55));
  x.anlass = undefined;
  merkeAnlass(x, zeile(-5));
  assert.ok(waereFalsch(m, x, "schiri", [0, 0], 55));
});

test("Im Sommer altern alle, mit 47 ist Schluss, Nachwuchs kommt, auch nach vielen Jahren", () => {
  const T = { schiris: neueSchiris() },
    zahl = T.schiris.length;
  let abschiede = 0;
  for (let jahr = 0; jahr < 60; jahr++) {
    const news = altereSchiris(T);
    abschiede += news.length;
    for (const t of news) assert.doesNotMatch(t, /[{}]|undefined/);
    assert.equal(T.schiris.length, zahl);
    assert.equal(new Set(T.schiris.map((q) => q.i)).size, zahl, `Jahr ${jahr}`);
    assert.ok(T.schiris.every((q) => q.a < 47 && q.k >= 1 && q.k <= 10));
  }
  assert.ok(abschiede > 20);
});

test("Vier Partien zugleich haben vier Schiris, alte Spielstände bekommen welche", () => {
  const T = { schiris: neueSchiris() };
  for (let n = 0; n < 30; n++) {
    const vier = [1, 2, 3, 4].map(() => teileEin(T));
    assert.equal(new Set(vier.map((q) => q.n)).size, 4);
    for (const schiri of vier) assert.ok(schiriansage({ schiri }).includes(schiri.n));
  }
  assert.equal(teileEin({}), undefined);
  const alt = JSON.parse(JSON.stringify(S));
  delete alt.schiris;
  assert.equal(aktualisiereSpielstand(alt).schiris.length, neueSchiris().length);
});

test("Im Europapokal pfeift jemand aus einem Drittland, sonst jemand aus Deutschland", () => {
  const T = JSON.parse(JSON.stringify(S)),
    ausland = [...new Set(LIGEN.map((l) => l.land))].filter((l) => l !== "Deutschland");
  assert.deepEqual(Object.keys(SCHIRIS.aus).sort(), ausland.sort());
  for (const land of ausland) {
    assert.equal(neueEuroschiris().filter((q) => SCHIRIS.europa[q.i].land === land).length, 2, land);
    const gegner = T.clubs.findIndex((c) => c.land === land);
    for (const wb of ["L", "C", "U"])
      for (let n = 0; n < 40; n++) {
        const m = n % 2 ? neuePartie(T, wb, 0, gegner) : neuePartie(T, wb, gegner, 0);
        assert.ok(m.schiri.land && ![land, "Deutschland"].includes(m.schiri.land), m.schiri.land);
        const t = schiriansage(m);
        assert.ok(t.includes(mitHerkunft(m.schiri)) && t.length <= 125, `${t.length}: ${t}`);
      }
  }
  for (const wb of ["P", "d1"]) assert.equal(neuePartie(T, wb, 0, 1).schiri.land, undefined);
});

test("Auch im Ausland altern die Schiris, auf jeden folgt jemand aus demselben Land", () => {
  const T = { euschiris: neueEuroschiris() },
    laender = () => T.euschiris.map((q) => SCHIRIS.europa[q.i].land).join();
  const vorher = laender();
  for (let jahr = 0; jahr < 80; jahr++) {
    altereEuroschiris(T);
    assert.equal(laender(), vorher);
    assert.equal(new Set(T.euschiris.map((q) => q.i)).size, T.euschiris.length);
    assert.ok(T.euschiris.every((q) => q.a < 47 && q.k >= 1 && q.k <= 10));
  }
  const alt = JSON.parse(JSON.stringify(S));
  delete alt.euschiris;
  for (const c of alt.clubs) if (c.land !== "Amateure") delete c.land;
  const neu = aktualisiereSpielstand(alt);
  assert.equal(neu.euschiris.length, neueEuroschiris().length);
  for (const l of neu.ligen) for (const i of l.cl) assert.equal(neu.clubs[i].land, S.clubs[i].land);
});

test("International wird meist weniger streng gepfiffen, aber nicht immer", () => {
  const T = JSON.parse(JSON.stringify(S)),
    linien = Array.from({ length: 3000 }, () => teileEin(T, "L", [{ c: T.clubs[0] }, { c: T.clubs[1] }]).linie),
    schnitt = linien.reduce((q, v) => q + v, 0) / linien.length,
    strenger = linien.filter((v) => v > 1).length / linien.length;
  assert.ok(schnitt > 0.78 && schnitt < 0.92, `${schnitt}`);
  assert.ok(strenger > 0.08 && strenger < 0.35, `${strenger}`);
  assert.equal(schirilinie({ schiri: teileEin(T, "d1") }), 1);
  assert.equal(schirilinie({}), 1);
  assert.equal(schirilaune({ schiri: { linie: 0.5 } }, 0), 0.5);
});

test("Schiris aus dem Ausland haben eine Stärke und eine Schwäche", () => {
  const normal = fehlergewichte({});
  for (const p of SCHIRIS.europa) {
    assert.ok(p.stark !== p.schwach && SCHIRIS.fehler[p.stark] && SCHIRIS.fehler[p.schwach], p.name);
    const g = fehlergewichte(p);
    assert.ok(g[p.stark] < normal[p.stark] && g[p.schwach] > normal[p.schwach]);
  }
});
