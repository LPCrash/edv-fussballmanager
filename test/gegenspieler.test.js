/* Prüft, wer sich in Torszenen in den Weg stellt: meist die Abwehr, manchmal das Mittelfeld, nach dem Platz auf dem Feld */
import test from "node:test";
import assert from "node:assert/strict";
import { SZENEN } from "../src/datenbank/index.js";
import { neuesSpiel } from "../src/kern/liga.js";
import { spieleMinute, starteSpieltag } from "../src/kern/spielberechnung.js";

test("In den Weg stellt sich meist einer aus der Abwehr, manchmal einer aus dem Mittelfeld", () => {
  assert.ok(SZENEN.szenen.fern, "Szene mit eigenem Anteil fehlt");
  const zahl = { A: 0, M: 0, S: 0 };
  for (let n = 0; n < 40; n++) {
    const S = neuesSpiel([{ n: "A", club: 5 }]),
      m = starteSpieltag(S).find((q) => q.s.some((x) => x.hu));
    /* Ein Stürmer hilft in der Abwehr aus und umgekehrt: Es zählt der Platz */
    for (const x of m.s) {
      const [a, s] = ["A", "S"].map((t) => x.sl.indexOf(t));
      [x.xi[a], x.xi[s]] = [x.xi[s], x.xi[a]];
    }
    const platz = (ci, name) => {
      const x = m.s.find((q) => q.ci !== ci),
        j = x.xi.findIndex((id) => x.c.pl.find((p) => p.id === id)?.n === name);
      return x.sl[j];
    };
    for (let min = 1; min <= 90; min++)
      for (const z of spieleMinute(S, m, min))
        /* Umgeschaltete Szenen beginnen mit dem Angriff des Gegners, die zählen hier nicht */
        if (!z.konter && z.st) for (const t of z.teile || []) if (t.n && platz(z.ci, t.n) in zahl) zahl[platz(z.ci, t.n)]++;
  }
  const alle = zahl.A + zahl.M + zahl.S;

  assert.ok(alle > 200, JSON.stringify(zahl));
  assert.ok(zahl.A / alle > 0.6 && zahl.M / alle > 0.08 && zahl.S / alle < 0.1, JSON.stringify(zahl));
});
