/* Prüft Trikots und Zuordnung der Spieltagstexte */
import test from "node:test";
import assert from "node:assert/strict";
import { SPIELTEXTE, VEREINE } from "../src/datenbank/index.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";
import { reinerText } from "../src/kern/spieltexte.js";
import { farbabstand, kontrast, trikots } from "../src/oberflaeche/trikot.js";

test("Jede denkbare Paarung hat lesbare Schilder und unterscheidbare Trikots", () => {
  const farben = VEREINE.map((v) => ({ c1: v.farbe1, c2: v.farbe2 }));
  for (const h of farben)
    for (const g of farben) {
      const [a, b] = trikots(h, g);
      assert.ok(kontrast(a.flaeche, a.schrift) >= 4.4 && kontrast(b.flaeche, b.schrift) >= 4.4);
      assert.ok(farbabstand(a.flaeche, b.flaeche) >= 0.2, `${a.flaeche} gegen ${b.flaeche}`);
      assert.equal(a.flaeche, h.c1, "Heim spielt immer in der Hauptfarbe");
    }
});

test("Jede Szene und jedes Tor nennt den Verein", () => {
  for (const k of ["auf", "aufkopf", "aufelf", "auffrei", "aufkonter", "tor"])
    for (const t of SPIELTEXTE[k]) assert.match(t, /{v}/, t);
});

test("Jeder Name in den Texten steht bei der richtigen Mannschaft", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]);
  let namen = 0;
  for (let runde = 0; runde < 30; runde++) {
    const partien = starteSpieltag(spiel).filter((m) => m.s.some((x) => x.hu));
    for (const m of partien)
      for (let min = 1; min <= 90; min++)
        for (const l of spieleMinute(spiel, m, min)) {
          assert.equal(l.t, reinerText(l.teile));
          assert.ok(m.s.some((x) => x.ci === l.ci));
          assert.doesNotMatch(l.t, /[{}?]/);
          for (const x of l.teile.filter((q) => q.n)) {
            const c = m.s[x.s].c;
            assert.ok(x.n === c.s || /ushilfstorwart|Zeugwart/.test(x.n) || c.pl.some((p) => p.n === x.n), l.t);
            namen++;
          }
        }
    for (const c of spiel.clubs) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, fit: 100 });
  }
  assert.ok(namen > 300);
});

test("Nach einem Tor jubelt die richtige Seite des Stadions", () => {
  const spiel = neuesSpiel([{ n: "Anna", club: 0 }]),
    gesehen = new Set();
  for (let runde = 0; runde < 40; runde++)
    for (const neutral of [false, true]) {
      const m = starteSpieltag(spiel).find((q) => q.s.some((x) => x.hu));
      m.neutral = neutral;
      for (let min = 1; min <= 90; min++)
        for (const l of spieleMinute(spiel, m, min).filter((q) => q.calm)) {
          const sorte = neutral ? "jubelneutral" : l.ci === m.s[1].ci ? "jubelgast" : "jubelheim",
            muster = SPIELTEXTE[sorte].map((t) => t.split(/{\w}/).filter(Boolean));
          assert.ok(muster.some((teile) => teile.every((t) => l.t.includes(t))), `${sorte}: ${l.t}`);
          gesehen.add(sorte);
        }
      for (const c of spiel.clubs) for (const p of c.pl) Object.assign(p, { inj: 0, sus: 0, red: 0, fit: 100 });
    }
  assert.equal(gesehen.size, 3);
});
