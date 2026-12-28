/* Prüft die Markierung der eigenen Spiele in den Ergebnissen */
import test from "node:test";
import assert from "node:assert/strict";
import { neuesSpiel } from "../src/kern/liga.js";

globalThis.document ??= { querySelector: () => ({}) };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { zustand } = await import("../src/oberflaeche/zustand.js"),
  { ergebnisliste } = await import("../src/oberflaeche/bausteine.js");

const klassen = (...args) =>
  [...ergebnisliste(...args).matchAll(/<span class="([^"]*)"/g)].map((m) => m[1]);

test("Eigene Vereine sind kräftig markiert, ihre Gegner schwächer", () => {
  zustand.spiel = neuesSpiel([
    { n: "A", club: 0 },
    { n: "B", club: 3 },
  ]);
  const erg = [1, 0];
  assert.deepEqual(
    klassen([
      { h: 0, a: 1, erg },
      { h: 2, a: 3, erg },
      { h: 4, a: 5, erg },
      { h: 3, a: 0, erg },
    ]),
    ["me", "gegner", "gegner", "me", "", "", "me", "me"],
  );
  /* Frühere Saison mit anderem Verein */
  assert.deepEqual(klassen([{ h: 0, a: 5, erg }], [5]), ["gegner", "me"]);
});
