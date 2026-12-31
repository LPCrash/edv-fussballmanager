/* Umbenannte Vereine: Laufende Spielstände übernehmen die neuen Namen */
import test from "node:test";
import assert from "node:assert/strict";
import { UMBENANNT, VEREINE } from "../src/datenbank/index.js";
import { aktualisiereSpielstand, neuesSpiel } from "../src/kern/liga.js";

test("Ein alter Spielstand bekommt die neuen Vereinsnamen und keinen Verein doppelt", () => {
  const S = neuesSpiel([{ n: "A", club: 0 }]),
    soll = S.clubs.map((c) => [c.n, c.s]);
  for (const [alt, id] of Object.entries(UMBENANNT)) {
    const i = VEREINE.findIndex((v) => v.id === id);
    assert.ok(i >= 0 && !VEREINE.some((v) => v.name === alt), alt);
    Object.assign(S.clubs[i], { n: alt, s: "alt" });
  }
  assert.deepEqual(aktualisiereSpielstand(S).clubs.map((c) => [c.n, c.s]), soll);
});
