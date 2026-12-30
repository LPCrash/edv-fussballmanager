/* Prüft Schiedsrichter, ihre Fehlentscheidungen und was daraus folgt */
import test from "node:test";
import assert from "node:assert/strict";
import KADER from "../src/datenbank/spieler.json" with { type: "json" };
import { MITARBEITER, NACHNAMEN, SCHIRIS } from "../src/datenbank/index.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";
import { merkeAnlass, waereFalsch } from "../src/kern/rufe.js";
import { altereSchiris, fehlentscheidung, fehlerbericht, fehlerquote, irrt, neueSchiris, schiriansage, teileEin } from "../src/kern/schiri.js";
import { starteSpieltag } from "../src/kern/spielberechnung.js";

const S = neuesSpiel([{ n: "Anna", club: 0 }]);
S.vorb = 0;
const vorlage = starteSpieltag(S).find((q) => q.s.some((x) => x.hu)),
  /* Frische Partie, ohne jedes Mal ein neues Spiel anzulegen */
  partie = () => {
    const s = vorlage.s.map((x) => ({ ...x, yel: [], shots: 0, gerufen: {}, anlass: undefined }));
    return { ...vorlage, s, g: [0, 0], sc: [], fehler: undefined };
  };

test("Namen sind eindeutig, und niemand heißt wie ein Spieler", () => {
  const nach = SCHIRIS.personen.map((p) => p.name.split(" ").at(-1)),
    text = JSON.stringify([KADER, MITARBEITER.personen]);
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
