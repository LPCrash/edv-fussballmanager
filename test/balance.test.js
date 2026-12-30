/* Das Werkzeug der Balance-Simulation. Die Balance selbst prüft `node werkzeug/balance.js`. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { KENNZAHLEN, messe, simuliere, urteil } from "../werkzeug/balance.js";

test("Dieselbe Fassung liefert zweimal dieselben Zahlen, und jede Kennzahl hat einen Rahmen", async () => {
  const rahmen = JSON.parse(await readFile(new URL("../werkzeug/balance-rahmen.json", import.meta.url), "utf8")),
    laeufe = await Promise.all([1, 2].map(() => simuliere(undefined, 1, 1)));
  assert.deepEqual(laeufe[0], laeufe[1]);
  assert.deepEqual(Object.keys(rahmen).sort(), Object.keys(KENNZAHLEN).sort());
  assert.ok(Object.values(rahmen).every(([von, bis]) => von < bis));
  for (const k of Object.keys(laeufe[0][0])) assert.ok(KENNZAHLEN[k], `${k} fehlt im Bericht`);
  const heim = laeufe[0][0].heimsiege;
  assert.equal(heim[1], 306, "Alle Spiele der 1. Liga gezählt");
});

test("Mittelwert, Fehler, Vergleich und Urteil", () => {
  const neu = [{ x: [10, 2] }, { x: [6, 2] }, { x: [2, 2] }],
    alt = [{ x: [8, 2] }, { x: [4, 2] }, { x: [0, 2] }];
  assert.equal(messe(neu, "x").wert, 3);
  assert.ok(Math.abs(messe(neu, "x").fehler - 2 / Math.sqrt(3)) < 1e-9, "wie der übliche Standardfehler");
  const d = messe(neu, "x", alt);
  assert.equal(d.wert, 1);
  assert.ok(d.fehler < 1e-9, "Gleicher Unterschied in jedem Spielstand");
  assert.deepEqual([1, 2, 3, 4, 5].map((v) => urteil(v, [2, 4])), ["ZU NIEDRIG", "ok", "ok", "ok", "ZU HOCH"]);
});
